/* =====================================================================
   LYGLLYZ — UTILITÁRIOS GITHUB (funções serverless da Vercel)
   O token fica na env GITHUB_TOKEN da Vercel e NUNCA chega ao navegador.
   Variáveis esperadas:
     GITHUB_TOKEN   fine-grained PAT com "Contents: read and write" no repo
     GITHUB_OWNER   (opcional) padrão: gbdd2d-creator
     GITHUB_REPO    (opcional) padrão: lygllyz-site
     GITHUB_BRANCH  (opcional) padrão: main
   ===================================================================== */

const API = "https://api.github.com";
const OWNER = process.env.GITHUB_OWNER || "gbdd2d-creator";
const REPO = process.env.GITHUB_REPO || "lygllyz-site";
const BRANCH = process.env.GITHUB_BRANCH || "main";

function hasToken() {
  return Boolean(process.env.GITHUB_TOKEN);
}

async function gh(path, opts = {}) {
  const res = await fetch(`${API}/repos/${OWNER}/${REPO}${path}`, {
    ...opts,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + process.env.GITHUB_TOKEN,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "lygllyz-admin",
      ...(opts.headers || {}),
    },
  });
  if (res.status === 404) {
    const err = new Error("Arquivo não encontrado no GitHub.");
    err.status = 404;
    throw err;
  }
  if (res.status === 401 || res.status === 403) {
    const err = new Error("Token do GitHub inválido ou sem permissão (Contents: read/write).");
    err.status = 401;
    throw err;
  }
  if (!res.ok) {
    const text = (await res.text()).slice(0, 200);
    const err = new Error("Erro GitHub (" + res.status + "): " + text);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

async function readConfig(arquivo = "js/config.js") {
  const data = await gh("/contents/" + arquivo + "?ref=" + encodeURIComponent(BRANCH));
  const src = Buffer.from(data.content, "base64").toString("utf8");
  return { src, sha: data.sha };
}

async function writeConfig(js, sha, message, arquivo = "js/config.js") {
  return gh("/contents/" + arquivo, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: message || "Atualização via painel admin",
      content: Buffer.from(js, "utf8").toString("base64"),
      branch: BRANCH,
      ...(sha ? { sha } : {}),
    }),
  });
}

async function putFile(path, base64, message) {
  let sha = null;
  try {
    const cur = await gh("/contents/" + path + "?ref=" + encodeURIComponent(BRANCH));
    sha = cur.sha;
  } catch (e) {
    if (e.status !== 404) throw e;
  }
  return gh("/contents/" + path, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      content: base64,
      branch: BRANCH,
      ...(sha ? { sha } : {}),
    }),
  });
}

module.exports = { hasToken, OWNER, REPO, BRANCH, gh, readConfig, writeConfig, putFile };
