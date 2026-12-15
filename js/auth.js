// ===== تسجيل الدخول والخروج =====
import { db } from "./db.js";

// بيرجع الدور (admin / cashier) بتاع المستخدم الحالي من جدول profiles
async function getRole(userId) {
  const { data } = await db.from("profiles").select("role").eq("id", userId).single();
  return data?.role ?? null;
}

// دخول: بنتأكد إن الحساب أدمن، لو كاشير بنطلّعه برسالة واضحة
export async function signIn(email, password) {
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw new Error("الإيميل أو الباسورد غلط");
  if ((await getRole(data.user.id)) !== "admin") {
    await db.auth.signOut();
    throw new Error("الحساب ده مش أدمن");
  }
}

export const signOut = () => db.auth.signOut();

// بيرجع true لو فيه جلسة شغالة وصاحبها أدمن (بنستخدمها عند فتح التطبيق)
export async function hasAdminSession() {
  const { data } = await db.auth.getSession();
  const user = data.session?.user;
  return !!user && (await getRole(user.id)) === "admin";
}
