/* =====================================================================
   LYGLLYZ — UPLOAD DE IMAGEM DO PAINEL ADMIN (somente admin logado)
     POST /api/upload  { name, data }
       name: nome do arquivo com extensão (ex.: seda-o2.jpg)
       data: data URL (base64) da imagem
     Salva o original em img/<nome> e a miniatura em img/th/<nome>.
     Aceita imagens até ~4,5 MB (limite de payload da Vercel).
   ===================================================================== */

const { requireAuth } = require("./_auth");
const { hasToken, putFile } = require("./_github");

const MAX_BYTES = 4.5 * 1024 * 1024;
const OK_EXT = [".jpg", ".jpeg", ".png", ".webp"];

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (requireAuth(req, res)) return;
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }
  if (!hasToken()) {
    return res.status(503).json({ error: "GITHUB_TOKEN não configurado na Vercel." });
  }

  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  } catch {
    return res.status(400).json({ error: "Pedido inválido." });
  }

  const data = String(body.data || "");
  const m = data.match(/^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i);
  if (!m) return res.status(400).json({ error: "Imagem inválida." });
  if (Buffer.byteLength(m[2], "base64") > MAX_BYTES) {
    return res.status(413).json({ error: "Imagem muito grande (máx 4MB)." });
  }

  const base = String(body.name || "foto")
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "foto";
  const ext = (String(body.name || "").match(/\.[a-z0-9]+$/i) || [".jpg"])[0].toLowerCase();
  const nomeArquivo = base + (OK_EXT.includes(ext) ? ext : ".jpg");

  const thumbs = Array.isArray(body.thumbs) ? body.thumbs : [];
  const main = thumbs.find((t) => t && t.w >= 800) || thumbs[thumbs.length - 1] || null;

  try {
    // original (ou a maior versão otimizada, se nenhuma couber no limite)
    if (main && main.data && main.data.startsWith("data:image/")) {
      await putFile("img/" + nomeArquivo, main.data.split(",")[1], "Upload de imagem via painel admin: " + nomeArquivo);
    } else {
      await putFile("img/" + nomeArquivo, m[2], "Upload de imagem via painel admin: " + nomeArquivo);
    }

    // miniaturas (360px e 640px) — reduzem muito o peso da grade
    for (const t of thumbs) {
      if (!t || !t.w || !t.data) continue;
      const folder = Number(t.w) <= 360 ? "img/th/" : "img/md/";
      await putFile(folder + nomeArquivo, t.data.split(",")[1], "Upload de miniatura via painel admin: " + nomeArquivo);
    }

    return res.status(200).json({ ok: true, path: "img/" + nomeArquivo });
  } catch (e) {
    return res.status(500).json({ error: e.message || "Falha ao enviar a imagem." });
  }
};
