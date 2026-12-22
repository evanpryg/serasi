/**
 * Pembuat gambar undangan digital (/u/:slug). Semua digambar sendiri lewat kode, tanpa aset pihak lain.
 *
 *   src/assets/undangan/bunga.riv       karangan bunga bergerak (Rive; trigger "sapa" = mekar)
 *   src/assets/undangan/<adegan>.svg    gambar diam yang sama (sebelum Rive siap / mode kurangi gerak)
 *   src/assets/undangan/gapura.svg, tiang.svg            ukiran gebyok (separuh kiri; kanan dicerminkan CSS)
 *   src/assets/undangan/pemandangan.svg, rimba.svg, motif.svg   latar gravur
 *
 * Jalankan: npm run build:undangan  (hasilnya ikut di-commit, tidak dijalankan saat build)
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ell, g, path, toRiv, toSvg, track } from './lib/rive.mjs'

const OUT = fileURLToPath(new URL('../src/assets/undangan/', import.meta.url))
const r1 = (n) => Math.round(n * 10) / 10
const rad = (d) => (d * Math.PI) / 180

/** Acak yang selalu sama hasilnya, supaya berkas tidak berubah tiap kali dibuat ulang. */
function seeded(seed) {
  let s = seed
  return (a = 0, b = 1) => {
    s = (s * 1664525 + 1013904223) >>> 0
    return a + (s / 4294967296) * (b - a)
  }
}

/** Putar, perbesar, lalu geser semua titik pada jalur M/L/C/Z. */
function tf(d, { rot = 0, s = 1, x = 0, y = 0 } = {}) {
  const c = Math.cos(rad(rot)) * s
  const n = Math.sin(rad(rot)) * s
  return d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, a, b) => `${r1(a * c - b * n + x)},${r1(a * n + b * c + y)}`)
}

// ---------------------------------------------------------------------------
// Bunga (dipakai Rive dan SVG)
// ---------------------------------------------------------------------------

const PEACH = ['#d9825c', '#e89d78', '#f2b896', '#f9d2b6', '#c26a47']
const MAROON = ['#5f141f', '#7d1f2c', '#97303c', '#b04a52', '#450c15']
const CREAM = ['#e6d3ab', '#f1e3c4', '#f9f0da', '#fffaf0', '#c9b080']
const DUSTY = ['#b96a6c', '#cf8786', '#e0a5a1', '#efc4bd', '#9c5054']
const LEAF = ['#36452f', '#4b5d3d', '#667a50']
const GOLD = '#c39a58'

const petal = (r, w) => `M0,0 C${r1(-w)},${r1(-r * 0.3)} ${r1(-w * 1.2)},${r1(-r)} 0,${r1(-r)} C${r1(w * 1.2)},${r1(-r)} ${r1(w)},${r1(-r * 0.3)} 0,0 Z`
const ring = (n, r, w, fill, line, off) => Array.from({ length: n }, (_, i) => path(tf(petal(r, w), { rot: off + (360 / n) * i }), fill, line, 0.9))

/** Mawar taman: empat lapis kelopak, makin ke dalam makin terang. */
const rose = (r, t) => [
  ring(7, r, r * 0.52, t[0], t[4], 0),
  ring(6, r * 0.8, r * 0.46, t[1], t[4], 24),
  ring(5, r * 0.58, r * 0.38, t[2], t[4], 8),
  ring(4, r * 0.36, r * 0.27, t[3], t[4], 40),
  path(`M${r1(-r * 0.1)},${r1(r * 0.06)} C${r1(-r * 0.16)},${r1(-r * 0.14)} ${r1(r * 0.12)},${r1(-r * 0.18)} ${r1(r * 0.13)},0 C${r1(r * 0.13)},${r1(r * 0.12)} ${r1(-r * 0.02)},${r1(r * 0.13)} ${r1(-r * 0.03)},${r1(r * 0.02)}`, null, t[4], 1.3),
].flat()
/** Dahlia: kelopak ramping rapat. */
const dahlia = (r, t) => [ring(12, r, r * 0.24, t[0], t[4], 0), ring(11, r * 0.78, r * 0.22, t[1], t[4], 14), ring(9, r * 0.54, r * 0.19, t[2], t[4], 5), ring(6, r * 0.3, r * 0.14, t[3], t[4], 20), ell(0, 0, r * 0.08, r * 0.08, t[4])].flat()
/** Bunga kecil lima kelopak dengan benang sari. */
const blossom = (r, t) => [
  ring(5, r, r * 0.6, t[2], t[4], 0),
  ring(5, r * 0.55, r * 0.22, t[1], null, 0),
  ell(0, 0, r * 0.2, r * 0.2, GOLD),
  [0, 72, 144, 216, 288].map((a) => ell(r1(Math.sin(rad(a + 36)) * r * 0.36), r1(-Math.cos(rad(a + 36)) * r * 0.36), r * 0.06, r * 0.06, '#8a5f22')),
].flat()
const FLOWERS = { rose, dahlia, blossom }

