-- =============================================================================
-- KIPU AI — WM-03-B | ESQUEMA MULTI-TENANT, PERFILES Y ROW-LEVEL SECURITY (RLS)
-- Ejecutar completo en: Supabase Dashboard > SQL Editor > New Query
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. TABLA MAESTRA DE EMPRESAS (TENANTS)
-- -----------------------------------------------------------------------------
create table if not exists public.tenants (
  id text primary key,                          -- ej: 'barberia', 'salon-belleza', 'turismo' o slug del cliente
  business_name text not null,
  vertical_type text not null default 'SERVICES',
  config jsonb not null default '{}'::jsonb,    -- Catálogo, horarios, recursos y prompts Config-Driven
  whatsapp_driver text not null default 'CLOUD_API'
    check (whatsapp_driver in ('CLOUD_API', 'EVOLUTION')),
  phone_number_id text unique,                  -- ID de número Meta Cloud API para enrutamiento automático
  whatsapp_credentials jsonb not null default '{}'::jsonb, -- Tokens/instancia específicos por empresa
  is_demo boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Compatibilidad si la tabla tenants ya existía de una migración previa
alter table public.tenants add column if not exists business_name text;
alter table public.tenants add column if not exists vertical_type text default 'SERVICES';
alter table public.tenants add column if not exists config jsonb default '{}'::jsonb;
alter table public.tenants add column if not exists whatsapp_driver text default 'CLOUD_API';
alter table public.tenants add column if not exists phone_number_id text;
alter table public.tenants add column if not exists whatsapp_credentials jsonb default '{}'::jsonb;
alter table public.tenants add column if not exists is_demo boolean default false;
alter table public.tenants add column if not exists active boolean default true;
alter table public.tenants add column if not exists updated_at timestamptz default now();

-- Marcar los 3 rubros de prueba actuales como empresas demo
update public.tenants
set is_demo = true
where id in ('barberia', 'salon-belleza', 'turismo');

-- -----------------------------------------------------------------------------
-- 2. TABLA DE PERFILES DE USUARIO (VINCULADA A SUPABASE AUTH)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default 'Usuario KIPU AI',
  role text not null default 'CLIENT_ADMIN'
    check (role in ('SUPER_ADMIN', 'CLIENT_ADMIN', 'CLIENT_AGENT')),
  tenant_id text references public.tenants(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Regla estricta: todo cliente debe pertenecer obligatoriamente a una empresa
  constraint chk_client_must_have_tenant
    check (role = 'SUPER_ADMIN' or tenant_id is not null)
);

create index if not exists idx_profiles_tenant_id on public.profiles(tenant_id);

-- Trigger automático: crea fila en public.profiles al registrar usuario en auth.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_tenant text;
begin
  v_role := coalesce(new.raw_user_meta_data->>'role', 'CLIENT_ADMIN');
  v_tenant := nullif(new.raw_user_meta_data->>'tenant_id', '');

  -- Si se crea desde el panel sin metadata y no hay tenant, evitar fallo asignando barberia demo
  if v_role <> 'SUPER_ADMIN' and v_tenant is null then
    select id into v_tenant from public.tenants limit 1;
  end if;

  insert into public.profiles (id, email, full_name, role, tenant_id)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'usuario'), '@', 1)),
    v_role,
    case when v_role = 'SUPER_ADMIN' then null else v_tenant end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 3. TABLAS OPERATIVAS PARTICIONADAS POR tenant_id
-- -----------------------------------------------------------------------------
create table if not exists public.bookings (
  id text primary key,
  tenant_id text not null references public.tenants(id) on delete cascade,
  resource_id text not null,
  resource_name text not null,
  service_id text not null,
  service_name text not null,
  customer_name text not null,
  customer_phone text not null,
  date text not null,
  time_slot text not null,
  price numeric(10, 2) not null default 0,
  pax integer not null default 1,
  status text not null default 'CONFIRMED',
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id text primary key,
  tenant_id text not null references public.tenants(id) on delete cascade,
  customer_phone text not null,
  customer_name text not null,
  sender text not null check (sender in ('CUSTOMER', 'BOT', 'HUMAN_AGENT')),
  text text not null,
  intent text,
  confidence numeric(4, 3),
  engine_used text,
  agent_used text,
  api_key_alias text,
  entities jsonb,
  bant jsonb,
  lead_score integer,
  lead_temperature text,
  handoff_summary text,
  token_usage jsonb,
  timestamp timestamptz not null default now()
);

create table if not exists public.handoffs (
  tenant_id text not null references public.tenants(id) on delete cascade,
  customer_phone text not null,
  active boolean not null default true,
  paused_until timestamptz,
  reason text,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, customer_phone)
);

create table if not exists public.token_usage_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  agent_used text not null,
  api_key_alias text,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  total_tokens integer not null default 0,
  estimated_cost_usd numeric(12, 6) not null default 0,
  created_at timestamptz not null default now()
);

