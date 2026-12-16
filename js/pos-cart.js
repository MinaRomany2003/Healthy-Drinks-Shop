// ===== الأوردر الحالي (شمال): الأصناف، الإجمالي، بيانات العميل، الحفظ والطباعة =====
import { db } from "./db.js";
import { t } from "./i18n.js";
import { h, money, toast } from "./ui.js";
import { state, itemById, available, cartTotal, loadData } from "./pos-state.js";
import { printReceipts } from "./pos-receipt.js";

let nameInput, phoneInput, noteInput, linesBox, totalEl, saveBtn, clearBtn, saving = false;

// بنبني هيكل اللوحة مرة واحدة (عشان اللي بتكتبه في خانات العميل ميتمسحش)
export function buildCart(el, onChange) {
  nameInput = h("input", { placeholder: t("pos_cust_name"), autocomplete: "off" });
  phoneInput = h("input", { placeholder: t("pos_cust_phone"), inputmode: "tel", autocomplete: "off" });
  noteInput = h("input", { placeholder: t("pos_order_note"), maxlength: 200, autocomplete: "off" });
  linesBox = h("div", { class: "cart-lines" });
  totalEl = h("strong", {}, "0.00");
  saveBtn = h("button", { class: "btn primary", type: "submit" }, t("pos_save"));
  clearBtn = h("button", { class: "btn", type: "button", onclick: () => { state.cart.length = 0; noteInput.value = ""; onChange(); } }, t("pos_clear"));

  const form = h("form", { onsubmit: (e) => { e.preventDefault(); submit(onChange); } },
    h("div", { class: "total-row" }, h("span", {}, t("pos_total")), totalEl),
    h("div", { class: "cart-actions" }, saveBtn, clearBtn));

  el.replaceChildren(h("h2", {}, t("pos_order")), linesBox,
    h("div", { class: "cart-customer" }, h("label", {}, nameInput), h("label", {}, phoneInput),
      h("label", { class: "wide" }, noteInput)), form);

  // Enter في أي مكان فاضي من الشاشة = حفظ وطباعة (الأوردر لازم يكون فيه حاجة)
  if (!document.body.dataset.enterBound) {
    document.body.dataset.enterBound = "1";
    document.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && document.activeElement === document.body && state.cart.length) submit(onChange);
    });
  }
}

// تحديث الأصناف والإجمالي بعد أي تغيير
export function refreshCart(onChange) {
  const lines = state.cart.map((ln) => {
    const it = itemById(ln.item_id);
    const change = (d) => {
      const next = ln.qty + d;
      if (next <= 0) state.cart.splice(state.cart.indexOf(ln), 1);
      else if (d > 0 && available(it) <= 0) return toast(t("stock_max"));
      else ln.qty = next;
      onChange();
    };
    // ملاحظة الصنف: بتتحفظ لما تسيب الخانة (من غير ما نعيد رسم الشاشة عشان الكتابة متتقطعش)
    const noteInputEl = (ln.note || ln.open) && h("input", { class: "note-input", "data-key": ln.key, value: ln.note,
      placeholder: t("pos_note_ph"), maxlength: 120,
      onchange: (e) => { ln.note = e.target.value.trim(); },
      onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } } });
    return h("div", { class: "line" },
      h("span", { class: "l-name" }, it.name), h("span", { class: "l-sum" }, money(it.price * ln.qty)),
      h("div", { class: "qty" },
        h("button", { type: "button", onclick: () => change(-1), "aria-label": "-" }, "−"), h("b", {}, String(ln.qty)),
        h("button", { type: "button", onclick: () => change(1), "aria-label": "+" }, "+")),
      h("span", { class: "l-unit" }, money(it.price),
        h("button", { type: "button", class: "note-btn", onclick: () => {
          ln.open = true; onChange();
          linesBox.querySelector(`input[data-key="${ln.key}"]`)?.focus();   // نركّز على خانة الملاحظة
        } }, t("pos_note"))),
      noteInputEl);
  });
  linesBox.replaceChildren(...(lines.length ? lines : [h("div", { class: "cart-empty" }, t("pos_empty"))]));
  totalEl.textContent = `${money(cartTotal())} ${state.settings.currency}`;
  saveBtn.disabled = clearBtn.disabled = !state.cart.length;
}

// حفظ الأوردر: الداتابيز بتحسب وتخصم المخزون، وبعدين بنطبع الإيصالين
async function submit(onChange) {
  if (saving || !state.cart.length) return;
  saving = true; saveBtn.disabled = true; saveBtn.textContent = t("pos_saving");
  const customer = { name: nameInput.value.trim(), phone: phoneInput.value.trim() };
  const lines = state.cart.map((l) => ({ item_id: l.item_id, qty: l.qty, note: l.note || null }));
  try {
    const { data, error } = await db.rpc("create_order",
      { p_customer_name: customer.name, p_customer_phone: customer.phone, p_lines: lines, p_note: noteInput.value.trim() || null });
    if (error) {
      const m = /INSUFFICIENT_STOCK:(.+)/.exec(error.message);   // المخزون اتغيّر وانت شغّال
      toast(m ? t("err_stock", { name: m[1] }) : `${t("err_save")}: ${error.message}`);
      await loadData(); onChange();
      return;
    }
    printReceipts(data, customer);
    toast(t("pos_saved", { no: data.order_no }));
    state.cart.length = 0; nameInput.value = phoneInput.value = noteInput.value = "";
    await loadData(); onChange();   // تحديث المخزون المعروض
  } catch (e) { toast(`${t("err_save")}: ${e.message}`); }
  finally { saving = false; saveBtn.textContent = t("pos_save"); refreshCart(onChange); }
}
