/* =====================================================================
   LYGLLYZ — servidor local para testar o site (sem dependências)
   Uso: node server.js     (ou npm run serve)
   Abre em http://localhost:3000
   ===================================================================== */

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function resolveFile(urlPath) {
  let rel = decodeURIComponent(urlPath.split("?")[0].split("#")[0]);
  if (rel === "/" || rel === "") rel = "/index.html";

  let file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT)) return null; // evita sair da pasta do site

  if (fs.existsSync(file) && fs.statSync(file).isFile()) return file;

  // URLs limpas: /fidelidade -> fidelidade.html
  if (!path.extname(file) && fs.existsSync(file + ".html")) return file + ".html";

  // pasta com index.html
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    const idx = path.join(file, "index.html");
    if (fs.existsSync(idx)) return idx;
  }

  // 404 personalizado
  const notFound = path.join(ROOT, "404.html");
  return fs.existsSync(notFound) ? notFound : null;
}

const server = http.createServer((req, res) => {
  const file = resolveFile(req.url || "/");
  if (!file) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("404 - arquivo não encontrado");
  }

  const ext = path.extname(file).toLowerCase();
  const isNotFoundPage = path.basename(file) === "404.html";

  // durante o desenvolvimento, nada fica em cache
  res.writeHead(isNotFoundPage ? 404 : 200, {
    "Content-Type": TYPES[ext] || "application/octet-stream",
    "Cache-Control": "no-store",
  });

  fs.createReadStream(file)
    .on("error", () => {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("500 - erro ao ler o arquivo");
    })
    .pipe(res);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`\n  Porta ${PORT} já está em uso.`);
    console.error(`  Feche o outro servidor ou rode: set PORT=3001 && node server.js\n`);
  } else {
    console.error(err);
  }
  process.exit(1);
});

// sem host = aceita localhost (IPv6) e 127.0.0.1 (IPv4)
server.listen(PORT, () => {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === "IPv4" && !net.internal) ips.push(net.address);
    }
  }
  console.log("\n  LYGLLYZ — site local");
  console.log(`  http://localhost:${PORT}`);
  console.log(`  http://127.0.0.1:${PORT}`);
  for (const ip of ips) console.log(`  http://${ip}:${PORT}  (rede local)`);
  console.log("\n  Ctrl+C para parar.\n");
});