const LEAF_D = 'M0,0 C-13,-12 -13,-36 0,-52 C13,-36 13,-12 0,0 Z'
/** Satu daun dengan sisi terang dan tulang daun; pangkal di (0,0), mengarah ke atas. */
const leaf = (rot, s, tone) => [
  path(tf(LEAF_D, { rot, s }), LEAF[tone], '#2a3624', 0.9),
  path(tf('M0,0 C10,-14 10,-36 0,-50 C2,-34 2,-14 0,0 Z', { rot, s }), LEAF[Math.min(tone + 1, 2)]),
  path(tf('M0,-2 L0,-46', { rot, s }), null, '#2a3624', 0.8),
]
/** Ranting melengkung berdaun kecil. */
const sprig = (len, tone, n = 5) => {
  const out = [path(`M0,0 C${r1(len * 0.06)},${r1(-len * 0.35)} ${r1(len * 0.02)},${r1(-len * 0.7)} ${r1(len * 0.12)},${r1(-len)}`, null, '#3a4a30', 1.6)]
  for (let i = 0; i < n; i++) {
    const t = 0.22 + (0.72 * i) / n
    for (const side of [-1, 1]) out.push(path(tf(LEAF_D, { rot: side * (52 - i * 4) + 4, s: 0.44 - i * 0.035, x: len * 0.07 * t, y: -len * t }), LEAF[side > 0 ? tone : Math.min(tone + 1, 2)], '#2a3624', 0.6))
  }
  out.push(path(tf(LEAF_D, { rot: 8, s: 0.3, x: len * 0.12, y: -len + 2 }), LEAF[Math.min(tone + 1, 2)], '#2a3624', 0.6))
  return out
}
/** Tangkai emas dengan bulir kecil. */
const beads = (len) => [
  path(`M0,0 C${r1(-len * 0.1)},${r1(-len * 0.4)} ${r1(len * 0.04)},${r1(-len * 0.7)} 0,${r1(-len)}`, null, '#a98449', 1.2),
  [0.42, 0.56, 0.7, 0.84].flatMap((t, i) => [-1, 1].map((sd) => ell(r1(sd * (9 - i * 1.4) - 2), r1(-len * t), 2.6, 2.6, '#f3e2b8', '#b6924f', 0.9))),
  ell(0, r1(-len), 3, 3, '#f3e2b8', '#b6924f', 0.9),
].flat()

/** Kupu-kupu; sayap dikepakkan lewat skala mendatar. */
const wing = (m) => [
  path(`M0,0 C${4 * m},-16 ${22 * m},-22 ${24 * m},-12 C${25 * m},-4 ${12 * m},2 0,2 Z`, PEACH[1], '#7a3b22', 1),
  path(`M0,1 C${10 * m},2 ${19 * m},6 ${16 * m},14 C${12 * m},20 ${3 * m},12 0,4 Z`, PEACH[2], '#7a3b22', 1),
  ell(17 * m, -12, 2.4, 2.4, CREAM[2]),
]
const butterfly = (name, x, y, s, rot) =>
  g(name, x, y, [g(`${name}Kiri`, 0, 0, wing(-1)), g(`${name}Kanan`, 0, 0, wing(1)), ell(0, 1, 1.7, 8, '#4a2818')], { sx: s, sy: s, rot })

