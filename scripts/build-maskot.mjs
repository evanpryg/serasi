/**
 * Pembuat maskot Serasi: kelinci (CPW) dan beruang (CPP).
 *
 * Satu sumber gambar + gerak di berkas ini menghasilkan dua keluaran:
 *   src/assets/maskot/maskot.riv   animasi Rive (state machine "Gerak", trigger "sapa")
 *   src/assets/maskot/<adegan>.svg gambar diam (tampil sebelum Rive siap dan saat "kurangi gerak" aktif)
 *
 * Jalankan: npm run build:maskot  (hasilnya ikut di-commit, tidak dijalankan saat build)
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ell, g, path, toRiv, toSvg, track } from './lib/rive.mjs'

const OUT = fileURLToPath(new URL('../src/assets/maskot/', import.meta.url))

// ---------------------------------------------------------------------------
// Bahan gambar. Urutan anak = belakang ke depan (seperti SVG).
// ---------------------------------------------------------------------------

const LINE = '#84523f'
const DARK = '#54342b'
const CREAM = '#fffaf4'
const BLUSH = '#ffb0be'
const EAR = '#ffc0cd'
const FUR = '#f8b780'
const FUR_IN = '#e8935b'
const MUZZLE = '#fff0df'
const RED = '#ff7b86'
const YELLOW = '#ffb84d'
const NAVY = '#5b8def'

const HEART = 'M0,20 C-28,3 -25,-19 -11,-19 C-4,-19 0,-14 0,-10 C0,-14 4,-19 11,-19 C25,-19 28,3 0,20 Z'
const heart = (name, x, y, s, fill = RED, outline = true, o = {}) => g(name, x, y, [path(HEART, fill, outline ? LINE : null, 3 / s)], { sx: s, sy: s, ...o })
const smile = (x, y) => g('', x, y, [path('M-6,2.5 C-4,-4 4,-4 6,2.5', null, LINE, 3)])
const eye = (name, x, y) => g(name, x, y, [ell(0, 0, 3.7, 4.6, DARK), ell(1.2, -1.6, 1.3, 1.5, '#ffffff')])
const mouthW = (x, y) => path(`M${x - 6},${y} C${x - 6},${y + 5} ${x},${y + 5} ${x},${y} C${x},${y + 5} ${x + 6},${y + 5} ${x + 6},${y}`, null, LINE, 2.6)
const mouthOpen = (x, y) => path(`M${x - 6},${y} C${x - 3},${y + 1.5} ${x + 3},${y + 1.5} ${x + 6},${y} C${x + 6},${y + 10} ${x - 6},${y + 10} ${x - 6},${y} Z`, RED, LINE, 2.4)
const cheeks = (dx, y) => [ell(-dx, y, 7.5, 5.2, BLUSH), ell(dx, y, 7.5, 5.2, BLUSH)]
/** Tiga garis kecil "senang" di samping kepala. */
const cheer = (name, x, y, rot = 0) => g(name, x, y, [path('M-6,4 L-9,-8', null, YELLOW, 4), path('M4,5 L9,-6', null, YELLOW, 4), path('M11,12 L20,7', null, YELLOW, 4)], { rot })
const spark = (name, x, y, s = 1) => g(name, x, y, [path('M0,-9 C1.4,-2 2,-1.4 9,0 C2,1.4 1.4,2 0,9 C-1.4,2 -2,1.4 -9,0 C-2,-1.4 -1.4,-2 0,-9 Z', '#fff0b8')], { sx: s, sy: s })
const flower = (x, y, s = 1) =>
  g('', x, y, [[0, -5], [4.8, -1.5], [3, 4.2], [-3, 4.2], [-4.8, -1.5]].map(([a, b]) => ell(a, b, 3.9, 3.9, '#ff9fbb')).concat(ell(0, 0, 2.7, 2.7, '#ffd166')), { sx: s, sy: s })
const bow = (x, y) =>
  g('', x, y, [
    path('M0,0 C-6,-9 -16,-10 -16,-6 C-16,0 -16,5 -16,7 C-15,10 -6,8 0,0 Z', NAVY, LINE, 2.6),
    path('M0,0 C6,-9 16,-10 16,-6 C16,0 16,5 16,7 C15,10 6,8 0,0 Z', NAVY, LINE, 2.6),
    ell(0, 0, 4, 4.4, '#86adf7', LINE, 2.4),
  ])

