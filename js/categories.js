// ===== قسم التصنيفات =====
// جدول واحد "categories": التصنيف الرئيسي parent_id فيه فاضي، والفرعي parent_id بتاعه = id الرئيسي
import { db } from "./db.js";
import { h, toast, openDialog, downloadCsv } from "./ui.js";

export async function renderCategories(root) {
  const { data, error } = await db.from("categories").select("*").order("sort_order").order("name");
  if (error) return root.replaceChildren(h("p", { class: "error" }, error.message));

  const mains = data.filter((c) => !c.parent_id);
  const subsOf = (id) => data.filter((c) => c.parent_id === id);

  // --- إضافة / تعديل اسم (parent = id الرئيسي لو بنضيف فرعي) ---
  const addDialog = (parentId = null) =>
    openDialog(parentId ? "تصنيف فرعي جديد" : "تصنيف رئيسي جديد",
      [h("label", {}, "الاسم", h("input", { name: "name", required: true }))],
      async (f) => {
        const { error } = await db.from("categories").insert({ name: f.get("name").trim(), parent_id: parentId });
        if (error) throw error;
        toast("تمت الإضافة"); renderCategories(root);
      });

  // --- تحديث حقل واحد (الاسم / الترتيب / التفعيل) ---
  const patch = async (id, fields) => {
    const { error } = await db.from("categories").update(fields).eq("id", id);
    error ? toast(error.message) : renderCategories(root);
  };

  const remove = async (c) => {
    if (!confirm(`مسح "${c.name}"؟`)) return;
    const { error } = await db.from("categories").delete().eq("id", c.id);
    // الداتابيز بتمنع مسح تصنيف عليه أصناف أو فيه فروع، فبنشرح السبب
    error ? toast("مينفعش تمسحه وفيه أصناف أو فروع تحته. عطّله بدل المسح") : renderCategories(root);
  };

  // --- صف واحد (رئيسي أو فرعي) ---
  const row = (c, isSub) =>
    h("div", { class: "cat-row" + (isSub ? " sub" : "") },
      h("span", { class: "name" }, c.name, c.is_active ? "" : h("span", { class: "badge" }, " معطّل")),
      h("input", { class: "order", type: "number", value: c.sort_order, title: "الترتيب",
        onchange: (e) => patch(c.id, { sort_order: Number(e.target.value) }) }),
      !isSub && h("button", { class: "btn small", onclick: () => addDialog(c.id) }, "+ فرعي"),
      h("button", { class: "btn small", onclick: () => patch(c.id, { is_active: !c.is_active }) }, c.is_active ? "تعطيل" : "تفعيل"),
      h("button", { class: "btn small", onclick: () => {
        const name = prompt("الاسم الجديد", c.name);
        if (name?.trim()) patch(c.id, { name: name.trim() });
      } }, "تعديل"),
      h("button", { class: "btn small danger", onclick: () => remove(c) }, "مسح"));

  root.replaceChildren(
    h("div", { class: "toolbar" },
      h("button", { class: "btn primary", onclick: () => addDialog(null) }, "+ تصنيف رئيسي"),
      h("button", { class: "btn", onclick: () => downloadCsv("categories.csv", data) }, "تصدير CSV")),
    h("p", { class: "muted" }, "الرقم جنب كل تصنيف هو الترتيب في شاشة الكاشير (الأصغر الأول)."),
    h("div", { class: "card" },
      mains.length ? mains.map((m) => [row(m, false), ...subsOf(m.id).map((s) => row(s, true))])
                   : h("p", { class: "muted" }, "لسه مفيش تصنيفات. ابدأ بتصنيف رئيسي زي Hot Drinks.")));
}
