/* =====================================================================
   LYGLLYZ — SUGESTÕES E IDEIAS DOS CLIENTES
     POST /api/sugestoes   { nome, contato, tipo, mensagem }   (público)
     GET  /api/sugestoes?busca=&status=                        (admin)
     POST /api/sugestoes   { acao:"lido"|"excluir", id }        (admin)
   As sugestões ficam na coleção "sugestoes" do Firestore.
   ===================================================================== */

const { requireAuth } = require("./_auth");
const { db, iso, configured } = require("./_fidelidade");

const TIPOS = ["produto", "site", "preco", "entrega", "atendimento", "outro"];
const NOME_TIPO = {
  produto: "Sugestão de produto",
  site: "Melhoria do site",
  preco: "Preço / promoção",
  entrega: "Entrega",
  atendimento: "Atendimento",
  outro: "Outro",
};
const MAX_MSG = 600;

/* controle simples de envios por IP (por instância — segura spam básico) */
const envios = new Map();
function podeEnviar(ip) {
  const agora = Date.now();
  const janela = 10 * 60 * 1000;
  if (envios.size > 500) {
    for (const [k, v] of envios) if (!v.some((t) => agora - t < janela)) envios.delete(k);
    if (envios.size > 2000) envios.clear();
  }
  const lista = (envios.get(ip) || []).filter((t) => agora - t < janela);
  if (lista.length >= 5) return false;
  lista.push(agora);
  envios.set(ip, lista);
  return true;
}

function ipDe(req) {
  return String(
    (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
      req.socket?.remoteAddress ||
      "sem-ip"
  );
}

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}

function publico(s) {
  return {
    id: s.id,
    nome: s.nome || "",
    contato: s.contato || "",
    tipo: s.tipo || "outro",
    tipoNome: NOME_TIPO[s.tipo] || NOME_TIPO.outro,
    mensagem: s.mensagem || "",
    status: s.status || "novo",
    criadoEm: s.criadoEm || "",
  };
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  /* ---------- LISTAR (admin) ---------- */
  if (req.method === "GET") {
    if (requireAuth(req, res)) return;
    if (!configured()) return res.status(503).json({ error: "Firebase não configurado." });
    try {
      const snap = await db().collection("sugestoes").orderBy("criadoEm", "desc").limit(200).get();
      let lista = snap.docs.map((d) => publico({ id: d.id, ...d.data() }));
      const busca = String(req.query.busca || "").trim().toLowerCase();
      const status = String(req.query.status || "").trim();
      if (status === "novo" || status === "lido") lista = lista.filter((s) => s.status === status);
      if (busca) {
        lista = lista.filter((s) =>
          (s.nome + " " + s.contato + " " + s.mensagem).toLowerCase().includes(busca)
        );
      }
      const novas = snap.docs.filter((d) => (d.data().status || "novo") === "novo").length;
      return res.status(200).json({ sugestoes: lista, novas });
    } catch (e) {
      return res.status(500).json({ error: e.message || "Falha ao carregar sugestões." });
    }
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Método não permitido." });
  }

  const body = typeof req.body === "string" ? safeJson(req.body) : req.body || {};

  /* ---------- AÇÕES DO ADMIN ---------- */
  if (body.acao) {
    if (requireAuth(req, res)) return;
    const id = String(body.id || "");
    if (!id) return res.status(400).json({ error: "Sugestão não informada." });
    try {
      const ref = db().collection("sugestoes").doc(id);
      if (body.acao === "lido") {
        const novo = body.status === "novo";
        await ref.update({ status: novo ? "novo" : "lido", atualizadoEm: iso() });
        return res.status(200).json({ ok: true, status: novo ? "novo" : "lido" });
      }
      if (body.acao === "excluir") {
        await ref.delete();
        return res.status(200).json({ ok: true });
      }
      return res.status(400).json({ error: "Ação inválida." });
    } catch (e) {
      return res.status(500).json({ error: e.message || "Falha na operação." });
    }
  }

  /* ---------- CRIAR (público) ---------- */
  if (!configured()) return res.status(503).json({ error: "Sugestões indisponíveis no momento." });

  // honeypot: se o campo oculto vier preenchido, é robô
  if (body.site || body.website) return res.status(200).json({ ok: true });

  const nome = String(body.nome || "").trim().slice(0, 80);
  const contato = String(body.contato || "").trim().slice(0, 120);
  const tipo = TIPOS.includes(body.tipo) ? body.tipo : "outro";
  const mensagem = String(body.mensagem || "").trim().slice(0, MAX_MSG);

  if (mensagem.length < 10) {
    return res.status(400).json({ error: "Escreve pelo menos algumas palavras pra gente entender sua ideia." });
  }
  if (!podeEnviar(ipDe(req))) {
    return res.status(429).json({ error: "Muitas sugestões de uma vez. Tenta de novo em alguns minutos." });
  }

  try {
    const doc = {
      nome: nome || "Cliente",
      contato,
      tipo,
      mensagem,
      status: "novo",
      criadoEm: iso(),
      atualizadoEm: iso(),
    };
    const ref = await db().collection("sugestoes").add(doc);
    return res.status(200).json({ ok: true, id: ref.id });
  } catch (e) {
    return res.status(500).json({ error: e.message || "Falha ao salvar a sugestão." });
  }
};
