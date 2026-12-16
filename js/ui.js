// ===== أدوات مشتركة للواجهة =====
import { t } from "./i18n.js";

// h("div", {class:"card"}, "نص", عنصر) → بينشئ عنصر HTML من غير innerHTML (آمن من الحقن)
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

// رسالة صغيرة بتظهر تحت الشاشة 2.5 ثانية
let toastTimer;
export function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2500);
}

// تنسيق الفلوس: 25 → "25.00"
export const money = (n) => Number(n ?? 0).toFixed(2);

// ===== تصدير CSV: ملف بيفتح في Excel و Power BI بالعربي سليم =====
export function downloadCsv(filename, rows) {
  if (!rows.length) return toast(t("no_data"));
  const cols = Object.keys(rows[0]);
  const esc = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const lines = [cols.map(esc).join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))];
  // "\uFEFF" علامة بتخلّي Excel يقرا الحروف العربي صح
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const a = h("a", { href: URL.createObjectURL(blob), download: filename });
  a.click();
  URL.revokeObjectURL(a.href);
}

// نافذة منبثقة جاهزة: بتاخد عنوان + محتوى + دالة الحفظ
export function openDialog(title, bodyNodes, onSave) {
  const dlg = h("dialog");
  const err = h("p", { class: "error", role: "alert" });
  const form = h("form", { method: "dialog" },
    h("h2", {}, title), ...bodyNodes, err,
    h("div", { class: "dialog-actions" },
      h("button", { class: "btn primary", type: "submit" }, t("save")),
      h("button", { class: "btn", type: "button", onclick: () => dlg.close() }, t("cancel"))));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try { await onSave(new FormData(form)); dlg.close(); }
    catch (ex) { err.textContent = ex.message; }   // أي خطأ بيظهر جوه النافذة
  });
  dlg.append(form);
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

// ===== تصغير صورة لمربع 240px (JPEG ~15KB) عشان تتخزن في الداتابيز كنص =====
export async function fileToSquareDataUrl(file, size = 240) {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);                 // قص من النص لمربع
  const canvas = h("canvas", { width: size, height: size });
  canvas.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.82);
}

// ===== تحميل مكتبة SheetJS (Excel) مرة واحدة وقت الحاجة بس =====
export function loadXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return new Promise((resolve, reject) => {
    const s = h("script", { src: "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js" });
    s.onload = () => resolve(window.XLSX);
    s.onerror = () => reject(new Error(t("ord_xlsx_err")));
    document.head.append(s);
  });
}
