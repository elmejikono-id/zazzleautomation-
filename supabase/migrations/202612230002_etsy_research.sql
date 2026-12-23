-- Etsy research configuration and user-provided listing imports.
create table if not exists public.etsy_research_configs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  mode text not null default 'popular' check (mode in ('popular','newest')),
  keyword text not null default '',
  popular_url text not null default 'https://www.etsy.com/search?q=invitation&order=highest_reviews',
  newest_url text not null default 'https://www.etsy.com/search?q=invitation&order=date_desc',
  page_limit integer not null default 10 check (page_limit between 1 and 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.etsy_listings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_id text not null default '',
  title text not null,
  listing_url text not null default '',
  shop_name text not null default '',
  image_url text not null default '',
  price numeric(12,2),
  currency text not null default '',
  source_mode text not null default 'popular' check (source_mode in ('popular','newest')),
  source_keyword text not null default '',
  raw_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, listing_id)
);

create index if not exists etsy_listings_user_created_idx on public.etsy_listings(user_id, created_at desc);
create index if not exists etsy_listings_user_mode_idx on public.etsy_listings(user_id, source_mode);

alter table public.etsy_research_configs enable row level security;
alter table public.etsy_listings enable row level security;

drop policy if exists "Users manage own Etsy research config" on public.etsy_research_configs;
create policy "Users manage own Etsy research config" on public.etsy_research_configs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own Etsy listings" on public.etsy_listings;
create policy "Users manage own Etsy listings" on public.etsy_listings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
