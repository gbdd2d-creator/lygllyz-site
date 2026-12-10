/* =====================================================================
   LYGLLYZ — FIDELIDADE (site)
     GET   /api/fidelidade   (Authorization: Bearer <idToken do Firebase>)
           -> estado do cartão de fidelidade do cliente logado
     POST  /api/fidelidade   { usarDesconto, resumo }
           -> registra o pedido feito no site e devolve o estado atualizado
   ===================================================================== */

const F = require("./_fidelidade");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (!F.configured()) {
    return res.status(503).json({
      error: "Fidelidade ainda não configurada na Vercel (variáveis FIREBASE_*).",
      fidelidade: false,
    });
  }

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const user = await F.usuarioDoToken(token);
  if (!user) return res.status(401).json({ error: "Faça login para ver seu cartão." });

  try {
    if (req.method === "GET") {
      const doc = await F.garantirUsuario(user);
      return res.status(200).json({ fidelidade: true, ...F.publico(doc) });
    }

    if (req.method === "POST") {
      const body = typeof req.body === "string" ? safeJson(req.body) : req.body || {};
      const r = await F.registrarPedido(user, {
        usarDesconto: Boolean(body.usarDesconto),
        resumo: body.resumo,
        valor: body.valor,
        itens: body.itens,
        entrega: body.entrega,
        pagamento: body.pagamento,
        origem: "site",
      });
      return res.status(200).json({ fidelidade: true, ...r.estado, codigo: r.codigo, numeroPedido: r.numeroPedido, descontoAplicado: r.descontoAplicado });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Método não permitido." });
  } catch (e) {
    return res.status(500).json({ error: e.message || "Falha ao ler o cartão de fidelidade." });
  }
};

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