const bunnyEar = (name, x, y, rot) =>
  g(name, x, y, [path('M-10,4 C-18,-16 -17,-46 -1,-48 C15,-48 17,-16 10,4 Z', CREAM, LINE, 3.2), path('M-4.5,-6 C-9,-18 -8,-36 -0.5,-37 C7.5,-37 8,-18 4.5,-6 Z', EAR)], { rot })

/** Kepala kelinci, pusat (0,0). p = awalan nama agar bisa dianimasikan. */
function bunnyHead(p, x, y, { face = 'smile', rot = 0 } = {}) {
  const eyes = face === 'wink' ? [eye(`${p}mata`, -15, 3), smile(16, 3)] : face === 'open' ? [eye(`${p}mata`, -15, 3), eye(`${p}mata2`, 15, 3)] : [smile(-15, 3), smile(15, 3)]
  return g(
    `${p}kepala`, x, y,
    [
      bunnyEar(`${p}telingaKiri`, -17, -26, -16),
      bunnyEar(`${p}telingaKanan`, 16, -27, 12),
      path('M0,-33 C26,-33 43,-16 43,6 C43,26 24,35 0,35 C-24,35 -43,26 -43,6 C-43,-16 -26,-33 0,-33 Z', CREAM, LINE, 3.2),
      cheeks(28, 13),
      eyes,
      face === 'smile' ? mouthW(0, 10) : mouthOpen(0, 10),
      flower(31, -25, 1.1),
    ],
    { rot },
  )
}

const bearEar = (name, x, y) => g(name, x, y, [ell(0, 0, 13.5, 13.5, FUR, LINE, 3.2), ell(0, 1, 7, 7, FUR_IN)])

/** Kepala beruang, pusat (0,0). */
function bearHead(p, x, y, { face = 'smile', rot = 0 } = {}) {
  const eyes = face === 'wink' ? [eye(`${p}mata`, -17, 0), smile(18, 0)] : face === 'open' ? [eye(`${p}mata`, -17, 0), eye(`${p}mata2`, 17, 0)] : [smile(-17, 0), smile(17, 0)]
  return g(
    `${p}kepala`, x, y,
    [
      bearEar(`${p}telingaKiri`, -31, -26),
      bearEar(`${p}telingaKanan`, 31, -26),
      path('M0,-36 C29,-36 47,-18 47,5 C47,27 27,36 0,36 C-27,36 -47,27 -47,5 C-47,-18 -29,-36 0,-36 Z', FUR, LINE, 3.2),
      cheeks(31, 11).map((c) => ({ ...c, fill: '#ff9c97' })),
      ell(0, 12, 14, 10.5, MUZZLE),
      ell(0, 7, 4.6, 3.4, DARK),
      face === 'smile' ? mouthW(0, 11.5) : path('M-5,12.5 C-2,14 2,14 5,12.5 C5,21 -5,21 -5,12.5 Z', RED, LINE, 2.2),
      eyes,
    ],
    { rot },
  )
}

const paw = (name, x, y, fill, rot = 0) => g(name, x, y, [ell(0, 0, 10, 8.5, fill, LINE, 3)], { rot })

/** Badan duduk sambil memeluk hati (pose sapaan di Beranda). */
const hugging = (fill, headNode, extra = []) => [
  g('badan', 100, 160, [
    path('M-25,-36 C-35,-10 -34,26 0,26 C34,26 35,-10 25,-36 Z', fill, LINE, 3.2),
    ell(-16, 25, 12, 8, fill, LINE, 3),
    ell(16, 25, 12, 8, fill, LINE, 3),
  ]),
  headNode,
  extra,
  heart('hati', 100, 152, 1.28),
  paw('tanganKiri', 70, 150, fill, 20),
  paw('tanganKanan', 130, 150, fill, -20),
]

/** Hati kecil yang melayang naik saat disapa (disembunyikan saat diam). */
const floaters = (x, y) => [
  heart('lepas1', x - 34, y, 0.42, '#ff9fb4', false, { op: 0 }),
  heart('lepas2', x + 4, y - 8, 0.55, RED, false, { op: 0 }),
  heart('lepas3', x + 38, y, 0.4, '#ffc3cf', false, { op: 0 }),
]

// ---------------------------------------------------------------------------
// Gerak. Nilai: rot dalam derajat (menggantikan), x/y = geseran dari posisi dasar, sx/sy/op = nilai mutlak.
// ---------------------------------------------------------------------------

const LOOP = 4

