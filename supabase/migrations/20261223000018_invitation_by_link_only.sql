-- =============================================================================
-- Undangan terbit hanya bisa dibuka lewat link-nya
--
-- Sebelumnya siapa pun bisa SELECT semua undangan terbit sekaligus, termasuk
-- nomor rekening, alamat kado, dan nomor WhatsApp. Sekarang tabel hanya terbaca
-- anggota workspace; tamu lewat fungsi yang meminta slug atau id undangan:
--
-- - get_published_invitation(slug) : satu undangan terbit, slug harus persis.
-- - get_invitation_wishes(id)      : ucapan di undangan terbit (anggota: juga draf).
-- - add_invitation_wish(id, ...)   : kirim ucapan, syarat yang sama.
--
-- id undangan adalah uuid acak yang hanya didapat dari undangannya sendiri.
--
-- Foto: isi folder `invitation-photos` tidak lagi bisa didaftar orang lain. Fotonya
-- tetap tampil, karena URL publik bucket tidak melewati kebijakan SELECT ini.
--
-- URUTAN PASANG: kode situs versi lama membaca tabel langsung, jadi jalankan file
-- ini SETELAH kode baru tayang. Kode baru jalan sebelum maupun sesudahnya.
-- Butuh migration 000013 dan 000015 lebih dulu.
-- =============================================================================

create or replace function public.get_published_invitation(p_slug text)
returns setof public.invitations
language sql
stable
security definer
set search_path = ''
as $$
  select i.* from public.invitations i where i.slug = p_slug and i.is_published;
$$;

create or replace function public.get_invitation_wishes(p_invitation_id uuid)
returns setof public.invitation_wishes
language sql
stable
security definer
set search_path = ''
as $$
  select w.*
  from public.invitation_wishes w
  join public.invitations i on i.id = w.invitation_id
  where i.id = p_invitation_id
    and (i.is_published or public.is_wedding_member(i.wedding_id))
  order by w.created_at desc
  limit 300;
$$;

create or replace function public.add_invitation_wish(
  p_invitation_id uuid,
  p_name text,
  p_attendance text,
  p_message text
)
returns public.invitation_wishes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wish public.invitation_wishes;
begin
  if not exists (
    select 1 from public.invitations i
    where i.id = p_invitation_id
      and (i.is_published or public.is_wedding_member(i.wedding_id))
  ) then
    raise exception 'Undangan tidak ditemukan' using errcode = '42501';
  end if;

  insert into public.invitation_wishes (invitation_id, name, attendance, message)
  values (p_invitation_id, p_name, p_attendance, p_message)
  returning * into v_wish;
  return v_wish;
end;
$$;

revoke all on function public.get_published_invitation(text) from public;
revoke all on function public.get_invitation_wishes(uuid) from public;
revoke all on function public.add_invitation_wish(uuid, text, text, text) from public;
grant execute on function public.get_published_invitation(text) to anon, authenticated;
grant execute on function public.get_invitation_wishes(uuid) to anon, authenticated;
grant execute on function public.add_invitation_wish(uuid, text, text, text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Tutup pembacaan tabel langsung
-- -----------------------------------------------------------------------------
drop policy if exists "Publik: undangan terbit" on public.invitations;
drop policy if exists "User: undangan terbit" on public.invitations;
drop policy if exists "Publik: baca ucapan undangan terbit" on public.invitation_wishes;
drop policy if exists "Publik: tulis ucapan undangan terbit" on public.invitation_wishes;
drop policy if exists "User: baca ucapan" on public.invitation_wishes;
drop policy if exists "User: tulis ucapan" on public.invitation_wishes;
revoke all on public.invitations, public.invitation_wishes from anon;

-- Dibutuhkan "Anggota: hapus ucapan" (DELETE ... WHERE id membaca barisnya dulu).
drop policy if exists "Anggota: baca ucapan" on public.invitation_wishes;
create policy "Anggota: baca ucapan" on public.invitation_wishes
  for select to authenticated using (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and public.is_wedding_member(i.wedding_id)
    )
  );

-- -----------------------------------------------------------------------------
-- Foto undangan: hanya anggota yang bisa mendaftar isi foldernya
-- -----------------------------------------------------------------------------
drop policy if exists "Public invitation photo read" on storage.objects;
drop policy if exists "Members can read invitation photos" on storage.objects;
create policy "Members can read invitation photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'invitation-photos' and exists (
    select 1 from public.wedding_members m
    where m.wedding_id::text = (storage.foldername(name))[1] and m.user_id = (select auth.uid())));
