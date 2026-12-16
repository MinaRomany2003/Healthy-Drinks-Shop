// ===== قسم الأصناف (الاسم، السعر، التصنيف، المخزون) =====
import { db } from "./db.js";
import { t } from "./i18n.js";
import { h, toast, money, openDialog, downloadCsv } from "./ui.js";

let categories = [], items = [];
const filters = { q: "", cat: "" };

export async function renderItems(root) {
  const [c, i] = await Promise.all([
    db.from("categories").select("id,parent_id,name,sort_order").order("sort_order").order("name"),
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
    h("option", { value: "" }, t("all_cats")),
    categories.map((c) => h("option", { value: c.id, selected: filters.cat === c.id }, catLabel(c.id))));

  const search = h("input", { class: "search", placeholder: t("search_ph"), value: filters.q,
    oninput: (e) => { filters.q = e.target.value; draw(root); } });

  const rows = shown.map((it) =>
    h("tr", { class: it.is_active ? "" : "inactive" },
      h("td", {}, it.name),
      h("td", {}, catLabel(it.category_id)),
      h("td", {}, money(it.price)),
      h("td", {}, it.track_stock
        ? h("span", { class: "badge" + (it.stock_qty <= it.low_stock_at ? " low" : "") }, String(it.stock_qty))
        : "—"),
      h("td", {}, h("span", { class: "badge" + (it.is_active ? " on" : "") }, t(it.is_active ? "status_on" : "status_off"))),
      h("td", {}, h("div", { class: "actions" },
        h("button", { class: "btn small", onclick: () => itemDialog(root, it) }, t("edit")),
        h("button", { class: "btn small danger", onclick: () => remove(root, it) }, t("del"))))));

  root.replaceChildren(
    h("div", { class: "toolbar" }, search, catSelect,
      h("button", { class: "btn primary", onclick: () => itemDialog(root, null) }, t("item_new_btn")),
      h("button", { class: "btn", onclick: () => downloadCsv("items.csv", items) }, t("export_csv"))),
    h("div", { class: "card table-wrap" },
      h("table", {},
        h("thead", {}, h("tr", {}, ["th_item", "th_cat", "th_price", "th_stock", "th_status", ""].map((k) => h("th", {}, k && t(k))))),
        h("tbody", {}, rows.length ? rows : h("tr", {}, h("td", { colspan: 6, class: "muted" }, t("no_match")))))));

  // بنرجّع التركيز لخانة البحث عشان الكتابة متتقطعش بعد إعادة الرسم
  if (filters.q) { search.focus(); search.setSelectionRange(search.value.length, search.value.length); }
}

// نافذة إضافة / تعديل صنف (it = null يعني صنف جديد)
function itemDialog(root, it) {
  if (!categories.length) return toast(t("add_cat_first"));
  const v = it ?? { name: "", price: "", category_id: categories[0].id, track_stock: false, stock_qty: 0, low_stock_at: 0, is_active: true };
  openDialog(t(it ? "item_edit" : "item_new"), [
    h("label", {}, t("item_name"), h("input", { name: "name", required: true, value: v.name })),
    h("label", {}, t("item_price"), h("input", { name: "price", type: "number", step: "0.01", min: "0", required: true, value: v.price })),
    h("label", {}, t("item_cat"), h("select", { name: "category_id" },
      categories.map((c) => h("option", { value: c.id, selected: c.id === v.category_id }, catLabel(c.id))))),
    h("label", { class: "check" }, h("input", { name: "track_stock", type: "checkbox", checked: v.track_stock }), t("item_track")),
    h("label", {}, t("item_qty"), h("input", { name: "stock_qty", type: "number", step: "0.01", value: v.stock_qty })),
    h("label", {}, t("item_low"), h("input", { name: "low_stock_at", type: "number", step: "0.01", value: v.low_stock_at })),
    h("label", { class: "check" }, h("input", { name: "is_active", type: "checkbox", checked: v.is_active }), t("item_active")),
  ], async (f) => {
    const payload = {
      name: f.get("name").trim(), price: Number(f.get("price")), category_id: f.get("category_id"),
      track_stock: f.get("track_stock") === "on", stock_qty: Number(f.get("stock_qty") || 0),
      low_stock_at: Number(f.get("low_stock_at") || 0), is_active: f.get("is_active") === "on",
    };
    const { error } = await (it ? db.from("items").update(payload).eq("id", it.id) : db.from("items").insert(payload));
    if (error) throw error;
    toast(t("saved")); renderItems(root);
  });
}

async function remove(root, it) {
  if (!confirm(t("item_del_confirm", { name: it.name }))) return;
  const { error } = await db.from("items").delete().eq("id", it.id);
  error ? toast(t("item_del_blocked")) : renderItems(root);
}