/**
 * Susun karangan: daun di belakang, bunga di depan.
 * greens: [jenis, x, y, sudut, ukuran, nada]; flowers: [jenis, x, y, jari-jari, warna]
 */
function arrange(greens, flowers) {
  const nodes = []
  const idle = []
  const bloom = []
  greens.forEach(([kind, x, y, rot, size, tone = 0], i) => {
    const n = `daun${i}`
    const art = kind === 'daun' ? leaf(0, size, tone) : kind === 'ranting' ? sprig(size, tone) : beads(size)
    nodes.push(g(`tiup${i}`, x, y, [g(n, 0, 0, art, { rot })]))
    const amp = kind === 'daun' ? 2.2 : 3.4
    const a = i % 2 ? amp : -amp
    idle.push(track(n, 'rot', [[0, rot - a], [LOOP / 2, rot + a], [LOOP, rot - a]]))
    bloom.push(track(`tiup${i}`, 'rot', [[0, 0], [0.35 + (i % 4) * 0.06, a * 3], [0.9, -a * 1.2], [HOP, 0]]))
  })
  flowers.forEach(([kind, x, y, r, tone], i) => {
    nodes.push(g(`mekar${i}`, x, y, [g(`bunga${i}`, 0, 0, FLOWERS[kind](r, tone))]))
    const a = i % 2 ? 2.4 : -2.4
    idle.push(track(`bunga${i}`, 'rot', [[0, -a], [LOOP / 2, a], [LOOP, -a]]))
    const t = (i % 5) * 0.09
    for (const p of ['sx', 'sy']) bloom.push(track(`mekar${i}`, p, [[0, 1], [0.12 + t, 0.72], [0.5 + t, 1.16], [0.78 + t, 0.98], [HOP, 1]]))
  })
  return { nodes, idle, bloom }
}
const LOOP = 6
const HOP = 1.5
const flap = (n) => [
  ...['Kiri', 'Kanan'].map((sd) => track(`${n}${sd}`, 'sx', [[0, 1], [0.5, 0.35], [1, 1], [1.4, 0.4], [1.8, 1], [3.2, 1], [3.6, 0.35], [4.1, 1], [LOOP, 1]])),
  track(n, 'y', [[0, 0], [1.6, -7], [3.2, 1], [4.6, -5], [LOOP, 0]]),
  track(n, 'x', [[0, 0], [2, 5], [4, -3], [LOOP, 0]]),
]

const sudut = arrange(
  [
    ['ranting', 60, 196, -14, 150, 0], ['ranting', 92, 206, 34, 142, 0], ['ranting', 104, 222, 70, 150, 1], ['bulir', 78, 190, 12, 138], ['bulir', 116, 214, 54, 128],
    ['daun', 34, 176, -24, 1.35, 0], ['daun', 74, 162, 4, 1.4, 1], ['daun', 122, 184, 44, 1.4, 0], ['daun', 150, 222, 76, 1.45, 1], ['daun', 18, 214, -48, 1.2, 1], ['daun', 176, 246, 96, 1.1, 0],
  ],
  [
    ['blossom', 30, 150, 19, CREAM], ['blossom', 172, 210, 20, DUSTY], ['dahlia', 128, 196, 31, CREAM], ['rose', 40, 196, 40, PEACH], ['dahlia', 88, 172, 27, DUSTY],
    ['rose', 96, 230, 46, MAROON], ['rose', 158, 246, 33, PEACH], ['blossom', 24, 246, 27, CREAM], ['blossom', 70, 142, 14, PEACH], ['blossom', 202, 250, 17, CREAM],
  ],
)
const buket = arrange(
  [
    ['ranting', 92, 78, -68, 88, 0], ['ranting', 148, 78, 64, 88, 0], ['ranting', 100, 62, -34, 66, 1], ['ranting', 142, 62, 30, 66, 1], ['bulir', 112, 60, -12, 62], ['bulir', 130, 60, 14, 60],
    ['daun', 88, 88, -96, 1.05, 1], ['daun', 152, 88, 96, 1.05, 1], ['daun', 96, 70, -50, 1.1, 0], ['daun', 146, 70, 50, 1.1, 0], ['daun', 104, 100, -128, 0.9, 0], ['daun', 138, 100, 128, 0.9, 0],
  ],
  [
    ['blossom', 66, 80, 14, CREAM], ['blossom', 176, 80, 14, CREAM], ['dahlia', 88, 74, 21, DUSTY], ['dahlia', 154, 74, 21, DUSTY], ['blossom', 104, 50, 12, CREAM], ['blossom', 138, 50, 12, PEACH],
    ['rose', 100, 92, 22, PEACH], ['rose', 142, 92, 22, PEACH], ['rose', 121, 76, 30, MAROON], ['blossom', 121, 108, 13, CREAM],
  ],
)

