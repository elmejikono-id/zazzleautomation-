-- Add reference selection state to Etsy research listings.
alter table public.etsy_listings add column if not exists is_selected boolean not null default false;
