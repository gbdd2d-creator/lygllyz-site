/* =====================================================================
   LYGLLYZ — FIDELIDADE (painel admin, somente admin logado)
     GET    /api/admin-fidelidade?busca=...  -> lista clientes
     POST   /api/admin-fidelidade { uid, acao, ... }
       acao: "pedido"      -> {"uid": "...", "motivo?"} confirma +1 pedido
       acao: "cancelar"    -> {"pedidoId": "..."} desfaz um pedido confirmado
       acao: "perdoar"     -> {"uid": "...", "qtd": n} zera compras antigas
                             (a loja importou os clientes de antes do site)
       acao: "desconto"    -> {"uid": "...", "valor": true|false} libera/remove o 15%
       acao: "telefone"    -> {"uid": "...", "telefone": "..."}
   ===================================================================== */

const { requireAuth } = require("./_auth");
const F = require("./_fidelidade");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (requireAuth(req, res)) return;
  if (!F.configured()) {
    return res.status(503).json({ error: "Firebase não configurado na Vercel (FIREBASE_PROJECT_ID / CLIENT_EMAIL / PRIVATE_KEY)." });
  }

  const db = F.db();

  try {
    if (req.method === "GET") {
      const q = String(req.query.busca || "").trim().toLowerCase();
      const snap = await db.collection("usuarios").orderBy("atualizadoEm", "desc").limit(200).get();
      let lista = snap.docs.map((d) => ({
        uid: d.id,
        ...F.publico({ ...d.data(), uid: d.id }),
        telefone: d.data().telefone || "",
        email: d.data().email || "",
        pendentes: Number(d.data().pendentes || 0),
      }));
      if (q) {
        lista = lista.filter(
          (u) =>
            u.nome.toLowerCase().includes(q) ||
            u.telefone.includes(q) ||
            u.email.toLowerCase().includes(q) ||
            u.cartao.includes(q)
        );
      }
      return res.status(200).json({ clientes: lista });
    }

    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ error: "Método não permitido." });
    }

    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const acao = body.acao;
    const admin = require("firebase-admin");
    const inc = admin.firestore.FieldValue.increment;

    if (acao === "pedido") {
      const uid = String(body.uid || "");
      if (!uid) return res.status(400).json({ error: "Informe o cliente." });
      const ref = db.collection("usuarios").doc(uid);
      const user = { uid, name: body.nome || "", firebase: { sign_in_provider: body.provedor || "" } };
      const r = await F.registrarPedido(user, { usarDesconto: false, resumo: body.motivo || "Pedido confirmado no painel" });
      const pedido = await db.collection("pedidos").add({
        uid,
        numero: r.numeroPedido,
        codigo: r.codigo,
        valor: Number(body.valor) || null,
        origem: "admin",
        criadoEm: new Date().toISOString(),
        confirmado: true,
      });
      return res.status(200).json({ ok: true, pedidoId: pedido.id, estado: r.estado });
    }

    if (acao === "cancelar") {
      const pedidoId = String(body.pedidoId || "");
      if (!pedidoId) return res.status(400).json({ error: "Pedido não informado." });
      const pref = db.collection("pedidos").doc(pedidoId);
      const psnap = await pref.get();
      if (!psnap.exists) return res.status(404).json({ error: "Pedido não encontrado." });
      const p = psnap.data();
      if (p.confirmado === false) return res.status(400).json({ error: "Pedido já cancelado." });
      const ref = db.collection("usuarios").doc(p.uid);
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const d = snap.data() || {};
        tx.update(ref, { pedidos: Math.max(0, Number(d.pedidos || 0) - 1), atualizadoEm: new Date().toISOString() });
        tx.update(pref, { confirmado: false });
      });
      return res.status(200).json({ ok: true });
    }

    if (acao === "perdoar") {
      const uid = String(body.uid || "");
      const qtd = Math.max(0, Math.floor(Number(body.qtd) || 0));
      const ref = db.collection("usuarios").doc(uid);
      await ref.update({ pedidos: inc(qtd), atualizadoEm: new Date().toISOString() });
      return res.status(200).json({ ok: true });
    }

    if (acao === "desconto") {
      const uid = String(body.uid || "");
      const ref = db.collection("usuarios").doc(uid);
      await ref.update({ descontoDisponivel: Boolean(body.valor), atualizadoEm: new Date().toISOString() });
      return res.status(200).json({ ok: true });
    }

    if (acao === "telefone") {
      const uid = String(body.uid || "");
      const ref = db.collection("usuarios").doc(uid);
      await ref.update({ telefone: String(body.telefone || ""), atualizadoEm: new Date().toISOString() });
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: "Ação inválida." });
  } catch (e) {
    return res.status(500).json({ error: e.message || "Falha na operação." });
  }
};
