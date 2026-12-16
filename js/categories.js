// ===== قسم التصنيفات =====
// جدول واحد "categories": الرئيسي parent_id فيه فاضي، والفرعي parent_id بتاعه = id الرئيسي
import { db } from "./db.js";
import { t } from "./i18n.js";
import { h, toast, openDialog, downloadCsv, fileToSquareDataUrl } from "./ui.js";

export async function renderCategories(root) {
  const { data, error } = await db.from("categories").select("*").order("sort_order").order("name");
  if (error) return root.replaceChildren(h("p", { class: "error" }, error.message));

  const mains = data.filter((c) => !c.parent_id);
  const subsOf = (id) => data.filter((c) => c.parent_id === id);

  // --- إضافة تصنيف (parentId = id الرئيسي لو بنضيف فرعي) ---
  const addDialog = (parentId = null) =>
    openDialog(t(parentId ? "cat_new_sub_title" : "cat_new_main_title"),
      [h("label", {}, t("cat_name"), h("input", { name: "name", required: true }))],
      async (f) => {
        const { error } = await db.from("categories").insert({ name: f.get("name").trim(), parent_id: parentId });
        if (error) throw error;
        toast(t("added")); renderCategories(root);
      });

  // --- تحديث حقل واحد (الاسم / الترتيب / التفعيل) ---
  const patch = async (id, fields) => {
    const { error } = await db.from("categories").update(fields).eq("id", id);
    error ? toast(error.message) : renderCategories(root);
  };

  const remove = async (c) => {
    if (!confirm(t("cat_del_confirm", { name: c.name }))) return;
    const { error } = await db.from("categories").delete().eq("id", c.id);
    // الداتابيز بتمنع مسح تصنيف عليه أصناف أو فيه فروع
    error ? toast(t("cat_del_blocked")) : renderCategories(root);
  };

  // --- اختيار صورة للتصنيف الرئيسي: بتتصغّر وتتخزن في الداتابيز ---
  const pickImage = (c) => {
    const input = h("input", { type: "file", accept: "image/*", onchange: async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try { await patch(c.id, { image_data: await fileToSquareDataUrl(file) }); toast(t("saved")); }
      catch (ex) { toast(ex.message); }
    } });
    input.click();
  };

  // --- صف واحد (رئيسي أو فرعي) ---
  const row = (c, isSub) =>
    h("div", { class: "cat-row" + (isSub ? " sub" : "") },
      !isSub && c.image_data && h("img", { class: "cat-thumb", src: c.image_data, alt: "" }),
      h("span", { class: "name" }, c.name, c.is_active ? "" : h("span", { class: "badge" }, t("disabled_badge"))),
      h("input", { class: "order", type: "number", value: c.sort_order, title: t("order_title"),
        onchange: (e) => patch(c.id, { sort_order: Number(e.target.value) }) }),
      !isSub && h("button", { class: "btn small", onclick: () => addDialog(c.id) }, t("cat_add_sub")),
      !isSub && h("button", { class: "btn small", onclick: () => pickImage(c) }, t("cat_image")),
      !isSub && c.image_data && h("button", { class: "btn small", onclick: () => patch(c.id, { image_data: null }) }, t("cat_image_remove")),
      h("button", { class: "btn small", onclick: () => patch(c.id, { is_active: !c.is_active }) }, t(c.is_active ? "disable" : "enable")),
      h("button", { class: "btn small", onclick: () => {
        const name = prompt(t("cat_new_name_prompt"), c.name);
        if (name?.trim()) patch(c.id, { name: name.trim() });
      } }, t("edit")),
      h("button", { class: "btn small danger", onclick: () => remove(c) }, t("del")));

  root.replaceChildren(
    h("div", { class: "toolbar" },
      h("button", { class: "btn primary", onclick: () => addDialog(null) }, t("cat_new_main")),
      h("button", { class: "btn", onclick: () => downloadCsv("categories.csv", data.map(({ image_data, ...rest }) => rest)) }, t("export_csv"))),
    h("p", { class: "muted" }, t("cat_hint")),
    h("div", { class: "card" },
      mains.length ? mains.map((m) => [row(m, false), ...subsOf(m.id).map((s) => row(s, true))])
                   : h("p", { class: "muted" }, t("cat_empty"))));
}
