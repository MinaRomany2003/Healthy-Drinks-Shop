// ===== التصنيفات (يمين) + التصنيفات الفرعية والأصناف (وسط) =====
import { t } from "./i18n.js";
import { h, money, toast } from "./ui.js";
import { state, available, inCart } from "./pos-state.js";

// onChange بتتنده لما يتغيّر الأوردر (عشان السلة والمخزون يتحدّثوا)
export function renderCats(el, onChange) {
  const mains = state.categories.filter((c) => !c.parent_id);
  el.replaceChildren(...mains.map((c) =>
    h("button", { class: "cat-btn" + (c.id === state.selCat ? " active" : ""),
      onclick: () => { state.selCat = c.id; state.selSub = "all"; onChange(); } },
      c.image_data ? h("img", { class: "cat-img", src: c.image_data, alt: "" })
                   : h("div", { class: "cat-ph", "aria-hidden": "true" }, [...c.name][0]?.toUpperCase() ?? "?"),
      h("span", {}, c.name))));
}

const fmt = (n) => String(+Number(n).toFixed(2));

export function renderMenu(el, onChange) {
  if (!state.selCat) return el.replaceChildren(h("p", { class: "muted" }, t("pos_pick_cat")));
  const subs = state.categories.filter((c) => c.parent_id === state.selCat);
  const ids = state.selSub === "all" ? [state.selCat, ...subs.map((s) => s.id)] : [state.selSub];
  const list = state.items.filter((i) => ids.includes(i.category_id));

  // شريط التصنيفات الفرعية: أسماء بس، من غير صور
  const chips = subs.length ? h("div", { class: "chips" },
    [{ id: "all", name: t("pos_all") }, ...subs].map((s) =>
      h("button", { class: "chip" + (state.selSub === s.id ? " active" : ""),
        onclick: () => { state.selSub = s.id; onChange(); } }, s.name))) : null;

  const tiles = list.map((it) => {
    const left = available(it);
    const out = left <= 0, low = it.track_stock && Number(it.stock_qty) <= Number(it.low_stock_at);
    return h("button", { class: "tile" + (out ? " out" : "") + (low && !out ? " low" : ""), disabled: out,
      onclick: (e) => {
        // مينفعش نضيف أكتر من المتاح
        if (available(it) <= 0) return toast(t("stock_max"));
        state.cart.set(it.id, inCart(it.id) + 1);
        e.currentTarget.classList.add("pop");
        onChange();
      } },
      h("span", { class: "t-name" }, it.name),
      h("span", { class: "t-price" }, money(it.price)),
      // المخزون المتاح بيظهر للأصناف اللي متتبّع مخزونها بس
      it.track_stock ? h("span", { class: "t-stock" }, out ? t("stock_out") : t("stock_avail", { n: fmt(left) }) + (low ? " · " + t("stock_low") : "")) : null);
  });

  el.replaceChildren(chips, tiles.length ? h("div", { class: "items" }, tiles) : h("p", { class: "muted" }, t("pos_no_items")));
}