const sway = (target, base, amp, phase = 0) => track(target, 'rot', [[0, base - amp], [phase || LOOP / 2, base + amp], [LOOP, base - amp]])
const bobY = (target, amp) => track(target, 'y', [[0, 0], [LOOP / 4, -amp], [LOOP / 2, 0], [(LOOP * 3) / 4, -amp], [LOOP, 0]])
const blink = (target) => track(target, 'sy', [[0, 1], [1.5, 1], [1.58, 0.08], [1.68, 1], [3.1, 1], [3.18, 0.08], [3.28, 1], [LOOP, 1]])
const pulse = (target, s, k = 1.08) => ['sx', 'sy'].map((p) => track(target, p, [[0, s], [0.35, s * k], [0.7, s], [1.05, s * k], [1.5, s], [LOOP / 2, s], [2.35, s * k], [2.7, s], [3.05, s * k], [3.5, s], [LOOP, s]]))
const twinkle = (target, s = 1, shift = 0) => ['sx', 'sy'].map((p) => track(target, p, [[0, s * (shift ? 1.08 : 0.8)], [LOOP / 4, s * (shift ? 0.8 : 1.08)], [LOOP / 2, s * (shift ? 1.08 : 0.8)], [(LOOP * 3) / 4, s * (shift ? 0.8 : 1.08)], [LOOP, s * (shift ? 1.08 : 0.8)]]))
const ears = (p, l, r) => [
  track(`${p}telingaKiri`, 'rot', [[0, l], [1, l - 5], [1.2, l + 7], [1.45, l], [2.8, l - 4], [LOOP, l]]),
  track(`${p}telingaKanan`, 'rot', [[0, r], [1.1, r + 4], [2.2, r], [2.4, r - 9], [2.65, r + 3], [LOOP, r]]),
]

/** Lompatan senang untuk trigger "sapa". Memakai grup "lompat" supaya tidak bentrok dengan gerak diam. */
const HOP = 1.1
const hop = (h = 18) => [
  track('lompat', 'y', [[0, 0], [0.12, 0], [0.36, -h], [0.6, 0], [0.76, -h * 0.35], [0.92, 0], [HOP, 0]]),
  track('lompat', 'sy', [[0, 1], [0.12, 0.9], [0.32, 1.06], [0.6, 0.93], [0.76, 1.02], [HOP, 1]]),
  track('lompat', 'sx', [[0, 1], [0.12, 1.07], [0.32, 0.96], [0.6, 1.05], [0.76, 0.99], [HOP, 1]]),
]
const release = () =>
  ['lepas1', 'lepas2', 'lepas3'].flatMap((n, i) => [
    track(n, 'op', [[0, 0], [0.1 + i * 0.08, 0], [0.28 + i * 0.08, 1], [0.7 + i * 0.08, 1], [HOP, 0]]),
    track(n, 'y', [[0, 0], [0.1 + i * 0.08, 0], [HOP, -46 - i * 6]]),
  ])

// ---------------------------------------------------------------------------
// Adegan
// ---------------------------------------------------------------------------

