// ===== تسجيل الدخول والخروج =====
// roles = الأدوار المسموح لها بالدخول على الصفحة دي (الأدمن: ["admin"] ، الكاشير: ["cashier","admin"])
import { db } from "./db.js";
import { t } from "./i18n.js";

// بيرجع الدور (admin / cashier) بتاع المستخدم من جدول profiles
async function getRole(userId) {
  const { data, error } = await db.from("profiles").select("role").eq("id", userId).maybeSingle();
  // لو القراءة فشلت (مثلًا صلاحيات ناقصة) بنظهر السبب الحقيقي بدل رسالة مضلّلة
  if (error) { await db.auth.signOut(); throw new Error(`${t("err_perm")}: ${error.message}`); }
  return data?.role ?? null;
}

// دخول: بيرجع الدور لو مسموح، أو بيرمي رسالة واضحة
export async function signIn(email, password, roles = ["admin"]) {
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw new Error(t("err_creds"));
  const role = await getRole(data.user.id);
  if (!roles.includes(role)) {
    await db.auth.signOut();
    throw new Error(t(roles.includes("cashier") ? "err_noaccess" : "err_notadmin"));
  }
  return role;
}

export const signOut = () => db.auth.signOut();

// بيرجع الدور لو فيه جلسة شغالة ومسموح لها، وإلا null (بنستخدمها عند فتح الصفحة)
export async function currentRole(roles = ["admin"]) {
  const { data } = await db.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  const role = await getRole(user.id);
  return roles.includes(role) ? role : null;
}
