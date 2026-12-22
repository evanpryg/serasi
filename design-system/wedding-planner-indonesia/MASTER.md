# Design System — Serasi (MASTER)

> **Arah terbaru 2026-12-22 "Pasangan imut" (keputusan pemilik, lewat gambar acuan; menggantikan tampilan "Workspace" dan semua bagian yang bertentangan di bawah):**
> Ceria, membulat, bermaskot. **Wanita (CPW) = pink, pria (CPP) = biru.** Dari Workspace yang tetap berlaku: struktur menu, setiap hal
> yang bisa diklik terlihat bisa diklik, kata-kata sederhana, dan aturan `text-on-fill` / `bg-scrim` / `force-light`.
> - **Warna:** CPP primary #1F60D0, hero #3B7FF0 ke #A3C8FF, kanvas #F4F8FF. CPW primary #C4285F, hero #E4568B ke #FBB4CE, kanvas #FFF6F9.
>   Aksen bersama oranye `gold` #FF9F55 (belum dibayar, Premium, kartu sorotan). Mode gelap: malam biru / malam plum. Sumber: `src/index.css`.
>   `hero` hanya untuk latar kepala dengan teks putih besar atau tebal; tombol dan tautan memakai `primary`.
> - **Font:** Bricolage Grotesque (judul dan angka) + Figtree (isi). Bricolage tidak punya italic, jadi jangan pakai `italic` pada judul.
> - **Bentuk:** kartu putih `rounded-card` 26px dengan bayangan lembut berwarna peran; tombol, chip, dan tab berbentuk pil.
> - **Shell:** HP = kepala berwarna hero, tab grup berbentuk pil, tab bawah melayang (Beranda, Uang, Persiapan, Tamu, Kita).
>   Desktop = sidebar putih melayang.
> - **Beranda:** sapaan + maskot + pencarian (`SearchSheet`: menu, tugas, vendor, tamu) → kartu hitung mundur dengan strip minggu
>   (centang = ada tugas selesai hari itu, `src/lib/week.ts`) → kartu sorotan oranye berisi satu hal paling mendesak → 4 kartu angka.
>   Hanya itu; undang pasangan dan langkah awal muncul hanya untuk akun yang masih sendiri atau masih kosong.
> - **Ringkas (keputusan pemilik: "terlalu banyak button, terlalu banyak teks"):** satu tombol utama per halaman, sisanya tautan teks atau "⋯".
>   Tanpa kalimat di bawah judul halaman, tanpa petunjuk di kartu, tanpa tombol "?". Setiap angka tampil sekali; nilai nol disembunyikan.
>   Daftar panjang tampil 15 dulu lalu "Lihat semua" (`LIST_LIMIT`, `ShowAllButton` di PageKit). Pilihan tema hanya di Pengaturan. Sera tanpa balon teks.
> - **Maskot:** kelinci = wanita, beruang = pria. `<Maskot scene>` di `src/components/brand/Maskot.tsx`: SVG tampil dulu, lalu animasi Rive
>   (`@rive-app/canvas-lite`, wasm dimuat hanya saat maskot terlihat; diam bila sistem meminta gerak dikurangi atau hemat data; diketuk = menyapa).
>   Gambar dan animasi dihasilkan `npm run build:maskot` (`scripts/build-maskot.mjs`); jangan edit isi `src/assets/maskot` langsung.
>   Pakai maskot di Beranda, Kita, login, dan landing saja, tidak di layar angka.
> - **Undangan tamu `/u/:slug`:** tampilan dan font sendiri, selalu terang: sampul pintu gebyok yang terbuka 3D, bunga Rive yang mekar,
>   kelopak jatuh, foto kapsul. Sapaan mengikuti nama di link: `/u/slug?to=Andi+Frimawan` (`guestNameFrom`, `invitationUrl` di `src/lib/invitation.ts`);
>   tanpa nama = "Tamu Undangan". Ornamen digambar sendiri lewat `npm run build:undangan`; jangan edit isi `src/assets/undangan` langsung.
>   **Warna** dipilih pasangan di `/app/undangan` > Warna: 8 paduan siap pakai, atau bunga, latar, judul & tombol, dan gapura satu per satu.
>   Daftarnya di `src/lib/invitationTheme.ts` (hanya id yang disimpan; semua kombinasi diuji kontrasnya); gambar diwarnai ulang di browser oleh
>   `theme.ts`. Di `invitation.css` pakai `var(--inv-*)`, jangan hex baru. **Foto contoh** (`public/images/undangan-contoh`, Pexels) mengisi foto
>   yang kosong hanya di pratinjau pasangan, selalu bertanda "Contoh"; tamu tidak pernah melihatnya.
> - Mode gelap hanya di `/app`.

