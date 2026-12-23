-- AI design brief and reference intake.
create table if not exists public.design_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  brief text not null default '',
  reference_path text,
  reference_file_name text,
  status text not null default 'draft' check (status in ('draft','ready_for_generation','generated','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists design_requests_user_created_idx on public.design_requests(user_id, created_at desc);
alter table public.design_requests enable row level security;
drop policy if exists "Users manage their design requests" on public.design_requests;
create policy "Users manage their design requests" on public.design_requests
for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('design-references','design-references',false,52428800,array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;
drop policy if exists "Users manage their design reference files" on storage.objects;
create policy "Users manage their design reference files" on storage.objects
for all to authenticated
using (bucket_id='design-references' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='design-references' and (storage.foldername(name))[1]=auth.uid()::text);
