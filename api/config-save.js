/* =====================================================================
   LYGLLYZ — SALVAR CONFIGURAÇÕES NO GITHUB (somente admin logado)
     GET  /api/config-save?alvo=produtos|atacado  -> { src, sha }
     PUT  /api/config-save  { js, sha, alvo }     (salva + commit -> Vercel publica)
   alvo=produtos (padrão) -> js/config.js      (catálogo da tabacaria)
   alvo=atacado           -> js/atacado-config.js (catálogo do atacado)
   ===================================================================== */

const { requireAuth } = require("./_auth");
const { hasToken, readConfig, writeConfig } = require("./_github");

const ALVOS = {
  produtos: { arquivo: "js/config.js", marcador: /const\s+CONFIG\s*=/, nome: "catálogo da tabacaria" },
  atacado: { arquivo: "js/atacado-config.js", marcador: /const\s+ATACADO\s*=/, nome: "catálogo do atacado" },
};

function alvoDe(req) {
  const bruto = String((req.query && req.query.alvo) || (req.body && req.body.alvo) || "");
  return ALVOS[bruto] ? bruto : "produtos";
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (requireAuth(req, res)) return;

  if (!hasToken()) {
    return res.status(503).json({
      error: "GITHUB_TOKEN não configurado na Vercel. Adicione a variável de ambiente (Contents: read/write no repositório) e faça um novo deploy.",
    });
  }

  const alvo = alvoDe(req);
  const cfg = ALVOS[alvo];

  try {
    if (req.method === "GET") {
      const { src, sha } = await readConfig(cfg.arquivo);
      return res.status(200).json({ src, sha, alvo });
    }

    if (req.method === "PUT" || req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const js = String(body.js || "");
      if (!cfg.marcador.test(js) || js.length < 50) {
        return res.status(400).json({ error: `Conteúdo inválido para o ${cfg.nome}.` });
      }
      const cur = await readConfig(cfg.arquivo);
      if (cur.sha !== body.sha) {
        return res.status(409).json({
          error: `O ${cfg.nome} foi alterado em outro lugar. Recarregue antes de salvar.`,
        });
      }
      const stamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
      await writeConfig(js, cur.sha, `Atualização do ${cfg.nome} via painel admin (${stamp})`, cfg.arquivo);
      return res.status(200).json({ ok: true, alvo });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Método não permitido." });
  } catch (e) {
    return res.status(500).json({ error: e.message || "Falha ao falar com o GitHub." });
  }
};
