// ===== نقطة البداية: بتربط كل الأقسام ببعض =====
import { db, isConfigured } from "./db.js";
import { signIn, signOut, hasAdminSession } from "./auth.js";
import { renderItems } from "./items.js";
import { renderCategories } from "./categories.js";
import { renderSettings } from "./settings.js";

const $ = (id) => document.getElementById(id);
const tabs = { items: renderItems, categories: renderCategories, settings: renderSettings };
let current = "items";

// فتح تبويب: بنلوّن الزر النشط وننده الدالة بتاعة القسم
function openTab(name) {
  current = name;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  $("content").replaceChildren();
  tabs[name]($("content"));
}

// التبديل بين شاشة الدخول والتطبيق
async function showApp() {
  $("login-view").hidden = true;
  $("app-view").hidden = false;
  const { data } = await db.from("settings").select("shop_name").eq("id", 1).single();
  if (data) $("shop-title").textContent = data.shop_name;
  openTab(current);
}
const showLogin = () => { $("app-view").hidden = true; $("login-view").hidden = false; };

// ----- الأحداث -----
$("tabs").addEventListener("click", (e) => e.target.dataset.tab && openTab(e.target.dataset.tab));
$("logout-btn").addEventListener("click", async () => { await signOut(); showLogin(); });
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("login-error").textContent = "";
  const f = new FormData(e.target);
  try { await signIn(f.get("email"), f.get("password")); e.target.reset(); showApp(); }
  catch (ex) { $("login-error").textContent = ex.message; }
});

// ----- البداية -----
if (!isConfigured) {
  document.body.innerHTML = '<p style="padding:2rem;font-family:sans-serif" dir="rtl">املا SUPABASE_URL و SUPABASE_ANON_KEY في ملف js/config.js الأول. الخطوات في README-AR.md</p>';
} else {
  (await hasAdminSession()) ? showApp() : showLogin();
  // تسجيل الـ Service Worker عشان التطبيق يتثبّت (PWA)
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("service-worker.js");
}