const scenes = [
  { name: 'sudut', w: 270, h: 280, loop: LOOP, hop: HOP, nodes: [...sudut.nodes, butterfly('kupu', 186, 118, 0.95, 22)], idle: [...sudut.idle, ...flap('kupu')], sapa: sudut.bloom },
  { name: 'buket', w: 240, h: 136, loop: LOOP, hop: HOP, nodes: buket.nodes, idle: buket.idle, sapa: buket.bloom },
]

// ---------------------------------------------------------------------------
// Ukiran gebyok: separuh kiri gapura. Tepi kanan (x=300) = tengah layar.
// ---------------------------------------------------------------------------

const svg = (w, h, body, attrs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" ${attrs}>${body}</svg>\n`
const WOOD = { base: '#80522f', dark: '#4a2b16', gold: '#cda05e', light: '#eccf94' }

/** Ukel: sulur menggulung dengan daun, motif dasar ukiran Jawa. */
function ukel(x, y, s, rot, flip = 1) {
  const pts = []
  for (let a = 0; a <= 620; a += 20) {
    const r = 24 * (1 - a / 700)
    pts.push([r1(Math.cos(rad(a)) * r), r1(Math.sin(rad(a)) * r)])
  }
  const spiral = `M-8,44 C6,38 24,22 ${pts[0]} L${pts.slice(1).map((p) => p.join(',')).join(' L')}`
  const leaves = [['M20,18 C34,20 42,32 40,46 C28,42 19,34 20,18 Z'], ['M24,-2 C38,-8 48,-2 54,10 C42,14 30,10 24,-2 Z'], ['M12,-20 C16,-36 28,-42 40,-40 C38,-28 28,-18 12,-20 Z'], ['M-12,-20 C-20,-32 -18,-44 -8,-52 C0,-42 0,-30 -12,-20 Z'], ['M6,34 C10,46 4,56 -6,60 C-10,50 -6,40 6,34 Z']].flat()
  const art = (line, fill) => `<path d="${spiral}" fill="none" stroke="${line}" stroke-width="6" stroke-linecap="round"/>${leaves.map((d) => `<path d="${d}" fill="${fill}"/>`).join('')}`
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s * flip} ${s})"><g transform="translate(2 3)">${art(WOOD.dark, WOOD.dark)}</g>${art(WOOD.gold, WOOD.gold)}<path d="${spiral}" fill="none" stroke="${WOOD.light}" stroke-width="1.4" transform="translate(-1 -1)"/><circle r="5" cx="-1" cy="1" fill="${WOOD.light}"/></g>`
}

