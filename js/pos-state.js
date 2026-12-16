// ===== حالة شاشة الكاشير: الداتا + الأوردر الحالي =====
import { db } from "./db.js";

export const state = {
  role: null,
  settings: { shop_name: "Healthy Drink", currency: "EGP", receipt_footer: "" },
  categories: [],        // التصنيفات الشغالة (رئيسي وفرعي)
  items: [],             // الأصناف الشغالة
  cart: new Map(),       // item_id → الكمية
  selCat: null,          // التصنيف الرئيسي المختار
  selSub: "all",         // "all" أو id تصنيف فرعي
};

// تحميل (أو تحديث) الداتا من الداتابيز: بنناديها عند الفتح وبعد كل أوردر عشان المخزون يتحدّث
export async function loadData() {
  const [s, c, i] = await Promise.all([
    db.from("settings").select("shop_name,currency,receipt_footer").eq("id", 1).single(),
    db.from("categories").select("*").eq("is_active", true).order("sort_order").order("name"),
    db.from("items").select("id,category_id,name,price,track_stock,stock_qty,low_stock_at").eq("is_active", true).order("name"),
  ]);
  const err = s.error || c.error || i.error;
  if (err) throw err;
  state.settings = s.data; state.categories = c.data; state.items = i.data;
  // نشيل من الأوردر أي صنف اتعطّل أو اتمسح
  for (const id of [...state.cart.keys()]) if (!itemById(id)) state.cart.delete(id);
  const mains = state.categories.filter((x) => !x.parent_id);
  if (!mains.some((m) => m.id === state.selCat)) { state.selCat = mains[0]?.id ?? null; state.selSub = "all"; }
}

export const itemById = (id) => state.items.find((i) => i.id === id);
export const inCart = (id) => state.cart.get(id) ?? 0;
// المتاح فعليًا = المخزون - اللي في الأوردر الحالي (أصناف من غير تتبّع مخزون = غير محدود)
export const available = (it) => (it.track_stock ? Number(it.stock_qty) - inCart(it.id) : Infinity);
// الأسعار شاملة الضريبة: الإجمالي = مجموع السعر × الكمية، من غير أي إضافات
export const cartTotal = () => [...state.cart].reduce((sum, [id, q]) => sum + Number(itemById(id).price) * q, 0);
