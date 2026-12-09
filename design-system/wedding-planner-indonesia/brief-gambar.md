# Brief gambar Serasi (arah "Atelier")

Gambar dipakai sebagai foto berbingkai **gapura (arch)** di kepala tiap halaman, dan beberapa sebagai sampul/latar.
Bagian atas foto terpotong lengkung, jadi **subjek utama harus di tengah dan sepertiga bawah**, sudut kiri-atas & kanan-atas boleh kosong.

**Cara pasang:** simpan sebagai `.webp` (kualitas 80, < 300 KB) dengan nama persis di bawah ini ke
`public/images/slots/`. Tidak perlu ubah kode; selama file belum ada, tampil ornamen garis emas.
Kalau hasilnya dikirim ke sini, saya yang konversi, potong, dan pasang.

## Gaya bersama (tempel di akhir setiap prompt)

```
fine-art wedding editorial photography, shot on medium format film, Kodak Portra 400 tones,
soft diffused natural window light, ivory, champagne gold, dusty rose, sage and warm taupe palette,
muted low-saturation pastels, gentle film grain, shallow depth of field, elegant negative space,
luxury minimal styling, Indonesian wedding details, no text, no letters, no logos, no watermark,
no visible faces
```

Larangan (negative prompt, jika alatnya punya): `cartoon, illustration, 3d render, neon, oversaturated, plastic, glossy, kitsch, text, watermark, extra fingers, deformed hands, faces`

Kenapa tanpa wajah: supaya tidak tampak seperti pasangan sungguhan milik orang lain, dan tetap cocok untuk semua user.

---

## Prioritas 1 (paling terlihat)

### 1. `default-cover.webp` + `default-cover.jpg` — sampul Beranda (taruh di `public/images/`, bukan slots)
- Rasio **16:9**, 2400×1350. Area **kiri-bawah gelap & tenang** (ada nama pasangan + hitung mundur putih di atasnya).
- Prompt:
```
Wide editorial photograph of an Indonesian bride and groom seen from behind walking hand in hand
through a sunlit garden aisle of white jasmine and baby's breath, bride in an ivory lace kebaya with
a long sheer veil, groom in a cream beskap, golden hour backlight, deep soft shadows in the lower left
third, cinematic composition, subjects on the right third
+ [gaya bersama]
```

### 2. `dashboard-moodboard.webp` — moodboard di Beranda
- Rasio **4:5**, 1200×1500.
```
Overhead flat lay wedding moodboard on textured ivory linen: wax-sealed invitation envelope without
text, gold wedding rings in an open velvet box, sprigs of melati jasmine, dried pampas, a silk ribbon
in dusty rose, fabric swatches of batik and lace, a vintage brass key, arranged with generous spacing,
main objects centered in the lower two thirds
+ [gaya bersama]
```

### 3. `anggaran-hero.webp` — Anggaran
- Rasio **4:5**, 1080×1350.
```
Still life on a marble table: a leather-bound budget notebook open with blank pages, a gold fountain
pen, a few crisp envelopes tied with twine, a small ring box, a cup of tea, soft morning light,
calm and orderly, objects centered low in the frame
+ [gaya bersama]
```

### 4. `checklist-hero.webp` — Checklist
- Rasio **4:5**, 1080×1350.
```
Open linen-bound wedding planner with an empty checklist page and a few hand-drawn tick marks (no
readable words), a brass paper clip, a sprig of baby's breath and a gold pencil on an ivory desk,
gentle window light from the left, centered low
+ [gaya bersama]
```

### 5. `guests-hero.webp` — Tamu
- Rasio **4:5**, 1080×1350.
```
Close detail of an elegant reception table: blank place cards on folded ivory napkins, crystal
glasses, low arrangements of white roses and eucalyptus, candlelight, long table receding softly,
centered composition
+ [gaya bersama]
```

### 6. `premium-hero.webp` — Premium
- Rasio **4:5**, 1080×1350.
```
Two gold wedding bands resting on folded champagne silk with a single white orchid stem, warm
glowing rim light, luxurious and quiet, deep warm shadows, centered low
+ [gaya bersama]
```

## Prioritas 2

