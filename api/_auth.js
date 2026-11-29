/* =====================================================================
   LYGLLYZ — AUTENTICAÇÃO DO PAINEL ADMIN (serverless na Vercel)
   Senha real: env ADMIN_PASSWORD (a senha digitada nunca é salva no site).
   Sessão: cookie httpOnly assinado com HMAC usando ADMIN_PASSWORD como chave.
   ID do cliente: env CLIENT_ID (opcional) usado no link do WhatsApp do pedido.
   ===================================================================== */

const crypto = require("crypto");

const COOKIE = "lyg_admin";
const MAX_AGE = 60 * 60 * 8; // 8 horas

function secret() {
  return process.env.ADMIN_PASSWORD || "";
}

function sign(exp) {
  return crypto.createHmac("sha256", secret()).update("v1:" + exp).digest("base64url");
}

function makeToken() {
  const exp = Date.now() + MAX_AGE * 1000;
  return exp + "." + sign(exp);
}

function verifyToken(token) {
  if (!token || !secret()) return false;
  const [exp, sig] = String(token).split(".");
  if (!exp || !sig) return false;
  const expected = sign(exp);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  return Number(exp) > Date.now();
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || "";
  raw.split(";").forEach((part) => {
    const i = part.indexOf("=");
    if (i < 0) return;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function isAuthed(req) {
  return verifyToken(req.cookies?.[COOKIE] || parseCookies(req)[COOKIE]);
}

function setCookie(res, value, maxAge) {
  const parts = [
    `${COOKIE}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  res.setHeader("Set-Cookie", parts.join("; "));
}

/** Confere a senha com tempo constante. Responde 503 se ADMIN_PASSWORD não estiver configurada. */
async function login(req, res) {
  if (!secret()) {
    res.status(503).json({
      error: "ADMIN_PASSWORD não configurada na Vercel. Adicione a variável de ambiente e faça um novo deploy.",
    });
    return;
  }
  const body = typeof req.body === "string" ? safeJson(req.body) : req.body || {};
  const pass = String(body.password || "");
  const a = Buffer.from(pass);
  const b = Buffer.from(secret());
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  // atraso pequeno para dificultar força bruta
  await new Promise((r) => setTimeout(r, 350));
  if (!ok) {
    res.status(401).json({ error: "Senha incorreta." });
    return;
  }
  setCookie(res, makeToken(), MAX_AGE);
  res.status(200).json({ ok: true });
}

function logout(res) {
  setCookie(res, "", 0);
  res.status(200).json({ ok: true });
}

/** Guarda para as rotas de escrita. Retorna true se a requisição foi bloqueada. */
function requireAuth(req, res) {
  if (isAuthed(req)) return false;
  res.status(401).json({ error: "Sessão expirada. Faça login novamente." });
  return true;
}

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}

module.exports = { login, logout, requireAuth, isAuthed, COOKIE };
