/* =====================================================================
   LYGLLYZ — FIDELIDADE (servidor) · Firebase Auth + Firestore Admin SDK
   Regra: a cada 10 pedidos confirmados, o 11º pedido tem 15% de desconto.
   Env necessárias na Vercel:
     FIREBASE_PROJECT_ID
     FIREBASE_CLIENT_EMAIL
     FIREBASE_PRIVATE_KEY       (aceita \n no lugar de quebras de linha)
   ===================================================================== */

const crypto = require("crypto");

const PROJETO = process.env.FIREBASE_PROJECT_ID || "";
const CICLO = 10; // a cada 10 pedidos confirmados...
const PEDIDO_BONUS = CICLO + 1; // ...o 11º ganha o desconto
const DESCONTO = 15; // %

let _app = null;
let _db = null;

function configured() {
  return Boolean(PROJETO && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY);
}

function admin() {
  if (!_app) {
    const adm = require("firebase-admin");
    _app = adm.initializeApp({
      credential: adm.credential.cert({
        projectId: PROJETO,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: String(process.env.FIREBASE_PRIVATE_KEY).replace(/\\n/g, "\n"),
      }),
      projectId: PROJETO,
    });
  }
  return { admin: require("firebase-admin"), app: _app };
}

const db = () => (_db = _db || admin().admin.firestore());

/** Confere o token do Firebase (login Google ou telefone). Devolve o usuário ou null. */
async function usuarioDoToken(token) {
  if (!token) return null;
  try {
    return await admin().admin.auth().verifyIdToken(token);
  } catch {
    return null;
  }
}

const refUsuario = (uid) => db().collection("usuarios").doc(uid);

const iso = () => new Date().toISOString();

/** Número do cartão (10 dígitos, estável por cliente) — usado só para exibir os carimbos. */
function numeroCartao(uid) {
  const n = crypto.createHash("sha1").update(uid).digest().readUInt32BE(0) % 10000000000;
  return String(n);
}

function preencher(d) {
  const pedidos = Number(d.pedidos || 0);
  return d.cicloBase !== undefined && d.cicloBase !== null
    ? d
    : { ...d, cicloBase: Math.floor(pedidos / CICLO) * CICLO };
}

/** Formato público (vai para o navegador). */
function publico(d) {
  d = preencher(d);
  const pedidos = Number(d.pedidos || 0);
  const cicloBase = Number(d.cicloBase || 0);
  const carimbos = Math.max(0, pedidos - cicloBase);
  return {
    nome: d.nome || "",
    provedor: d.provedor || "",
    cartao: numeroCartao(d.uid),
    pedidos,
    carimbos,
    ciclo: CICLO,
    descontoDisponivel: Boolean(d.descontoDisponivel),
    desconto: DESCONTO,
    // em qual pedido o desconto entra (número absoluto)
    proximoDescontoEm: cicloBase + PEDIDO_BONUS,
  };
}

/** Cria o documento do cliente na primeira vez que ele entra. */
async function garantirUsuario(user) {
  const ref = refUsuario(user.uid);
  const snap = await ref.get();
  if (snap.exists) {
    const d = snap.data();
    const patch = {};
    if (!d.foto && user.picture) patch.foto = user.picture;
    if (!d.email && user.email) patch.email = user.email;
    if (!d.nome && user.name) patch.nome = user.name;
    if (!d.telefone && user.phone_number) patch.telefone = user.phone_number;
    if (Object.keys(patch).length) {
      patch.atualizadoEm = iso();
      await ref.update(patch);
      return { ...d, ...patch };
    }
    return d;
  }
  const doc = {
    uid: user.uid,
    nome: user.name || "",
    telefone: user.phone_number || "",
    email: user.email || "",
    foto: user.picture || "",
    provedor: (user.firebase && user.firebase.sign_in_provider) || "",
    pedidos: 0,
    pendentes: 0,
    descontoDisponivel: false,
    criadoEm: iso(),
    atualizadoEm: iso(),
  };
  await ref.set(doc);
  return doc;
}

