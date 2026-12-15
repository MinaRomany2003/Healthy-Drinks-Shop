// ===== تسجيل الدخول والخروج =====
import { db } from "./db.js";
import { t } from "./i18n.js";

// بيرجع الدور (admin / cashier) بتاع المستخدم من جدول profiles
async function getRole(userId) {
  const { data, error } = await db.from("profiles").select("role").eq("id", userId).maybeSingle();
  // لو القراءة فشلت (مثلًا صلاحيات ناقصة) بنظهر السبب الحقيقي بدل "مش أدمن"
  if (error) { await db.auth.signOut(); throw new Error(`${t("err_perm")}: ${error.message}`); }
  return data?.role ?? null;
}

// دخول: بنتأكد إن الحساب أدمن، لو كاشير بنطلّعه برسالة واضحة
export async function signIn(email, password) {
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw new Error(t("err_creds"));
  if ((await getRole(data.user.id)) !== "admin") {
    await db.auth.signOut();
    throw new Error(t("err_notadmin"));
  }
}

export const signOut = () => db.auth.signOut();

// true لو فيه جلسة شغالة وصاحبها أدمن (بنستخدمها عند فتح التطبيق)
export async function hasAdminSession() {
  const { data } = await db.auth.getSession();
  const user = data.session?.user;
  return !!user && (await getRole(user.id)) === "admin";
}
