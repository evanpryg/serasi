# Brief gambar Serasi (arah "Workspace", 2026-12-10)

Sejak redesain Workspace, gambar hanya muncul di 4 tempat. **Terpasang:** 1, 2, 3 (2026-12-10). **Belum:** 4. Semuanya dipotong otomatis
(`object-cover`, titik tengah), jadi **subjek harus di tengah** dengan ruang kosong di sekelilingnya.

**Cara pasang:** kirim file asli (PNG/JPG besar) ke sini, nanti dikonversi ke `.webp` (< 300 KB) dan dipasang.
Kalau mau pasang sendiri: simpan dengan nama persis di bawah ke `public/images/slots/`
(kecuali sampul bawaan: `public/images/`). Selama file belum ada, tampil ornamen garis emas.

Larangan (negative prompt, jika alatnya punya):
`text, letters, watermark, logo, faces, cartoon, 3d render, neon, oversaturated, plastic, extra fingers, deformed hands`

Setiap prompt di bawah sudah lengkap (gaya sudah digabung), tinggal salin.

---

## 1. `default-cover.jpg` + `default-cover.webp` — sampul bawaan (paling penting)

- **Tampil di:** hero landing page (potongan 4:5), panel foto halaman masuk/daftar, latar ajakan di
  bawah landing, dan foto kecil di Beranda/Ruang kita/pratinjau undangan sebelum pasangan unggah foto sendiri.
- **Ukuran:** 3:2, **2400×1600**. Subjek di sepertiga tengah (dipotong jadi tegak 4:5 dan kotak).
- **Terpasang:** tangan pengantin berpegangan saat akad (1536×1024). Kalau mau diganti, buat dengan:

```
Close-up of an Indonesian bride and groom's hands during the akad nikah ceremony, seen over their
shoulders with faces out of frame, the bride's hand with delicate henna and a thin gold ring resting
on the groom's hand, ivory lace kebaya sleeve, white beskap with batik sarong, a strand of white
jasmine draped between them, soft warm backlight with creamy bokeh of white flowers, subject in the
center third of the frame, fine-art wedding photography, medium format film look, Kodak Portra 400
tones, ivory, champagne gold, dusty rose and sage palette, muted low saturation, gentle film grain,
shallow depth of field, generous negative space, no text, no logos, no watermark, no faces
```

## 2. `dashboard-moodboard.webp` — panel "Ruang kita" di Beranda (terpasang: dua cangkir teh di meja dekat jendela)

- **Tampil di:** Beranda, kolom kanan. Di HP jadi kotak kecil 64 px; di laptop mengisi panel setinggi kolom.
- **Ukuran:** 1:1, **1200×1200**. Objek tepat di tengah, ruang kosong rata di semua sisi.

```
Two porcelain teacups side by side on a small wooden table by a window with sheer linen curtains,
two closed linen-covered journals and a single sprig of white jasmine between them, late afternoon
light, intimate and quiet, objects centered with even empty space on all sides, fine-art wedding
photography, medium format film look, Kodak Portra 400 tones, ivory, champagne gold, dusty rose and
sage palette, muted low saturation, gentle film grain, shallow depth of field, minimal styling,
no text, no logos, no watermark, no people
```

## 3. `kita-moodboard.webp` — "Moodboard kita" di Ruang kita (terpasang: flat lay amplop, cincin, melati, batik)

- **Tampil di:** halaman Ruang kita, panel kanan atas.
- **Ukuran:** 16:10, **1600×1000** (melebar).

```
Overhead flat lay wedding moodboard on textured ivory linen: a blank wax-sealed invitation envelope,
two gold wedding rings in an open velvet box, sprigs of white jasmine, dried pampas grass, a dusty
rose silk ribbon, small swatches of batik and lace, arranged loosely with generous spacing,
landscape composition, soft diffused daylight, fine-art wedding photography, Kodak Portra 400 tones,
ivory, champagne gold, dusty rose and sage palette, muted low saturation, gentle film grain,
no text, no letters, no logos, no watermark
```

## 4. `undangan-cover-bg.webp` — latar pratinjau undangan (boleh terakhir)

- **Tampil di:** halaman Undangan digital, latar mockup HP. Bagian tengah tertutup kartu, yang terlihat hanya tepinya.
- **Ukuran:** 1:2 tegak, **900×1800**. Ornamen di tepi dan sudut, tengah polos.
- Untuk gambar ini, hapus `illustration` dari negative prompt kalau ada.

```
Seamless vertical background of delicate Javanese floral ornament line art in muted gold on warm
ivory handmade paper, ornaments only along the four edges and corners, the center left almost
plain, subtle paper texture, flat and evenly lit, elegant and sparse, no text, no letters,
no logos, no watermark
```

---

## Tidak perlu dibuat lagi

Slot ini dari arah lama (hero berbingkai gapura dan kartu acara) dan tidak tampil lagi di aplikasi:
`anggaran-hero`, `checklist-hero`, `guests-hero`, `premium-hero`, `vendor-hero`, `rundown-hero`,
`berkas-hero`, `tabungan-hero`, `kepribadian-hero`, `deeptalk-hero`, `anggaran-lamaran`,
`anggaran-prewedding`, `anggaran-wedding`, `anggaran-honeymoon`.

Foto sampul pasangan, foto undangan, galeri, dan love story diunggah sendiri oleh tiap pasangan di aplikasi.

## Tips

- Buat 3–4 variasi per prompt, pilih yang paling tenang (sedikit objek, banyak ruang kosong).
- Kalau warnanya terlalu jenuh, tambahkan `muted, desaturated`.
- Cek tidak ada huruf aneh (AI sering menulis di amplop/buku) dan jari tangan normal.
