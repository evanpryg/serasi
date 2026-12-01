-- =============================================================================
-- Teman curhat (AI) — chat PRIBADI per akun
--
-- Berbeda dari tabel lain yang dibagi per workspace, pesan curhat milik satu
-- user saja: pasangan di workspace yang sama TIDAK bisa membaca, menulis, atau
-- bahkan menghitung pesan ini. Tidak ada fungsi SECURITY DEFINER yang membukanya.
--
-- - Riwayat permanen: tidak ada UPDATE/DELETE untuk user (hak dicabut), sehingga
--   AI selalu bisa "mengingat" curhatan sebelumnya.
-- - Pesan ditulis oleh endpoint /api/curhat memakai JWT user itu sendiri
--   (bukan service role), jadi RLS di bawah tetap berlaku.
-- =============================================================================

create table public.curhat_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role        text not null check (role in ('user', 'assistant')),
  content     text not null check (char_length(content) between 1 and 12000),
  created_at  timestamptz not null default now()
);

create index curhat_messages_user_created on public.curhat_messages (user_id, created_at desc);

alter table public.curhat_messages enable row level security;

-- Hanya pemilik. Tidak ada jalur lewat is_wedding_member / admin.
revoke all on public.curhat_messages from anon;
revoke update, delete, truncate on public.curhat_messages from authenticated;

create policy "Curhat: owner read" on public.curhat_messages
  for select to authenticated using (user_id = auth.uid());
create policy "Curhat: owner insert" on public.curhat_messages
  for insert to authenticated with check (user_id = auth.uid());
