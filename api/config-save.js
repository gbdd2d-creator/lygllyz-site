/* =====================================================================
   LYGLLYZ — SALVAR CONFIG.JS NO GITHUB (somente admin logado)
     GET  /api/config-save  -> { src }  (conteúdo atual do js/config.js)
     PUT  /api/config-save  { js }      (salva + commit -> Vercel publica)
   ===================================================================== */

const { requireAuth } = require("./_auth");
const { hasToken, readConfig, writeConfig } = require("./_github");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (requireAuth(req, res)) return;

  if (!hasToken()) {
    return res.status(503).json({
      error: "GITHUB_TOKEN não configurado na Vercel. Adicione a variável de ambiente (Contents: read/write no repositório) e faça um novo deploy.",
    });
  }

  try {
    if (req.method === "GET") {
      const { src, sha } = await readConfig();
      return res.status(200).json({ src, sha });
    }

    if (req.method === "PUT" || req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const js = String(body.js || "");
      if (!/const\s+CONFIG\s*=/.test(js) || js.length < 50) {
        return res.status(400).json({ error: "Conteúdo de config.js inválido." });
      }
      const cur = await readConfig();
      if (cur.sha !== body.sha) {
        return res.status(409).json({
          error: "O config.js foi alterado em outro lugar. Recarregue os produtos antes de salvar.",
        });
      }
      const stamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
      await writeConfig(js, cur.sha, "Atualização de produtos via painel admin (" + stamp + ")");
      return res.status(200).json({ ok: true });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Método não permitido." });
  } catch (e) {
    return res.status(500).json({ error: e.message || "Falha ao falar com o GitHub." });
  }
};
