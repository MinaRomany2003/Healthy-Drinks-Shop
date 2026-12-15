// ===== إعدادات المحل: الاسم، الضريبة، الخدمة، تذييل الإيصال =====
// جدول settings فيه صف واحد بس (id = 1)
import { db } from "./db.js";
import { h, toast } from "./ui.js";

export async function renderSettings(root) {
  const { data, error } = await db.from("settings").select("*").eq("id", 1).single();
  if (error) return root.replaceChildren(h("p", { class: "error" }, error.message));

  const field = (label, name, type, value, extra = {}) =>
    h("label", {}, label, h("input", { name, type, value: value ?? "", ...extra }));

  const form = h("form", { class: "card", onsubmit: async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const { error } = await db.from("settings").update({
      shop_name: f.get("shop_name").trim(),
      tax_percent: Number(f.get("tax_percent")),
      service_percent: Number(f.get("service_percent")),
      currency: f.get("currency").trim(),
      receipt_footer: f.get("receipt_footer").trim(),
    }).eq("id", 1);
    if (error) return toast(error.message);
    document.getElementById("shop-title").textContent = f.get("shop_name");
    toast("تم حفظ الإعدادات");
  } },
    h("h2", {}, "إعدادات المحل"),
    field("اسم المحل (بيظهر على الإيصال)", "shop_name", "text", data.shop_name, { required: true }),
    field("الضريبة %", "tax_percent", "number", data.tax_percent, { step: "0.01", min: "0" }),
    field("الخدمة %", "service_percent", "number", data.service_percent, { step: "0.01", min: "0" }),
    field("العملة", "currency", "text", data.currency),
    field("سطر أسفل الإيصال", "receipt_footer", "text", data.receipt_footer),
    h("button", { class: "btn primary", type: "submit" }, "حفظ"));
  root.replaceChildren(form);
}
