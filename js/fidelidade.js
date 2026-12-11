/* =====================================================================
   LYGLLYZ — FIDELIDADE (Firebase Auth: Google + telefone)
   • Firebase SDK carregado só quando necessário (import dinâmico)
   • O cartão vem do servidor (/api/fidelidade) autenticado pelo idToken
   ===================================================================== */

import { FIREBASE, FID_URL, FID_REGRA, firebasePronto } from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
let _auth = null;
let _fb = null;

async function firebase() {
  if (_auth) return _auth;
  const [{ initializeApp }, { getAuth, setPersistence, browserLocalPersistence }] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js"),
  ]);
  _fb = initializeApp(FIREBASE, "lygllyz-fidelidade");
  _auth = getAuth(_fb);
  try {
    await setPersistence(_auth, browserLocalPersistence);
  } catch {}
  return _auth;
}

async function googleProvider() {
  const { GoogleAuthProvider } = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js");
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  return p;
}

/** Chama a API do site com o token do usuário logado. */
export async function apiFidelidade(method = "GET", body) {
  const auth = await firebase();
  const user = auth.currentUser;
  if (!user) throw new Error("Faça login para usar o cartão.");
  const token = await user.getIdToken();
  const res = await fetch("/api/fidelidade", {
    method,
    headers: {
      Authorization: "Bearer " + token,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Falha ao falar com a loja.");
  return data;
}

/** Observa o login (chame uma vez no site). */
export async function observarLogin(cb) {
  if (!firebasePronto()) return () => {};
  const { onAuthStateChanged } = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js");
  const auth = await firebase();
  return onAuthStateChanged(auth, cb);
}

export async function usuarioAtual() {
  if (!firebasePronto()) return null;
  const auth = await firebase();
  return auth.currentUser;
}

export async function logout() {
  const { signOut } = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js");
  const auth = await firebase();
  await signOut(auth);
}

/* =====================================================================
   PÁGINA DO CARTãO (fidelidade.html)
   ===================================================================== */
if (document.getElementById("fidLogin")) initPagina();

async function initPagina() {
  const { ciclo } = FID_REGRA;

  const show = (id, on) => {
    const el = $(id);
    if (el) el.hidden = !on;
  };
  const setErr = (id, msg) => {
    const el = $(id);
    if (!el) return;
    el.textContent = msg || "";
    el.hidden = !msg;
  };

  if (!firebasePronto()) {
    show("fidLogin", true);
    setErr("fidError", "O cartão ainda está sendo configurado. Fale com a loja no WhatsApp.");
    $("fidGoogleBtn").hidden = true;
    $("fidPhoneBox").hidden = true;
    return;
  }

  /* ---- botão Google ---- */
  try {
    const { signInWithPopup } = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js");
    const auth = await firebase();
    $("fidGoogleBtn").addEventListener("click", async () => {
      setErr("fidError", "");
      try {
        await signInWithPopup(auth, await googleProvider());
      } catch (e) {
        if (e && (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request")) return;
        setErr("fidError", "Não foi possível entrar com o Google. Tente o celular ou o WhatsApp da loja.");
      }
    });
  } catch {
    $("fidGoogleBtn").hidden = true;
  }

  /* ---- login por telefone ---- */
  let confirmation = null;
  const scrPhone = () => {
    const box = $("fidPhoneBox");
    box.innerHTML = `
      <summary>Prefere entrar com o celular? 📱</summary>
      <p class="fid-hint">Vamos mandar um código por SMS. Não é cobrado nada.</p>
      <form id="fidPhoneForm" class="fid-form">
        <label>Seu número com DDD
          <input id="fidPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(27) 99999-9999" required />
        </label>
        <div id="fidRecaptcha" class="fid-recaptcha"></div>
        <button type="submit" class="fid-btn fid-btn-green">Receber código</button>
      </form>`;
    box.open = true;
    box.querySelector("form").addEventListener("submit", enviarSms);
  };

  async function enviarSms(ev) {
    ev.preventDefault();
    setErr("fidError", "");
    const num = normalizaTelefone($("fidPhone").value);
    if (!num) return setErr("fidError", "Digite o número com DDD (ex.: 27 99999-9999).");
    try {
      const mod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js");
      const auth = await firebase();
      const { RecaptchaVerifier } = mod;
      if (!window.__lygRecaptcha) {
        window.__lygRecaptcha = new RecaptchaVerifier(auth, "fidRecaptcha", { size: "invisible" });
      }
      confirmation = await mod.signInWithPhoneNumber(auth, num, window.__lygRecaptcha);
      telaCodigo();
    } catch (e) {
      console.warn(e);
      setErr("fidError", mensagemErro(e, "Não foi possível enviar o SMS. Tente de novo em instantes."));
    }
  }

  function telaCodigo() {
    const box = $("fidPhoneBox");
    box.innerHTML = `
      <p class="fid-hint">Digite o código que chegou por SMS.</p>
      <form id="fidCodeForm" class="fid-form">
        <label>Código de 6 dígitos
          <input id="fidCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" required />
        </label>
        <button type="submit" class="fid-btn fid-btn-green">Confirmar</button>
        <button type="button" id="fidBack" class="fid-link">Trocar número</button>
      </form>`;
    box.open = true;
    box.querySelector("form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      setErr("fidError", "");
      try {
        await confirmation.confirm($("fidCode").value.trim());
      } catch (e) {
        setErr("fidError", mensagemErro(e, "Código incorreto ou expirado."));
      }
    });
    $("fidBack").addEventListener("click", () => {
      confirmation = null;
      scrPhone();
    });
  }

  scrPhone();

  /* ---- estado do login ---- */
  const { onAuthStateChanged, signOut } = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js");
  const auth = await firebase();

  $("fidLogout")?.addEventListener("click", () => signOut(auth));

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      show("fidLogin", true);
      show("fidCard", false);
      setErr("fidError", "");
      return;
    }
    show("fidLogin", false);
    show("fidCard", true);
    $("fidHello").textContent = "Olá, " + (user.displayName || user.phoneNumber || "cliente") + "!";
    await carregarCartao();
  });

  async function carregarCartao() {
    setErr("fidErrorCard", "");
    try {
      const d = await apiFidelidade("GET");
      pintar(d);
    } catch (e) {
      setErr("fidErrorCard", e.message);
    }
  }

  function pintar(d) {
    const carimbos = Number(d.carimbos || 0);
    $("fidCount").textContent = carimbos + " / " + (d.ciclo || ciclo);
    $("fidTotal").textContent = d.pedidos ?? 0;
    $("fidPedidoDesconto").textContent = "#" + (d.proximoDescontoEm ?? 11);
    $("fidNumero").textContent = d.cartao || "••••";
    $("fidNumero2").textContent = d.cartao || "••••";
    $("fidDisc").hidden = !d.descontoDisponivel;

    const n = d.ciclo || ciclo;
    const stamps = [];
    for (let i = 0; i < n; i++) {
      stamps.push(`<div class="fid-stamp${i < carimbos ? " is-on" : ""}">${i < carimbos ? "🦎" : ""}</div>`);
    }
    stamps.push(`<div class="fid-stamp is-bonus">15%</div>`);
    $("fidStamps").innerHTML = stamps.join("");

    const falta = Math.max(0, n - carimbos);
    $("fidNext").textContent = d.descontoDisponivel
      ? "Seu próximo pedido já tem 15% de desconto! 🎉"
      : falta === 1
      ? "Falta 1 pedido para o seu 15%!"
      : `Faltam ${falta} pedidos para o 15% de desconto (no pedido #${d.proximoDescontoEm}).`;
  }
}

/* normaliza pra formato E.164 (assume Brasil +55 se não vier) */
function normalizaTelefone(v) {
  let d = String(v || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.length <= 11) d = "55" + d;
  if (d.length < 12 || d.length > 13) return "";
  return "+" + d;
}

function mensagemErro(e, padrao) {
  const c = (e && e.code) || "";
  if (c === "auth/invalid-phone-number") return "Número inválido. Use DDD + número.";
  if (c === "auth/too-many-requests") return "Muitas tentativas. Espere alguns minutos.";
  if (c === "auth/invalid-verification-code") return "Código incorreto. Confira e tente de novo.";
  if (c === "auth/quota-exceeded") return "Limite de SMS atingido hoje. Tente amanhã ou fale com a loja.";
  return padrao;
}

/* exportado para o site principal (a página do cartão usa o bloco acima) */
export { FID_URL, firebasePronto };
