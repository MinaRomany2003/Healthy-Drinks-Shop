// ===== نقطة البداية: بتربط كل الأقسام ببعض =====
import { db, isConfigured } from "./db.js";
import { signIn, signOut, currentRole } from "./auth.js";
import { t, setLang, getLang } from "./i18n.js";
import { renderOrders } from "./orders.js";
import { renderItems } from "./items.js";
import { renderCategories } from "./categories.js";
import { renderSettings } from "./settings.js";

const $ = (id) => document.getElementById(id);
const tabs = { orders: renderOrders, items: renderItems, categories: renderCategories, settings: renderSettings };
const DEFAULT_SHOP = "Healthy Drink";
let current = "orders";

// نطبّق اللغة المحفوظة ونكتب نص زر تبديل اللغة
function applyLang(lang) {
  setLang(lang);
  document.querySelectorAll(".lang-btn").forEach((b) => (b.textContent = t("lang_btn")));
}

// فتح تبويب: بنلوّن الزر النشط ونحرّك المحتوى حركة دخول خفيفة وننده دالة القسم
function openTab(name) {
  current = name;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  const c = $("content");
  c.classList.remove("swap"); void c.offsetWidth; c.classList.add("swap");   // إعادة تشغيل الأنيميشن
  c.replaceChildren();
  tabs[name](c);
}

// التبديل بين شاشة الدخول والتطبيق
async function showApp() {
  $("login-view").hidden = true;
  $("app-view").hidden = false;
  const { data } = await db.from("settings").select("shop_name").eq("id", 1).single();
  // لو الاسم لسه الافتراضي القديم، نعرض Healthy Drink لحد ما تغيّره من الإعدادات
  $("shop-title").textContent = !data?.shop_name || data.shop_name === "اسم المحل" ? DEFAULT_SHOP : data.shop_name;
  openTab(current);
}
const showLogin = () => { $("app-view").hidden = true; $("login-view").hidden = false; };

// ----- الأحداث -----
$("tabs").addEventListener("click", (e) => e.target.dataset.tab && openTab(e.target.dataset.tab));
$("logout-btn").addEventListener("click", async () => { await signOut(); showLogin(); });
document.querySelectorAll(".lang-btn").forEach((b) => b.addEventListener("click", () => {
  applyLang(getLang() === "ar" ? "en" : "ar");
  $("login-error").textContent = "";
  if (!$("app-view").hidden) openTab(current);   // نعيد رسم القسم الحالي باللغة الجديدة
}));
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("login-error").textContent = "";
  const f = new FormData(e.target);
  try { await signIn(f.get("email"), f.get("password")); e.target.reset(); showApp(); }
  catch (ex) { $("login-error").textContent = ex.message; }
});

// ----- البداية -----
applyLang(getLang());
if (!isConfigured) {
  document.body.innerHTML = `<p style="padding:2rem;font-family:sans-serif;color:#E9F3F9">${t("need_config")}</p>`;
} else {
  (await currentRole()) ? showApp() : showLogin();
  // تسجيل الـ Service Worker عشان التطبيق يتثبّت (PWA)
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("service-worker.js");
}
