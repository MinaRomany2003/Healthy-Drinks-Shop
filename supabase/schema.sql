-- =====================================================================
--  schema.sql  —  انسخه كله والصقه في Supabase > SQL Editor > Run
--  بيعمل: الجداول + الأمان (RLS) + فيوهات جاهزة للتحليل
-- =====================================================================

-- ---------- 1) المستخدمين والأدوار ----------
-- كل مستخدم في Supabase Auth ليه صف هنا فيه دوره (admin أو cashier)
create table public.profiles (
  id        uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role      text not null default 'cashier' check (role in ('admin','cashier'))
);

-- أي حساب جديد بيتسجل بيتعمله profile تلقائي بدور cashier
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- دالة بتقول: هل المستخدم الحالي أدمن؟ (بنستخدمها في سياسات الأمان تحت)
create function public.is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- 2) إعدادات المحل (صف واحد) ----------
create table public.settings (
  id              int primary key default 1 check (id = 1),
  shop_name       text not null default 'اسم المحل',
  tax_percent     numeric(5,2) not null default 0,
  service_percent numeric(5,2) not null default 0,
  currency        text not null default 'EGP',
  receipt_footer  text default 'شكرًا لزيارتكم'
);
insert into public.settings (id) values (1);

-- ---------- 3) التصنيفات (رئيسي وفرعي في جدول واحد) ----------
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  parent_id  uuid references public.categories(id) on delete restrict,
  name       text not null,
  sort_order int  not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- 4) الأصناف ----------
create table public.items (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.categories(id) on delete restrict,
  name         text not null,
  price        numeric(10,2) not null check (price >= 0),
  is_active    boolean not null default true,
  track_stock  boolean not null default false,
  stock_qty    numeric(12,2) not null default 0,
  low_stock_at numeric(12,2) not null default 0,
  created_at   timestamptz not null default now()
);

-- ---------- 5) العملاء والأوردرات (جاهزين لمرحلة الكاشير) ----------
create table public.customers (
  id         uuid primary key default gen_random_uuid(),
  name       text,
  phone      text unique,
  created_at timestamptz not null default now()
);

create table public.orders (
  id            uuid primary key default gen_random_uuid(),
  order_no      bigint generated always as identity,   -- رقم الأوردر اللي بيظهر في الإيصال
  customer_id   uuid references public.customers(id),
  subtotal      numeric(10,2) not null,
  tax_amount    numeric(10,2) not null default 0,
  service_amount numeric(10,2) not null default 0,
  total         numeric(10,2) not null,
  created_by    uuid default auth.uid() references auth.users(id),
  created_at    timestamptz not null default now()
);

create table public.order_items (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders(id) on delete cascade,
  item_id    uuid not null references public.items(id) on delete restrict,
  item_name  text not null,            -- بنحفظ الاسم والسعر وقت البيع عشان التقارير متتغيرش لو السعر اتعدل
  unit_price numeric(10,2) not null,
  qty        int not null check (qty > 0)
);

-- ---------- 6) الأمان (Row Level Security) ----------
alter table public.profiles    enable row level security;
alter table public.settings    enable row level security;
alter table public.categories  enable row level security;
alter table public.items       enable row level security;
alter table public.customers   enable row level security;
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;

-- المستخدم يشوف profile بتاعه، والأدمن يشوف الكل
create policy "profiles_read"  on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles_admin" on public.profiles for all    to authenticated using (public.is_admin()) with check (public.is_admin());

-- أي مستخدم مسجّل (كاشير أو أدمن) يقرا الإعدادات والتصنيفات والأصناف، لكن الأدمن بس يعدّل
create policy "settings_read"    on public.settings   for select to authenticated using (true);
create policy "settings_write"   on public.settings   for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "categories_read"  on public.categories for select to authenticated using (true);
create policy "categories_write" on public.categories for all    to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "items_read"       on public.items      for select to authenticated using (true);
create policy "items_write"      on public.items      for all    to authenticated using (public.is_admin()) with check (public.is_admin());

-- العملاء والأوردرات: الكاشير يضيف ويقرا، والأدمن يعمل أي حاجة
create policy "customers_rw"   on public.customers   for all    to authenticated using (true) with check (true);
create policy "orders_read"    on public.orders      for select to authenticated using (true);
create policy "orders_insert"  on public.orders      for insert to authenticated with check (true);
create policy "orders_admin"   on public.orders      for update using (public.is_admin());
create policy "orders_delete"  on public.orders      for delete using (public.is_admin());
create policy "oitems_read"    on public.order_items for select to authenticated using (true);
create policy "oitems_insert"  on public.order_items for insert to authenticated with check (true);
create policy "oitems_admin"   on public.order_items for all    using (public.is_admin());

-- ---------- 7) فيوهات جاهزة للتحليل (Power BI / Excel / Table Editor) ----------
-- كل سطر = صنف اتباع في أوردر، ومعاه التاريخ والتصنيف
create view public.v_sales_lines with (security_invoker = true) as
select o.order_no, o.created_at, (o.created_at at time zone 'Africa/Cairo')::date as sale_date,
       oi.item_name, c.name as category, oi.unit_price, oi.qty, oi.unit_price * oi.qty as line_total,
       cu.name as customer_name, cu.phone as customer_phone
from public.order_items oi
join public.orders o on o.id = oi.order_id
left join public.items i on i.id = oi.item_id
left join public.categories c on c.id = i.category_id
left join public.customers cu on cu.id = o.customer_id;

-- ملخص شهري: كل صنف اتباع كام في كل شهر
create view public.v_monthly_item_summary with (security_invoker = true) as
select date_trunc('month', created_at)::date as month, item_name,
       sum(qty) as qty_sold, sum(line_total) as revenue
from public.v_sales_lines group by 1, 2 order by 1 desc, 4 desc;

-- =====================================================================
-- بعد ما تعمل الحسابين من Authentication > Users، شغّل السطر ده مرة واحدة
-- (غيّر الإيميل لإيميل الأدمن بتاعك):
--
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'YOUR-ADMIN-EMAIL');
-- =====================================================================
