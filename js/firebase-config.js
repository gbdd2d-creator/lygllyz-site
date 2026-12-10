/* =====================================================================
   LYGLLYZ — FIREBASE (config pública do cliente)
   Troque os valores pelas chaves do seu app Web no console do Firebase.
   Estas chaves são públicas por natureza (a proteção real está nas regras
   do Firestore em firestore.rules e na API em /api).
   ===================================================================== */

export const FIREBASE = {
  apiKey: "AIzaSyAM7Dlqu5Pa1vK21flclKy-MA4tn06NSPA",
  authDomain: "lygllyz-tabacaria.firebaseapp.com",
  projectId: "lygllyz-tabacaria",
  storageBucket: "lygllyz-tabacaria.firebasestorage.app",
  messagingSenderId: "439728313846",
  appId: "1:439728313846:web:5c082d1b2712443251a3d7",
  measurementId: "G-748WXLDSTC",
};

/* Caminho da página do cartão de fidelidade */
export const FID_URL = "fidelidade.html";

/* Fidelidade: regra do cartão (deve bater com api/_fidelidade.js) */
export const FID_REGRA = { ciclo: 10, desconto: 15 };

export const firebasePronto = () =>
  !/^COLE_AQUI/.test(FIREBASE.apiKey || "") && !/^COLE_AQUI/.test(FIREBASE.appId || "");

/**
 * Login com o Google (compartilhado entre o site e a página do cartão).
 * O SDK só é baixado quando o usuário clica em "Entrar com Google".
 */
export async function loginGoogle() {
  if (!firebasePronto()) throw new Error("Login ainda não configurado.");
  const [{ initializeApp }, auth] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js"),
  ]);
  const app = initializeApp(FIREBASE, "lygllyz");
  const a = auth.getAuth(app);
  const provider = new auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return auth.signInWithPopup(a, provider);
}