// Lengkung bukaan: lima lekuk dari puncak (300,92) turun ke tiang (64,300).
const ARCH = [[300, 92], [262, 118], [206, 126], [150, 150], [104, 196], [70, 246], [64, 300]]
const archEdge = ARCH.slice(1).map(([x, y], i) => {
  const [px, py] = ARCH[i]
  return `A${r1(Math.hypot(x - px, y - py) * 0.6)} ${r1(Math.hypot(x - px, y - py) * 0.6)} 0 0 0 ${x} ${y}`
}).join(' ')
const woodShape = `M0 0 H300 V92 ${archEdge} H0 Z`
const gradient = `<linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f3a1e"/><stop offset=".45" stop-color="${WOOD.base}"/><stop offset="1" stop-color="#6d4426"/></linearGradient>`
const tumpal = Array.from({ length: 16 }, (_, i) => `<path d="M${i * 20 - 10} 44 L${i * 20} 26 L${i * 20 + 10} 44 Z" fill="${i % 2 ? '#7d1f2c' : WOOD.gold}"/>`).join('')
const pearls = Array.from({ length: 31 }, (_, i) => `<circle cx="${i * 10}" cy="52" r="2.8" fill="${WOOD.light}"/>`).join('')
/** Gunungan kecil di puncak (separuh). */
const crest = `<g><path d="M300 54 C286 62 268 76 270 92 C272 104 286 108 300 110 Z" fill="${WOOD.dark}"/><path d="M300 58 C288 66 274 78 276 91 C278 101 288 104 300 105 Z" fill="${WOOD.gold}"/><path d="M300 68 C292 74 284 82 286 90 C288 96 294 98 300 98 Z" fill="#7d1f2c"/><circle cx="300" cy="86" r="5" fill="${WOOD.light}"/></g>`
const gapura = svg(
  300, 300,
  `<defs>${gradient}<clipPath id="c"><path d="${woodShape}"/></clipPath></defs><g clip-path="url(#c)"><path d="${woodShape}" fill="url(#k)"/>` +
    [ukel(232, 88, 0.66, -60), ukel(178, 96, 0.8, -84, -1), ukel(120, 112, 0.82, -70), ukel(74, 92, 0.72, 160, -1), ukel(30, 98, 0.62, 40), ukel(62, 166, 0.72, -20), ukel(28, 214, 0.6, 14, -1), ukel(32, 274, 0.56, -30)].join('') +
    `<path d="M300 92 ${archEdge}" fill="none" stroke="${WOOD.dark}" stroke-width="22"/><path d="M300 92 ${archEdge}" fill="none" stroke="${WOOD.gold}" stroke-width="16"/><path d="M300 92 ${archEdge}" fill="none" stroke="#6d4426" stroke-width="10"/><path d="M300 92 ${archEdge}" fill="none" stroke="${WOOD.light}" stroke-width="4"/>` +
    `<rect width="300" height="58" fill="${WOOD.dark}"/><rect width="300" height="20" fill="${WOOD.gold}"/><rect y="4" width="300" height="3" fill="${WOOD.light}"/><rect y="13" width="300" height="2" fill="${WOOD.dark}"/>${tumpal}${pearls}</g>${crest}`,
)
const tiang = svg(
  64, 120,
  `<rect width="64" height="120" fill="#6d4426"/><rect width="7" height="120" fill="${WOOD.gold}"/><rect x="7" width="2" height="120" fill="${WOOD.dark}"/><rect x="53" width="3" height="120" fill="${WOOD.dark}"/><rect x="56" width="8" height="120" fill="${WOOD.gold}"/><rect x="61" width="2" height="120" fill="${WOOD.light}"/>` +
    [0, 60].map((y) => `<g transform="translate(31 ${y + 30})"><path d="M0,-27 C16,-12 16,12 0,27 C-16,12 -16,-12 0,-27 Z" fill="${WOOD.dark}" transform="translate(1.5 2)"/><path d="M0,-27 C16,-12 16,12 0,27 C-16,12 -16,-12 0,-27 Z" fill="${WOOD.gold}"/><path d="M0,-19 C10,-8 10,8 0,19 C-10,8 -10,-8 0,-19 Z" fill="#7d1f2c"/><circle r="4" fill="${WOOD.light}"/></g>`).join('') +
    [0, 60, 120].map((y) => `<g transform="translate(31 ${y})"><path d="M-18,0 C-14,-8 -8,-8 -6,0 C-8,8 -14,8 -18,0 Z M18,0 C14,-8 8,-8 6,0 C8,8 14,8 18,0 Z" fill="${WOOD.gold}"/></g>`).join(''),
)

// ---------------------------------------------------------------------------
// Latar gravur
// ---------------------------------------------------------------------------

