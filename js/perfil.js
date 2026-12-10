/* =====================================================================
   LYGLLYZ — PERFIL DO CLIENTE (Firebase Auth + /api/perfil)
   ===================================================================== */

import { FIREBASE, firebasePronto, loginGoogle } from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
let auth = null;
let authMod = null;
let user = null;
let perfil = null;
let phoneConfirmation = null;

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

function normalizaTelefone(v) {
  let d = String(v || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.length <= 11) d = "55" + d;
  if (d.length < 12 || d.length > 13) return "";
  return "+" + d;
}

function mensagemTelefone(e, padrao) {
  const c = (e && e.code) || "";
  if (c === "auth/invalid-phone-number") return "Número inválido. Use DDD + número.";
  if (c === "auth/too-many-requests") return "Muitas tentativas. Espere alguns minutos.";
  if (c === "auth/invalid-verification-code") return "Código incorreto. Confira e tente de novo.";
  if (c === "auth/quota-exceeded") return "Limite de SMS do dia atingido. Tente novamente amanhã.";
  if (c === "auth/operation-not-allowed") return "Login por celular ainda não está ativo.";
  if (c === "auth/unauthorized-domain") return "Domínio não autorizado no Firebase.";
  return padrao;
}

function setupPhoneLogin() {
  if (!auth || !authMod) return;
  renderPhoneForm();
}

function renderPhoneForm() {
  const box = $("perfilPhoneBox");
  if (!box) return;
  try {
    if (window.__perfilRecaptcha) window.__perfilRecaptcha.clear();
  } catch {}
  window.__perfilRecaptcha = null;
  phoneConfirmation = null;
  box.innerHTML = `
    <summary>Prefere entrar com o celular? 📱</summary>
    <p class="fid-hint">Vamos mandar um código por SMS. Não é cobrado nada.</p>
    <form id="perfilPhoneForm" class="fid-form">
      <label>Seu número com DDD
        <input id="perfilPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(27) 99999-9999" required />
      </label>
      <div id="perfilRecaptcha" class="fid-recaptcha"></div>
      <button type="submit" class="fid-btn fid-btn-green">Receber código</button>
    </form>`;
  box.open = true;
  $("perfilPhoneForm").addEventListener("submit", enviarSms);
}

async function enviarSms(ev) {
  ev.preventDefault();
  setErro("");
  const num = normalizaTelefone($("perfilPhone").value);
  if (!num) return setErro("Digite o número com DDD (ex.: 27 99999-9999).");
  const btn = ev.target.querySelector('button[type="submit"]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Enviando…";
  }
  try {
    if (!window.__perfilRecaptcha) {
      window.__perfilRecaptcha = new authMod.RecaptchaVerifier(auth, "perfilRecaptcha", {
        size: "invisible",
      });
    }
    phoneConfirmation = await authMod.signInWithPhoneNumber(
      auth,
      num,
      window.__perfilRecaptcha
    );
    telaCodigo();
  } catch (e) {
    setErro(mensagemTelefone(e, "Não foi possível enviar o SMS. Tente de novo em instantes."));
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Receber código";
    }
  }
}

function telaCodigo() {
  const box = $("perfilPhoneBox");
  if (!box) return;
  box.innerHTML = `
    <summary>Código enviado por SMS 📱</summary>
    <p class="fid-hint">Digite o código de 6 dígitos que chegou no seu celular.</p>
    <form id="perfilCodeForm" class="fid-form">
      <label>Código
        <input id="perfilCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" required />
      </label>
      <button type="submit" class="fid-btn fid-btn-green">Confirmar</button>
      <button type="button" id="perfilPhoneBack" class="fid-btn fid-btn-ghost">Trocar número</button>
    </form>`;
  box.open = true;
  $("perfilCodeForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    setErro("");
    try {
      await phoneConfirmation.confirm($("perfilCode").value.trim());
    } catch (e) {
      setErro(mensagemTelefone(e, "Código incorreto ou expirado."));
    }
  });
  $("perfilPhoneBack").addEventListener("click", renderPhoneForm);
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
  setupPhoneLogin();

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

  $("perfilCartaoCount").textContent = `${perfil.carimbos ?? 0} / ${perfil.ciclo || 10}`;
  $("perfilCartaoDisc").hidden = !perfil.descontoDisponivel;
  $("perfilCartaoPedido").textContent = "#" + (perfil.proximoDescontoEm ?? 11);
  $("perfilCartaoTotal").textContent = perfil.pedidos ?? 0;
  $("perfilCartaoNumero").textContent = perfil.cartao || "••••";
  renderStamps(perfil.carimbos, perfil.ciclo);
  const falta = Math.max(0, (perfil.ciclo || 10) - (perfil.carimbos || 0));
  $("perfilCartaoNext").textContent = perfil.descontoDisponivel
    ? "Seu próximo pedido já tem 15% de desconto! 🎉"
    : falta === 1
    ? "Falta 1 pedido para o seu 15%!"
    : `Faltam ${falta} pedidos para o 15% de desconto (no pedido #${perfil.proximoDescontoEm ?? 11}).`;

  $("perfilNomeInput").value = perfil.nome || "";
  $("perfilTelefoneInput").value = perfil.telefone || "";
  $("perfilEmailInput").value = perfil.email || "";

  renderPedidos(pedidos);
}

function renderStamps(carimbos, ciclo) {
  const n = Number(ciclo) || 10;
  const c = Math.max(0, Number(carimbos) || 0);
  const arr = [];
  for (let i = 0; i < n; i++) {
    arr.push(`<div class="fid-stamp${i < c ? " is-on" : ""}">${i < c ? "🦎" : ""}</div>`);
  }
  arr.push('<div class="fid-stamp is-bonus">15%</div>');
  const box = $("perfilStamps");
  if (box) box.innerHTML = arr.join("");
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
