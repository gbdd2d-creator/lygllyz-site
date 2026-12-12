/* =====================================================================
   LYGLLYZ TABACARIA — LÓGICA
   (abas Produtos/A Loja, categorias, busca, carrinho, WhatsApp,
    placeholders de imagem gerados em SVG)
   Edite os dados em config.js.
   ===================================================================== */

(function () {
  "use strict";

  const fmt = (n) => "R$ " + n.toFixed(2).replace(".", ",");
  const catMap = Object.fromEntries(CONFIG.categorias.map((c) => [c.key, c]));
  const findProduct = (id) => CONFIG.produtos.find((p) => p.id === id);
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // compara sem acentos/maiúsculas ("macarico" acha "Maçarico")
  const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  // campo do celular no checkout (melhora o contato e a ligação com o cartão)
  if (!document.getElementById("f-telefone")) {
    const nomeInput = document.getElementById("f-nome");
    if (nomeInput && nomeInput.parentElement) {
      const lab = document.createElement("label");
      lab.className = "field";
      lab.innerHTML =
        '<span>Celular / WhatsApp *</span><input id="f-telefone" type="tel" name="telefone" inputmode="tel" autocomplete="tel" placeholder="(27) 99999-9999" required />';
      nomeInput.parentElement.after(lab);
    }
  }

  // aplica destaques e promoções definidos no config.js aos produtos
  (CONFIG.destaques || []).forEach((id) => {
    const p = findProduct(id);
    if (p) p.destaque = true;
  });
  Object.entries(CONFIG.promocoes || {}).forEach(([id, de]) => {
    const p = findProduct(id);
    if (p && de > p.preco) p.precoDe = de;
  });

  /* ---------- PLACEHOLDER DE IMAGEM (SVG, sem internet) ---------- */
  function placeholder(p) {
    const cat = (catMap[p.cat]?.nome || "").toUpperCase();
    // quebra o nome em até 2 linhas
    const words = p.nome.split(" ");
    let l1 = "", l2 = "";
    words.forEach((w) => {
      if ((l1 + " " + w).trim().length <= 16 && !l2) l1 = (l1 + " " + w).trim();
      else l2 = (l2 + " " + w).trim();
    });
    const nameLines = [l1, l2].filter(Boolean);
    const nameSvg = nameLines
      .map(
        (line, i) =>
          `<text x='300' y='${265 + i * 38}' font-family='Arial,sans-serif' font-size='28' font-weight='700' text-anchor='middle' fill='#eaf5e6'>${esc(line)}</text>`
      )
      .join("");

    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='600' height='450'>
      <defs>
        <linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
          <stop offset='0' stop-color='#162012'/>
          <stop offset='1' stop-color='#1c1030'/>
        </linearGradient>
        <radialGradient id='r' cx='0.5' cy='0.36' r='0.6'>
          <stop offset='0' stop-color='#46d62c' stop-opacity='0.34'/>
          <stop offset='1' stop-color='#46d62c' stop-opacity='0'/>
        </radialGradient>
      </defs>
      <rect width='600' height='450' fill='url(#g)'/>
      <rect width='600' height='450' fill='url(#r)'/>
      <g transform='translate(300 150)' fill='none' stroke='#46d62c' stroke-width='6' stroke-linecap='round' stroke-linejoin='round' opacity='0.9'>
        <path d='M-46 6 q-10 -34 22 -40 q22 -4 30 14 q26 -2 40 16 q14 18 4 38 q-12 22 -40 18 q-30 -2 -40 -22'/>
        <circle cx='10' cy='-12' r='8' fill='#9b30ff' stroke='none'/>
        <path d='M28 36 q22 14 14 36'/>
        <path d='M-46 6 q-22 6 -26 26' />
      </g>
      <text x='300' y='225' font-family='Arial,sans-serif' font-size='18' letter-spacing='5' text-anchor='middle' fill='#7bed5a'>${esc(cat)}</text>
      ${nameSvg}
      <text x='300' y='415' font-family='Arial,sans-serif' font-size='15' letter-spacing='3' text-anchor='middle' fill='#9b30ff'>FOTO EM BREVE</text>
    </svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  const imgFor = (p) => (p.img && p.img.trim())
    ? p.img
    : ((Array.isArray(p.imgs) && p.imgs.find((x) => x && String(x).trim())) || placeholder(p));
  // versão miniatura (~360px, pasta img/th/) — muito mais leve de decodificar na grade/ícones
  const thumbURL = (src) => {
    if (!src || src.startsWith("data:")) return src;
    const i = src.lastIndexOf("/");
    return i < 0 ? "img/th/" + src : src.slice(0, i) + "/th/" + src.slice(i + 1);
  };
  const thumbFor = (p) => thumbURL(imgFor(p));
  // versão média (~640px, pasta img/md/) — usada no pop-up e nas miniaturas da galeria
  const midURL = (src) => {
    if (!src || src.startsWith("data:")) return src;
    const i = src.lastIndexOf("/");
    const dir = i < 0 ? "img/" : src.slice(0, i + 1);
    const file = i < 0 ? src : src.slice(i + 1);
    return dir + "md/" + file.replace(/\.[a-z0-9]+$/i, ".jpg");
  };
  // srcset: telas de alta densidade (celulares) usam a foto original (750px)
  const srcsetFor = (src) => {
    if (!src || src.startsWith("data:")) return "";
    return `${thumbURL(src)} 360w, ${midURL(src)} 480w, ${src} 750w`;
  };

  // se a miniatura (img/th/) não existe, cai para a imagem original (img/)
  window.imgFallback = (el, forcarOriginal) => {
    if (!el || el.dataset.fb) return;
    el.dataset.fb = "1";
    el.removeAttribute("srcset");
    if (forcarOriginal && el.dataset.src) {
      el.onerror = null;
      el.src = el.dataset.src;
      return;
    }
    const src = el.getAttribute("src");
    if (!src) return;
    if (src.indexOf("/th/") !== -1) el.setAttribute("src", src.replace("/th/", "/"));
    else if (src.indexOf("/md/") !== -1 && el.dataset.src) el.setAttribute("src", el.dataset.src);
  };

  /* ---------- ESTADO ---------- */
  let activeCat = "todos";
  let search = "";
  let cart = loadCart();

  const $ = (id) => document.getElementById(id);
  const $tabs = $("tabs"),
    $grid = $("grid"),
    $empty = $("emptyMsg"),
    $search = $("search"),
    $cart = $("cart"),
    $cartItems = $("cartItems"),
    $cartEmpty = $("cartEmpty"),
    $cartTotal = $("cartTotal"),
    $cartCount = $("cartCount"),
    $cartOverlay = $("cartOverlay"),
    $checkout = $("checkout");

  /* ---------- TROCA DE VIEW (Produtos / A Loja) ---------- */
  let currentView = "inicio";
  function showView(view, opts) {
    // Atacado agora é página própria (atacado.html)
    if (view === "atacado") {
      window.location.href = "atacado.html";
      return;
    }
    const v = ["inicio", "produtos", "loja", "sugestoes"].includes(view) ? view : "inicio";
    currentView = v;
    document.querySelectorAll(".view").forEach((s) =>
      s.classList.toggle("is-active", s.dataset.view === v)
    );
    document.querySelectorAll(".nav-tab:not(.nav-fid)").forEach((b) =>
      b.classList.toggle("is-active", b.dataset.view === v)
    );
    if (!(opts && opts.noScroll)) window.scrollTo({ top: 0, behavior: "smooth" });
    if (v === "produtos") renderGrid();
    // a URL vira compartilhável (#produtos / #loja) e o botão voltar funciona
    if (!(opts && opts.noHash) && location.hash !== "#" + v) {
      history.replaceState(null, "", "#" + v);
    }
  }
  // abre a tela conforme a URL (link compartilhado, botão voltar, WhatsApp)
  function abrirPelaURL() {
    const h = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (h.startsWith("produto/")) {
      showView("produtos", { noScroll: true });
      openProduct(h.slice(8));
    } else if (h === "atacado") {
      window.location.href = "atacado.html";
    } else if (h === "produtos" || h === "loja" || h === "inicio" || h === "sugestoes") {
      showView(h, { noScroll: true });
    }
  }
  window.addEventListener("hashchange", abrirPelaURL);
  // só os controles (nav, botões, links) trocam de view — NãO as <section class="view">
  document.querySelectorAll("[data-view]:not(.view)").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      showView(el.dataset.view);
    })
  );

  /* ---------- ABAS DE CATEGORIA ---------- */
  function renderTabs() {
    const tabs = [{ key: "todos", nome: "Tudo" }, ...CONFIG.categorias];
    $tabs.innerHTML = tabs
      .map(
        (c) =>
          `<button class="tab${c.key === activeCat ? " is-active" : ""}" data-cat="${c.key}">${esc(c.nome)}</button>`
      )
      .join("");
    $tabs.querySelectorAll(".tab").forEach((btn) =>
      btn.addEventListener("click", () => {
        activeCat = btn.dataset.cat;
        renderTabs();
        renderGrid();
      })
    );
  }

  /* ---------- CARD DE PRODUTO (reutilizável) ---------- */
  function cardHTML(p, i) {
    const cat = catMap[p.cat] || { nome: p.cat };
    const novo = isNovidade(p);
    const off =
      p.precoDe && p.precoDe > p.preco
        ? Math.round((1 - p.preco / p.precoDe) * 100)
        : 0;
    const flag = off
      ? `<span class="card-badge-off">-${off}%</span>`
      : novo
      ? `<span class="card-flag">Novidade</span>`
      : "";
    return `
      <article class="card" data-open="${p.id}" style="--d:${(i % 6) * 0.02}s">
        <div class="card-media" title="Ver detalhes">
          <img class="card-media-bg" src="${thumbFor(p)}" alt="" aria-hidden="true" loading="lazy" decoding="async" onerror="imgFallback(this)">
          <span class="card-cat">${esc(cat.nome)}</span>
          ${flag}
          <img class="card-media-fg" src="${midURL(imgFor(p))}" data-src="${imgFor(p)}" srcset="${srcsetFor(imgFor(p))}" sizes="(max-width: 640px) 92vw, 320px" alt="${esc(p.nome)}" loading="lazy" decoding="async" onerror="imgFallback(this, true)">
        </div>
        <div class="card-body">
          <h3 class="card-name">${esc(p.nome)}</h3>
          <p class="card-desc">${esc(p.desc || "")}</p>
          <div class="card-foot">
            <span class="card-prices">
              ${off ? `<span class="card-price-de">${fmt(p.precoDe)}</span>` : ""}
              <span class="card-price">${fmt(p.preco)}</span>
            </span>
            <button class="card-add" data-add="${p.id}" aria-label="Adicionar ${esc(p.nome)}">+</button>
          </div>
        </div>
      </article>`;
  }
  function wireCards(host) {
    if (!host) return;
    host.querySelectorAll("[data-add]").forEach((btn) =>
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        addToCart(btn.dataset.add);
      })
    );
    host.querySelectorAll("[data-open]").forEach((el) =>
      el.addEventListener("click", () => openProduct(el.dataset.open))
    );
  }

  /* ---------- GRADE DE PRODUTOS ---------- */
  function renderGrid() {
    const term = norm(search.trim());
    const list = ordered().filter((p) => {
      if (p.esgotado) return false;
      const okCat = activeCat === "todos" || p.cat === activeCat;
      const okTerm =
        !term ||
        norm(p.nome).includes(term) ||
        norm(p.desc).includes(term) ||
        norm(catMap[p.cat]?.nome).includes(term);
      return okCat && okTerm;
    });

    $empty.hidden = list.length > 0;
    if (list.length === 0) {
      $empty.textContent = search.trim()
        ? "Nenhum produto encontrado nessa busca. 🦎"
        : "🚧 Em breve novidades por aqui…";
    }
    $grid.innerHTML = list.map((p, i) => cardHTML(p, i)).join("");
    wireCards($grid);
    revealCards();
    // mostra quantos itens a busca/categoria encontrou
    const $count = $("prodCount");
    if ($count) $count.textContent = list.length;
  }

  /* ---------- DESTAQUES + PROMOÇÕES (página inicial) ---------- */
  function renderDestaques() {
    const host = $("destaqueGrid");
    if (!host) return;
    const list = ordered()
      .filter((p) => !p.esgotado && (p.destaque || isNovidade(p)))
      .slice(0, 6);
    host.innerHTML = list.map((p, i) => cardHTML(p, i)).join("");
    wireCards(host);
    revealCards();
  }
  function renderPromos() {
    const host = $("promoGrid"),
      section = $("promoSection");
    if (!host) return;
    const list = ordered().filter((p) => !p.esgotado && p.precoDe && p.precoDe > p.preco);
    if (section) section.hidden = list.length === 0;
    host.innerHTML = list.map((p, i) => cardHTML(p, i)).join("");
    wireCards(host);
    revealCards();
  }

  /* produto é "novidade" quando o admin marca ou quando a descrição menciona */
  const isNovidade = (p) => (p.novo !== undefined ? !!p.novo : /novidade/i.test(p.desc || ""));
  const ordered = () =>
    [...CONFIG.produtos].sort(
      (a, b) => Number(a.ordem ?? 9999) - Number(b.ordem ?? 9999)
    );

  /* revela os cards conforme entram na tela (IntersectionObserver) */
  let cardObserver = null;
  function revealCards() {
    const cards = document.querySelectorAll(".card.reveal:not(.in)");
    if (!("IntersectionObserver" in window)) {
      cards.forEach((c) => c.classList.add("in"));
      return;
    }
    if (!cardObserver) {
      cardObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add("in");
              cardObserver.unobserve(e.target);
            }
          });
        },
        { rootMargin: "0px 0px 18% 0px", threshold: 0 }
      );
    }
    cards.forEach((c) => cardObserver.observe(c));
  }

  /* ---------- ÍCONES SVG DAS CATEGORIAS ---------- */
  const CAT_ICONS = {
    _default: '<circle cx="12" cy="12" r="9"/>',
    todos:
      '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    seda: '<rect x="5" y="3" width="14" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/>',
    piteira:
      '<rect x="3" y="9" width="18" height="6" rx="3"/><line x1="9" y1="9.5" x2="9" y2="14.5"/><line x1="15" y1="9.5" x2="15" y2="14.5"/>',
    vidro: '<line x1="8" y1="3" x2="16" y2="3"/><path d="M10 3v12a2 2 0 0 0 4 0V3"/>',
    bocal: '<path d="M8 3h8l-1 5a3 3 0 0 1-6 0z"/><path d="M12 14v7"/><path d="M9 18h6"/>',
    bong: '<line x1="9" y1="3" x2="15" y2="3"/><path d="M10.5 3v5l-4.2 9.2A2 2 0 0 0 8.1 20h7.8a2 2 0 0 0 1.8-2.8L13.5 8V3"/>',
    isqueiro:
      '<path d="M12 3c2.2 3 4 5 4 8a4 4 0 0 1-8 0c0-2 1-3.2 2.2-4.2C11 9 11.5 6.5 12 3z"/>',
    macarico:
      '<path d="M12 2c1.6 2.5 3 4.2 3 6.6a3 3 0 0 1-6 0C9 6.2 10.4 4.5 12 2z"/><rect x="9" y="15.5" width="6" height="5.5" rx="1.2"/>',
    case:
      '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5.5A2 2 0 0 1 10 3.5h4a2 2 0 0 1 2 2V7"/><line x1="3" y1="12" x2="21" y2="12"/>',
    kit:
      '<rect x="4" y="9" width="16" height="12" rx="1.5"/><line x1="12" y1="9" x2="12" y2="21"/><path d="M12 9C11 6.5 9.5 5 8 6s.5 3 4 3z"/><path d="M12 9c1-2.5 2.5-4 4-3s-.5 3-4 3z"/>',
    cinzeiro:
      '<path d="M3.5 11h17l-1.8 5.5A2 2 0 0 1 16.8 18H7.2a2 2 0 0 1-1.9-1.5z"/><line x1="9.5" y1="11" x2="10.5" y2="8"/>',
    cuia: '<path d="M3.5 10h17a8.5 8.5 0 0 1-17 0z"/><line x1="12" y1="18.5" x2="12" y2="21"/>',
    bandeja:
      '<rect x="3" y="8" width="18" height="9" rx="2"/><line x1="3.5" y1="12.5" x2="20.5" y2="12.5"/>',
    moco:
      '<rect x="5" y="4" width="14" height="16" rx="2"/><line x1="5" y1="9" x2="19" y2="9"/><circle cx="12" cy="14.5" r="1.5"/>',
    slick:
      '<rect x="6" y="8" width="12" height="12" rx="2.5"/><path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8"/>',
    tabaco:
      '<path d="M11 20.5A7.5 7.5 0 0 1 3.5 13C3.5 7.8 7.8 3.5 13 3.5c3 0 7.5 1 7.5 1s-1 12-9.5 16z"/><line x1="13" y1="8" x2="8" y2="15.5"/>',
    tesoura:
      '<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><line x1="20" y1="4" x2="8.4" y2="15.6"/><line x1="14.5" y1="14.5" x2="20" y2="20"/><line x1="8.4" y1="8.4" x2="12" y2="12"/>',
    bag:
      '<path d="M6 7h12l1 12.5a1.2 1.2 0 0 1-1.2 1.3H6.2A1.2 1.2 0 0 1 5 19.5z"/><path d="M9 7V5.5a3 3 0 0 1 6 0V7"/>',
  };
  function catIcon(key) {
    const inner = CAT_ICONS[key] || CAT_ICONS._default;
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  /* ---------- CATEGORIAS EM DESTAQUE + ATALHOS ---------- */
  function categoryCounts() {
    const counts = {};
    CONFIG.produtos.forEach((p) => {
      if (!p.esgotado) counts[p.cat] = (counts[p.cat] || 0) + 1;
    });
    return counts;
  }
  function selectCategory(key) {
    activeCat = key;
    search = "";
    if ($search) $search.value = "";
    renderTabs();
    renderGrid();
    // rola até a grade (só se a pessoa já não estiver vendo os produtos)
    const grid = $("grid");
    if (grid && currentView === "produtos" && grid.getBoundingClientRect().top > window.innerHeight * 0.6) {
      grid.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  function renderCatTiles() {
    const host = $("catTiles");
    if (!host) return;
    const counts = categoryCounts();
    host.innerHTML = CONFIG.categorias
      .filter((c) => counts[c.key])
      .map(
        (c) => `
        <button class="cat-tile" data-cat="${c.key}">
          <span class="cat-ic">${c.icon || "🦎"}</span>
          <span class="cat-nm">${esc(c.nome)}</span>
          <span class="cat-ct">${counts[c.key]} ${counts[c.key] === 1 ? "item" : "itens"}</span>
        </button>`
      )
      .join("");
    host.querySelectorAll(".cat-tile").forEach((b) =>
      b.addEventListener("click", () => {
        showView("produtos");
        selectCategory(b.dataset.cat);
      })
    );
  }
  function renderCatMenu() {
    const host = $("catMenu");
    if (!host) return;
    const counts = categoryCounts();
    const items = [{ key: "todos", nome: "Tudo", icon: "🦎" }].concat(
      CONFIG.categorias.filter((c) => counts[c.key])
    );
    host.innerHTML =
      `<p class="cat-menu-head">Categorias</p>` +
      items
        .map((c) => {
          const n = c.key === "todos" ? CONFIG.produtos.length : counts[c.key];
          return `<button class="cat-menu-item${c.key === activeCat ? " is-active" : ""}" data-cat="${c.key}" role="menuitem">
            <span class="cmi-ic">${catIcon(c.key)}</span>
            <span class="cmi-nm">${esc(c.nome)}</span>
            <span class="cmi-ct">${n}</span>
          </button>`;
        })
        .join("");
    host.querySelectorAll(".cat-menu-item").forEach((b) =>
      b.addEventListener("click", () => {
        closeCatMenu();
        showView("produtos");
        selectCategory(b.dataset.cat);
      })
    );
  }
  function openCatMenu() {
    const menu = $("catMenu"),
      btn = $("catMenuBtn");
    if (!menu || !btn) return;
    renderCatMenu();
    menu.hidden = false;
    btn.setAttribute("aria-expanded", "true");
  }
  function closeCatMenu() {
    const menu = $("catMenu"),
      btn = $("catMenuBtn");
    if (!menu || !btn) return;
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  }

  function renderFooterCats() {
    const host = $("footerCats");
    if (!host) return;
    const counts = categoryCounts();
    const cats = CONFIG.categorias.filter((c) => counts[c.key]).slice(0, 6);
    host.innerHTML = cats
      .map((c) => `<a href="#grid" data-cat-link="${c.key}">${esc(c.nome)}</a>`)
      .join("");
    host.querySelectorAll("[data-cat-link]").forEach((a) =>
      a.addEventListener("click", (e) => {
        e.preventDefault();
        showView("produtos");
        selectCategory(a.dataset.cat);
      })
    );
  }

  /* ---------- POP-UP DE PRODUTO ---------- */
  const $prodModal = $("prodModal"),
    $prodOverlay = $("prodOverlay");
  let currentProductId = null;
let currentQty = 1;

  let galleryImgs = [];
  let galleryIdx = 0;

  function showGalleryImg(i) {
    if (!galleryImgs.length) return;
    galleryIdx = (i + galleryImgs.length) % galleryImgs.length;
    const img = $("prodImg");
    img.dataset.fb = "";
    img.dataset.src = galleryImgs[galleryIdx];
    img.onerror = () => imgFallback(img, true);
    img.srcset = srcsetFor(galleryImgs[galleryIdx]);
    img.sizes = "(max-width: 640px) 92vw, 560px";
    img.src = midURL(galleryImgs[galleryIdx]);
    $("prodThumbs")
      .querySelectorAll(".prod-thumb")
      .forEach((t, n) => t.classList.toggle("active", n === galleryIdx));
  }

  function openProduct(id) {
    const p = findProduct(id);
    if (!p) return;
    currentProductId = id;
    const cat = catMap[p.cat] || { nome: p.cat };

    // galeria: usa imgs[] se existir, senão a foto única
    galleryImgs =
      p.imgs && p.imgs.length ? p.imgs.slice() : [imgFor(p)];
    galleryIdx = 0;

    const thumbs = $("prodThumbs");
    const multi = galleryImgs.length > 1;
    if (multi) {
      thumbs.hidden = false;
      thumbs.innerHTML = galleryImgs
        .map(
          (src, i) =>
            `<img class="prod-thumb${i === 0 ? " active" : ""}" src="${thumbURL(src)}" data-idx="${i}" alt="" onerror="imgFallback(this)">`
        )
        .join("");
      thumbs.querySelectorAll(".prod-thumb").forEach((t) =>
        t.addEventListener("click", () => showGalleryImg(+t.dataset.idx))
      );
    } else {
      thumbs.hidden = true;
      thumbs.innerHTML = "";
    }
    $("prodPrev").hidden = !multi;
    $("prodNext").hidden = !multi;

    const img0 = $("prodImg");
    img0.dataset.fb = "";
    img0.dataset.src = galleryImgs[0];
    img0.onerror = () => imgFallback(img0, true);
    img0.srcset = srcsetFor(galleryImgs[0]);
    img0.sizes = "(max-width: 640px) 92vw, 560px";
    img0.src = midURL(galleryImgs[0]);
    img0.alt = p.nome;
    $("prodCat").textContent = cat.nome;
    $("prodFlag").hidden = !(isNovidade(p) || p.esgotado);
    $("prodFlag").textContent = p.esgotado ? "Esgotado" : "Novidade";
    $("prodName").textContent = p.nome;
    $("prodDesc").textContent = p.desc || "Sem descrição.";
    $("prodPrice").textContent = fmt(p.preco);
    currentQty = 1;
    $("prodQty").textContent = "1";
    $("prodAdd").disabled = !!p.esgotado;
    $("prodAdd").textContent = p.esgotado ? "Esgotado" : "Adicionar ao carrinho 🛒";
    renderRelated(p);
    $prodModal.hidden = false;
    $prodOverlay.hidden = false;
    // link direto do produto (dá para mandar no WhatsApp/Instagram)
    if (location.hash !== "#produto/" + id) {
      history.replaceState(null, "", "#produto/" + encodeURIComponent(id));
    }
  }
  function closeProduct() {
    $prodModal.hidden = true;
    $prodOverlay.hidden = true;
    currentProductId = null;
    if (location.hash.startsWith("#produto/")) {
      history.replaceState(null, "", "#" + currentView);
    }
  }

  function renderRelated(p) {
    const wrap = $("prodRelatedWrap");
    const box = $("prodRelated");
    if (!wrap || !box) return;
    const list = ordered()
      .filter((x) => x.cat === p.cat && x.id !== p.id && !x.esgotado)
      .slice(0, 3);
    wrap.hidden = list.length === 0;
    box.innerHTML = list
      .map(
        (x) => `<button type="button" class="prod-rel-item" data-rel="${x.id}">
          <img src="${thumbFor(x)}" alt="" loading="lazy" decoding="async" onerror="imgFallback(this)">
          <span>${esc(x.nome)}</span>
          <strong>${fmt(x.preco)}</strong>
        </button>`
      )
      .join("");
    box.querySelectorAll("[data-rel]").forEach((b) =>
      b.addEventListener("click", () => openProduct(b.dataset.rel))
    );
  }

  /* ---------- CARRINHO ---------- */
  function loadCart() {
    try {
      return JSON.parse(localStorage.getItem("lygllyz_cart")) || {};
    } catch {
      return {};
    }
  }
  const saveCart = () =>
    localStorage.setItem("lygllyz_cart", JSON.stringify(cart));

  function addToCart(id, qty = 1) {
    cart[id] = (cart[id] || 0) + qty;
    saveCart();
    renderCart();
    flashCount();
    showToast(findProduct(id));
  }
  function changeQty(id, d) {
    cart[id] = (cart[id] || 0) + d;
    if (cart[id] <= 0) delete cart[id];
    saveCart();
    renderCart();
  }
  function removeItem(id) {
    delete cart[id];
    saveCart();
    renderCart();
  }

  const cartEntries = () =>
    Object.keys(cart)
      .map((id) => ({ p: findProduct(id), q: cart[id] }))
      .filter((e) => e.p);
  const cartTotal = () =>
    cartEntries().reduce((s, e) => s + e.p.preco * e.q, 0);
  const cartCount = () => cartEntries().reduce((s, e) => s + e.q, 0);

  function renderCart() {
    const entries = cartEntries();
    const count = cartCount();
    $cartCount.textContent = count;
    $cartCount.hidden = count === 0;
    $checkout.disabled = count === 0;
    $cartEmpty.style.display = count === 0 ? "block" : "none";

    $cartItems.innerHTML = entries
      .map(
        (e) => `
        <div class="cart-item">
          <div class="ci-icon"><img src="${thumbFor(e.p)}" alt="" onerror="imgFallback(this)"></div>
          <div class="ci-info">
            <div class="ci-name">${esc(e.p.nome)}</div>
            <div class="ci-price">${fmt(e.p.preco)} · subtotal ${fmt(e.p.preco * e.q)}</div>
          </div>
          <div class="ci-qty">
            <button data-dec="${e.p.id}">−</button>
            <span>${e.q}</span>
            <button data-inc="${e.p.id}">+</button>
          </div>
          <button class="ci-remove" data-rm="${e.p.id}" aria-label="Remover">🗑️</button>
        </div>`
      )
      .join("");

    $cartItems.querySelectorAll("[data-inc]").forEach((b) =>
      b.addEventListener("click", () => changeQty(b.dataset.inc, 1))
    );
    $cartItems.querySelectorAll("[data-dec]").forEach((b) =>
      b.addEventListener("click", () => changeQty(b.dataset.dec, -1))
    );
    $cartItems.querySelectorAll("[data-rm]").forEach((b) =>
      b.addEventListener("click", () => removeItem(b.dataset.rm))
    );

    $cartTotal.textContent = fmt(cartTotal());

    // título do carrinho com contador de itens (só na etapa de itens)
    if ($checkoutForm.hidden) {
      $cartTitle.textContent =
        count > 0
          ? `Seu Pedido · ${count} ${count > 1 ? "itens" : "item"}`
          : "Seu Pedido";
    }
  }

  function flashCount() {
    $cartCount.style.transform = "scale(1.4)";
    setTimeout(() => ($cartCount.style.transform = ""), 180);
  }

  /* ---------- TOAST (pop-up item adicionado) ---------- */
  const $toast = $("toast");
  let toastTimer = null,
    toastHide = null;
  function showToast(p) {
    if (!p || !$toast) return;
    $("toastImg").src = thumbFor(p);
    $("toastImg").onerror = () => imgFallback($("toastImg"));
    $("toastName").textContent = p.nome;
    clearTimeout(toastHide);
    $toast.hidden = false;
    requestAnimationFrame(() => $toast.classList.add("show"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 2800);
  }
  function hideToast() {
    if (!$toast) return;
    $toast.classList.remove("show");
    toastHide = setTimeout(() => ($toast.hidden = true), 350);
  }
  function openCart() {
    showStep("items");
    $cart.classList.add("is-open");
    $cart.setAttribute("aria-hidden", "false");
    $cartOverlay.hidden = false;
  }
  function closeCart() {
    $cart.classList.remove("is-open");
    $cart.setAttribute("aria-hidden", "true");
    $cartOverlay.hidden = true;
  }

  /* ---------- WHATSAPP ---------- */
  function buildWhatsMessage(d) {
    let msg = "🦎 *NOVO PEDIDO — Lygllyz Tabacaria* 🦎\n\n";
    msg += `👤 *Cliente:* ${d.nome}\n`;
    if (d.telefone) msg += `📱 *Celular:* ${d.telefone}\n`;
    if (d.entrega !== "entrega") msg += `📱 *WhatsApp:* ${d.telefone || "-"}\n\n`;
    else msg += "\n";

    // Cartão de fidelidade (Smoke Club)
    if (d.fid) {
      msg += `🎫 *Cartão fidelidade:* nº ${d.fid.cartao} · ${d.fid.pedidos} pedido(s)`;
      if (d.fid.codigo) msg += ` · código ${d.fid.codigo}`;
      msg += "\n";
      if (d.fid.descontoAplicado) msg += `🎁 *Desconto:* 15% do 11º pedido (fidelidade)\n`;
      msg += "\n";
    } else {
      msg += "🎫 *Cartão fidelidade:* sem login (pedido não soma carimbo)\n\n";
    }

    msg += "🛒 *Itens:*\n";
    cartEntries().forEach((e) => {
      msg += `• ${e.q}x ${e.p.nome} — ${fmt(e.p.preco * e.q)}\n`;
    });

    const sub = cartTotal();
    let frete = 0;
    if (d.entrega === "entrega") {
      frete =
        d.regiao === "aracruz" ? taxaEntrega() : cityPrice(d.cidade) || 0;
    }
    msg += `\n*Subtotal:* ${fmt(sub)}\n`;
    if (d.desconto > 0) {
      msg += `🎁 *Desconto fidelidade (15%):* − ${fmt(d.desconto)}\n`;
    }

    if (d.entrega === "entrega") {
      msg += `🛵 *Entrega:* ${d.endereco}, nº ${d.numero}`;
      if (d.complemento) msg += ` (${d.complemento})`;
      msg += "\n";
      if (d.regiao === "aracruz") {
        msg += `🛵 *Taxa de entrega (Aracruz):* ${fmt(frete)}\n`;
      } else if (d.cidade === "__outra__") {
        msg += `📍 *Cidade:* outra cidade (frete a combinar)\n`;
        msg += `🛵 *Taxa de entrega:* combinar no WhatsApp\n`;
      } else {
        msg += `📍 *Cidade:* ${d.cidade}\n`;
        msg += `🛵 *Taxa de entrega (${d.cidade}):* ${fmt(frete)}\n`;
      }
    } else {
      msg += "🏪 *Retirada na loja*\n";
      msg += `🕒 *Horário da loja:* ${CONFIG.horario || "Seg a Sáb · 10h às 20h"}\n`;
    }

    msg += `*TOTAL: ${fmt(sub - (d.desconto || 0) + frete)}*\n\n`;

    msg += `💳 *Pagamento:* ${d.pagamento}`;
    if (d.pagamento === "Dinheiro" && d.troco) msg += ` — troco para ${d.troco}`;
    msg += "\n";

    if (d.obs) msg += `📝 *Obs:* ${d.obs}\n`;

    if (CONFIG.mensagemRodape) msg += `\n${CONFIG.mensagemRodape}`;
    return msg;
  }
  function whatsLink(text) {
    const num = (CONFIG.whatsapp || "").replace(/\D/g, "");
    // IDs de clique/atribuição aceitos pelo wa.me (ajudam a medir de onde vem o pedido)
    let extra = "";
    if (CONFIG.clienteFidelidade) extra += "&id_cliente=" + encodeURIComponent(CONFIG.clienteFidelidade);
    return `https://wa.me/${num}?text=${encodeURIComponent(text)}${extra}`;
  }

  /* ---------- ABRIR O WHATSAPP SEM DEPENDER DE POP-UP ----------
     Em navegador embutido (Instagram/WhatsApp) e com bloqueador de pop-up
     o window.open falha; nesse caso mostramos o link para o cliente tocar. */
  function abrirWhats(link) {
    const w = window.open(link, "_blank");
    if (w) return true;
    let box = $("waLinkBox");
    if (!box) {
      box = document.createElement("div");
      box.id = "waLinkBox";
      box.className = "wa-link-box";
      box.innerHTML = `<p>Seu pedido está pronto! Toque no botão para abrir o WhatsApp.</p>
        <a class="btn btn-whats" target="_blank" rel="noopener">Abrir WhatsApp 💬</a>
        <button class="btn btn-ghost" type="button">Copiar pedido</button>`;
      document.body.appendChild(box);
    }
    box.querySelector("a").href = link;
    box.querySelector("button").onclick = () => {
      navigator.clipboard && navigator.clipboard.writeText(decodeURIComponent(link.split("text=")[1].split("&id_cliente")[0]));
      box.querySelector("button").textContent = "Pedido copiado ✓";
    };
    box.classList.add("is-open");
    return false;
  }

  /* ---------- CHECKOUT (etapa dentro do carrinho) ---------- */
  const $stepItems = $("stepItems"),
    $checkoutForm = $("checkoutForm"),
    $checkoutItems = $("checkoutItems"),
    $checkoutTotal = $("checkoutTotal"),
    $checkoutError = $("checkoutError"),
    $enderecoWrap = $("enderecoWrap"),
    $trocoWrap = $("trocoWrap"),
    $cartBack = $("cartBack"),
    $cartTitle = $("cartTitle");

  const SAVE_KEY = "lygllyz_cliente";

  function showStep(step) {
    const checkout = step === "checkout";
    $stepItems.hidden = checkout;
    $checkoutForm.hidden = !checkout;
    $cartBack.hidden = !checkout;
    if (checkout) {
      $cartTitle.textContent = "Finalizar";
    } else {
      const c = cartCount();
      $cartTitle.textContent =
        c > 0 ? `Seu Pedido · ${c} ${c > 1 ? "itens" : "item"}` : "Seu Pedido";
    }
  }

  function openCheckout() {
    if (cartCount() === 0) return;
    // resumo
    $checkoutItems.innerHTML = cartEntries()
      .map(
        (e) =>
          `<div class="ck-line"><span>${esc(e.q)}x ${esc(e.p.nome)}</span><span>${fmt(e.p.preco * e.q)}</span></div>`
      )
      .join("");
    updateCheckoutTotals();
    $checkoutError.hidden = true;

    // restaura dados salvos do cliente
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY)) || {};
      if (saved.nome) $("f-nome").value = saved.nome;
      if (saved.endereco) $("f-endereco").value = saved.endereco;
      if (saved.numero) $("f-numero").value = saved.numero;
      if (saved.complemento) $("f-complemento").value = saved.complemento;
      if (saved.telefone && $("f-telefone")) $("f-telefone").value = saved.telefone;
    } catch {}

    fillCidades();
    toggleEndereco();
    toggleTroco();
    toggleSemNumero();
    pintarFid();
    showStep("checkout");
    $checkoutForm.scrollTop = 0;
  }
  function backToItems() {
    $checkoutError.hidden = true;
    showStep("items");
  }

  function getEntrega() {
    const el = $checkoutForm.querySelector('input[name="entrega"]:checked');
    return el ? el.value : "entrega";
  }
  function getPagamento() {
    const el = $checkoutForm.querySelector('input[name="pagamento"]:checked');
    return el ? el.value : "Pix";
  }
  // taxa de Aracruz: padrão do config, ajustável no carrinho (cliente vê o valor real)
  const taxaEntrega = () => Number(CONFIG.taxaEntrega) || 0;
  const fretesFora = Array.isArray(CONFIG.fretesFora) ? CONFIG.fretesFora : [];
  function getRegiao() {
    const el = $checkoutForm.querySelector('input[name="regiao"]:checked');
    return el ? el.value : "aracruz";
  }
  const getCidade = () => $("f-cidade").value;
  function cityPrice(nome) {
    if (nome === "__outra__") return 0; // frete combinado no WhatsApp
    const c = fretesFora.find((f) => f.nome === nome);
    return c ? Number(c.preco) : null;
  }
  // retira -> 0 ; Aracruz -> número ; fora SEM cidade -> null ; fora COM cidade -> preço
  function freteValor() {
    if (getEntrega() !== "entrega") return 0;
    if (getRegiao() === "aracruz") return taxaEntrega();
    const c = getCidade();
    return c ? cityPrice(c) : null;
  }

  /* ---------- DESCONTO DO CARTÃO (15% no 11º pedido) ---------- */
  function descontoFidelidade() {
    if (!fidState || !fidState.descontoDisponivel) return 0;
    const usar = $("f-fid-desconto");
    if (!usar || !usar.checked) return 0;
    return Math.round(cartTotal() * (Number(fidState.desconto) || 15)) / 100;
  }

  function updateCheckoutTotals() {
    const sub = cartTotal();
    $("checkoutSubtotal").textContent = fmt(sub);
    const desc = descontoFidelidade();
    const descRow = $("checkoutDescRow");
    if (descRow) {
      descRow.hidden = desc <= 0;
      if (desc > 0) $("checkoutDesc").textContent = "− " + fmt(desc);
    }
    const f = freteValor();
    const row = $("checkoutFreteRow");
    const total = sub - desc;
    if (f === 0 && getEntrega() === "entrega") {
      // fora de Aracruz com "outra cidade": frete a combinar
      row.hidden = false;
      $("checkoutFrete").textContent = "A combinar";
      $checkoutTotal.textContent = fmt(total) + " + entrega";
    } else if (f === 0) {
      // retirada na loja
      row.hidden = true;
      $checkoutTotal.textContent = fmt(total);
    } else if (f === null) {
      // fora de Aracruz, ainda sem cidade escolhida
      row.hidden = false;
      $("checkoutFrete").textContent = "Selecione a cidade";
      $checkoutTotal.textContent = fmt(total) + " + entrega";
    } else {
      // Aracruz
      row.hidden = false;
      $("checkoutFrete").textContent = fmt(f);
      $checkoutTotal.textContent = fmt(total + f);
    }
  }
  function fillCidades() {
    const sel = $("f-cidade");
    if (sel.options.length > 1) return; // já preenchido
    fretesFora.forEach((f) => {
      const o = document.createElement("option");
      o.value = f.nome;
      o.textContent = `${f.nome} — ${fmt(Number(f.preco))}`;
      sel.appendChild(o);
    });
    // cidade fora da lista não trava o pedido: combina o frete no WhatsApp
    const outra = document.createElement("option");
    outra.value = "__outra__";
    outra.textContent = "Outra cidade — combinar frete no WhatsApp";
    sel.appendChild(outra);
  }
  function toggleRegiao() {
    $("cidadeWrap").hidden = !(getEntrega() === "entrega" && getRegiao() === "fora");
    updateCheckoutTotals();
  }
  function toggleEndereco() {
    $enderecoWrap.hidden = getEntrega() !== "entrega";
    toggleRegiao();
  }
  function toggleTroco() {
    $trocoWrap.hidden = getPagamento() !== "Dinheiro";
  }
  function toggleSemNumero() {
    const chk = $("f-semnumero").checked;
    const num = $("f-numero");
    num.disabled = chk;
    if (chk) num.value = "";
  }

  async function submitOrder(ev) {
    ev.preventDefault();
    const semNumero = $("f-semnumero").checked;
    const d = {
      nome: $("f-nome").value.trim(),
      telefone: $("f-telefone") ? $("f-telefone").value.trim() : "",
      entrega: getEntrega(),
      regiao: getRegiao(),
      cidade: getCidade(),
      endereco: $("f-endereco").value.trim(),
      numero: semNumero ? "S/N" : $("f-numero").value.trim(),
      complemento: $("f-complemento").value.trim(),
      pagamento: getPagamento(),
      troco: $("f-troco").value.trim(),
      obs: $("f-obs").value.trim(),
    };

    // validação
    if (!d.nome) return showError("Por favor, informe seu nome.");
    if (!d.telefone || d.telefone.replace(/\D/g, "").length < 10)
      return showError("Informe seu celular com DDD para a loja confirmar o pedido.");
    if (d.entrega === "entrega" && !d.endereco)
      return showError("Informe a rua e o bairro da entrega.");
    if (d.entrega === "entrega" && !d.numero)
      return showError("Informe o número da casa (ou marque “Sem número”).");
    if (d.entrega === "entrega" && d.regiao === "fora" && !d.cidade)
      return showError("Escolha a cidade/localidade da entrega.");
    if (cartCount() === 0) return showError("Seu carrinho está vazio.");

    // salva dados do cliente pra próxima vez
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          nome: d.nome,
          telefone: d.telefone,
          endereco: d.endereco,
          numero: semNumero ? "" : d.numero,
          complemento: d.complemento,
        })
      );
    } catch {}

    const btn = $checkoutForm.querySelector('button[type="submit"]');
    d.desconto = descontoFidelidade();
    d.fid = null;

    if (fidUser) {
      // registra o pedido no cartão (servidor): reserva o desconto e devolve o código
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Registrando no seu cartão…";
      }
      try {
        const frete =
          d.entrega === "entrega"
            ? d.regiao === "aracruz"
              ? taxaEntrega()
              : cityPrice(d.cidade) || 0
            : 0;
        const res = await fidApi("POST", {
          usarDesconto: d.desconto > 0,
          resumo: cartEntries().map((e) => `${e.q}x ${e.p.nome}`).join(", ").slice(0, 500),
          valor: Math.round((cartTotal() - d.desconto + frete) * 100) / 100,
          itens: cartEntries().map((e) => ({ nome: e.p.nome, qtd: e.q, preco: e.p.preco })),
          entrega: d.entrega,
          pagamento: d.pagamento,
        });
        fidState = res;
        d.fid = {
          cartao: res.cartao,
          pedidos: res.pedidos,
          codigo: res.codigo,
          descontoAplicado: res.descontoAplicado,
        };
        if (!res.descontoAplicado) d.desconto = 0; // segurança: servidor não liberou
      } catch (e) {
        // não trava o pedido: avisa e segue pelo WhatsApp sem carimbo
        d.fid = null;
        d.desconto = 0;
        showError("Seu pedido será enviado, mas não conseguimos somar no cartão agora. A loja soma pelo WhatsApp.");
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Enviar pedido no WhatsApp 💬";
        }
      }
    }

    abrirWhats(whatsLink(buildWhatsMessage(d)));
    backToItems();
    closeCart();
    pintarFid();
  }
  function showError(msg) {
    $checkoutError.textContent = msg;
    $checkoutError.hidden = false;
  }

  /* ---------- FIDELIDADE (Smoke Club) ---------- */
  let fidState = null; // cartão do cliente logado (vem de /api/fidelidade)
  let fidUser = null; // usuário do Firebase

  // carrega o Firebase só quando o navegador estiver livre
  const fidLib = () => import("./fidelidade.js");

  // token do Firebase (identifica o cliente no servidor)
  let _fidSdk = null;
  async function fidSdk() {
    if (_fidSdk) return _fidSdk;
    const [{ initializeApp }, auth] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js"),
    ]);
    const { FIREBASE } = await fidLib();
    const app = initializeApp(FIREBASE, "lygllyz");
    _fidSdk = { auth, getAuth: auth.getAuth(app) };
    return _fidSdk;
  }

  async function fidToken() {
    if (!fidUser) return null;
    const { getAuth } = await fidSdk();
    try {
      return await fidUser.getIdToken();
    } catch {
      return null;
    }
  }

  async function fidApi(method, body) {
    const token = await fidToken();
    if (!token) throw new Error("Faça login para usar o cartão.");
    const res = await fetch("/api/fidelidade", {
      method,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: method === "POST" ? JSON.stringify(body || {}) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Falha ao falar com a loja.");
    return data;
  }

  async function fidLoginGoogle() {
    try {
      const { loginGoogle } = await fidLib();
      await loginGoogle();
    } catch (e) {
      if (e && /popup-closed|cancelled/.test(e.code || "")) return;
      // se a janela do Google não abrir, manda para a página do cartão
      location.href = "perfil.html";
    }
  }

  async function pintarFid() {
    const box = $("fidBox");
    if (!box) return;
    const logado = !!fidUser;
    $("fidLogado").hidden = !logado;
    $("fidDeslogado").hidden = logado;
    if (!logado) return;

    const nome = (fidUser.displayName || fidUser.phoneNumber || "Cliente").split(" ")[0];
    $("fidNome").textContent = "Cartão nº " + (fidState ? fidState.cartao : "••••") + " · " + nome;
    if (!fidState) {
      $("fidStatus").textContent = "Carregando seu cartão…";
      return;
    }
    const ciclo = fidState.ciclo || 10;
    $("fidStatus").textContent = fidState.descontoDisponivel
      ? "🎁 Seu 15% está liberado neste pedido!"
      : `${fidState.carimbos} de ${ciclo} carimbos · faltam ${Math.max(0, ciclo - fidState.carimbos)} pedido(s) para o 15%`;
    const wrap = $("fidUsarWrap");
    wrap.hidden = !fidState.descontoDisponivel;
    if (fidState.descontoDisponivel) $("f-fid-desconto").checked = true;
    updateCheckoutTotals();
  }

  async function fidAtualizar() {
    if (!fidUser) {
      fidState = null;
      pintarFid();
      return;
    }
    try {
      fidState = await fidApi("GET");
    } catch {
      fidState = null;
    }
    pintarFid();
  }

  const $fidModal = $("fidModal"),
    $fidOverlay = $("fidOverlay");
  function abrirFidModal() {
    if (!$fidModal) return;
    $fidModal.hidden = false;
    $fidOverlay.hidden = false;
  }
  function fecharFidModal() {
    if (!$fidModal) return;
    $fidModal.hidden = true;
    $fidOverlay.hidden = true;
  }

  function wireFidelidade() {
    $("fidGoogle") && $("fidGoogle").addEventListener("click", fidLoginGoogle);
    $("fidModalGoogle") && $("fidModalGoogle").addEventListener("click", async () => {
      await fidLoginGoogle();
      fecharFidModal();
    });
    $("fidSair") &&
      $("fidSair").addEventListener("click", async () => {
        try {
          const { logout } = await fidLib();
          await logout();
        } catch {}
      });
    document.querySelectorAll("[data-fid-abrir]").forEach((b) => b.addEventListener("click", abrirFidModal));
    $fidOverlay && $fidOverlay.addEventListener("click", fecharFidModal);
    $("welcomeFidelidade") &&
      $("welcomeFidelidade").addEventListener("click", () => {
        $("welcomeModal").hidden = true;
        $("welcomeOverlay").hidden = true;
        abrirFidModal();
      });
    $("fidModalClose") && $("fidModalClose").addEventListener("click", fecharFidModal);
    $("f-fid-desconto") && $("f-fid-desconto").addEventListener("change", updateCheckoutTotals);

    // observa o login e carrega o cartão (idle: não pesa o primeiro carregamento)
    fidLib()
      .then(({ firebasePronto, observarLogin }) => {
        if (!firebasePronto()) return;
        if ("requestIdleCallback" in window) requestIdleCallback(() => observarLogin(cb), { timeout: 4000 });
        else setTimeout(() => observarLogin(cb), 2500);
      })
      .catch(() => {});
    function cb(user) {
      fidUser = user;
      fidAtualizar();
    }
  }

  /* ---------- CONTATO ---------- */
  function fillContact() {
    const num = (CONFIG.whatsapp || "").replace(/\D/g, "");
    const wlink = `https://wa.me/${num}`;
    const set = (id, fn) => {
      const el = $(id);
      if (el) fn(el);
    };
    set("link-whats", (el) => {
      el.href = wlink;
      el.textContent = CONFIG.telefone || "WhatsApp";
    });
    set("link-email", (el) => {
      el.href = "mailto:" + CONFIG.email;
      el.textContent = CONFIG.email;
    });
    set("link-insta", (el) => {
      const h = (CONFIG.instagram || "").replace(/^@/, "");
      el.href = "https://instagram.com/" + h;
      el.textContent = CONFIG.instagram;
    });
    set("txt-endereco", (el) => (el.textContent = CONFIG.endereco));
    set("link-mapa", (el) => {
      el.href =
        "https://www.google.com/maps/search/?api=1&query=" +
        encodeURIComponent(CONFIG.endereco || "Lygllyz Tabacaria Aracruz");
    });
    set("txt-horario", (el) => (el.textContent = CONFIG.horario));
    set("btn-duvida", (el) => {
      el.href = whatsLink(
        "Olá! Tenho uma dúvida sobre os produtos da Lygllyz Tabacaria. 🦎"
      );
    });
    set("btn-atacado", (el) => {
      el.href = whatsLink(
        "Olá! Quero saber mais sobre os pedidos por encomenda no atacado da Lygllyz. 📦"
      );
    });
    set("barWhats", (el) => {
      el.href = whatsLink("Olá, Lygllyz Tabacaria! 👋");
    });
    set("btn-depoimento", (el) => {
      el.href = whatsLink("Olá! Quero deixar meu depoimento sobre a Lygllyz Tabacaria. 🦎");
    });
    set("btn-entrega", (el) => {
      el.href = whatsLink("Olá! Quero fazer um pedido e confirmar a entrega. 🛵");
    });
    set("floatWhats", (el) => {
      el.href = whatsLink("Olá, Lygllyz Tabacaria! 👋");
    });
    set("footer-whats", (el) => {
      el.href = whatsLink("Olá, Lygllyz Tabacaria! 👋");
    });
    set("footer-maps", (el) => {
      el.href =
        "https://www.google.com/maps/search/?api=1&query=" +
        encodeURIComponent(CONFIG.endereco || "Lygllyz Tabacaria Aracruz");
    });
    set("footer-insta", (el) => {
      const h = (CONFIG.instagram || "").replace(/^@/, "");
      el.href = "https://instagram.com/" + h;
    });
    set("footer-horario", (el) => (el.textContent = CONFIG.horario || ""));
    const freteTxt = fmt(Number(CONFIG.taxaEntrega) || 0);
    const ship = $("cartShipHint");
    if (ship) ship.textContent = freteTxt;
    const pf = $("prodFrete");
    if (pf) pf.textContent = freteTxt;
    const ano = $("ano");
    if (ano) ano.textContent = new Date().getFullYear();
  }

  /* ---------- A LOJA: ENTREGA E PAGAMENTO ---------- */
  function renderLojaInfo() {
    const taxa = document.getElementById("entregaTaxa");
    if (taxa) taxa.textContent = fmt(Number(CONFIG.taxaEntrega) || 0);

    const horario = document.getElementById("entregaHorario");
    if (horario) horario.textContent = CONFIG.horario || "";

    const list = document.getElementById("freteList");
    const details = document.querySelector(".frete-details");
    const fretes = Array.isArray(CONFIG.fretesFora) ? CONFIG.fretesFora : [];
    if (details) details.hidden = fretes.length === 0;
    if (list) {
      list.innerHTML = fretes
        .map(
          (f) =>
            `<li><span>${esc(f.nome)}</span><strong>${fmt(Number(f.preco))}</strong></li>`
        )
        .join("");
    }
  }

  /* ---------- EVENTOS ---------- */
  $("cartBtn").addEventListener("click", openCart);
  $("toastBtn").addEventListener("click", () => {
    hideToast();
    openCart();
  });
  $("cartClose").addEventListener("click", closeCart);
  $("cartContinue") && $("cartContinue").addEventListener("click", closeCart);
  $cartOverlay.addEventListener("click", closeCart);

  // carrinho -> etapa de finalização (dentro do mesmo carrinho)
  $checkout.addEventListener("click", openCheckout);
  $cartBack.addEventListener("click", backToItems);
  $checkoutForm.addEventListener("submit", submitOrder);
  $checkoutForm
    .querySelectorAll('input[name="entrega"]')
    .forEach((r) => r.addEventListener("change", toggleEndereco));
  $checkoutForm
    .querySelectorAll('input[name="pagamento"]')
    .forEach((r) => r.addEventListener("change", toggleTroco));
  $checkoutForm
    .querySelectorAll('input[name="regiao"]')
    .forEach((r) => r.addEventListener("change", toggleRegiao));
  $("f-cidade").addEventListener("change", updateCheckoutTotals);
  $("f-semnumero").addEventListener("change", toggleSemNumero);

  // pop-up de produto
  $("prodClose").addEventListener("click", closeProduct);
  $prodOverlay.addEventListener("click", closeProduct);
  $("prodPrev").addEventListener("click", () => showGalleryImg(galleryIdx - 1));
  $("prodNext").addEventListener("click", () => showGalleryImg(galleryIdx + 1));
  $("prodQtyMinus").addEventListener("click", () => {
    currentQty = Math.max(1, currentQty - 1);
    $("prodQty").textContent = currentQty;
  });
  $("prodQtyPlus").addEventListener("click", () => {
    currentQty = Math.min(99, currentQty + 1);
    $("prodQty").textContent = currentQty;
  });
  $("prodAdd").addEventListener("click", () => {
    if (currentProductId) addToCart(currentProductId, currentQty);
    closeProduct();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeProduct();
      closeCart();
    }
    // setas navegam a galeria quando o pop-up está aberto
    if (!$prodModal.hidden && galleryImgs.length > 1) {
      if (e.key === "ArrowLeft") showGalleryImg(galleryIdx - 1);
      if (e.key === "ArrowRight") showGalleryImg(galleryIdx + 1);
    }
  });
  $search.addEventListener("input", (e) => {
    search = e.target.value;
    renderGrid();
  });

  /* O zoom da página fica liberado (acessibilidade). Os campos usam 16px
     no CSS para o iOS não dar zoom sozinho ao focar. */

  /* ---------- TEMA CLARO / ESCURO ---------- */
  const themeBtn = $("themeToggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const cur =
        document.documentElement.getAttribute("data-theme") === "light"
          ? "light"
          : "dark";
      const next = cur === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("lygllyz_theme", next);
      } catch (e) {}
    });
  }

  /* ---------- POP-UP DE BOAS-VINDAS (reaparece após 1h da última visita) ---------- */
  const $welcome = $("welcomeModal");
  const $welcomeOverlay = $("welcomeOverlay");
  if ($welcome && $welcomeOverlay) {
    const WELCOME_KEY = "lygllyz_welcome_last";
    const UMA_HORA = 60 * 60 * 1000; // 1 hora em ms
    const closeWelcome = () => {
      $welcome.hidden = true;
      $welcomeOverlay.hidden = true;
    };
    const openWelcome = () => {
      $welcome.hidden = false;
      $welcomeOverlay.hidden = false;
    };

    let lastSeen = 0;
    try {
      lastSeen = parseInt(localStorage.getItem(WELCOME_KEY), 10) || 0;
    } catch (e) {}

    // mostra se nunca viu OU se já passou 1h desde a última vez
    // (não atrapalha quando o cliente chega por um link de produto)
    if (Date.now() - lastSeen >= UMA_HORA && !location.hash.startsWith("#produto/")) {
      openWelcome();
      try {
        localStorage.setItem(WELCOME_KEY, String(Date.now()));
      } catch (e) {}
    }

    $("welcomeClose").addEventListener("click", closeWelcome);
    $welcomeOverlay.addEventListener("click", closeWelcome);
    $("welcomeContinue").addEventListener("click", () => {
      closeWelcome();
      abrirFidModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeWelcome();
    });
  }

  /* ---------- PROMO DO CARTÃO (uma vez por visita, depois de 12s) ---------- */
  try {
    if (!sessionStorage.getItem("lyg_fid_nudge")) {
      setTimeout(() => {
        const modalFechado =
          $("fidModal").hidden &&
          $("prodModal").hidden &&
          $("welcomeModal").hidden &&
          !$cart.classList.contains("is-open") &&
          $checkoutForm.hidden;
        if (modalFechado && !fidUser) {
          abrirFidModal();
          sessionStorage.setItem("lyg_fid_nudge", "1");
        }
      }, 12000);
    }
  } catch (e) {}

  // atalho "Ver tudo" da seção de categorias
  const catAllBtn = document.querySelector("[data-cat-all]");
  if (catAllBtn)
    catAllBtn.addEventListener("click", () => {
      showView("produtos");
      selectCategory("todos");
    });

  // menu de categorias (ícone de 3 pontos no topo)
  const $catMenuBtn = $("catMenuBtn");
  if ($catMenuBtn) {
    $catMenuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = $catMenuBtn.getAttribute("aria-expanded") === "true";
      open ? closeCatMenu() : openCatMenu();
    });
    // fecha ao clicar fora do menu
    document.addEventListener("click", (e) => {
      const menu = $("catMenu");
      if (!menu || menu.hidden) return;
      if (!menu.contains(e.target) && e.target !== $catMenuBtn)
        closeCatMenu();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeCatMenu();
    });
  }

  /* ---------- SUGESTÕES E IDEIAS ---------- */
  function wireSugestao() {
    const form = $("sugForm"),
      ok = $("sugOk"),
      erro = $("sugErro"),
      msg = $("sugMensagem"),
      count = $("sugCount"),
      btn = $("sugEnviar");
    if (!form) return;

    const mostrar = (el) => {
      [form, ok, erro].forEach((e) => (e.hidden = e !== el));
    };

    // links de WhatsApp dos estados de sucesso/erro
    const wOk = $("sugWhats"), wErro = $("sugErroWhats");
    if (wOk) wOk.href = whatsLink("Olá, Lygllyz! Acabei de enviar uma sugestão pelo site. 🦎💡");
    if (wErro) wErro.href = whatsLink("Olá, Lygllyz! Tentei enviar uma sugestão pelo site, mas deu erro. Posso mandar por aqui?");

    // contador de caracteres
    if (msg && count) {
      msg.addEventListener("input", () => {
        count.textContent = msg.value.length;
        $("sugInlineErro").hidden = true;
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const texto = msg.value.trim();
      if (texto.length < 10) {
        msg.focus();
        $("sugInlineErro").textContent = "Escreve pelo menos algumas palavras pra gente entender sua ideia.";
        $("sugInlineErro").hidden = false;
        return;
      }
      btn.disabled = true;
      btn.textContent = "Enviando…";
      try {
        const r = await fetch("/api/sugestoes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nome: $("sugNome").value.trim(),
            contato: $("sugContato").value.trim(),
            tipo: $("sugTipo").value,
            mensagem: texto,
            site: form.querySelector('[name="site"]').value, // honeypot
          }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "Tente de novo em instantes.");
        $("sugOkMsg").textContent = $("sugContato").value.trim()
          ? "Valeu por ajudar a Lygllyz a ficar melhor. Como você deixou um contato, a gente responde em breve."
          : "Valeu por ajudar a Lygllyz a ficar melhor. Sua ideia já entrou na lista da loja.";
        mostrar(ok);
        form.reset();
        if (count) count.textContent = "0";
      } catch (err) {
        $("sugErroMsg").textContent = "Não foi possível enviar agora: " + err.message;
        mostrar(erro);
      } finally {
        btn.disabled = false;
        btn.textContent = "Enviar sugestão 💡";
      }
    });

    const nova = $("sugNova");
    if (nova) nova.addEventListener("click", () => mostrar(form));
    const tentar = $("sugTentar");
    if (tentar) tentar.addEventListener("click", () => mostrar(form));
  }

  /* ---------- INIT ---------- */
  const $prodCount = $("prodCount");
  if ($prodCount) $prodCount.textContent = CONFIG.produtos.filter((p) => !p.esgotado).length;
  renderTabs();
  renderCatTiles();
  renderFooterCats();
  renderDestaques();
  renderPromos();
  renderCart();
  fillContact();
  renderLojaInfo();
  wireFidelidade();
  wireSugestao();

  /* ---------- HERO: alterna os pôsteres (com indicadores e pausa) ---------- */
  (function heroSlider() {
    const slider = document.querySelector(".hero-slider");
    const slides = [...document.querySelectorAll(".hero-slide")];
    if (!slider || slides.length < 2) return;
    const reduce =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const dots = document.createElement("div");
    dots.className = "hero-dots";
    slides.forEach((_, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "hero-dot" + (i === 0 ? " is-active" : "");
      b.setAttribute("aria-label", "Ver promoção " + (i + 1));
      b.addEventListener("click", () => {
        show(i);
        start();
      });
      dots.appendChild(b);
    });
    slider.appendChild(dots);

    let idx = 0;
    let timer = null;
    let paused = false;

    function show(n) {
      idx = (n + slides.length) % slides.length;
      slides.forEach((s, i) => {
        const on = i === idx;
        s.classList.toggle("is-active", on);
        s.setAttribute("aria-hidden", on ? "false" : "true");
        s.tabIndex = on ? 0 : -1;
      });
      [...dots.children].forEach((d, i) => {
        d.classList.toggle("is-active", i === idx);
        d.setAttribute("aria-current", i === idx ? "true" : "false");
      });
    }
    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
    }
    function start() {
      stop();
      if (reduce) return;
      timer = setInterval(() => {
        if (!document.hidden && !paused && currentView === "inicio") show(idx + 1);
      }, 4500);
    }

    slider.addEventListener("mouseenter", () => (paused = true));
    slider.addEventListener("mouseleave", () => (paused = false));
    slider.addEventListener("focusin", () => (paused = true));
    slider.addEventListener("focusout", () => (paused = false));

    show(0);
    start();
  })();

  // a grade de produtos só é montada quando a pessoa abre "Produtos"
  // (ganho grande no primeiro carregamento) ou se a URL pedir
  abrirPelaURL();
  if (currentView === "produtos") renderGrid();
})();
