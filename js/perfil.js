/* =====================================================================
   LYGLLYZ — PERFIL DO CLIENTE (Firebase Auth + /api/perfil)
   ===================================================================== */

import { FIREBASE, firebasePronto, loginGoogle } from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
let auth = null;
let authMod = null;
let user = null;
let perfil = null;

const fmt = (n) => "R$ " + Number(n || 0).toFixed(2).replace(".", ",");
const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function dataBR(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("pt-BR");
}

function iniciais(nome) {
  const parts = String(nome || "").trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => (p[0] || "").toUpperCase()).join("") || "?";
}

function nomeProvedor(p) {
  if (p === "google.com") return "Google";
  if (p === "phone") return "Celular";
  if (!p) return "Conta";
  return p;
}

async function init() {
  if (!firebasePronto()) {
    showLogin("O perfil ainda está sendo configurado. Fale com a loja no WhatsApp.");
    return;
  }

  const [{ initializeApp }, am] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js"),
  ]);
  authMod = am;
  const app = initializeApp(FIREBASE, "lygllyz");
  auth = am.getAuth(app);

  $("perfilGoogleBtn").addEventListener("click", async () => {
    setErro("");
    try {
      await loginGoogle();
    } catch (e) {
      if (e && /popup-closed|cancelled/.test(e.code || "")) return;
      setErro("Não foi possível entrar com o Google. Tente de novo.");
    }
  });

  $("perfilSair").addEventListener("click", () => am.signOut(auth));
  $("perfilForm").addEventListener("submit", salvarPerfil);

  am.onAuthStateChanged(auth, async (u) => {
    user = u;
    if (!u) {
      showLogin();
      return;
    }
    $("perfilLogin").hidden = true;
    $("perfilApp").hidden = false;
    $("perfilSair").hidden = false;
    try {
      await carregar();
    } catch (e) {
      setErro(e.message);
    }
  });
}

function showLogin(msg) {
  $("perfilLogin").hidden = false;
  $("perfilApp").hidden = true;
  $("perfilSair").hidden = true;
  if (msg) setErro(msg);
}

function setErro(msg) {
  const el = $("perfilErro");
  if (!el) return;
  el.textContent = msg || "";
  el.hidden = !msg;
}

async function token() {
  if (!user) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

async function api(method, body) {
  const t = await token();
  if (!t) throw new Error("Faça login para continuar.");
  const res = await fetch("/api/perfil", {
    method,
    headers: {
      Authorization: "Bearer " + t,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || "Falha ao carregar o perfil.");
  return d;
}

async function carregar() {
  setErro("");
  const d = await api("GET");
  perfil = d.perfil;
  render(d.pedidos || []);
}

function render(pedidos) {
  if (!perfil) return;
  const nome = perfil.nome || "Cliente";
  $("perfilNome").textContent = nome;
  $("perfilEmail").textContent = perfil.email || "E-mail não cadastrado";
  $("perfilTelefone").textContent = perfil.telefone || "Telefone não cadastrado";
  $("perfilProvedor").textContent = nomeProvedor(perfil.provedor);
  $("perfilDesde").textContent = perfil.criadoEm ? "Cliente desde " + dataBR(perfil.criadoEm) : "";

  $("perfilIniciais").textContent = iniciais(nome);
  const foto = $("perfilFoto");
  if (perfil.foto) {
    foto.src = perfil.foto;
    foto.hidden = false;
    $("perfilIniciais").hidden = true;
    foto.onerror = () => {
      foto.hidden = true;
      $("perfilIniciais").hidden = false;
    };
  } else {
    foto.hidden = true;
    $("perfilIniciais").hidden = false;
  }

  $("perfilPedidosCount").textContent = perfil.pedidos ?? 0;
  $("perfilCarimbos").textContent = `${perfil.carimbos ?? 0} / ${perfil.ciclo || 10}`;
  $("perfilProximo").textContent = "#" + (perfil.proximoDescontoEm ?? 11);
  $("perfilCartao").textContent = perfil.cartao || "••••";

  $("perfilNomeInput").value = perfil.nome || "";
  $("perfilTelefoneInput").value = perfil.telefone || "";
  $("perfilEmailInput").value = perfil.email || "";

  renderPedidos(pedidos);
}

function renderPedidos(pedidos) {
  const box = $("perfilPedidosList");
  const vazio = $("perfilPedidosVazio");
  if (!pedidos.length) {
    box.innerHTML = "";
    vazio.hidden = false;
    return;
  }
  vazio.hidden = true;
  box.innerHTML = pedidos
    .map((p) => {
      const ok = p.confirmado === true;
      return `<article class="pedido-item">
        <div class="pedido-top">
          <strong>#${esc(p.numero ?? "—")} · ${esc(p.codigo || "")}</strong>
          <span class="pedido-status ${ok ? "ok" : "pend"}">${ok ? "Confirmado" : "Aguardando"}</span>
        </div>
        <p class="pedido-resumo">${esc(p.resumo || "Pedido")}</p>
        <div class="pedido-foot">
          <span>${dataBR(p.criadoEm)}</span>
          <span>${p.valor ? fmt(p.valor) : ""}</span>
        </div>
      </article>`;
    })
    .join("");
}

async function salvarPerfil(ev) {
  ev.preventDefault();
  const btn = ev.target.querySelector('button[type="submit"]');
  const nome = $("perfilNomeInput").value.trim();
  const telefone = $("perfilTelefoneInput").value.trim();
  if (!nome) return setErro("Informe seu nome.");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Salvando…";
  }
  try {
    await api("PUT", { nome, telefone });
    await carregar();
    const ok = $("perfilSalvo");
    ok.hidden = false;
    setTimeout(() => (ok.hidden = true), 3000);
  } catch (e) {
    setErro(e.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Salvar dados";
    }
  }
}

init();