> **Arah lama 2026-12-10 "Workspace" (riwayat; yang bertentangan dengan bagian di atas tidak berlaku):**
> Atelier ditolak: "malah membingungkan", "terkesan seperti landing page, seperti tidak perlu diklik apa-apa". Serasi adalah **workspace**
> tempat calon pengantin mengisi keuangan, checklist, tamu, dsb. Setiap layar harus jelas mana yang bisa diklik.
> - **Shell:** sidebar kiri berlabel (`w-60 xl:w-64`, latar kanvas, garis kanan): logo, kartu pasangan, Beranda, grup bernama
>   (Keuangan, Persiapan, Tamu & undangan, Kita berdua), lalu Premium, Pengaturan, baris akun (musik + keluar).
>   Item aktif = pil abu netral `bg-active` + ikon warna peran. HP: header `h-14`, tab grup di atas isi, tab bawah 5 grup, Sera melayang.
> - **Panel:** isi dikelompokkan dalam panel putih `rounded-card border border-border bg-surface` di atas kanvas datar (#F5F4F2, CPW #F8F3F1).
>   Tanpa gradien, kaca, bayangan saat diam, butiran kertas, atau bingkai gapura. `Section` = panel dengan kepala bergaris bawah
>   (judul `text-base font-semibold`, deskripsi `text-meta`, aksi di kanan); `flush` untuk tabel/daftar yang barisnya punya padding sendiri.
> - **Judul:** h1 Playfair `text-page` 24px / `lg:text-page-lg` 30px, satu baris deskripsi, aksi utama di kanan. Tanpa eyebrow,
>   tanpa label kapital renggang, tanpa kata beraksen miring. Kepala Beranda = foto sampul kecil (klik untuk ganti) + "Halo, nama" + tanggal · kota · pil "N hari lagi".
> - **Angka:** `font-num font-semibold`, maksimal `text-money-lg` 32px. Tidak ada angka serif besar atau figur 48px+.
> - **Bisa diklik terlihat:** baris yang bisa diklik punya hover `bg-active/40` dan chevron kanan; sel ringkasan (Beranda) adalah tautan
>   dengan chevron; aksi berupa tombol bergaris (`border-border-strong`) atau tombol utama solid warna peran. Kepala tabel `text-xs` kalimat biasa.
> - **Warna:** netral + satu aksen (warna peran) untuk aksi utama dan data; emas hanya untuk "belum dibayar" dan Premium; danger untuk terlambat/lebih.
>   Tema per peran (keputusan pemilik 2026-12-10): **CPP = Midnight Navy & Gold** (modern, profesional), **CPW = Burgundy & Rose Gold**
>   (romantis, eksklusif). Token `gold*` adalah aksen peran: emas di CPP, rose gold di CPW. Lihat "Warna" di bawah.
> - **Terang/gelap:** pilihan di Pengaturan > Tampilan (Terang · Gelap · Perangkat; bawaan Terang) + tombol bulan/matahari di baris akun
>   sidebar dan saklar "Tema gelap" di menu akun HP. Hanya di dalam `/app` (`<html data-theme="dark">` dipasang AppLayout, `src/lib/theme.ts`,
>   skrip `index.html` cegah kedip); landing, login, dan undangan tamu selalu terang. Isian berwarna padat memakai `text-on-fill`
>   (putih di terang, gelap di gelap), latar di belakang dialog/foto memakai `bg-scrim/NN` (selalu gelap). Jangan pakai `text-white`
>   di atas `bg-primary/cpp/cpw/success/danger`, dan jangan `bg-ink/NN` sebagai scrim.
>   Pratinjau undangan tamu di dalam app memakai kelas `force-light` agar tetap terang seperti aslinya.
> - **Beranda:** strip angka kunci (Sisa anggaran | Checklist | Vendor | Tamu) → "Yang perlu diurus" (kiri) + "Catat cepat" (6 tombol) dan Ruang kita (rel kanan).
> - **Anggaran:** strip ringkasan → Tagihan terdekat (tombol Bayar) → tab acara → panel "Buku anggaran" (tabel lebar penuh) → Jadwal bayar vendor.
> Komponen: `src/components/layout/AppLayout.tsx`, `src/components/ui/Dream.tsx` (PageHero, Section, StarterTemplate), `src/components/ui/PageKit.tsx`.
> Pemeriksa: `inspect.mjs --app` dari skill design-taste-frontend (0 FAIL di 1440/768/390).

Sumber kebenaran visual. Halaman tertentu boleh punya override di `pages/<halaman>.md`.
Token diimplementasikan di `src/index.css` (`@theme`). Komponen tidak boleh memakai hex mentah.

## Arah
- **Gaya:** Minimalism / Swiss dengan sentuhan editorial hangat. Bersih, lapang, grid jelas,
  bayangan tipis. Bukan template undangan tradisional, bukan glassmorphism.
- **Rasa:** premium, elegan, modern, hangat, dapat dipercaya (data keuangan).
- **Hasil pencarian ui-ux-pro-max:** palet "Wedding/Event" (pink) dan gaya "Liquid Glass" ditolak:
  PRD menetapkan deep green/ivory/gold, dan efek blur/translusen menurunkan keterbacaan angka.

## Warna — dua tema mengikuti peran, terang dan gelap
> Nilai hex di tabel ini adalah palet lama (navy/burgundy). Nilai yang berlaku ada di `src/index.css`; mekanisme temanya tetap sama.

Satu akun berdua: **CPP** (calon pengantin pria) dan **CPW** (calon pengantin wanita). Tema mengikuti peran user yang login,
dipasang di `<html data-side="cpp|cpw">` (`src/lib/side.ts`). Tanpa peran (landing/login) = CPP terang.
Mode gelap: `<html data-theme="dark">` (hanya di `/app`). Navy/burgundy menjadi latar; warna peran menjadi nada terang
(bukan dibalik), sesuai aturan ui-ux-pro-max `color-dark-mode` dan kontras teks >= 4.5:1 di kedua mode.

| Token | CPP terang | CPW terang | CPP gelap | CPW gelap |
|---|---|---|---|---|
| primary (teks putih/gelap) | #1F2C4D (13.8:1) | #7A2643 (9.6:1) | #A9BBEA (on #0E1320) | #EAA6B9 (on #160E12) |
| primary-hover / -deep | #18233E / #0F182D | #641E37 / #3B0F20 | #C0CEF2 / #1E2B4F | #F2C0CE / #4A1A2C |
| primary-soft | #E4E8F1 | #F5E5EA | #1D2640 | #3A1C28 |
| gold (aksen peran) | #B89146 emas | #B7787A rose gold | #D1AD62 | #DDB08E (rose gold tembaga) |
| gold-text / -soft | #7A5A1E (6.3:1) / #F4ECD9 | #8C4F52 (6.3:1) / #F7EAE6 | #E2C482 / #2B2516 | #ECC4A6 / #33251C |
| canvas / surface | #F5F4F2 / #FFFFFF | #F8F3F1 / #FFFFFF | #0E1320 / #151B2B | #160E12 / #1F151A |
| border / -strong | #E6DFD4 / #D3C8B8 | #EBDFD9 / #D9C6BD | #2E3852 / #45506E | #432F38 / #5C4350 |
| ink / -muted / -subtle | #1F1A17 / #574E47 / #6B625A | #231A1B / #5C4C4D / #6F5F5F | #EEF0F6 / #BCC3D3 / #99A2B8 | #F6EEF1 / #D3C1C7 / #B19CA4 |

`partner` = warna peran pasangan (CPP melihat burgundy, CPW melihat navy). `cpp`/`cpw` tetap per orang (avatar, badge,
kolom Berkas): navy #1F2C4D / burgundy #7A2643 di terang, #A9BBEA / #EAA6B9 di gelap. Pastel nada (`tone-*`) dan status
punya varian gelap sendiri di `src/index.css`. Maskot Sera memakai `var(--color-gold*)` jadi ikut emas/rose gold.

Status tidak pernah disampaikan hanya dengan warna — selalu ada ikon dan/atau teks.

## Simbol pasangan
**Biru = CPP, pink = CPW** di mana pun (avatar, batang tabungan, kolom berkas). Urutan tampil selalu CPP dulu lalu CPW
(`couple` dari `useWorkspace`, `sortCouple`). Peran disimpan di `wedding_members.side`; pilih lewat `SidePicker`
(onboarding, dialog sekali untuk akun lama `SideGate`, Pengaturan). Mengganti peran otomatis menukar peran pasangan (RPC `set_my_side`).

## Foto
- Foto bawaan: `public/images/default-cover.webp/.jpg`. Hero landing memakai bingkai lengkung (arch) + parallax halus.
- Foto pengguna: privat (signed URL), fade-in + scale saat termuat; teks di atas foto selalu diberi gradien gelap.
- Beranda (2026-12, keputusan pemilik): foto sampul pasangan tetap ada tetapi sebagai kartu sampul ringkas `rounded-card h-36 lg:h-48`
  dengan gradien gelap di bawah, sapaan `text-xs`, nama Fraunces 22px/28px putih, meta tanggal · kota · hitung mundur `text-xs`, dan tombol kamera
  36px (area 44px, "Ganti foto sampul") yang membuka Sheet `CoverPhotoControls`. Hero foto 336px lama dihapus. Sampul tetap fitur Premium.

## Tipografi
> Nama font di bawah sudah diganti (lihat arah 2026-12-22). Skala ukuran dan perannya masih menjadi acuan.

- **Display:** Fraunces (variabel, optical size, SOFT 50), berat 600. **Hanya** untuk: h1 halaman, judul Sheet, judul keadaan kosong,
  dan nama pasangan di Beranda. Tidak untuk judul kartu, nama acara, label bagian, atau angka.
- **Body/UI + angka:** Plus Jakarta Sans 400/500/600. 700 hanya untuk label tab bawah yang aktif. Angka tidak pernah `font-bold`.
- **Angka besar** memakai `font-num` (sans + tabular + lining + tracking rapat), bukan serif.
- Skala token di `@theme` (`src/index.css`), mobile dulu:

| Token / kelas | Ukuran | Peran |
|---|---|---|
| `text-page` / `lg:text-page-lg` | 24px / 36px | h1 PageHeader (`font-display font-semibold`) |
| `text-title` | 17px | judul Sheet, judul keadaan kosong |
| `text-section` | 14px | label bagian di atas daftar (sans, kalimat biasa, tanpa huruf kapital semua, tanpa tracking) |
| `text-body` | 15px | judul baris, teks isi |
| `text-meta` | 13px | baris sekunder, label field, hint |
| `text-xs` | 12px | lantai: caption, hitungan chip, label tab bawah. Tidak ada yang lebih kecil |
| `text-money` / `lg:text-money-lg` | 28px / 40px | satu angka utama per layar (`font-num font-semibold`) |
| `text-sm font-semibold tabular` | 14px | nominal di baris |

- Body 15px / 1.5 di bawah 1024px, 16px / 1.55 di atasnya.
- **Input, select, cari, MoneyField: `text-base` (16px) di HP** agar iOS tidak memperbesar halaman; `lg:text-[0.9375rem]`.
- Tombol: md `h-11 px-4 text-sm` (bawaan), lg `h-12 px-5 text-body`, sm `h-9 px-3 text-meta` (hanya toolbar desktop), `variant="link"` = teks primary 44px tanpa padding.
- Angka rupiah kecil selalu `tabular`. Rupiah lengkap (`Rp 63.650.000`) hanya untuk angka utama dan di dalam form/Sheet; di baris, meta dan chip pakai singkat (`Rp 12,5 jt`).

## Spasi & bentuk
- Skala 4px. `main`: `px-4 pt-4` di HP, `sm:px-6`, `lg:px-10 lg:pt-10`; bawah memberi ruang tab bawah
  (`pb-[calc(3.5rem+env(safe-area-inset-bottom)+2rem)]`, `lg:pb-12`).
- Tumpukan halaman `space-y-5 lg:space-y-8`. Padding kartu `p-4 lg:p-6` (CardHeader `px-4 pt-4 lg:px-6 lg:pt-6`, CardBody `p-4 lg:p-6`).
  Baris daftar `px-4 py-3 min-h-14`. Label bagian ke isi `mb-2`.
- Radius: input/tombol 12px, kartu `rounded-card` 16px di mana pun (tidak ada hero 20/28px lagi), Sheet 24px di atas. Pil hanya untuk chip.
- Bayangan `shadow-card` tipis; `shadow-pop` untuk dialog/Sheet.
- Sentuh: setiap kontrol punya area >=44px (`min-h-11` / `size-11`) dengan jarak >=8px antar target. Pil visual 32 sampai 36px boleh di dalam area 44px.
- Tinggi shell: header HP `h-14`, tab bawah `h-14` + safe area. Elemen lengket di bawah header memakai `top-14` (`lg:top-0`).
- Warna per layar: ink + primary (chip aktif, CTA, tautan, centang, bar "dibayar") + emas hanya untuk segmen "belum dibayar"
  dan Premium + danger hanya untuk teks "lebih" / "terlewat". cpp/cpw hanya bila menunjuk orang.

## Motion (library `motion`, `src/components/motion`)
- Token: `EASE_OUT` [0.22,1,0.36,1], `SPRING` (380/32) untuk elemen interaktif, `DURATION` fast .18 / base .35 / slow .7.
- Yang dipakai: Sheet naik dari bawah, bar ringkasan `scaleX` sekali, baris yang dicentang menyusut, indikator nav `layoutId`,
  transisi halaman fade 0.25 dtk dengan y 6px.
- **Tidak ada CountUp pada uang** (Beranda, Anggaran, Tabungan). `CountUp` kini mulai dari nilai akhir dan hanya bergerak saat
  nilainya berubah setelah tampil, jadi tidak pernah menampilkan "Rp 0" palsu di tab latar, HP lambat, atau tangkapan layar.
- Tidak ada Stagger pada daftar, tidak ada `animate-pulse` kecuali skeleton yang benar-benar memuat.
- Elemen yang dimulai `scaleX: 0` jangan dipicu `whileInView` miliknya sendiri (luas nol); amati kontainernya.
- `animate-sheet-up` / `animate-fade-up` memakai fill-mode `backwards` supaya tidak menyisakan transform (elemen fixed di dalamnya tetap relatif ke viewport).
- `MotionConfig reducedMotion="user"` + `useReducedMotion` mematikan gerak saat sistem meminta.

## Navigasi (riwayat awal 2026-12)
> Susunan menu yang berlaku: `src/components/layout/nav.ts`.

- **Tab bawah HP (5):** Beranda, Anggaran, Checklist, Kita, Menu. `h-14`, ikon `size-5`, label `text-xs font-semibold`;
  yang aktif `font-bold text-primary` dengan pil `bg-primary-soft` (`layoutId`). Tidak pernah "Dashboard", "Budget", "Lainnya".
- **Header HP `h-14`:** logo kecil (tanda 28px), chip Premium `h-7` (bila Premium), chip "Demo" tenang `h-7 bg-surface-muted text-ink-muted`
  (tanpa ikon, tanpa kuning), lalu tumpukan avatar sebagai tautan ke `/app/kita` (`aria-label` "Halaman Kita berdua", area 44px).
- **Lembar Menu** (`Sheet` berjudul "Menu"), tiga kelompok berlabel `text-xs text-ink-subtle`:
  "Persiapan" = grid 3 kolom ubin `min-h-[4.5rem]` (Tabungan, Vendor, Tamu, Rundown, Undangan, Berkas KUA ke `/app/checklist?tab=legalitas`);
  "Kita berdua" = baris Tes kepribadian, Deep talk, Teman curhat (gembok, paling akhir);
  "Akun" = saklar "Musik latar", Premium, Pengaturan, admin bila admin, lalu Keluar (danger). Akun demo: "Daftar gratis" + "Keluar dari demo".
  Lembar tertutup sendiri saat pindah halaman. Tombol Menu tampil aktif di Tabungan, Vendor, Tamu, Rundown, Undangan, Premium, Pengaturan, Admin.
- **Sidebar desktop:** kelompok "Persiapan" (Beranda, Anggaran, Tabungan, Vendor, Checklist, Berkas KUA, Tamu, Rundown, Undangan),
  "Kita berdua", Pengaturan, Admin. Checklist aktif hanya bila `tab !== 'legalitas'`, Berkas KUA aktif bila `tab === 'legalitas'`
  (status `aria-current` dinyatakan manual karena NavLink mengabaikan query). Kartu pasangan menaut ke `/app/kita`.
  Di bawah: kartu Premium/upgrade, saklar "Musik latar", lalu email + Keluar. Kotak "Akun Demo Aktif" yang berdenyut dihapus.
- **Musik:** tombol musik melayang hanya di landing dan halaman publik (`router.tsx`: `hideSound = pathname.startsWith('/app')`).
  Di aplikasi musik diatur dari saklar di Menu/sidebar, sehingga pojok kanan bawah tidak menutupi nominal dan chevron di daftar.
- **Teman curhat (AI) sengaja bukan tombol melayang** (2026-12-01): chat butuh ruang dan fokus penuh, dan tombol mencolok mudah
  menarik perhatian pasangan saat membuka app bersama. Masuk lewat sidebar (gembok = privat), kartu di halaman Kita, dan Menu.
- Pintasan "Catat cepat" di Beranda memakai deep link yang langsung membuka/ memfokuskan form (`/app/budget#catat`,
  `/app/tabungan#catat`, `/app/guests#tambah`, `/app/checklist#tambah`).

## Glosarium uang dan perencanaan (satu kata = satu konsep)
Sumber angka selalu `calculateFinance` (`src/lib/finance.ts`) lewat `src/lib/financeLabels.ts` (`FIN`, `moneyLines`). Label yang sama
tidak pernah menunjukkan dua angka berbeda di dua layar.

| Data | Kata di UI | Rumus / catatan |
|---|---|---|
| `budget_events` | **Acara** | Lamaran, Prewedding, Wedding, Honeymoon, buatan sendiri |
| `budget_categories` | **Kebutuhan** | mis. "Make up", "Katering & Gedung" |
| `expenses` | **Rincian** | mis. "DP make up" |
| `planned_amount` | **Anggaran** | total = `totalBudget` |
| `expenses.amount` | **Harga** | harga rencana satu rincian |
| `actualSpent` | **Sudah dibayar** (baris: "dibayar") | rincian lunas (`expenseValue`) + pembayaran vendor lunas |
| `unpaid` | **Belum dibayar** (baris: "belum") | `outstandingBills + plannedExpenses` |
| `freeBudget` | **Sisa anggaran** (baris: "sisa") | `totalBudget − actualSpent − unpaid`; per kebutuhan `left = planned − committed`; negatif tampil "Lebih Rp X" (danger) |
| `uncategorizedUnpaid` | **Tagihan di luar kebutuhan** | tampil sebagai baris ringkasan bila > 0, tidak pernah disembunyikan |
| status `paid` | **Lunas** | rincian dan pembayaran vendor |
| `availableFunds` | **Uang terkumpul** | halaman Tabungan |
| `cashOnHand` | **Sisa tabungan** | uang terkumpul − sudah dibayar |
| `unallocatedFunds < 0` | "Tabungan kurang Rp X untuk melunasi semuanya." | satu-satunya kalimat kekurangan (`shortfallSentence`) |
| `budget_target` | **Target tabungan** | hanya di Tabungan dan Pengaturan, tidak pernah di samping "Sisa anggaran" |
| `contractTotal` | **Kontrak vendor** | halaman Vendor |
| `payments` | **Jadwal bayar** | DP, Cicilan (`termin`), Pelunasan, Lainnya (`PAYMENT_TYPE_LABEL`) |
| lewat tanggal | **Terlewat** | bayar: "terlewat 18 hari" (danger, `lateText`); tugas: "Terlewat · 13 Sep" (warning) |
| `tasks.due_date` | **Target selesai** / "Tanpa target" | tidak pernah "tenggat" |
| tugas selesai | **Beres** | |
| status vendor | **Dilirik / Dihubungi / Nego / Deal / Batal** | `VENDOR_STAGE_LABEL` (enum database tetap) |
| RSVP | **Belum jawab / Hadir / Tidak datang** | |

Identitas yang diuji (`finance.test.ts`): `freeBudget = Σ left − uncategorizedPaid − uncategorizedUnpaid`. Jadi jumlah "sisa" per kebutuhan
sama dengan Sisa anggaran kecuali uang/tagihan yang tidak masuk kebutuhan mana pun. `remainingBudget` tetap ada untuk kompatibilitas tetapi tidak tampil di UI.

**Dilarang di teks UI:** pos, item, aktual, realisasi, komitmen, alokasi, dialokasikan, kewajiban, tenggat, Budget, Dashboard, slug, draf,
publikasikan, PIC, "Terus semangat!", dan tanda pisah panjang (em dash). Pakai koma, titik dua, atau titik.

## Pola halaman perencanaan (Anggaran, Vendor, Checklist, Tamu, Rundown, Tabungan)
Komponen di `src/components/ui/PageKit.tsx` dan `src/components/ui/Sheet.tsx`. Prinsip: satu pertanyaan per layar terjawab di atas lipatan 375px,
layar menjelaskan dirinya sendiri (tanpa kotak "Cara pakai"), daftar bukan tumpukan kartu, catat dalam maksimal 2 ketukan.
1. `PageHeader({ title, meta?, description?, actions?, help? })`: h1 Fraunces, `meta` kecil di bawah judul ("12 dari 40 tugas beres"),
   `description` hanya di desktop, `help` = langkah "Cara pakai" di balik tombol `?` 44px (`HelpButton`, membuka Sheet). Satu aksi utama.
   Badge "Akun demo" di judul dihapus. `HowTo` masih diekspor tetapi `@deprecated` dan tidak merender apa pun.
2. `SummaryCard`: satu angka jawaban (`text-money`), sub kalimat, `StackBar` tipis (segmen `BarTone`), rincian `dl` bergaris, satu catatan.
   Dengan `to` seluruh kartu menjadi tautan. Tanpa ikon, kaca, cincin, atau chip Premium.
3. Filter utama `ScrollChips` (satu baris, geser, tepi kanan memudar, chip 32px di area 44px, panah kiri/kanan berpindah pilihan).
   `ChipGroup` (membungkus) hanya di dalam form/Sheet. `Segmented` untuk 2 sampai 4 pilihan penuh lebar; `asTabs` = tablist.
4. Daftar: `SectionLabel` + `ListCard` (satu kartu, `divide-y`) berisi `ListRow` penuh lebar `min-h-14`: ikon opsional, judul `text-body`,
   meta `text-meta`, satu nilai di kanan, chevron opsional. Tanpa badge per baris, bar per baris, atau ubin ikon. `AddRow` = baris "+ Tambah".
5. Detail dan ubah dibuka di `Sheet` (lembar bawah di HP, dialog tengah >=640px, `showModal` = fokus terkunci, Esc menutup,
   fokus kembali ke pembuka, scroll halaman terkunci). `autoFocus` biasa tidak bekerja di dialog tertutup: pakai `initialFocusRef` atau
   `data-autofocus` (TextField/MoneyField dengan autoFocus menambahkannya otomatis). `Disclosure` maksimal satu tingkat.
6. Umpan balik: `InlineSuccess` (hilang setelah 4 dtk), `Snackbar` + `useSnackbar` dengan "Urungkan" untuk aksi yang menyembunyikan sesuatu.
   Snackbar berada di atas tab bawah; tampilkan setelah Sheet ditutup (Sheet modal membuat latar inert).
7. Hapus selalu lewat `ConfirmDialog` (kini `<dialog>` modal sehingga tetap di atas Sheet yang terbuka). Aksi langka di menu `⋯` atau di bawah Sheet.
- Keadaan kosong `EmptyState`: ikon opsional `size-6 text-ink-subtle` (tanpa ubin emas), judul Fraunces `text-title`, satu kalimat, satu aksi.
- Pencatatan berulang (Tabungan): form di layar, default terisi (hari ini, atas nama user), chip nominal cepat, label tombol memuat nominal
  ("Simpan Rp 1.000.000"), `InlineSuccess` 4 dtk. Target: catat setoran dalam 2 ketukan.
- **Anggaran** (`/app/budget`, `/app/budget/:eventKey`), urutan di 375px:
  `PageHeader` "Anggaran" + tombol `Catat` + bantuan `?` → `SummaryCard` "Sisa anggaran" (negatif: "Melebihi anggaran" / "Lebih Rp X"),
  sub "dari anggaran Rp …", bar [Sudah dibayar primary, Belum dibayar emas], baris Sudah dibayar / Belum dibayar / Tagihan di luar kebutuhan (bila > 0),
  satu catatan (kekurangan tabungan + "Lihat tabungan") → "Perlu dibayar" (jadwal bayar terlewat atau <=30 hari, maks 3 baris, ketuk = Sheet Bayar
  dengan "Simpan, lunas Rp …" → `markPaymentPaid`) → chip acara `ScrollChips` lengket di bawah header (Semua, tiap acara, Tanpa acara, "Atur")
  → satu `ListCard` per acara: baris kepala acara + "sisa …", baris kebutuhan (meta "Rp 4 jt · dibayar Rp 1,8 jt · belum Rp 2 jt", kanan "sisa …" atau
  "lebih …" danger), `AddRow` "Tambah kebutuhan" → `Disclosure` "Jadwal bayar vendor (n)". Desktop: dua kolom `22rem | 1fr`, kiri lengket.
  Per acara (`/app/budget/:eventKey`): halaman sama dengan chip aktif dan baris meta acara; ringkasan tetap global.
- **Sheet Kebutuhan** (`#pos-<id>`): judul = nama, deskripsi "Anggaran Rp … · sisa Rp …", menu `⋯` (Ubah, Hapus). Baris rincian dengan pil "Bayar"
  (garis) / "Lunas" (isi); "Bayar" membuka panel kecil (nominal terisi harga, tanggal hari ini, "Simpan, lunas Rp …"), "Lunas" meminta
  "Batalkan lunas?". Kontrak vendor yang tertaut tampil hanya-baca dengan "Buka vendor". `expenses.amount` = harga, `actual_amount` = yang dibayar
  (null = sama); hemat/lebih ditulis sebagai teks. Foto rincian di `expenses.proof_path`. Ikon kebutuhan ditebak dari nama (`posIcon`).
- **Sheet Catat** (`#catat`): "Untuk apa?" + saran kebutuhan, "Berapa?", acara (chip), kalimat status ("Jadi kebutuhan baru …" atau "Masuk ke Make up (sisa …)"),
  saklar "Sudah dibayar", tombol "Simpan Rp …"; tetap terbuka dengan `InlineSuccess`. Hanya memakai mutasi yang sudah ada.
- **Checklist** (`/app/checklist`): sederhana, bukan formulir administratif. `PageHeader` dengan meta "12 dari 40 tugas beres" dan menu `⋯`
  (kelompokkan per kategori, tampilkan yang beres, mulai ulang) + `StackBar` satu segmen → `Segmented` tab "Tugas" | "Berkas KUA 9/16"
  → chip acara (tanpa hitungan) → tambah cepat sebaris (Enter menyimpan, preset target) → "Kerjakan dulu" (maks 5) → "Bulan ini" →
  `Disclosure` "Nanti", "Tanpa target", "Sudah beres". Baris tugas: lingkaran centang 44px, judul 2 baris, meta "Pernikahan · Besok" (hanya kata
  "Terlewat" berwarna warning). Centang = coret 600 ms, baris menyusut, Snackbar "Ditandai beres" + "Urungkan". Sheet tugas: "Tandai beres",
  nama, "Target selesai" (preset + pilih tanggal), catatan, acara, Hapus | Simpan. ID tugas baru selalu `crypto.randomUUID()`.
- **Berkas KUA** (segmen di Checklist, `?tab=legalitas`; `/app/berkas` dialihkan ke sana, hash `#cpp/#cpw/#joint`): daftar resmi PMA No. 30 Tahun 2024
  di `src/lib/kuaDocuments.ts` (setiap item mencantumkan pasal). Kartu batas daftar ("paling lambat … (12 hari lagi)", 10 hari kerja sebelum akad,
  warning hanya bila <=14 hari) → `Segmented asTabs` per orang (CPP, CPW, Bersama, dengan hitungan "5/7" / "Lengkap") → baris "Wajib" →
  `Disclosure` "Ada kondisi khusus?" (saklar Perlu/Tidak perlu) → tugas legalitas → sumber + "Selengkapnya". Status di tabel `wedding_documents`.
- **Tamu** (`/app/guests`): dirancang untuk ratusan undangan di HP. `PageHeader` "Tamu" + "+ Tamu" → `SummaryCard` "Perkiraan yang datang"
  ("412 orang", sub "dari 180 undangan · 40 belum jawab", bar undangan terkirim, catatan tappable "Belum dikirim: 62 undangan") → toolbar
  `ScrollChips` pihak (Semua/Pria/Wanita dengan hitungan), ikon cari, "Saring (n)" (Sheet), "Lihat per kategori" (rekap di Sheet, ketuk sel = saring)
  → daftar per kategori dengan judul lengket `top-14`. Baris: titik P/W 24px · nama · "2 orang · catatan" · ikon + teks jawaban 12px ·
  tombol amplop 44px ("Kirim"/"Terkirim"). Satuan tidak dicampur: "orang" = jiwa, "undangan" = baris. Sheet tamu: `Segmented` jawaban +
  saklar "Undangan terkirim" (tersimpan langsung), `Disclosure` "Ubah data tamu", "Hapus tamu" di bawah. Pihak di `guests.side` (cpp/cpw,
  label "Pria"/"Wanita" + huruf P/W, bukan warna saja), kategori baku di `src/lib/guests.ts`.

## Premium (2026-10-14)
- **Satu paket berbayar**, sekali bayar per workspace untuk berdua (bukan langganan). Pembagian di `src/lib/plans.ts`; batas dijaga database.
- Fitur terkunci memakai `LockedPanel` / `PremiumBadge` (`src/components/premium/Premium.tsx`): selalu jelaskan apa yang terbuka,
  tampilkan harga, satu CTA ke `/app/premium?dari=<sumber>`. Jangan pernah modal yang "mengaktifkan" Premium di browser.
- Pilihan yang terkunci tetap terlihat (ikon gembok + label "Premium"), tidak disembunyikan; data lama tetap bisa dilihat/dihapus.
- Halaman `/app/premium`: kartu harga paling atas di mobile → tabel perbandingan (kolom Premium berlatar `gold-soft`) → FAQ.
  Checkout: 3 langkah, nominal besar + salin, QR hitam-putih murni (pengecualian token warna demi pemindai), tombol
  "Simpan gambar QR" untuk bayar dari HP yang sama, nama merchant QRIS ditampilkan agar pembayar tidak ragu.
- Akun demo tidak pernah menampilkan QR yang bisa dibayar.
- **Workspace Premium harus terasa beda di setiap halaman** (`data-premium` di root AppShell): latar `.app-backdrop` bercahaya emas
  + garis emas 3px di tepi atas, sidebar & header mobile berbingkai emas, kartu pasangan berbingkai gradien emas + badge "Premium aktif",
  kartu "Serasi Premium" gelap-emas menggantikan ajakan upgrade, chip "Premium" di header mobile, kilau `.premium-sheen` sekali lewat
  (mati saat reduced motion).

## Latar
- `.app-backdrop` (index.css): satu cahaya radial lembut warna peran di atas kanvas. Pola titik hanya di layar >=64rem.
  Premium: cahaya emas (maksimal dua radial) + garis emas 3px di tepi atas. Kartu tetap putih solid agar angka mudah dibaca;
  tidak ada kaca, glow, cincin, atau titik dekoratif pada data keuangan (kartu ringkasan gelap dihapus).

## Data demo
- Tanggal demo relatif terhadap hari ini (`demoDay(offset)` di `src/lib/demoData.ts`): hari H demo Gratis = Sabtu pertama pada atau setelah
  hari ini + 75 hari, demo Premium 21 hari setelahnya. Jadwal bayar terjadwal relatif terhadap hari H (mis. pelunasan gedung H-13),
  tanggal lunas di masa lalu, rundown di hari H, checklist dari templat mengikuti hari H, riwayat tabungan relatif terhadap hari ini.
  Satu DP rias terjadwal ~10 hari lagi ditambahkan per akun agar "Perlu dibayar" punya contoh.
- DP vendor yang sudah tercatat sebagai pembayaran vendor tidak lagi dicatat ganda sebagai rincian lunas; vendor itu tertaut ke kebutuhannya
  (`category_id`) sehingga uangnya tetap terlihat di kebutuhan. Kunci localStorage demo dinaikkan ke `_v2` agar cache lama dimuat ulang.

## Format lokal
- Rupiah: `Rp 12.500.000` (Intl `id-ID`, tanpa desimal). Singkat: `Rp 12,5 jt`.
- Tanggal: `13 Oktober 2026`; singkat `13 Okt 2026`.
- Bahasa Indonesia natural, sapaan "kamu".

## Anti-pola
- Emoji sebagai ikon (pakai Lucide SVG).
- Statistik/testimoni/jumlah vendor fiktif di landing page.
- Label hanya placeholder; error hanya di atas form.
- Ikon tanpa label aksesibel; menghapus focus ring.
