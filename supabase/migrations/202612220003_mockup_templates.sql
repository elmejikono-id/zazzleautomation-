-- Mockup template library: private template storage and per-user metadata.
create table if not exists public.mockup_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  file_path text not null,
  file_name text not null,
  mime_type text not null,
  file_size bigint not null,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists mockup_templates_user_created_idx on public.mockup_templates(user_id, created_at desc);
alter table public.mockup_templates enable row level security;
drop policy if exists "Users manage their mockup templates" on public.mockup_templates;
create policy "Users manage their mockup templates" on public.mockup_templates for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mockup-templates', 'mockup-templates', false, 52428800, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;
drop policy if exists "Users manage their mockup template files" on storage.objects;
create policy "Users manage their mockup template files" on storage.objects for all to authenticated
using (bucket_id = 'mockup-templates' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'mockup-templates' and (storage.foldername(name))[1] = auth.uid()::text);
