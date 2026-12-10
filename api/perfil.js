/* =====================================================================
   LYGLLYZ — PERFIL DO CLIENTE
     GET  /api/perfil  (Authorization: Bearer <idToken>)
          -> dados do perfil, cartão e histórico de pedidos
     PUT  /api/perfil  { nome, telefone }
          -> atualiza nome/telefone
   ===================================================================== */

const F = require("./_fidelidade");

function perfilPublico(doc, uid) {
  return {
    ...F.publico({ ...doc, uid }),
    foto: doc.foto || "",
    email: doc.email || "",
    telefone: doc.telefone || "",
    criadoEm: doc.criadoEm || "",
  };
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (!F.configured()) {
    return res.status(503).json({ error: "Perfil ainda não configurado na Vercel." });
  }

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const user = await F.usuarioDoToken(token);
  if (!user) return res.status(401).json({ error: "Faça login para ver seu perfil." });

  try {
    if (req.method === "GET") {
      const doc = await F.garantirUsuario(user);
      const pedidos = await F.listarPedidos(user.uid);
      return res.status(200).json({ perfil: perfilPublico(doc, user.uid), pedidos });
    }

    if (req.method === "PUT" || req.method === "POST") {
      const body = typeof req.body === "string" ? safeJson(req.body) : req.body || {};
      const doc = await F.atualizarPerfil(user, {
        nome: body.nome,
        telefone: body.telefone,
      });
      return res.status(200).json({ perfil: perfilPublico(doc, user.uid) });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Método não permitido." });
  } catch (e) {
    return res.status(500).json({ error: e.message || "Falha ao carregar o perfil." });
  }
};

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
