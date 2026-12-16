// ===== نقطة بداية شاشة الكاشير =====
import { isConfigured } from "./db.js";
import { signIn, signOut, currentRole } from "./auth.js";
import { t, setLang, getLang } from "./i18n.js";
import { state, loadData } from "./pos-state.js";
import { renderCats, renderMenu } from "./pos-menu.js";
import { buildCart, refreshCart } from "./pos-cart.js";
import { toast } from "./ui.js";

const $ = (id) => document.getElementById(id);
const ROLES = ["cashier", "admin"];   // الأدمن كمان يقدر يفتح شاشة الكاشير

// إعادة رسم كل الأجزاء (بتتنده بعد أي تغيير)
function renderAll() {
  renderCats($("cats"), renderAll);
  renderMenu($("menu"), renderAll);
  refreshCart(renderAll);
}

function applyLang(lang) {
  setLang(lang);
  document.title = "Healthy Drink | Cashier";
  document.querySelectorAll(".lang-btn").forEach((b) => (b.textContent = t("lang_btn")));
}

async function showApp(role) {
  state.role = role;
  $("login-view").hidden = true; $("app-view").hidden = false;
  $("admin-link").hidden = role !== "admin";
  try { await loadData(); } catch (e) { return toast(e.message); }
  $("shop-title").textContent = !state.settings.shop_name || state.settings.shop_name === "اسم المحل" ? "Healthy Drink" : state.settings.shop_name;
  buildCart($("cart"), renderAll);
  renderAll();
}
const showLogin = () => { $("app-view").hidden = true; $("login-view").hidden = false; };

// ----- الأحداث -----
$("logout-btn").addEventListener("click", async () => { await signOut(); state.cart.length = 0; showLogin(); });
document.querySelectorAll(".lang-btn").forEach((b) => b.addEventListener("click", () => {
  applyLang(getLang() === "ar" ? "en" : "ar");
  $("login-error").textContent = "";
  if (!$("app-view").hidden) { buildCart($("cart"), renderAll); renderAll(); }   // نعيد البناء باللغة الجديدة
}));
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("login-error").textContent = "";
  const f = new FormData(e.target);
  try { const role = await signIn(f.get("email"), f.get("password"), ROLES); e.target.reset(); showApp(role); }
  catch (ex) { $("login-error").textContent = ex.message; }
});

// ----- البداية -----
applyLang(getLang());
if (!isConfigured) {
  document.body.innerHTML = `<p style="padding:2rem;font-family:sans-serif">${t("need_config")}</p>`;
} else {
  const role = await currentRole(ROLES);
  role ? showApp(role) : showLogin();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("service-worker.js");
}
