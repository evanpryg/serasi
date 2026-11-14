-- =============================================================================
-- Undangan digital
--
-- Satu undangan per workspace. Data mempelai & acara disalin (denormalisasi)
-- ke tabel ini sehingga halaman publik hanya perlu SELECT satu tabel dan
-- tabel `weddings` tetap tertutup untuk anon.
--
-- - slug: alamat publik /u/<slug>. Huruf kecil, angka, dan strip.
-- - events: jsonb array [{ name, date, time_start, time_end, venue, address, maps_url }].
--   Validasi bentuk dilakukan di client (zod); database hanya menjaga tipe array.
-- - RLS: anggota workspace CRUD penuh; publik (anon) hanya bisa membaca
--   undangan yang sudah dipublikasikan.
-- =============================================================================

create table public.invitations (
  id             uuid primary key default gen_random_uuid(),
  wedding_id     uuid not null references public.weddings (id) on delete cascade,
  slug           text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$'),
  groom_name     text not null default '' check (char_length(groom_name) <= 80),
  groom_full     text not null default '' check (char_length(groom_full) <= 120),
  groom_parents  text not null default '' check (char_length(groom_parents) <= 160),
  bride_name     text not null default '' check (char_length(bride_name) <= 80),
  bride_full     text not null default '' check (char_length(bride_full) <= 120),
  bride_parents  text not null default '' check (char_length(bride_parents) <= 160),
  quote_text     text not null default '' check (char_length(quote_text) <= 600),
  quote_source   text not null default '' check (char_length(quote_source) <= 120),
  events         jsonb not null default '[]'::jsonb check (jsonb_typeof(events) = 'array'),
  rsvp_whatsapp  text not null default '' check (rsvp_whatsapp ~ '^[0-9+]{0,20}$'),
  is_published   boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint invitations_one_per_wedding unique (wedding_id),
  constraint invitations_slug_unique unique (slug)
);

create trigger invitations_updated_at before update on public.invitations
  for each row execute function public.set_updated_at();

alter table public.invitations enable row level security;

create policy "Workspace member: select" on public.invitations
  for select to authenticated using (public.is_wedding_member(wedding_id));
create policy "Workspace member: insert" on public.invitations
  for insert to authenticated with check (public.is_wedding_member(wedding_id));
create policy "Workspace member: update" on public.invitations
  for update to authenticated
  using (public.is_wedding_member(wedding_id))
  with check (public.is_wedding_member(wedding_id));
create policy "Workspace member: delete" on public.invitations
  for delete to authenticated using (public.is_wedding_member(wedding_id));

-- Halaman undangan publik: tamu (tanpa login) hanya bisa membaca yang sudah terbit.
create policy "Publik: undangan terbit" on public.invitations
  for select to anon using (is_published);
