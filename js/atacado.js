/* =====================================================================
   LYGLLYZ ATACADO — catálogo, sacola e pedido de revendedores
   ===================================================================== */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const fmt = (n) => "R$ " + Number(n || 0).toFixed(2).replace(".", ",");
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const unid = (p, qtd) => {
    const un = p.unidade || "un";
    return Number(qtd || 0) === 1 || un.endsWith("s") ? un : un + "s";
  };

  const CFG = typeof ATACADO !== "undefined" && ATACADO ? ATACADO : { configuracoes: {}, categorias: [], produtos: [] };
  const conf = CFG.configuracoes || {};
  const catMap = Object.fromEntries((CFG.categorias || []).map((c) => [c.key, c]));
  const achar = (id) => (CFG.produtos || []).find((p) => p.id === id);

  /* ---------- sacola (localStorage) ---------- */
  const CHAVE = "lyg_atacado_pedido";
  let pedido = [];
  try {
    pedido = JSON.parse(localStorage.getItem(CHAVE)) || [];
    pedido = pedido.filter((i) => achar(i.id) && i.qtd > 0);
  } catch {}
  const salvar = () => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(pedido));
    } catch {}
  };

  const itemDo = (id) => pedido.find((i) => i.id === id);
  const total = () =>
    pedido.reduce((soma, i) => soma + (achar(i.id)?.preco || 0) * i.qtd, 0);

  /* ---------- configurações no topo ---------- */
  function preencherConf() {
    $("chipMin").textContent = fmt(conf.pedidoMinimo || 0);
    $("chipPrazo").textContent = conf.prazoPreparo || "a combinar";
    $("chipEntrega").textContent = conf.entrega || "";
    $("chipPagamento").textContent = conf.pagamento || "";
    const whats = String(conf.whatsapp || "").replace(/\D/g, "") || "5527988712842";
    $("rodapeWhats").href = "https://wa.me/" + whats + "?text=" + encodeURIComponent("Olá! Tenho dúvidas sobre o atacado da Lygllyz.");
  }

  /* ---------- catálogo ---------- */
  function preencherCategorias() {
    const sel = $("filtroCat");
    (CFG.categorias || []).forEach((c) => {
      const o = document.createElement("option");
      o.value = c.key;
      o.textContent = c.nome;
      sel.appendChild(o);
    });
  }

  function visiveis() {
    const termo = ($("busca").value || "").trim().toLowerCase();
    const cat = $("filtroCat").value;
    return (CFG.produtos || []).filter((p) => {
      const okCat = !cat || p.cat === cat;
      const okTermo =
        !termo || (p.nome || "").toLowerCase().includes(termo) || (p.desc || "").toLowerCase().includes(termo);
      return okCat && okTermo;
    });
  }

  function fotoDe(p) {
    return p.img || (Array.isArray(p.imgs) && p.imgs.find((x) => x && String(x).trim())) || "";
  }

  function renderGrade() {
    const lista = visiveis();
    $("contItens").textContent = lista.length;
    $("vazio").hidden = lista.length > 0;
    $("grade").innerHTML = lista
      .map((p) => {
        const naSacola = itemDo(p.id);
        return `<article class="item" data-id="${esc(p.id)}">
          <div class="item-foto">
            ${fotoDe(p) ? `<img src="${esc(fotoDe(p))}" alt="${esc(p.nome)}" loading="lazy" onerror="this.style.visibility='hidden'" />` : ""}
            <span class="item-tag">${esc(catMap[p.cat]?.nome || p.cat || "Atacado")}</span>
          </div>
          <div class="item-corpo">
            <div class="item-nome">${esc(p.nome)}</div>
            ${p.desc ? `<div class="item-desc">${esc(p.desc)}</div>` : ""}
            <div class="item-precos">
              <span class="preco-atacado"><small>atacado</small>${fmt(p.preco)}</span>
              ${p.precoVarejo ? `<span class="preco-varejo">varejo ${fmt(p.precoVarejo)}</span>` : ""}
            </div>
            <span class="item-min">mínimo ${p.min || 1} ${esc(unid(p, p.min || 1))}</span>
            <div class="qtd">
              <button type="button" data-menos="${esc(p.id)}" aria-label="Diminuir">−</button>
              <input type="text" inputmode="numeric" data-qtd="${esc(p.id)}" value="${naSacola ? naSacola.qtd : (p.min || 1)}" aria-label="Quantidade" />
              <button type="button" data-mais="${esc(p.id)}" aria-label="Aumentar">+</button>
              <button type="button" class="btn-add" data-add="${esc(p.id)}">${naSacola ? "Atualizar" : "Adicionar"}</button>
            </div>
            <div class="aviso-min" data-aviso="${esc(p.id)}"></div>
          </div>
        </article>`;
      })
      .join("");
    ligarGrade();
  }

  function ligarGrade() {
    $("grade").querySelectorAll("[data-mais]").forEach((b) =>
      b.addEventListener("click", () => passo(b.dataset.mais, 1))
    );
    $("grade").querySelectorAll("[data-menos]").forEach((b) =>
      b.addEventListener("click", () => passo(b.dataset.menos, -1))
    );
    $("grade").querySelectorAll("[data-add]").forEach((b) =>
      b.addEventListener("click", () => adicionar(b.dataset.add))
    );
    $("grade").querySelectorAll("[data-qtd]").forEach((inp) =>
      inp.addEventListener("change", () => {
        const p = achar(inp.dataset.qtd);
        let v = parseInt(inp.value, 10);
        if (!Number.isFinite(v) || v < 0) v = 0;
        inp.value = v;
        if (p && v > 0 && v < (p.min || 1)) {
          const aviso = $("grade").querySelector(`[data-aviso="${p.id}"]`);
          if (aviso) aviso.textContent = `Abaixo do mínimo (${p.min || 1} ${unid(p, p.min || 1)}) — o preço de atacado pode não valer.`;
        } else if (p) {
          const aviso = $("grade").querySelector(`[data-aviso="${p.id}"]`);
          if (aviso) aviso.textContent = "";
        }
      })
    );
  }

  function passo(id, delta) {
    const inp = $("grade").querySelector(`[data-qtd="${id}"]`);
    if (!inp) return;
    const p = achar(id);
    const min = p?.min || 1;
    let v = parseInt(inp.value, 10);
    if (!Number.isFinite(v)) v = min;
    v += delta;
    if (v < min) v = min;
    inp.value = v;
    const aviso = $("grade").querySelector(`[data-aviso="${id}"]`);
    if (aviso) aviso.textContent = "";
  }

  function adicionar(id) {
    const p = achar(id);
    if (!p) return;
    const inp = $("grade").querySelector(`[data-qtd="${id}"]`);
    let qtd = parseInt(inp?.value, 10);
    const min = p.min || 1;
    if (!Number.isFinite(qtd) || qtd <= 0) qtd = min;
    qtd = Math.max(qtd, min);
    const aviso = $("grade").querySelector(`[data-aviso="${id}"]`);
    if (aviso) aviso.textContent = "";
    const item = itemDo(id);
    if (item) item.qtd = qtd;
    else pedido.push({ id, qtd });
    salvar();
    renderPedido();
    renderGrade();
    abrir();
  }

  function remover(id) {
    pedido = pedido.filter((i) => i.id !== id);
    salvar();
    renderPedido();
    renderGrade();
  }

  function mudarQtdPedido(id, delta) {
    const item = itemDo(id);
    const p = achar(id);
    if (!item || !p) return;
    const min = p.min || 1;
    item.qtd = Math.max(0, item.qtd + delta * min);
    if (item.qtd <= 0) remover(id);
    else {
      salvar();
      renderPedido();
    }
  }

  /* ---------- pedido (gaveta) ---------- */
  function renderPedido() {
    $("contPedido").textContent = pedido.length;
    $("totalPedido").textContent = fmt(total());

    const lista = $("listaPedido");
    if (!pedido.length) {
      lista.innerHTML = `<div class="pedido-vazio"><div class="ic">🛒</div>Seu pedido está vazio.<br>Adicione produtos do catálogo pra começar.</div>`;
    } else {
      lista.innerHTML = pedido
        .map((i) => {
          const p = achar(i.id);
          if (!p) return "";
          return `<div class="pedido-linha">
            ${fotoDe(p) ? `<img src="${esc(fotoDe(p))}" alt="" onerror="this.style.visibility='hidden'" />` : "<img />"}
            <div class="pedido-info">
              <b>${esc(p.nome)}</b>
              <span>${fmt(p.preco)} · mín. ${p.min || 1} ${esc(unid(p, p.min || 1))}</span>
            </div>
            <div class="qtd">
              <button type="button" data-pmenos="${esc(i.id)}" aria-label="Diminuir">−</button>
              <input type="text" inputmode="numeric" data-pqtd="${esc(i.id)}" value="${i.qtd}" />
              <button type="button" data-pmais="${esc(i.id)}" aria-label="Aumentar">+</button>
            </div>
            <div class="pedido-sub">${fmt(p.preco * i.qtd)}</div>
          </div>`;
        })
        .join("");
      lista.querySelectorAll("[data-pmais]").forEach((b) => b.addEventListener("click", () => mudarQtdPedido(b.dataset.pmais, 1)));
      lista.querySelectorAll("[data-pmenos]").forEach((b) => b.addEventListener("click", () => mudarQtdPedido(b.dataset.pmenos, -1)));
      lista.querySelectorAll("[data-pqtd]").forEach((inp) =>
        inp.addEventListener("change", () => {
          const item = itemDo(inp.dataset.pqtd);
          const p = achar(inp.dataset.pqtd);
          if (!item || !p) return;
          let v = parseInt(inp.value, 10);
          if (!Number.isFinite(v) || v <= 0) setTimeout(() => remover(item.id), 0);
          else {
            item.qtd = v;
            salvar();
            // atualiza sem reconstruir a lista (evita erro de blur + innerHTML)
            const linha = inp.closest(".pedido-linha");
            const sub = linha && linha.querySelector(".pedido-sub");
            if (sub) sub.textContent = fmt(p.preco * v);
            atualizarResumo();
          }
        })
      );
    }

    atualizarResumo();
  }

  function atualizarResumo(){
    $("contPedido").textContent = pedido.length;
    $("totalPedido").textContent = fmt(total());

    // validação de pedido mínimo
    const aviso = $("avisoPedido");
    aviso.innerHTML = "";
    const minimo = Number(conf.pedidoMinimo || 0);
    if (pedido.length && minimo > 0 && total() < minimo) {
      aviso.innerHTML = `<div class="pedido-aviso">Faltam <b>${fmt(minimo - total())}</b> pra atingir o pedido mínimo de ${fmt(minimo)}.</div>`;
      $("btnAvancar").disabled = true;
    } else {
      $("btnAvancar").disabled = !pedido.length;
    }
    $("btnLimpar").hidden = !pedido.length;
  }

  /* ---------- navegação por etapas ---------- */
  let etapa = "itens";
  function mostrar(etapaNova) {
    etapa = etapaNova;
    $("etapaItens").hidden = etapa !== "itens";
    $("etapaDados").hidden = etapa !== "dados";
    $("etapaSucesso").hidden = etapa !== "sucesso";
    $("rodapePedido").hidden = etapa === "sucesso";
    $("gavetaTitulo").textContent = etapa === "dados" ? "Dados do pedido" : etapa === "sucesso" ? "Pedido enviado" : "Meu pedido";
    $("gavetaSub").textContent =
      etapa === "dados" ? "Pra loja confirmar seu pedido" : etapa === "sucesso" ? "Guarde seu código" : "Revise os itens antes de enviar";
    $("btnAvancar").textContent = etapa === "dados" ? "Enviar pedido" : "Continuar";
  }

  function abrir() {
    $("gaveta").classList.add("aberta");
    $("veu").classList.add("aberto");
    document.body.style.overflow = "hidden";
  }
  function fechar() {
    $("gaveta").classList.remove("aberta");
    $("veu").classList.remove("aberto");
    document.body.style.overflow = "";
  }

  function montarMensagem(codigo, dados, itens, soma) {
    let msg = "*PEDIDO ATACADO — LYGLLYZ SMOKE CULTURE* 🦎\n";
    msg += "*Código:* " + codigo + "\n\n";
    msg += "*Loja:* " + dados.nomeLoja + "\n";
    if (dados.cnpj) msg += "*CNPJ/CPF:* " + dados.cnpj + "\n";
    if (dados.responsavel) msg += "*Responsável:* " + dados.responsavel + "\n";
    msg += "*Contato:* " + dados.contato + "\n";
    msg += "*Entrega:* " + (dados.entrega === "entrega" ? "Entrega" : "Retirada na loja") + "\n";
    if (dados.endereco) msg += "*Endereço:* " + dados.endereco + "\n";
    msg += "\n*ITENS* 📦\n";
    itens.forEach((i) => {
      msg += "• " + i.qtd + "x " + i.nome + " — " + fmt(i.preco * i.qtd) + "\n";
    });
    msg += "\n*TOTAL:* " + fmt(soma) + "\n";
    if (dados.observacao) msg += "\n*Obs:* " + dados.observacao + "\n";
    msg += "\n_Enviado pelo site de atacado Lygllyz_";
    return msg;
  }

  /* ---------- envio do pedido ---------- */
  async function enviar() {
    const dados = {
      nomeLoja: $("fLoja").value.trim(),
      cnpj: $("fDoc").value.trim(),
      responsavel: $("fResp").value.trim(),
      contato: $("fContato").value.trim(),
      entrega: $("fEntrega").value,
      endereco: $("fEndereco").value.trim(),
      observacao: $("fObs").value.trim(),
    };
    if (!dados.nomeLoja) {
      alert("Informe o nome da loja.");
      $("fLoja").focus();
      return;
    }
    if (!dados.responsavel) {
      alert("Informe o nome do responsável pelo pedido.");
      $("fResp").focus();
      return;
    }
    if (!dados.contato) {
      alert("Informe um WhatsApp ou e-mail pra loja confirmar o pedido.");
      $("fContato").focus();
      return;
    }
    if (dados.entrega === "entrega" && !dados.endereco) {
      alert("Informe o endereço de entrega.");
      $("fEndereco").focus();
      return;
    }

    const btn = $("btnAvancar");
    btn.disabled = true;
    btn.textContent = "Enviando…";
    const itens = pedido.map((i) => {
      const p = achar(i.id);
      return { id: i.id, nome: p.nome, preco: p.preco, qtd: i.qtd };
    });
    try {
      const r = await fetch("/api/atacado", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...dados, itens }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Tente de novo em instantes.");

      const soma = total();
      const codigo = d.codigo || "AT-0000";
      $("codigoPedido").textContent = codigo;
      const whats = String(conf.whatsapp || "").replace(/\D/g, "") || "5527988712842";
      $("linkWhats").innerHTML =
        `<a class="btn-largo btn-verde" href="https://wa.me/${whats}?text=${encodeURIComponent(montarMensagem(codigo, dados, itens, soma))}" target="_blank" rel="noopener">Mandar pedido no WhatsApp 💬</a>` +
        `<button class="btn-largo btn-fantasma" type="button" id="btnNovo">Fazer novo pedido</button>`;
      $("btnNovo").addEventListener("click", () => {
        pedido = [];
        salvar();
        renderPedido();
        renderGrade();
        $("fLoja").value = ""; $("fDoc").value = ""; $("fResp").value = ""; $("fContato").value = "";
        $("fEntrega").value = "retirada"; $("fEndereco").value = ""; $("fObs").value = "";
        $("campoEndereco").hidden = true;
        mostrar("itens");
      });
      mostrar("sucesso");
    } catch (e) {
      alert("Não foi possível enviar: " + e.message);
    } finally {
      btn.disabled = false;
      btn.textContent = etapa === "dados" ? "Enviar pedido" : "Continuar";
    }
  }

  /* ---------- eventos ---------- */
  $("busca").addEventListener("input", renderGrade);
  $("filtroCat").addEventListener("change", renderGrade);
  $("btnAbrirPedido").addEventListener("click", () => { mostrar(pedido.length || etapa === "dados" ? etapa : "itens"); abrir(); });
  $("btnFechar").addEventListener("click", fechar);
  $("veu").addEventListener("click", fechar);
  $("btnLimpar").addEventListener("click", () => {
    if (!confirm("Limpar todo o pedido?")) return;
    pedido = [];
    salvar();
    renderPedido();
    renderGrade();
  });
  $("fEntrega").addEventListener("change", () => {
    $("campoEndereco").hidden = $("fEntrega").value !== "entrega";
  });
  $("btnAvancar").addEventListener("click", () => {
    if (etapa === "itens") mostrar("dados");
    else if (etapa === "dados") enviar();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") fechar();
  });

  /* ---------- init ---------- */
  preencherConf();
  preencherCategorias();
  renderGrade();
  renderPedido();
  mostrar("itens");
})();