const scenes = [
  {
    // Beranda calon pengantin wanita
    name: 'kelinci-hati', w: 200, h: 200,
    nodes: [
      heart('hatiKiri', 34, 112, 0.42, '#ffc3d2', false),
      heart('hatiKanan', 168, 106, 0.36, '#ffc3d2', false),
      floaters(100, 60),
      g('lompat', 100, 190, [g('isi', -100, -190, hugging(CREAM, bunnyHead('', 100, 96, { face: 'wink' })))]),
      cheer('sorak', 156, 62, 8),
    ],
    idle: [sway('kepala', 0, 3), bobY('kepala', 2), ears('', -16, 12), blink('mata'), pulse('hati', 1.28), twinkle('sorak'), twinkle('hatiKiri', 0.42), twinkle('hatiKanan', 0.36, 1)],
    sapa: [hop(11), release()],
  },
  {
    // Beranda calon pengantin pria
    name: 'beruang-hati', w: 200, h: 200,
    nodes: [
      heart('hatiKiri', 32, 112, 0.42, '#bcd5ff', false),
      heart('hatiKanan', 170, 106, 0.36, '#bcd5ff', false),
      floaters(100, 44),
      g('lompat', 100, 190, [g('isi', -100, -190, hugging(FUR, bearHead('', 100, 88, { face: 'wink' }), [bow(100, 126)]))]),
      cheer('sorak', 160, 50, 12),
    ],
    idle: [
      sway('kepala', 0, 3), bobY('kepala', 2), blink('mata'), pulse('hati', 1.28), twinkle('sorak'),
      twinkle('hatiKiri', 0.42), twinkle('hatiKanan', 0.36, 1),
    ],
    sapa: [hop(11), release()],
  },
  {
    // Kartu hitung mundur: berpelukan
    name: 'berdua', w: 240, h: 170,
    nodes: [
      floaters(118, 52),
      heart('hatiAtas', 132, 32, 0.72, RED, true, { rot: 10 }),
      g('lompat', 120, 158, [
        g('isi', -120, -158, [
          bearHead('b', 160, 98, { rot: 8 }),
          bunnyHead('k', 80, 106, { rot: 6 }),
          paw('tk1', 60, 142, CREAM, 8), paw('tk2', 104, 143, CREAM, -8),
          paw('tb1', 142, 143, FUR, 8), paw('tb2', 184, 141, FUR, -8),
        ]),
      ]),
      cheer('sorak', 208, 34, 14),
    ],
    idle: [
      sway('kkepala', 6, 2.5), track('bkepala', 'rot', [[0, 6], [2, 10], [LOOP, 6]]), bobY('kkepala', 1.6), track('bkepala', 'y', [[0, 0], [2, -2.4], [LOOP, 0]]),
      ears('k', -16, 12), twinkle('sorak'),
      track('hatiAtas', 'y', [[0, 0], [2, -5], [LOOP, 0]]), pulse('hatiAtas', 0.72, 1.12),
    ],
    sapa: [hop(12), release()],
  },
  {
    // Beruang mengintip dengan balon pesan
    name: 'beruang-pesan', w: 200, h: 130,
    nodes: [
      floaters(76, 34),
      g('lompat', 76, 122, [g('isi', -76, -122, [bearHead('', 76, 72), paw('t1', 46, 112, FUR, 10), paw('t2', 106, 112, FUR, -10)])]),
      g('balon', 138, 84, [
        path('M20,-36 C38,-36 50,-27 50,-14 C50,0 38,8 20,8 C14,8 9,7 5,5 C2,9 -4,12 -10,12 C-6,8 -5,4 -6,0 C-9,-4 -11,-9 -11,-14 C-11,-27 2,-36 20,-36 Z', CREAM, LINE, 3),
        heart('hatiBalon', 8, -13, 0.42, RED, false),
        ell(23, -11, 2.2, 2.2, LINE), ell(31, -11, 2.2, 2.2, LINE), ell(39, -11, 2.2, 2.2, LINE),
      ]),
      spark('kilau', 136, 30, 0.9),
    ],
    idle: [sway('kepala', 0, 2.5), bobY('kepala', 1.8), track('balon', 'rot', [[0, -3], [2, 4], [LOOP, -3]]), pulse('hatiBalon', 0.42, 1.2), twinkle('kilau', 0.9)],
    sapa: [hop(12), release()],
  },
  {
    // Kelinci mengintip dengan balon pesan
    name: 'kelinci-pesan', w: 200, h: 150,
    nodes: [
      floaters(72, 44),
      g('lompat', 72, 142, [g('isi', -72, -142, [bunnyHead('', 72, 96), paw('t1', 44, 133, CREAM, 10), paw('t2', 100, 133, CREAM, -10)])]),
      g('balon', 132, 108, [
        path('M20,-36 C38,-36 50,-27 50,-14 C50,0 38,8 20,8 C14,8 9,7 5,5 C2,9 -4,12 -10,12 C-6,8 -5,4 -6,0 C-9,-4 -11,-9 -11,-14 C-11,-27 2,-36 20,-36 Z', '#ffffff', LINE, 3),
        heart('hatiBalon', 8, -13, 0.42, RED, false),
        ell(23, -11, 2.2, 2.2, LINE), ell(31, -11, 2.2, 2.2, LINE), ell(39, -11, 2.2, 2.2, LINE),
      ]),
      spark('kilau', 134, 48, 0.9),
    ],
    idle: [sway('kepala', 0, 2.5), bobY('kepala', 1.8), ears('', -16, 12), track('balon', 'rot', [[0, -3], [2, 4], [LOOP, -3]]), pulse('hatiBalon', 0.42, 1.2), twinkle('kilau', 0.9)],
    sapa: [hop(12), release()],
  },
]

const riv = toRiv(scenes)
mkdirSync(OUT, { recursive: true })
writeFileSync(`${OUT}maskot.riv`, riv)
for (const s of scenes) writeFileSync(`${OUT}${s.name}.svg`, toSvg(s))
console.log(`maskot.riv ${(riv.length / 1024).toFixed(1)} KB, ${scenes.length} adegan`)
