-- =============================================================================
-- Undangan digital: warna pilihan pasangan
--
-- - theme : jsonb object { flower, paper, accent, wood } berisi id pilihan.
--           Daftar pilihan dan nilai warnanya ada di src/lib/invitationTheme.ts;
--           id kosong atau tak dikenal = tampilan asli.
--
-- Butuh migration 000013 dan 000015 lebih dulu. RLS tidak berubah: kolom ikut
-- aturan tabel `invitations` (anggota mengubah, tamu membaca yang terbit).
-- =============================================================================

alter table public.invitations
  add column if not exists theme jsonb not null default '{}'::jsonb check (jsonb_typeof(theme) = 'object');