/** Simbol pohon palem dengan pelepah berjurai. */
function palm(id, ink, leafInk, seed) {
  const rnd = seeded(seed)
  const fronds = [-168, -146, -122, -98, -74, -50, -28, -6, 14, 196].map((deg) => {
    const a = rad(deg + rnd(-6, 6))
    const len = rnd(58, 74)
    const [ex, ey] = [Math.cos(a) * len, Math.sin(a) * len * 0.72 + 20]
    const [cx, cy] = [Math.cos(a) * len * 0.55, Math.sin(a) * len * 0.8 - 12]
    let d = `M0 0Q${r1(cx)} ${r1(cy)} ${r1(ex)} ${r1(ey)}`
    for (let t = 0.12; t < 1; t += 0.075) {
      const x = 2 * (1 - t) * t * cx + t * t * ex
      const y = 2 * (1 - t) * t * cy + t * t * ey
      const l = 17 * Math.sin(Math.PI * Math.min(t + 0.12, 1)) + 5
      d += `M${r1(x)} ${r1(y)}l${r1(Math.cos(a) * l * 0.5 - 3)} ${r1(l)}M${r1(x)} ${r1(y)}l${r1(Math.cos(a) * l * 0.9)} ${r1(l * 0.35)}`
    }
    return `<path d="${d}"/>`
  })
  const rings = Array.from({ length: 13 }, (_, i) => `M${r1(-4 - i * 0.3 + Math.sin(i / 4) * 5)} ${12 + i * 14}h${r1(8 + i * 0.6)}`).join('')
  return `<symbol id="${id}" overflow="visible"><path d="M-3 0C6 60 6 130 -8 196H10C12 130 12 60 4 0Z" fill="${ink}" opacity=".75"/><path d="${rings}" stroke="${leafInk}" stroke-width="1.2" opacity=".6"/><g fill="none" stroke="${leafInk}" stroke-width="2" stroke-linecap="round">${fronds.join('')}</g></symbol>`
}
/** Rumpun daun berarsir, bahan pohon rindang. */
const clump = (id, fill, line) =>
  `<symbol id="${id}" overflow="visible"><path d="M-26 8C-36 0 -30 -14 -20 -13C-20 -26 -4 -30 2 -21C12 -30 27 -20 23 -10C35 -7 34 9 23 11C18 20 4 20 -1 14C-8 22 -23 18 -26 8Z" fill="${fill}"/><path d="M-20 -3C-15 -11 -8 -11 -5 -4M-3 -13C2 -20 9 -19 12 -12M6 2C11 -5 18 -4 20 2M-14 9C-9 3 -3 4 -1 9" fill="none" stroke="${line}" stroke-width="1.7" stroke-linecap="round"/></symbol>`
