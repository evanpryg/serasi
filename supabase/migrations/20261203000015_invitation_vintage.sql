-- =============================================================================
-- Undangan digital v2 — tema vintage Jawa (meniru contoh websiteinvite.id)
--
-- Tambahan pada `invitations`:
-- - photos  : jsonb object { cover, groom, bride, couple, closing } → path di
--             bucket publik `invitation-photos` (akun demo: data URL).
-- - gallery : jsonb array path foto galeri.
-- - story   : jsonb array [{ title, text }] untuk bagian "Love Story".
-- - gifts   : jsonb array [{ bank, number, holder }] untuk "Wedding Gift".
-- - gift_address      : alamat kirim kado fisik.
-- - groom_instagram / bride_instagram : username tanpa @.
-- - music_url         : lagu latar (opsional, URL audio).
--
-- Tabel baru `invitation_wishes`: ucapan & doa tamu (publik bisa menulis pada
-- undangan yang terbit; anggota workspace bisa menghapus/moderasi).
--
-- Bucket baru `invitation-photos` (PUBLIK): foto undangan harus bisa dilihat
-- tamu tanpa login, berbeda dari `wedding-files` yang privat.
-- =============================================================================

alter table public.invitations
  add column photos          jsonb not null default '{}'::jsonb check (jsonb_typeof(photos) = 'object'),
  add column gallery         jsonb not null default '[]'::jsonb check (jsonb_typeof(gallery) = 'array'),
  add column story           jsonb not null default '[]'::jsonb check (jsonb_typeof(story) = 'array'),
  add column gifts           jsonb not null default '[]'::jsonb check (jsonb_typeof(gifts) = 'array'),
  add column gift_address    text  not null default '' check (char_length(gift_address) <= 240),
  add column groom_instagram text  not null default '' check (char_length(groom_instagram) <= 64),
  add column bride_instagram text  not null default '' check (char_length(bride_instagram) <= 64),
  add column music_url       text  not null default '' check (char_length(music_url) <= 500);

-- -----------------------------------------------------------------------------
-- Ucapan & doa tamu
-- -----------------------------------------------------------------------------
create table public.invitation_wishes (
  id            uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 80),
  attendance    text not null default 'hadir' check (attendance in ('hadir', 'tidak_hadir', 'ragu')),
  message       text not null check (char_length(message) between 1 and 600),
  created_at    timestamptz not null default now()
);

create index invitation_wishes_by_invitation on public.invitation_wishes (invitation_id, created_at desc);

alter table public.invitation_wishes enable row level security;

-- Tamu (anon) hanya bisa membaca & menulis ucapan pada undangan yang terbit.
create policy "Publik: baca ucapan undangan terbit" on public.invitation_wishes
  for select to anon using (
    exists (select 1 from public.invitations i where i.id = invitation_id and i.is_published)
  );
create policy "Publik: tulis ucapan undangan terbit" on public.invitation_wishes
  for insert to anon with check (
    exists (select 1 from public.invitations i where i.id = invitation_id and i.is_published)
  );

-- Pengguna login: sama dengan publik, plus anggota workspace bebas (pratinjau draf).
create policy "User: baca ucapan" on public.invitation_wishes
  for select to authenticated using (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and (i.is_published or public.is_wedding_member(i.wedding_id))
    )
  );
create policy "User: tulis ucapan" on public.invitation_wishes
  for insert to authenticated with check (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and (i.is_published or public.is_wedding_member(i.wedding_id))
    )
  );

-- Moderasi: hanya anggota workspace yang bisa menghapus ucapan.
create policy "Anggota: hapus ucapan" on public.invitation_wishes
  for delete to authenticated using (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and public.is_wedding_member(i.wedding_id)
    )
  );

-- -----------------------------------------------------------------------------
-- STORAGE: bucket publik untuk foto undangan
-- Struktur path: <wedding_id>/undangan/<uuid>.webp
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invitation-photos', 'invitation-photos', true, 8388608,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public invitation photo read" on storage.objects;
create policy "Public invitation photo read" on storage.objects
  for select to public
  using (bucket_id = 'invitation-photos');

drop policy if exists "Members can upload invitation photos" on storage.objects;
create policy "Members can upload invitation photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'invitation-photos' and exists (
    select 1 from public.wedding_members m
    where m.wedding_id::text = (storage.foldername(name))[1] and m.user_id = (select auth.uid())));

drop policy if exists "Members can update invitation photos" on storage.objects;
create policy "Members can update invitation photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'invitation-photos' and exists (
    select 1 from public.wedding_members m
    where m.wedding_id::text = (storage.foldername(name))[1] and m.user_id = (select auth.uid())))
  with check (bucket_id = 'invitation-photos' and exists (
    select 1 from public.wedding_members m
    where m.wedding_id::text = (storage.foldername(name))[1] and m.user_id = (select auth.uid())));

drop policy if exists "Members can delete invitation photos" on storage.objects;
create policy "Members can delete invitation photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'invitation-photos' and exists (
    select 1 from public.wedding_members m
    where m.wedding_id::text = (storage.foldername(name))[1] and m.user_id = (select auth.uid())));
