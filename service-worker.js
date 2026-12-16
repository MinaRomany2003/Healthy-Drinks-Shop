/* الـ Service Worker: بيخزّن ملفات الواجهة عشان التطبيق يفتح بسرعة.
   مهم: الداتا نفسها (Supabase) عمرها ما بتتخزن هنا، دايمًا بتتجاب أونلاين.
   لما تغيّر أي ملف في المشروع، غيّر رقم VERSION عشان المتصفح يحدّث النسخة. */
const VERSION = "admin-v5";
const SHELL = [
  "./", "./index.html", "./cashier.html", "./css/styles.css", "./css/cashier.css",
  "./js/app.js", "./js/i18n.js", "./js/auth.js", "./js/config.js", "./js/db.js", "./js/ui.js",
  "./js/orders.js", "./js/cashier-app.js", "./js/pos-state.js", "./js/pos-menu.js", "./js/pos-cart.js", "./js/pos-receipt.js", "./js/items.js", "./js/categories.js", "./js/settings.js",
  "./icons/icon-192.png", "./icons/icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  // مسح النسخ القديمة
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  // أي طلب مش لنفس الموقع (زي Supabase) أو مش GET بنسيبه يعدّي زي ما هو
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // الشبكة الأول، ولو مفيش نت نرجع للنسخة المخزّنة
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
