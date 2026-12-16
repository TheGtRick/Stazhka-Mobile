-- =====================================================================
-- Stazhka migration v5: profile photos (avatars)
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run again.
-- =====================================================================

-- 1. Link to the photo in the profile (null = show initials)
alter table public.profiles add column if not exists avatar_url text;

alter table public.profiles drop constraint if exists profiles_avatar_url_len;
alter table public.profiles add constraint profiles_avatar_url_len
  check (avatar_url is null or char_length(avatar_url) <= 500);

-- 2. Public bucket for photos: JPG/PNG/WebP, up to 2 MB.
-- Public read, so employers and the app can show the photo by its URL.
-- Each user can only write inside their own folder: <user id>/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "avatars owner insert" on storage.objects;
create policy "avatars owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- (storage needs a select policy too, so the owner can replace and delete old photos)
drop policy if exists "avatars owner read" on storage.objects;
create policy "avatars owner read" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars owner update" on storage.objects;
create policy "avatars owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars owner delete" on storage.objects;
create policy "avatars owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Rollback (if ever needed):
--   alter table public.profiles drop column if exists avatar_url;
--   drop policy if exists "avatars owner insert" on storage.objects;
--   drop policy if exists "avatars owner read" on storage.objects;
--   drop policy if exists "avatars owner update" on storage.objects;
--   drop policy if exists "avatars owner delete" on storage.objects;
--   (then empty and delete the "avatars" bucket in Storage)
