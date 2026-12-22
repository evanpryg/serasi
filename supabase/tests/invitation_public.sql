-- =============================================================================
-- Uji undangan publik: yang terbit terbuka lewat link-nya untuk semua tamu (login
-- atau tidak), tetapi tidak bisa didaftar massal. Draf hanya untuk anggota.
-- Jalankan setelah semua migration. Semua data uji di-ROLLBACK.
--   A = pemilik workspace, P = pasangan A, X = pengguna lain (workspace sendiri)
-- =============================================================================
begin;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-4000-e000-00000000000a', 'ia@test.local', '{"full_name":"Rina"}',  'authenticated', 'authenticated'),
  ('00000000-0000-4000-e000-0000000000bb', 'ip@test.local', '{"full_name":"Dimas"}', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-e000-0000000000cc', 'ix@test.local', '{"full_name":"Orang Lain"}', 'authenticated', 'authenticated');

set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e000-00000000000a","role":"authenticated"}', true);
select set_config('test.iw', public.create_wedding_workspace('Rina & Dimas', 'Bandung', array['akad_resepsi'], 0, 0)::text, true);
select set_config('test.icode', public.create_wedding_invite(), true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e000-0000000000bb","role":"authenticated"}', true);
select public.accept_wedding_invite(current_setting('test.icode'));

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e000-0000000000cc","role":"authenticated"}', true);
select public.create_wedding_workspace('Orang Lain', 'Medan', array['akad'], 0, 0);

-- 1. A membuat draf dan menulis ucapan percobaan di dalamnya
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e000-00000000000a","role":"authenticated"}', true);
do $$
declare
  v uuid;
begin
  insert into public.invitations (wedding_id, slug, groom_name, bride_name)
    values (current_setting('test.iw')::uuid, 'uji-dimas-rina', 'Dimas', 'Rina') returning id into v;
  perform set_config('test.inv', v::text, true);
  perform public.add_invitation_wish(v, 'Rina', 'hadir', 'Ucapan di draf');
  insert into storage.objects (bucket_id, name) values ('invitation-photos', current_setting('test.iw') || '/undangan/a.webp');
end;
$$;

-- 2. Draf: P (pasangan) membaca, X tidak melihat apa pun dan tidak bisa menulis
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e000-0000000000bb","role":"authenticated"}', true);
do $$
declare
  n integer;
begin
  select count(*) into n from public.invitations where slug = 'uji-dimas-rina';
  if n <> 1 then raise exception 'GAGAL: pasangan tidak bisa membaca draf sendiri'; end if;
  select count(*) into n from public.get_invitation_wishes(current_setting('test.inv')::uuid);
  if n <> 1 then raise exception 'GAGAL: pasangan tidak bisa membaca ucapan di draf sendiri'; end if;
  select count(*) into n from storage.objects where bucket_id = 'invitation-photos';
  if n <> 1 then raise exception 'GAGAL: pasangan tidak bisa membaca daftar foto undangannya'; end if;
  -- Fungsi publik tidak memberikan draf, bahkan ke pemiliknya
  select count(*) into n from public.get_published_invitation('uji-dimas-rina');
  if n <> 0 then raise exception 'GAGAL: draf keluar dari fungsi publik'; end if;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e000-0000000000cc","role":"authenticated"}', true);
do $$
declare
  n integer;
begin
  select count(*) into n from public.invitations where slug = 'uji-dimas-rina';
  if n <> 0 then raise exception 'GAGAL: draf terbaca pengguna lain'; end if;
  select count(*) into n from public.get_published_invitation('uji-dimas-rina');
  if n <> 0 then raise exception 'GAGAL: draf terbaca pengguna lain lewat link'; end if;
  select count(*) into n from public.get_invitation_wishes(current_setting('test.inv')::uuid);
  if n <> 0 then raise exception 'GAGAL: ucapan di draf terbaca pengguna lain'; end if;
  begin
    perform public.add_invitation_wish(current_setting('test.inv')::uuid, 'X', 'hadir', 'Selamat');
    raise exception 'GAGAL: pengguna lain menulis ucapan di draf';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- 3. A menerbitkan
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e000-00000000000a","role":"authenticated"}', true);
update public.invitations set is_published = true where id = current_setting('test.inv')::uuid;

-- 4. Terbit: X yang login membaca dan mengirim ucapan, tetapi tidak bisa mengelola
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e000-0000000000cc","role":"authenticated"}', true);
do $$
declare
  v uuid := current_setting('test.inv')::uuid;
  n integer;
begin
  select count(*) into n from public.get_published_invitation('uji-dimas-rina') where id = v;
  if n <> 1 then raise exception 'GAGAL: pengguna login tidak bisa membuka undangan terbit pasangan lain'; end if;

  perform public.add_invitation_wish(v, 'Orang Lain', 'hadir', 'Selamat ya');
  select count(*) into n from public.get_invitation_wishes(v);
  if n <> 2 then raise exception 'GAGAL: pengguna login melihat % ucapan (harus 2)', n; end if;
  begin
    perform public.add_invitation_wish(v, 'Orang Lain', 'hadir', repeat('x', 601));
    raise exception 'GAGAL: ucapan terlalu panjang diterima';
  exception when check_violation then null;
  end;

  -- Tanpa link persis: tidak ada daftar undangan, ucapan, atau foto
  select count(*) into n from public.invitations;
  if n <> 0 then raise exception 'GAGAL: pengguna login bisa mendaftar % undangan', n; end if;
  select count(*) into n from public.invitation_wishes;
  if n <> 0 then raise exception 'GAGAL: pengguna login bisa mendaftar % ucapan', n; end if;
  select count(*) into n from storage.objects where bucket_id = 'invitation-photos';
  if n <> 0 then raise exception 'GAGAL: pengguna login bisa mendaftar foto undangan'; end if;
  select count(*) into n from unnest(array['', '%', 'uji%', 'uji-dimas', 'UJI-DIMAS-RINA', null]) s, public.get_published_invitation(s);
  if n <> 0 then raise exception 'GAGAL: slug tidak persis tetap membuka undangan'; end if;
  select count(*) into n from public.get_invitation_wishes(null);
  if n <> 0 then raise exception 'GAGAL: ucapan keluar tanpa id undangan'; end if;
  begin
    insert into public.invitation_wishes (invitation_id, name, message) values (v, 'X', 'Langsung ke tabel');
    raise exception 'GAGAL: ucapan ditulis langsung ke tabel';
  exception when insufficient_privilege then null;
  end;

  update public.invitations set groom_name = 'Diubah' where id = v;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'GAGAL: pengguna lain mengubah undangan'; end if;
  delete from public.invitations where id = v;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'GAGAL: pengguna lain menghapus undangan'; end if;
  update public.invitation_wishes set message = 'Diubah' where invitation_id = v;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'GAGAL: pengguna lain mengubah ucapan'; end if;
  delete from public.invitation_wishes where invitation_id = v;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'GAGAL: pengguna lain menghapus ucapan'; end if;

  begin
    insert into public.invitations (wedding_id, slug) values (current_setting('test.iw')::uuid, 'uji-palsu');
    raise exception 'GAGAL: pengguna lain membuat undangan di workspace A';
  exception when insufficient_privilege then null;
  end;

  -- Undangan terbit tidak membuka data workspace-nya
  select count(*) into n from public.weddings where id = current_setting('test.iw')::uuid;
  if n <> 0 then raise exception 'GAGAL: data pernikahan ikut terbuka'; end if;
end;
$$;

-- 5. Tamu tanpa login: tetap bisa membaca dan mengirim ucapan, tidak bisa menghapus
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
do $$
declare
  v uuid := current_setting('test.inv')::uuid;
  n integer;
begin
  select count(*) into n from public.get_published_invitation('uji-dimas-rina');
  if n <> 1 then raise exception 'GAGAL: tamu tanpa login tidak bisa membuka undangan terbit'; end if;
  perform public.add_invitation_wish(v, 'Tamu', 'ragu', 'Bahagia selalu');
  select count(*) into n from public.get_invitation_wishes(v);
  if n <> 3 then raise exception 'GAGAL: tamu melihat % ucapan (harus 3)', n; end if;
  begin
    perform 1 from public.invitations;
    raise exception 'GAGAL: tamu bisa mendaftar undangan';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.invitation_wishes;
    raise exception 'GAGAL: tamu bisa mendaftar ucapan';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.invitation_wishes where invitation_id = v;
    raise exception 'GAGAL: tamu menghapus ucapan';
  exception when insufficient_privilege then null;
  end;
  select count(*) into n from storage.objects where bucket_id = 'invitation-photos';
  if n <> 0 then raise exception 'GAGAL: tamu bisa mendaftar foto undangan'; end if;
end;
$$;

-- 6. Moderasi: P menghapus ucapan; A menutup undangan, X dan tamu tidak melihatnya lagi
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e000-0000000000bb","role":"authenticated"}', true);
do $$
declare
  n integer;
begin
  delete from public.invitation_wishes where invitation_id = current_setting('test.inv')::uuid and name = 'Orang Lain';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'GAGAL: anggota tidak bisa menghapus ucapan (%)', n; end if;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e000-00000000000a","role":"authenticated"}', true);
update public.invitations set is_published = false where id = current_setting('test.inv')::uuid;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-e000-0000000000cc","role":"authenticated"}', true);
do $$
declare
  n integer;
begin
  select count(*) into n from public.get_published_invitation('uji-dimas-rina');
  if n <> 0 then raise exception 'GAGAL: undangan yang ditutup masih terbaca pengguna lain'; end if;
end;
$$;

reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
do $$
declare
  n integer;
begin
  select count(*) into n from public.get_published_invitation('uji-dimas-rina');
  if n <> 0 then raise exception 'GAGAL: undangan yang ditutup masih terbaca tamu'; end if;
end;
$$;

reset role;
select 'SEMUA UJI UNDANGAN PUBLIK LULUS' as hasil;
rollback;