function tree(x, y, w, h, tones, rnd, n) {
  const items = []
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2)
    const k = Math.sqrt(rnd())
    const py = Math.sin(a) * k * h
    items.push([x + Math.cos(a) * k * w, y + py, rnd(0.8, 1.35), py / h + rnd(-0.38, 0.38)])
  }
  items.sort((p, q) => q[3] - p[3])
  return items.map(([px, py, s, d]) => `<use href="#${tones[d < -0.25 ? 2 : d < 0.3 ? 1 : 0]}" transform="translate(${r1(px)} ${r1(py)}) scale(${r1(s)})"/>`).join('')
}
const cloud = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"><path d="M0 40C-22 38 -20 14 0 15C2 -6 32 -10 40 6C54 -6 78 4 74 20C94 18 98 40 78 41Z"/><path d="M8 33H70M16 26H62M46 14C52 10 60 12 62 18M8 20C12 14 20 14 24 19"/></g>`
/** Gunung dengan arsir lereng. */
function mount(x, y, w, h, fill, ink, rnd) {
  let hatch = ''
  for (let i = -8; i <= 8; i++) {
    if (!i) continue
    const t = i / 9
    hatch += `M${r1(x + t * w * 0.1)} ${r1(y - h + Math.abs(t) * h * 0.2 + rnd(0, 10))}Q${r1(x + t * w * 0.42)} ${r1(y - h * 0.42)} ${r1(x + t * w * 0.94)} ${r1(y - rnd(4, h * 0.25))}`
  }
  return `<path d="M${x - w} ${y}C${x - w * 0.5} ${y - h * 0.25} ${x - w * 0.22} ${y - h * 0.8} ${x - w * 0.07} ${y - h}Q${x} ${y - h * 0.93} ${x + w * 0.07} ${y - h}C${x + w * 0.22} ${y - h * 0.8} ${x + w * 0.5} ${y - h * 0.25} ${x + w} ${y}Z" fill="${fill}"/><path d="${hatch}" fill="none" stroke="${ink}" stroke-width="1.1" opacity=".55"/>`
}
/** Joglo: atap bertingkat dan tiang. */
const joglo = (x, y, s, roof, ink) => {
  const lines = Array.from({ length: 15 }, (_, i) => `M${r1(-42 + i * 6)} -96L${r1(-126 + i * 18)} -44`).join('')
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-108" y="-44" width="216" height="44" fill="#d9c59c"/><path d="${[-104, -70, -34, 30, 66, 100].map((c) => `M${c} -44h5V0h-5Z`).join('')}" fill="${ink}"/><path d="M-20 0V-30Q0 -42 20 -30V0Z" fill="${ink}" opacity=".7"/><path d="M-44 -98L-22 -140H22L44 -98Z" fill="${roof}"/><path d="M-22 -140L-32 -150M22 -140L32 -150" stroke="${ink}" stroke-width="4" stroke-linecap="round"/><path d="M-46 -98H46L136 -40H-136Z" fill="${roof}"/><path d="${lines}M-30 -124H30M-38 -110H38M-76 -78H76M-106 -59H106" stroke="${ink}" stroke-width="1.3" opacity=".7"/><path d="M-122 0H122V8H-122Z" fill="${ink}" opacity=".6"/></g>`
}
const terraces = (y0, y1, n, ink, w = 800) =>
  Array.from({ length: n }, (_, i) => {
    const y = y0 + ((y1 - y0) * i) / n
    return `<path d="M0 ${r1(y + 12)}C${w * 0.2} ${r1(y - 16)} ${w * 0.35} ${r1(y + 22)} ${w * 0.55} ${r1(y + 2)}S${w * 0.85} ${r1(y - 8)} ${w} ${r1(y + 8)}" stroke-dasharray="${40 + i * 6} ${5 + (i % 3) * 6}"/>`
  }).join('').replace(/^/, `<g fill="none" stroke="${ink}" stroke-width="1.2" opacity=".5">`) + '</g>'

const SEPIA = '#9c8258'
const rndA = seeded(7)
const pemandangan = svg(
  800, 620,
  `<defs>${palm('p', '#7d6541', '#75694a', 3)}${clump('a', '#8a7b58', '#5f5236')}${clump('b', '#a3946d', '#71633f')}${clump('d', '#bcae86', '#857650')}</defs>` +
    cloud(110, 60, 1.1, '#c2ab7f') + cloud(560, 30, 1.3, '#c2ab7f') + cloud(350, 110, 0.7, '#cfbb92') +
    mount(230, 380, 300, 210, '#dccaa2', SEPIA, rndA) + mount(560, 390, 330, 160, '#d3bf94', SEPIA, rndA) +
    `<path d="M0 400C120 350 250 380 400 372S690 350 800 384V620H0Z" fill="#cdb988"/>` + terraces(392, 610, 14, '#86704a') +
    tree(60, 372, 62, 34, ['a', 'b', 'd'], rndA, 26) + tree(736, 374, 66, 36, ['a', 'b', 'd'], rndA, 26) + tree(250, 384, 40, 16, ['a', 'b', 'd'], rndA, 10) + tree(560, 384, 40, 16, ['a', 'b', 'd'], rndA, 10) +
    joglo(400, 486, 1.05, '#a5865a', '#6b5233') +
    `<use href="#p" transform="translate(150 306) scale(1.05)"/><use href="#p" transform="translate(96 350) scale(.85)"/><use href="#p" transform="translate(664 300) scale(-1.1 1.1)"/><use href="#p" transform="translate(724 356) scale(.8)"/>`,
  'preserveAspectRatio="xMidYMax slice"',
)
const rndB = seeded(21)
const DEEP = ['g1', 'g2', 'g3']
const rimba = svg(
  800, 1000,
  `<defs>${palm('p', '#3a3422', '#3f5138', 5)}${clump('g1', '#28351f', '#162012')}${clump('g2', '#3b4c30', '#202c19')}${clump('g3', '#566a45', '#2e3d24')}</defs>` +
    `<rect width="800" height="1000" fill="#d8c8a0"/>` + cloud(300, 70, 1.4, '#b49f72') + cloud(470, 170, 1, '#b49f72') +
    mount(400, 640, 380, 230, '#bcab7d', '#7b6a42', rndB) + `<path d="M0 640C200 590 560 610 800 630V1000H0Z" fill="#8d8a5c"/>` + terraces(640, 990, 18, '#4b4a2c') +
    `<path d="M70 1000C84 760 66 560 90 330L108 330C104 560 120 780 124 1000Z M690 1000C676 780 704 560 688 360L706 358C722 560 726 780 748 1000Z" fill="#33291a"/>` +
    `<use href="#p" transform="translate(236 520) scale(1.5)"/><use href="#p" transform="translate(566 500) scale(-1.6 1.6)"/>` +
    tree(84, 250, 150, 230, DEEP, rndB, 120) + tree(716, 260, 150, 240, DEEP, rndB, 120) + tree(30, 900, 170, 120, DEEP, rndB, 60) + tree(770, 900, 170, 120, DEEP, rndB, 60) + tree(400, 985, 300, 42, DEEP, rndB, 60),
  'preserveAspectRatio="xMidYMid slice"',
)