/**
 * Registra um pedido enviado pelo site:
 * - reserva o desconto do 11º pedido, se disponível e pedido;
 * - entra como "pendente" (score neutro: cancelar não conta, confirmar conta).
 */
async function registrarPedido(user, opts = {}) {
  const { usarDesconto, resumo, valor, itens, entrega, pagamento, origem, confirmado } = opts;
  const ref = refUsuario(user.uid);
  await garantirUsuario(user);
  const isConfirmado = Boolean(confirmado);
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const d = preencher(snap.data());
    const disponivel = Boolean(d.descontoDisponivel);
    const aplicado = Boolean(usarDesconto) && disponivel;
    const numeroPedido = Number(d.pedidos || 0) + Number(d.pendentes || 0) + 1;
    const codigo =
      "LYG-" + String(numeroPedido).padStart(3, "0") + "-" + String(user.uid).slice(-4).toUpperCase();

    const pedidoRef = db().collection("pedidos").doc();
    const novo = {
      ...d,
      pendentes: isConfirmado ? Number(d.pendentes || 0) : Number(d.pendentes || 0) + 1,
      pedidos: isConfirmado ? Number(d.pedidos || 0) + 1 : Number(d.pedidos || 0),
      descontoDisponivel: aplicado ? false : disponivel,
      ultimoCodigo: codigo,
      ultimoPedidoEm: iso(),
      ultimoResumo: String(resumo || "").slice(0, 600),
      atualizadoEm: iso(),
      ...(aplicado ? { descontoReservadoPedido: numeroPedido } : {}),
    };
    tx.set(ref, novo, { merge: true });
    tx.set(pedidoRef, {
      uid: user.uid,
      numero: numeroPedido,
      codigo,
      resumo: String(resumo || "").slice(0, 600),
      valor:
        valor != null && Number.isFinite(Number(valor)) ? Number(valor) : null,
      itens: Array.isArray(itens)
        ? itens.slice(0, 50).map((it) => ({
            nome: String(it && it.nome ? it.nome : "").slice(0, 80),
            qtd: Math.max(0, Number(it && it.qtd) || 0),
            preco: Math.max(0, Number(it && it.preco) || 0),
          }))
        : null,
      entrega: entrega || null,
      pagamento: pagamento || null,
      origem: origem || "site",
      confirmado: isConfirmado,
      criadoEm: iso(),
      ...(isConfirmado ? { confirmadoEm: iso() } : {}),
    });
    return {
      codigo,
      numeroPedido,
      pedidoId: pedidoRef.id,
      descontoAplicado: aplicado,
      estado: publico(novo),
    };
  });
}

/** Histórico de pedidos do cliente (mais recentes primeiro). */
async function listarPedidos(uid, max = 20) {
  const snap = await db().collection("pedidos").where("uid", "==", uid).limit(80).get();
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => String(b.criadoEm || "").localeCompare(String(a.criadoEm || "")))
    .slice(0, max);
}

/** Atualiza nome/telefone do perfil. */
async function atualizarPerfil(user, dados = {}) {
  const ref = refUsuario(user.uid);
  await garantirUsuario(user);
  const patch = { atualizadoEm: iso() };
  if (typeof dados.nome === "string") patch.nome = dados.nome.trim().slice(0, 80);
  if (typeof dados.telefone === "string") patch.telefone = dados.telefone.trim().slice(0, 30);
  await ref.update(patch);
  const snap = await ref.get();
  return snap.data();
}

module.exports = {
  CICLO,
  PEDIDO_BONUS,
  DESCONTO,
  configured,
  usuarioDoToken,
  garantirUsuario,
  registrarPedido,
  listarPedidos,
  atualizarPerfil,
  publico,
  refUsuario,
  db,
  iso,
};
