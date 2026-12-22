-- Design Library storage policies and updated timestamp helper.
-- Safe to run after the initial schema migration.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists designs_set_updated_at on public.designs;
create trigger designs_set_updated_at
before update on public.designs
for each row execute function public.set_updated_at();

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists zazzle_accounts_set_updated_at on public.zazzle_accounts;
create trigger zazzle_accounts_set_updated_at
before update on public.zazzle_accounts
for each row execute function public.set_updated_at();
