create table if not exists public.etsy_listing_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_ids text[] not null default '{}',
  model text not null default 'gpt-4o-mini',
  analysis jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists etsy_listing_analyses_user_created_idx on public.etsy_listing_analyses(user_id, created_at desc);
alter table public.etsy_listing_analyses enable row level security;
drop policy if exists "Users manage own Etsy listing analyses" on public.etsy_listing_analyses;
create policy "Users manage own Etsy listing analyses" on public.etsy_listing_analyses
 for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
