-- =============================================================
-- Technician Logbook - Supabase Migration
-- =============================================================

-- ===== PROFILES =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text default '',
  license_number text default '',
  license_type text default '',
  license_expiry date,
  company_name text default '',
  company_id text default '',
  phone text default '',
  email text default '',
  address text default '',
  city text default '',
  specialization text default '',
  experience_years integer default 0,
  notes text default '',
  signature_image text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== RECORDS =====
create table public.records (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  record_date date not null default current_date,
  client_name text default '',
  client_phone text default '',
  client_address text default '',
  client_city text default '',
  site_name text default '',
  equipment_type text default '',
  equipment_manufacturer text default '',
  equipment_model text default '',
  equipment_serial text default '',
  work_type text default 'maintenance',
  work_description text default '',
  parts_used text default '',
  refrigerant_type text default '',
  refrigerant_amount numeric(10,2) default 0,
  refrigerant_action text default '',
  findings text default '',
  recommendations text default '',
  next_service_date date,
  start_time time,
  end_time time,
  status text default 'completed',
  signed boolean default false,
  signature_image text default '',
  client_signature text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.records enable row level security;

create policy "Users can view own records"
  on public.records for select
  using (auth.uid() = user_id);

create policy "Users can insert own records"
  on public.records for insert
  with check (auth.uid() = user_id);

create policy "Users can update own records"
  on public.records for update
  using (auth.uid() = user_id);

create policy "Users can delete own records"
  on public.records for delete
  using (auth.uid() = user_id);

-- Index for common queries
create index idx_records_user_date on public.records (user_id, record_date desc);
create index idx_records_user_work_type on public.records (user_id, work_type);

-- ===== API KEYS =====
create table public.api_keys (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text default 'Default',
  key text unique not null,
  active boolean default true,
  created_at timestamptz default now()
);

alter table public.api_keys enable row level security;

create policy "Users can view own api keys"
  on public.api_keys for select
  using (auth.uid() = user_id);

create policy "Users can insert own api keys"
  on public.api_keys for insert
  with check (auth.uid() = user_id);

create policy "Users can update own api keys"
  on public.api_keys for update
  using (auth.uid() = user_id);

create policy "Users can delete own api keys"
  on public.api_keys for delete
  using (auth.uid() = user_id);

-- Function to look up user by API key (used by Edge Functions)
create or replace function public.get_user_id_by_api_key(api_key text)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  uid uuid;
begin
  select user_id into uid
  from public.api_keys
  where key = api_key and active = true;
  return uid;
end;
$$;

-- ===== UPDATED_AT TRIGGER =====
create or replace function public.update_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.update_updated_at();

create trigger set_records_updated_at
  before update on public.records
  for each row execute function public.update_updated_at();

-- ===== STORAGE =====
insert into storage.buckets (id, name, public)
values ('signatures', 'signatures', true)
on conflict (id) do nothing;

create policy "Users can upload signatures"
  on storage.objects for insert
  with check (
    bucket_id = 'signatures'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can view own signatures"
  on storage.objects for select
  using (
    bucket_id = 'signatures'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Anyone can view signatures"
  on storage.objects for select
  using (bucket_id = 'signatures');

create policy "Users can delete own signatures"
  on storage.objects for delete
  using (
    bucket_id = 'signatures'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
