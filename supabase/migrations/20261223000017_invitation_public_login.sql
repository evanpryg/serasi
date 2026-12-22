-- =============================================================================
-- Undangan terbit bisa dibuka tamu yang sedang login
--
-- Aturan lama hanya untuk `anon`, sehingga pengguna Serasi yang login mendapat
-- "tidak ditemukan" di undangan pasangan lain. Kebijakan ini menyamakan mereka
-- dengan tamu biasa: hanya SELECT, hanya yang terbit. Draf, ubah, dan hapus
-- tetap milik anggota workspace.
--
-- Ucapan ikut terbuka tanpa kebijakan baru: "User: baca ucapan" dan
-- "User: tulis ucapan" (000015) sudah mengizinkan undangan terbit, tetapi
-- subquery-nya ke `invitations` selama ini tertahan RLS tabel itu.
--
-- Akibatnya query pengelola tidak boleh mengandalkan RLS untuk menemukan
-- undangan sendiri: selalu saring dengan wedding_id.
--
-- Butuh migration 000013 (dan 000015 untuk ucapan) lebih dulu.
-- =============================================================================

drop policy if exists "User: undangan terbit" on public.invitations;
create policy "User: undangan terbit" on public.invitations
  for select to authenticated using (is_published);
