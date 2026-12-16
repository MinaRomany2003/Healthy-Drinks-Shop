// ===== الإيصالات: واحد للعميل وواحد للباريستا، بيتطبعوا ورا بعض =====
import { t, getLang } from "./i18n.js";
import { h, money } from "./ui.js";
import { state } from "./pos-state.js";

const row = (a, b, cls = "") => h("div", { class: "row " + cls }, h("span", {}, a), b != null ? h("span", {}, b) : null);

// order = اللي رجعته دالة create_order (فيه الرقم والإجمالي والأصناف بأسعارها من الداتابيز)
export function printReceipts(order, customer) {
  const { shop_name, currency, receipt_footer } = state.settings;
  const when = new Date(order.created_at).toLocaleString(getLang() === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { dateStyle: "short", timeStyle: "short" });
  const who = [customer.name, customer.phone].filter(Boolean).join(" • ");

  // 1) إيصال العميل: الاسم + رقم الأوردر + الأصناف + الإجمالي (السعر نهائي شامل الضريبة)
  const client = h("div", { class: "receipt" },
    h("h1", {}, shop_name), h("div", { class: "sub" }, when),
    h("div", { class: "big-no" }, `${t("rc_order")} ${order.order_no}`),
    who && h("div", { class: "sub" }, `${t("rc_customer")}: ${who}`),
    h("hr"),
    ...order.lines.flatMap((l) => [row(`${l.qty} × ${l.name}`, money(l.unit_price * l.qty)), l.note && h("div", { class: "note" }, `↳ ${l.note}`)]),
    order.note && h("div", { class: "onote" }, `${t("rc_note")}: ${order.note}`),
    h("hr"),
    row(t("rc_total"), `${money(order.total)} ${currency}`, "total"),
    h("div", { class: "sub" }, t("rc_incl")),
    receipt_footer && h("div", { class: "foot" }, receipt_footer));

  // 2) إيصال الباريستا: رقم كبير + اسم العميل + الأصناف والكميات (من غير أسعار)
  const barista = h("div", { class: "receipt barista" },
    h("div", { class: "tag" }, t("rc_barista")),
    h("div", { class: "big-no" }, `#${order.order_no}`),
    h("div", { class: "sub" }, when),
    customer.name && h("div", { class: "sub" }, `${t("rc_customer")}: ${customer.name}`),
    h("hr"),
    ...order.lines.flatMap((l) => [row(l.name, `× ${l.qty}`), l.note && h("div", { class: "note" }, `↳ ${l.note}`)]),
    order.note && h("div", { class: "onote" }, `${t("rc_note")}: ${order.note}`),
    h("hr"));

  document.getElementById("print-area").replaceChildren(client, barista);
  setTimeout(() => window.print(), 60);   // مهلة صغيرة عشان المتصفح يرسم الإيصالين قبل الطباعة
}