-- Migración segura si las tablas previas usaban vertical_id en lugar de tenant_id
do $$
begin
  if exists (select 1 from information_schema.columns where table_name = 'bookings' and column_name = 'vertical_id')
     and not exists (select 1 from information_schema.columns where table_name = 'bookings' and column_name = 'tenant_id') then
    alter table public.bookings add column tenant_id text;
    update public.bookings set tenant_id = vertical_id where tenant_id is null;
  end if;

  if exists (select 1 from information_schema.columns where table_name = 'messages' and column_name = 'vertical_id')
     and not exists (select 1 from information_schema.columns where table_name = 'messages' and column_name = 'tenant_id') then
    alter table public.messages add column tenant_id text;
    update public.messages set tenant_id = vertical_id where tenant_id is null;
  end if;
end $$;

create index if not exists idx_bookings_tenant_date on public.bookings(tenant_id, date);
create index if not exists idx_messages_tenant_phone on public.messages(tenant_id, customer_phone, timestamp desc);
create index if not exists idx_token_logs_tenant_date on public.token_usage_logs(tenant_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 4. FUNCIONES HELPER SECURITY DEFINER (Evitan recursión en RLS)
-- -----------------------------------------------------------------------------
create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and active = true limit 1;
$$;

create or replace function public.get_my_tenant_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select tenant_id from public.profiles where id = auth.uid() and active = true limit 1;
$$;

-- -----------------------------------------------------------------------------
-- 5. ACTIVACIÓN Y POLÍTICAS DE ROW-LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
alter table public.tenants enable row level security;
alter table public.profiles enable row level security;
alter table public.bookings enable row level security;
alter table public.messages enable row level security;
alter table public.handoffs enable row level security;
alter table public.token_usage_logs enable row level security;

-- ---- POLÍTICAS: profiles ----
drop policy if exists "profiles_select_own_or_superadmin" on public.profiles;
create policy "profiles_select_own_or_superadmin"
  on public.profiles for select
  using (id = auth.uid() or public.get_my_role() = 'SUPER_ADMIN');

drop policy if exists "profiles_manage_superadmin" on public.profiles;
create policy "profiles_manage_superadmin"
  on public.profiles for all
  using (public.get_my_role() = 'SUPER_ADMIN')
  with check (public.get_my_role() = 'SUPER_ADMIN');

-- ---- POLÍTICAS: tenants ----
drop policy if exists "tenants_select_isolated" on public.tenants;
create policy "tenants_select_isolated"
  on public.tenants for select
  using (
    public.get_my_role() = 'SUPER_ADMIN'
    or id = public.get_my_tenant_id()
  );

drop policy if exists "tenants_update_admin_or_superadmin" on public.tenants;
create policy "tenants_update_admin_or_superadmin"
  on public.tenants for update
  using (
    public.get_my_role() = 'SUPER_ADMIN'
    or (public.get_my_role() = 'CLIENT_ADMIN' and id = public.get_my_tenant_id())
  )
  with check (
    public.get_my_role() = 'SUPER_ADMIN'
    or (public.get_my_role() = 'CLIENT_ADMIN' and id = public.get_my_tenant_id())
  );

drop policy if exists "tenants_insert_delete_superadmin" on public.tenants;
create policy "tenants_insert_delete_superadmin"
  on public.tenants for all
  using (public.get_my_role() = 'SUPER_ADMIN')
  with check (public.get_my_role() = 'SUPER_ADMIN');

-- ---- POLÍTICAS: bookings ----
drop policy if exists "bookings_tenant_isolation" on public.bookings;
create policy "bookings_tenant_isolation"
  on public.bookings for all
  using (
    public.get_my_role() = 'SUPER_ADMIN'
    or tenant_id = public.get_my_tenant_id()
  )
  with check (
    public.get_my_role() = 'SUPER_ADMIN'
    or tenant_id = public.get_my_tenant_id()
  );

-- ---- POLÍTICAS: messages ----
drop policy if exists "messages_tenant_isolation" on public.messages;
create policy "messages_tenant_isolation"
  on public.messages for all
  using (
    public.get_my_role() = 'SUPER_ADMIN'
    or tenant_id = public.get_my_tenant_id()
  )
  with check (
    public.get_my_role() = 'SUPER_ADMIN'
    or tenant_id = public.get_my_tenant_id()
  );

-- ---- POLÍTICAS: handoffs ----
drop policy if exists "handoffs_tenant_isolation" on public.handoffs;
create policy "handoffs_tenant_isolation"
  on public.handoffs for all
  using (
    public.get_my_role() = 'SUPER_ADMIN'
    or tenant_id = public.get_my_tenant_id()
  )
  with check (
    public.get_my_role() = 'SUPER_ADMIN'
    or tenant_id = public.get_my_tenant_id()
  );

-- ---- POLÍTICAS: token_usage_logs (Solo SUPER_ADMIN) ----
drop policy if exists "finops_superadmin_only" on public.token_usage_logs;
create policy "finops_superadmin_only"
  on public.token_usage_logs for all
  using (public.get_my_role() = 'SUPER_ADMIN')
  with check (public.get_my_role() = 'SUPER_ADMIN');