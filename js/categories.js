// ===== قسم التصنيفات =====
// جدول واحد "categories": الرئيسي parent_id فيه فاضي، والفرعي parent_id بتاعه = id الرئيسي
import { db } from "./db.js";
import { t } from "./i18n.js";
import { h, toast, openDialog, downloadCsv, fileToSquareDataUrl, loadXlsx } from "./ui.js";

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
      h("button", { class: "btn", onclick: () => importDialog(root) }, t("cat_import")),
      h("button", { class: "btn", onclick: () => downloadCsv("categories.csv", data.map(({ image_data, ...rest }) => rest)) }, t("export_csv"))),
    h("p", { class: "muted" }, t("cat_hint")),
    h("div", { class: "card" },
      mains.length ? mains.map((m) => [row(m, false), ...subsOf(m.id).map((s) => row(s, true))])
                   : h("p", { class: "muted" }, t("cat_empty"))));
}


// ===================== استيراد تصنيفات دفعة واحدة =====================

// نص (لصق من Excel أو ملف CSV) → صفوف [رئيسي، فرعي]. الفاصل: Tab أو ; أو ,
function parseText(text) {
  return text.replace(/^\uFEFF/, "").split(/\r?\n/)
    .map((line) => line.split(/\t|;|,/).map((c) => c.trim().replace(/^"|"$/g, "")))
    .filter((r) => r.some(Boolean));
}

// ملف Excel → صفوف (أول شيت)
async function parseXlsx(file) {
  const XLSX = await loadXlsx();
  const wb = XLSX.read(await file.arrayBuffer());
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "" })
    .map((r) => r.map((c) => String(c).trim())).filter((r) => r.some(Boolean));
}

function importDialog(root) {
  openDialog(t("cat_import_title"), [
    h("p", { class: "hint" }, t("cat_import_hint")),
    h("textarea", { name: "paste", placeholder: t("cat_import_ph"), dir: "auto" }),
    h("label", {}, t("cat_import_file"), h("input", { name: "file", type: "file", accept: ".csv,.txt,.xlsx,.xls" })),
    h("button", { type: "button", class: "btn small", onclick: () => downloadCsv("categories-template.csv", [
      { category: "Hot Drinks", subcategory: "Coffee" }, { category: "Hot Drinks", subcategory: "Tea" },
      { category: "Soft Drinks", subcategory: "" }]) }, t("cat_import_template")),
  ], async (f) => {
    const file = f.get("file");
    let rows;
    if (file && file.size) rows = /\.xlsx?$/i.test(file.name) ? await parseXlsx(file) : parseText(await file.text());
    else rows = parseText(String(f.get("paste") || ""));
    // لو أول صف عناوين (Category / التصنيف) بنشيله
    if (rows[0] && /^(category|categories|main|التصنيف|الكاتيجوري|الفئة)/i.test(rows[0][0])) rows.shift();
    rows = rows.filter((r) => r[0]);
    if (!rows.length) throw new Error(t("cat_import_empty"));
    const res = await importRows(rows);
    toast(t("cat_import_done", { m: res.mains, s: res.subs }));
    renderCategories(root);
  });
}

// بيضيف الناقص بس: الرئيسي الأول وبعدين الفرعي تحته (من غير تكرار)
async function importRows(rows) {
  const { data: existing, error } = await db.from("categories").select("id,parent_id,name,sort_order");
  if (error) throw error;
  const norm = (s) => s.trim().toLowerCase();
  const mains = new Map(existing.filter((c) => !c.parent_id).map((c) => [norm(c.name), c]));
  const subKeys = new Set(existing.filter((c) => c.parent_id).map((c) => `${c.parent_id}|${norm(c.name)}`));

  // 1) التصنيفات الرئيسية الجديدة
  const newMains = [];
  for (const [m] of rows) if (!mains.has(norm(m)) && !newMains.some((x) => norm(x) === norm(m))) newMains.push(m);
  const base = Math.max(0, ...existing.filter((c) => !c.parent_id).map((c) => c.sort_order)) + 10;
  if (newMains.length) {
    const { data, error } = await db.from("categories")
      .insert(newMains.map((name, i) => ({ name, sort_order: base + i * 10 }))).select("id,name");
    if (error) throw error;
    data.forEach((c) => mains.set(norm(c.name), c));
  }

  // 2) الفروع الجديدة تحت أبوها
  const newSubs = [];
  for (const [m, s] of rows) {
    if (!s) continue;
    const parent = mains.get(norm(m));
    const key = `${parent.id}|${norm(s)}`;
    if (subKeys.has(key)) continue;
    subKeys.add(key);
    newSubs.push({ name: s, parent_id: parent.id, sort_order: (newSubs.length + 1) * 10 });
  }
  if (newSubs.length) { const { error } = await db.from("categories").insert(newSubs); if (error) throw error; }
  return { mains: newMains.length, subs: newSubs.length };
}
