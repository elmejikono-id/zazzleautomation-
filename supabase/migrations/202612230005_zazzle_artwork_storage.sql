-- Storage for manually generated artwork uploaded from the Etsy Research workspace.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('zazzle-artworks', 'zazzle-artworks', true, 15728640, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set
  public = true,
  file_size_limit = 15728640,
  allowed_mime_types = array['image/png','image/jpeg','image/webp'];

drop policy if exists "Users upload own Zazzle artworks" on storage.objects;
create policy "Users upload own Zazzle artworks"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'zazzle-artworks'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users update own Zazzle artworks" on storage.objects;
create policy "Users update own Zazzle artworks"
on storage.objects for update to authenticated
using (
  bucket_id = 'zazzle-artworks'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'zazzle-artworks'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users delete own Zazzle artworks" on storage.objects;
create policy "Users delete own Zazzle artworks"
on storage.objects for delete to authenticated
using (
  bucket_id = 'zazzle-artworks'
  and (storage.foldername(name))[1] = auth.uid()::text
);
