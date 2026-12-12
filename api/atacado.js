/* =====================================================================
   LYGLLYZ — ATACADO: PEDIDOS DE REVENDEDORES
     POST /api/atacado   { ...dados do pedido... }            (público)
     GET  /api/atacado?busca=&status=                          (admin)
     POST /api/atacado   { acao:"status"|"excluir", id, ... }   (admin)
   Pedidos ficam na coleção "pedidosAtacado" do Firestore.
   ===================================================================== */

const { requireAuth } = require("./_auth");
const { db, iso, configured } = require("./_fidelidade");

const STATUS = ["novo", "em_separacao", "entregue", "cancelado"];
const NOME_STATUS = {
  novo: "Novo",
  em_separacao: "Em separação",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}

function limpar(v, max) {
  return String(v == null ? "" : v).replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max);
}

function codigoPedido() {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += letras[Math.floor(Math.random() * letras.length)];
  return "AT-" + s;
}

function publico(p) {
  return {
    id: p.id,
    codigo: p.codigo || "",
    nomeLoja: p.nomeLoja || "",
    cnpj: p.cnpj || "",
    responsavel: p.responsavel || "",
    contato: p.contato || "",
    endereco: p.endereco || "",
    entrega: p.entrega === "entrega" ? "entrega" : "retirada",
    observacao: p.observacao || "",
    itens: Array.isArray(p.itens) ? p.itens : [],
    total: Number(p.total || 0),
    status: p.status || "novo",
    statusNome: NOME_STATUS[p.status] || NOME_STATUS.novo,
    criadoEm: p.criadoEm || "",
  };
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  /* ---------- LISTAR (admin) ---------- */
  if (req.method === "GET") {
    if (requireAuth(req, res)) return;
    if (!configured()) return res.status(503).json({ error: "Firebase não configurado." });
    try {
      const snap = await db().collection("pedidosAtacado").orderBy("criadoEm", "desc").limit(200).get();
      let lista = snap.docs.map((d) => publico({ id: d.id, ...d.data() }));
      const busca = limpar(req.query.busca, 80).toLowerCase();
      const status = limpar(req.query.status, 20);
      if (status && STATUS.includes(status)) lista = lista.filter((s) => s.status === status);
      if (busca) {
        lista = lista.filter((s) =>
          (s.codigo + " " + s.nomeLoja + " " + s.responsavel + " " + s.contato).toLowerCase().includes(busca)
        );
      }
      const resumo = snap.docs.reduce(
        (acc, d) => {
          const s = d.data();
          acc[s.status || "novo"] = (acc[s.status || "novo"] || 0) + 1;
          if ((s.status || "novo") === "novo") acc.valorNovos += Number(s.total || 0);
          acc.valorTotal += Number(s.total || 0);
          return acc;
        },
        { valorNovos: 0, valorTotal: 0 }
      );
      return res.status(200).json({ pedidos: lista, resumo });
    } catch (e) {
      return res.status(500).json({ error: e.message || "Falha ao carregar pedidos." });
    }
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Método não permitido." });
  }

  const body = typeof req.body === "string" ? safeJson(req.body) : req.body || {};

  /* ---------- AÇÕES DO ADMIN ---------- */
  if (body.acao) {
    if (requireAuth(req, res)) return;
    const id = limpar(body.id, 60);
    if (!id) return res.status(400).json({ error: "Pedido não informado." });
    try {
      const ref = db().collection("pedidosAtacado").doc(id);
      if (body.acao === "status") {
        const status = limpar(body.status, 20);
        if (!STATUS.includes(status)) return res.status(400).json({ error: "Status inválido." });
        await ref.update({ status, atualizadoEm: iso() });
        return res.status(200).json({ ok: true, status, statusNome: NOME_STATUS[status] });
      }
      if (body.acao === "excluir") {
        await ref.delete();
        return res.status(200).json({ ok: true });
      }
      return res.status(400).json({ error: "Ação inválida." });
    } catch (e) {
      return res.status(500).json({ error: e.message || "Falha na operação." });
    }
  }

  /* ---------- CRIAR PEDIDO (público) ---------- */
  if (!configured()) return res.status(503).json({ error: "Pedidos do atacado indisponíveis no momento." });

  const nomeLoja = limpar(body.nomeLoja, 120);
  const responsavel = limpar(body.responsavel, 120);
  const contato = limpar(body.contato, 120);
  const cnpj = limpar(body.cnpj, 30);
  const endereco = limpar(body.endereco, 200);
  const entrega = body.entrega === "entrega" ? "entrega" : "retirada";
  const observacao = limpar(body.observacao, 500);

  if (!nomeLoja) return res.status(400).json({ error: "Informe o nome da loja." });
  if (!contato) return res.status(400).json({ error: "Informe um WhatsApp ou e-mail para a loja confirmar o pedido." });

  const itensBrutos = Array.isArray(body.itens) ? body.itens : [];
  const itens = itensBrutos
    .map((i) => ({
      id: limpar(i.id, 60),
      nome: limpar(i.nome, 120),
      preco: Math.max(0, Number(i.preco) || 0),
      qtd: Math.max(0, Math.floor(Number(i.qtd) || 0)),
    }))
    .filter((i) => i.nome && i.qtd > 0);

  if (!itens.length) return res.status(400).json({ error: "O pedido precisa de pelo menos um item." });

  const total = itens.reduce((soma, i) => soma + i.preco * i.qtd, 0);
  const codigo = codigoPedido();

  try {
    const doc = {
      codigo,
      nomeLoja,
      cnpj,
      responsavel,
      contato,
      endereco,
      entrega,
      observacao,
      itens,
      total: Math.round(total * 100) / 100,
      status: "novo",
      criadoEm: iso(),
      atualizadoEm: iso(),
    };
    const ref = await db().collection("pedidosAtacado").add(doc);
    return res.status(200).json({ ok: true, id: ref.id, codigo, total: doc.total });
  } catch (e) {
    return res.status(500).json({ error: e.message || "Falha ao salvar o pedido." });
  }
};
