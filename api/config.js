/* =====================================================================
   LYGLLYZ — CONFIG PÚBLICO DO SITE
     GET /api/config  ->  { theme: "dark" | "light" | "auto", clientId }
   Usado pelo site para o botão de tema e pelo checkout para identificar
   o cliente (anexa o ID no link do WhatsApp). Pode ser cacheado.
   ===================================================================== */

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(200).json({
    theme: process.env.SITE_THEME || "dark",
    clientId: process.env.CLIENT_ID || "",
  });
};
