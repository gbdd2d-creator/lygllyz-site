/* =====================================================================
   LYGLLYZ — API DO PAINEL ADMIN
     POST /api/admin  { action: "login", password }      -> cria a sessão
     POST /api/admin  { action: "logout" }               -> encerra a sessão
     GET  /api/admin                                      -> status
   ===================================================================== */

const { login, logout, isAuthed } = require("./_auth");
const { hasToken, OWNER, REPO } = require("./_github");
const F = require("./_fidelidade");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    return res.status(200).json({
      authed: isAuthed(req),
      tokenConfigured: hasToken(),
      owner: OWNER,
      repo: REPO,
      fidelidadeAtiva: F.configured(),
    });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Método não permitido." });
  }

  const body = typeof req.body === "string" ? safeJson(req.body) : req.body || {};
  if (body.action === "login") return login(req, res);
  if (body.action === "logout") return logout(res);

  return res.status(400).json({ error: "Ação inválida." });
};

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