### 7. `vendor-hero.webp` — Vendor
- Rasio **4:5**, 1080×1350.
```
Styled vendor tasting table: a small white two-tier cake with pressed flowers, florist sample
bouquet, fabric and lace swatches, a calligraphy ink pot, arranged on an ivory tablecloth, centered
+ [gaya bersama]
```

### 8. `rundown-hero.webp` — Rundown
- Rasio **4:5**, 1080×1350.
```
Morning akad nikah setting: a low wooden table with white floral garland, a pair of embroidered
cushions, an ivory floral arch in soft focus behind, early morning haze and gentle bokeh, no people,
centered
+ [gaya bersama]
```

### 9. `kita-moodboard.webp` — Kita berdua
- Rasio **16:9**, 1600×900.
```
Intimate detail of two hands of an Indonesian couple, her hand with henna and a thin gold ring resting
on his hand, on a linen tablecloth beside two cups of coffee and a handwritten letter (no readable
text), warm afternoon light, quiet and tender
+ [gaya bersama]
```
(Tangan boleh terlihat; cek jarinya normal.)

### 10. `undangan-cover-bg.webp` — latar sampul undangan digital
- Rasio **1:2** (tegak), 900×1800. Lebih terang di tengah (ada teks di atasnya).
```
Seamless vertical background of delicate Javanese floral ornament line art in muted gold on warm
ivory handmade paper, sparse at the center, denser toward the top and bottom edges, subtle paper
texture, flat lay, no text
(tanpa "no visible faces"; tetap pakai palet gaya bersama)
```

### 11. `berkas-hero.webp` — Berkas KUA
- Rasio **4:5**, 1080×1350.
```
Neat stack of official marriage documents in an ivory folder with a burgundy and a green small
booklet (no readable text), a fountain pen, passport photos clipped with a brass clip, a sprig of
jasmine, on a wooden desk in soft morning light, centered low
+ [gaya bersama]
```

### 12. `tabungan-hero.webp` — Tabungan
- Rasio **4:5**, 1080×1350.
```
An ivory envelope being slipped into a vintage brass and wood keepsake box lined with velvet, a few
folded notes inside (no readable numbers), linen tablecloth, warm side light, champagne gold accents,
centered low
+ [gaya bersama]
```

### 13. `kepribadian-hero.webp` — Tes kepribadian
- Rasio **4:5**, 1080×1350.
```
Two linen-covered journals side by side, one slightly open, with two different pens (one gold, one
silver), a small dried flower between them, on soft ivory fabric, calm and symmetrical, centered low
+ [gaya bersama]
```

### 14. `deeptalk-hero.webp` — Deep talk
- Rasio **4:5**, 1080×1350.
```
Two porcelain teacups facing each other on a small wooden table by a window with sheer curtains, a
folded handwritten note card between them (no readable text), late afternoon light, intimate and
quiet, centered low
+ [gaya bersama]
```

## Prioritas 3 — kartu acara di Anggaran

Rasio **4:5**, 1080×1350, subjek di tengah-bawah.

| File | Prompt (+ gaya bersama) |
|---|---|
| `anggaran-lamaran.webp` | `Seserahan trays wrapped in ivory organza and dusty rose ribbon, a ring box, jasmine strands, on a carved wooden table` |
| `anggaran-prewedding.webp` | `Vintage film camera and a small bouquet of dried flowers on a linen throw in a sunlit field, couple silhouette far in the soft background` |
| `anggaran-wedding.webp` | `Elegant wedding aisle with white floral arrangements and hanging candles, ivory draping, empty chairs, soft daylight` |
| `anggaran-honeymoon.webp` | `Two passports without visible text, a straw hat and sunglasses on a sage linen towel by a calm turquoise sea, seashells, soft morning light` |

---

## Tips hasil bagus
- Buat 3 sampai 4 variasi per prompt, pilih yang paling tenang (sedikit objek, banyak ruang kosong).
- Pastikan warnanya tetap kalem: kalau terlalu jenuh, tambahkan `muted, desaturated` di prompt.
- Jangan ada tulisan di gambar (AI sering membuat huruf aneh di kartu atau buku).
- Kirim file aslinya (PNG/JPG ukuran besar). Saya yang ubah ke `.webp`, atur ukuran, dan pasang.
