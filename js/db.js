// ===== الاتصال بـ Supabase =====
// "db" هو الكائن اللي بنكلم بيه الداتابيز في باقي الملفات: db.from("items").select()
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

export const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// هل المستخدم لسه ما حطش بيانات المشروع في config.js؟
export const isConfigured = !SUPABASE_URL.startsWith("PUT-");