/** Motif dinding "toile": sulur bunga garis tipis, berulang tanpa sambungan. */
const motif = (() => {
  const S = 220
  const leafAt = (x, y, rot, s) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M0 0C-8 -8 -8 -22 0 -32C8 -22 8 -8 0 0ZM0 0V-26M0 -10L-4 -15M0 -10L4 -15M0 -17L-3 -21M0 -17L3 -21"/></g>`
  const bloom = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map((a) => `<path transform="rotate(${a})" d="M0 -4C-11 -10 -10 -24 0 -25C10 -24 11 -10 0 -4ZM0 -8V-17"/>`).join('')}<circle r="4"/></g>`
  const bird = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-22 6C-10 -8 6 -12 16 -6C20 -10 27 -8 28 -3L34 -1L27 2C24 12 8 16 -4 11L-26 20L-18 9ZM-4 0C4 -4 12 2 6 8M-10 4C-2 2 4 6 0 11"/><circle cx="22" cy="-3" r="1.2"/></g>`
  const art =
    `<path d="M20 230C40 190 10 160 40 130S110 110 100 60S130 10 120 -20"/><path d="M40 130C70 150 90 190 140 180S190 130 230 140"/>` +
    leafAt(28, 180, -50, 0.9) + leafAt(24, 160, 60, 0.8) + leafAt(66, 120, 10, 0.9) + leafAt(98, 88, 70, 0.9) + leafAt(102, 48, -60, 0.9) + leafAt(118, 12, 50, 0.8) + leafAt(76, 156, 150, 0.8) + leafAt(108, 181, 20, 0.9) + leafAt(160, 172, 160, 0.9) + leafAt(192, 142, -20, 0.8) +
    bloom(42, 128, 0.95) + bloom(104, 66, 0.75) + bloom(146, 178, 0.9) + bird(172, 74, 1) + bloom(196, 26, 0.55) + leafAt(204, 34, 130, 0.7) + leafAt(186, 32, -130, 0.7)
  const copies = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => `<use href="#m" x="${a * S}" y="${b * S}"/>`)).join('')
  return svg(S, S, `<defs><g id="m" fill="none" stroke="#a98d5c" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${art}</g></defs>${copies}`, `width="${S}" height="${S}"`)
})()

mkdirSync(OUT, { recursive: true })
const riv = toRiv(scenes)
const files = { 'bunga.riv': riv, ...Object.fromEntries(scenes.map((s) => [`${s.name}.svg`, toSvg(s)])), 'gapura.svg': gapura, 'tiang.svg': tiang, 'pemandangan.svg': pemandangan, 'rimba.svg': rimba, 'motif.svg': motif }
for (const [name, data] of Object.entries(files)) {
  writeFileSync(`${OUT}${name}`, data)
  console.log(name.padEnd(18), `${(data.length / 1024).toFixed(1)} KB`)
}
