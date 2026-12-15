// ===== قسم الأصناف (الاسم، السعر، التصنيف، المخزون) =====
import { db } from "./db.js";
import { h, toast, money, openDialog, downloadCsv } from "./ui.js";

let categories = [], items = [];
const filters = { q: "", cat: "" };

export async function renderItems(root) {
  const [c, i] = await Promise.all([
    db.from("categories").select("*").order("sort_order").order("name"),
    db.from("items").select("*").order("name"),
  ]);
  if (c.error || i.error) return root.replaceChildren(h("p", { class: "error" }, (c.error || i.error).message));
  categories = c.data; items = i.data;
  draw(root);
}

// اسم التصنيف للعرض: "رئيسي › فرعي"
function catLabel(id) {
  const c = categories.find((x) => x.id === id);
  if (!c) return "—";
  const p = categories.find((x) => x.id === c.parent_id);
  return p ? `${p.name} › ${c.name}` : c.name;
}

// رسم الشاشة: أدوات البحث + الجدول
function draw(root) {
  const shown = items.filter((it) =>
    it.name.toLowerCase().includes(filters.q.toLowerCase()) &&
    (!filters.cat || it.category_id === filters.cat));

  const catSelect = h("select", { onchange: (e) => { filters.cat = e.target.value; draw(root); } },
    h("option", { value: "" }, "كل التصنيفات"),
    categories.map((c) => h("option", { value: c.id, selected: filters.cat === c.id }, catLabel(c.id))));

  const search = h("input", { placeholder: "ابحث باسم الصنف", value: filters.q,
    oninput: (e) => { filters.q = e.target.value; draw(root); search.focus?.(); } });

  const rows = shown.map((it) =>
    h("tr", { class: it.is_active ? "" : "inactive" },
      h("td", {}, it.name),
      h("td", {}, catLabel(it.category_id)),
      h("td", {}, money(it.price)),
      h("td", {}, it.track_stock
        ? h("span", { class: "badge" + (it.stock_qty <= it.low_stock_at ? " low" : "") }, String(it.stock_qty))
        : "—"),
      h("td", {}, it.is_active ? "شغال" : "معطّل"),
      h("td", {}, h("div", { class: "actions" },
        h("button", { class: "btn small", onclick: () => itemDialog(root, it) }, "تعديل"),
        h("button", { class: "btn small danger", onclick: () => remove(root, it) }, "مسح")))));

  root.replaceChildren(
    h("div", { class: "toolbar" }, search, catSelect,
      h("button", { class: "btn primary", onclick: () => itemDialog(root, null) }, "+ صنف جديد"),
      h("button", { class: "btn", onclick: () => downloadCsv("items.csv", items) }, "تصدير CSV")),
    h("div", { class: "card table-wrap" },
      h("table", {},
        h("thead", {}, h("tr", {}, ["الصنف", "التصنيف", "السعر", "المخزون", "الحالة", ""].map((t) => h("th", {}, t)))),
        h("tbody", {}, rows.length ? rows : h("tr", {}, h("td", { colspan: 6, class: "muted" }, "مفيش أصناف مطابقة"))))));
  // بنرجّع التركيز لخانة البحث عشان الكتابة متتقطعش
  const s = root.querySelector("input[placeholder]"); if (filters.q && s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
}

// نافذة إضافة / تعديل صنف (it = null يعني صنف جديد)
function itemDialog(root, it) {
  if (!categories.length) return toast("ضيف تصنيف الأول من تبويب التصنيفات");
  const v = it ?? { name: "", price: "", category_id: categories[0].id, track_stock: false, stock_qty: 0, low_stock_at: 0, is_active: true };
  openDialog(it ? "تعديل صنف" : "صنف جديد", [
    h("label", {}, "اسم الصنف", h("input", { name: "name", required: true, value: v.name })),
    h("label", {}, "السعر (قبل الضريبة والخدمة)", h("input", { name: "price", type: "number", step: "0.01", min: "0", required: true, value: v.price })),
    h("label", {}, "التصنيف", h("select", { name: "category_id" },
      categories.map((c) => h("option", { value: c.id, selected: c.id === v.category_id }, catLabel(c.id))))),
    h("label", { class: "check" }, h("input", { name: "track_stock", type: "checkbox", checked: v.track_stock }), "تتبّع المخزون لهذا الصنف"),
    h("label", {}, "الكمية الحالية", h("input", { name: "stock_qty", type: "number", step: "0.01", value: v.stock_qty })),
    h("label", {}, "نبّهني لما الكمية توصل لـ", h("input", { name: "low_stock_at", type: "number", step: "0.01", value: v.low_stock_at })),
    h("label", { class: "check" }, h("input", { name: "is_active", type: "checkbox", checked: v.is_active }), "الصنف شغال (يظهر للكاشير)"),
  ], async (f) => {
    const payload = {
      name: f.get("name").trim(), price: Number(f.get("price")), category_id: f.get("category_id"),
      track_stock: f.get("track_stock") === "on", stock_qty: Number(f.get("stock_qty") || 0),
      low_stock_at: Number(f.get("low_stock_at") || 0), is_active: f.get("is_active") === "on",
    };
    const q = it ? db.from("items").update(payload).eq("id", it.id) : db.from("items").insert(payload);
    const { error } = await q;
    if (error) throw error;
    toast("تم الحفظ"); renderItems(root);
  });
}

async function remove(root, it) {
  if (!confirm(`مسح "${it.name}"؟ (لو اتباع قبل كده الأفضل تعطّله)`)) return;
  const { error } = await db.from("items").delete().eq("id", it.id);
  error ? toast("الصنف موجود في أوردرات سابقة. عطّله بدل المسح") : renderItems(root);
}
