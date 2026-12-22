-- Zazzle Automation: initial database schema
-- Run this migration in the Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.zazzle_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'My Zazzle account',
  username text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.designs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  file_path text,
  file_name text,
  mime_type text,
  file_size bigint,
  width integer,
  height integer,
  status text not null default 'draft'
    check (status in ('draft','ready','archived')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  design_id uuid references public.designs(id) on delete set null,
  account_id uuid references public.zazzle_accounts(id) on delete set null,
  title text not null,
  description text,
  tags text[] not null default '{}',
  product_type text,
  zazzle_product_url text,
  status text not null default 'draft'
    check (status in ('draft','metadata_ready','queued','uploading','published','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.upload_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','processing','completed','failed','cancelled')),
  attempts integer not null default 0,
  scheduled_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

create table if not exists public.upload_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid references public.upload_jobs(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  level text not null default 'info' check (level in ('info','warning','error')),
  message text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists designs_user_created_idx on public.designs(user_id, created_at desc);
create index if not exists products_user_created_idx on public.products(user_id, created_at desc);
create index if not exists upload_jobs_status_schedule_idx on public.upload_jobs(status, scheduled_at);
create index if not exists upload_logs_user_created_idx on public.upload_logs(user_id, created_at desc);

alter table public.zazzle_accounts enable row level security;
alter table public.designs enable row level security;
alter table public.products enable row level security;
alter table public.upload_jobs enable row level security;
alter table public.upload_logs enable row level security;

drop policy if exists "Users manage their Zazzle accounts" on public.zazzle_accounts;
create policy "Users manage their Zazzle accounts" on public.zazzle_accounts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage their designs" on public.designs;
create policy "Users manage their designs" on public.designs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage their products" on public.products;
create policy "Users manage their products" on public.products
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage their upload jobs" on public.upload_jobs;
create policy "Users manage their upload jobs" on public.upload_jobs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users read their upload logs" on public.upload_logs;
create policy "Users read their upload logs" on public.upload_logs
  for select using (auth.uid() = user_id);

drop policy if exists "Users create their upload logs" on public.upload_logs;
create policy "Users create their upload logs" on public.upload_logs
  for insert with check (auth.uid() = user_id);

-- Private bucket: original artwork files must not be publicly accessible.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('design-files', 'design-files', false, 52428800, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

drop policy if exists "Users manage their design files" on storage.objects;
create policy "Users manage their design files" on storage.objects
  for all to authenticated
  using (bucket_id = 'design-files' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'design-files' and (storage.foldername(name))[1] = auth.uid()::text);
