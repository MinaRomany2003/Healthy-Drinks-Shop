// ===== قسم الأوردرات: كل الأوردرات اللي اتعملت + تصدير Excel =====
import { db } from "./db.js";
import { t, getLang } from "./i18n.js";
import { h, toast, money } from "./ui.js";

const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
// الفلتر الافتراضي: آخر 7 أيام
const range = { from: ymd(new Date(Date.now() - 6 * 864e5)), to: ymd(new Date()) };
let orders = [];

// بنجيب الأوردرات في الفترة المختارة (على دفعات 1000 عشان حد Supabase)
async function fetchOrders() {
  const start = new Date(range.from + "T00:00:00");
  const end = new Date(range.to + "T00:00:00"); end.setDate(end.getDate() + 1);   // لحد نهاية يوم "إلى"
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("orders")
      .select("id,order_no,created_at,total,customers(name,phone),order_items(item_name,qty,unit_price)")
      .gte("created_at", start.toISOString()).lt("created_at", end.toISOString())
      .order("created_at", { ascending: false }).range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

export async function renderOrders(root) {
  try { orders = await fetchOrders(); }
  catch (e) { return root.replaceChildren(h("p", { class: "error" }, e.message)); }

  const dateInput = (key, labelKey) =>
    h("label", {}, t(labelKey), h("input", { type: "date", value: range[key],
      onchange: (e) => { range[key] = e.target.value; renderOrders(root); } }));

  const sum = orders.reduce((s, o) => s + Number(o.total), 0);
  const summary = (o) => o.order_items.map((l) => `${l.qty}× ${l.item_name}`).join("، ");
  const when = (o) => new Date(o.created_at).toLocaleString(getLang() === "ar" ? "ar-EG-u-nu-latn" : "en-GB",
    { dateStyle: "short", timeStyle: "short" });

  const rows = orders.map((o) => h("tr", {},
    h("td", {}, "#" + o.order_no), h("td", {}, when(o)),
    h("td", {}, o.customers ? [o.customers.name, o.customers.phone].filter(Boolean).join(" • ") : "—"),
    h("td", { style: "white-space:normal;min-width:220px" }, summary(o)),
    h("td", {}, money(o.total))));

  root.replaceChildren(
    h("div", { class: "toolbar" }, dateInput("from", "ord_from"), dateInput("to", "ord_to"),
      h("button", { class: "btn", onclick: () => renderOrders(root) }, t("ord_refresh")),
      h("button", { class: "btn primary", onclick: () => exportXlsx().catch((e) => toast(e.message)) }, t("ord_export"))),
    h("p", { class: "muted" }, t("ord_summary", { count: orders.length, total: money(sum) })),
    h("div", { class: "card table-wrap" }, h("table", {},
      h("thead", {}, h("tr", {}, ["th_no", "th_date", "th_customer", "th_lines", "th_total"].map((k) => h("th", {}, t(k))))),
      h("tbody", {}, rows.length ? rows : h("tr", {}, h("td", { colspan: 5, class: "muted" }, t("ord_empty")))))));
}

// تحميل مكتبة SheetJS مرة واحدة وقت الحاجة بس (من cdnjs)
function loadXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return new Promise((resolve, reject) => {
    const s = h("script", { src: "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js" });
    s.onload = () => resolve(window.XLSX);
    s.onerror = () => reject(new Error(t("ord_xlsx_err")));
    document.head.append(s);
  });
}

// ملف Excel فيه شيتين: Orders (سطر لكل أوردر) و Lines (سطر لكل صنف في أوردر)
async function exportXlsx() {
  if (!orders.length) return toast(t("no_data"));
  const XLSX = await loadXlsx();
  const ordersSheet = orders.map((o) => {
    const d = new Date(o.created_at);
    return { order_no: o.order_no, date: ymd(d), time: hm(d), customer: o.customers?.name ?? "", phone: o.customers?.phone ?? "",
             items_count: o.order_items.reduce((s, l) => s + l.qty, 0), total: Number(o.total) };
  });
  const linesSheet = orders.flatMap((o) => {
    const d = new Date(o.created_at);
    return o.order_items.map((l) => ({ order_no: o.order_no, date: ymd(d), time: hm(d), item: l.item_name,
             qty: l.qty, unit_price: Number(l.unit_price), line_total: l.qty * Number(l.unit_price) }));
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ordersSheet), "Orders");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(linesSheet), "Lines");
  XLSX.writeFile(wb, `orders_${range.from}_to_${range.to}.xlsx`);
}
