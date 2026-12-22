/**
 * Warna undangan digital: bunga, latar, judul & tombol, dan gapura.
 * Yang disimpan hanya id pilihan (kolom `invitations.theme`), jadi nilai warnanya bebas diperbaiki di sini.
 * Pilihan pertama tiap bagian = tampilan asli; warnanya dari invitation.css dan aset asli, tanpa pewarnaan ulang.
 * Semua kombinasi harus tetap terbaca: dijaga invitationTheme.test.ts.
 */
import type { InvitationTheme } from './database.types'

// ---------------------------------------------------------------------------
// Alat warna
// ---------------------------------------------------------------------------

type Rgb = [number, number, number]

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb

/** Campur dua warna; t = 0 → a, t = 1 → b. */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [rgb(a), rgb(b)]
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Rasio kontras WCAG (1 sampai 21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

export type ColorMap = Record<string, string>

/** Ganti semua warna hex di teks SVG sekaligus (hasil ganti tidak diganti lagi). */
export function recolorSvg(svg: string, to: (hex: string) => string): string {
  return svg.replace(/#[0-9a-f]{6}\b/gi, (hex) => to(hex.toLowerCase()))
}

/** Kunci properti warna di format Rive; selalu mendahului nilai warnanya. */
const RIV_COLOR_KEY = 37

/** Ganti warna di berkas .riv buatan scripts/lib/rive.mjs: tiap warna tersimpan sebagai kunci 37 lalu 4 byte B,G,R,FF. */
export function recolorRiv(data: Uint8Array, map: ColorMap): Uint8Array {
  const table = new Map(Object.entries(map).map(([from, to]) => [parseInt(from.slice(1), 16), rgb(to)]))
  const out = data.slice()
  for (let i = 1; i + 3 < data.length; i++) {
    if (data[i - 1] !== RIV_COLOR_KEY || data[i + 3] !== 0xff) continue
    const to = table.get(data[i]! | (data[i + 1]! << 8) | (data[i + 2]! << 16))
    if (!to) continue
    out[i] = to[2]
    out[i + 1] = to[1]
    out[i + 2] = to[0]
    i += 3
  }
  return out
}

// ---------------------------------------------------------------------------
// Bunga
// ---------------------------------------------------------------------------

/** Warna asli di bunga.riv, buket.svg, sudut.svg (sama dengan scripts/build-undangan.mjs). */
const FLOWER_BASE = {
  main: ['#d9825c', '#e89d78', '#f2b896', '#f9d2b6', '#c26a47'],
  deep: ['#5f141f', '#7d1f2c', '#97303c', '#b04a52', '#450c15'],
  pale: ['#e6d3ab', '#f1e3c4', '#f9f0da', '#fffaf0', '#c9b080'],
  soft: ['#b96a6c', '#cf8786', '#e0a5a1', '#efc4bd', '#9c5054'],
} as const
type FlowerRole = keyof typeof FLOWER_BASE

/** Kelopak luar → dalam makin terang; terakhir warna garis tepi. */
const ramp = (c: string, step: number) => [c, mix(c, '#ffffff', step), mix(c, '#ffffff', step * 2), mix(c, '#ffffff', step * 3), mix(c, '#1c0d10', 0.27)]
const STEP: Record<FlowerRole, number> = { main: 0.2, deep: 0.1, pale: 0.28, soft: 0.17 }

type Option = { id: string; label: string; /** Warna di bulatan pilihan. */ swatch: string[] }
export type FlowerOption = Option & { colors: ColorMap | null }

function flower(id: string, label: string, tones: Record<FlowerRole, string>): FlowerOption {
  const colors: ColorMap = {}
  for (const role of Object.keys(FLOWER_BASE) as FlowerRole[]) {
    const to = ramp(tones[role], STEP[role])
    FLOWER_BASE[role].forEach((from, i) => (colors[from] = to[i]!))
  }
  return { id, label, swatch: [tones.main, tones.deep, tones.pale], colors }
}

export const FLOWERS: FlowerOption[] = [
  { id: 'mawar', label: 'Persik & marun', swatch: ['#e89d78', '#7d1f2c', '#f1e3c4'], colors: null },
  flower('sakura', 'Merah muda', { main: '#ee8fae', deep: '#b8335f', pale: '#f3cfd9', soft: '#dd94ab' }),
  flower('merah', 'Merah', { main: '#d2453f', deep: '#86121f', pale: '#f3d6c6', soft: '#d9695f' }),
  flower('jingga', 'Jingga', { main: '#f08a4b', deep: '#b8431f', pale: '#f8dcb8', soft: '#eba377' }),
  flower('kuning', 'Kuning', { main: '#eeb23c', deep: '#b8661a', pale: '#f7e3b0', soft: '#eec76a' }),
  flower('putih', 'Putih', { main: '#e6dccb', deep: '#c9b892', pale: '#efe8da', soft: '#dcd2c0' }),
  flower('biru', 'Biru', { main: '#7a9fd4', deep: '#2c4a86', pale: '#d5dff0', soft: '#93abd8' }),
  flower('ungu', 'Ungu', { main: '#ab88cf', deep: '#573180', pale: '#e3d7ef', soft: '#c09fd9' }),
]

// ---------------------------------------------------------------------------
// Latar
// ---------------------------------------------------------------------------

type PaperBase = { paper: string; panel: string; panelDeep: string; ink: string; inkSoft: string; gold: string; goldSoft: string }
export type PaperOption = Option & { vars: Record<string, string> | null; tone: ((hex: string) => string) | null }

/** Warna asli latar (salinan dari .inv-root di invitation.css), dipakai uji keterbacaan. */
export const DEFAULT_VARS: Record<string, string> = {
  '--inv-paper': '#f4edda',
  '--inv-paper-deep': '#ece2c8',
  '--inv-cream': '#f7f1e1',
  '--inv-glow': '#fffaf0',
  '--inv-toile': '#efe5cb',
  '--inv-ink': '#4a3b2a',
  '--inv-ink-soft': '#6d5c44',
  '--inv-brown': '#6b5a47',
  '--inv-brown-deep': '#51432f',
  '--inv-gold': '#b08d57',
  '--inv-gold-soft': '#d9bc8a',
  '--inv-on-panel': '#f3e9d2',
  '--inv-on-panel-soft': '#e8dcc2',
  '--inv-field': '#fbf7ec',
  '--inv-field-line': '#d8c9a6',
  '--inv-maroon': '#76251f',
  '--inv-btn-1': '#96703a',
  '--inv-btn-2': '#7d5b2c',
  '--inv-btn-line': '#d3b27a',
}

function paper(id: string, label: string, c: PaperBase): PaperOption {
  const white = (t: number) => mix(c.paper, '#ffffff', t)
  const shade = (t: number) => mix(c.paper, c.panel, t)
  // Gambar gravur (gunung, hutan, motif) diwarnai ulang: gelapnya mengikuti panel, terangnya mengikuti kertas.
  const dark = mix(c.panelDeep, '#000000', 0.25)
  const light = shade(0.12)
  return {
    id,
    label,
    swatch: [c.paper, c.panel],
    tone: (hex) => {
      const [r, g, b] = rgb(hex)
      return mix(dark, light, Math.min(1, ((0.299 * r + 0.587 * g + 0.114 * b) / 255) * 1.18))
    },
    vars: {
      '--inv-paper': c.paper,
      '--inv-paper-deep': shade(0.1),
      '--inv-cream': white(0.35),
      '--inv-glow': white(0.75),
      '--inv-toile': shade(0.07),
      '--inv-ink': c.ink,
      '--inv-ink-soft': c.inkSoft,
      '--inv-brown': c.panel,
      '--inv-brown-deep': c.panelDeep,
      '--inv-gold': c.gold,
      '--inv-gold-soft': c.goldSoft,
      '--inv-on-panel': white(0.2),
      '--inv-on-panel-soft': shade(0.1),
      '--inv-field': white(0.6),
      '--inv-field-line': shade(0.28),
    },
  }
}

export const PAPERS: PaperOption[] = [
  { id: 'gading', label: 'Gading', swatch: ['#f4edda', '#6b5a47'], vars: null, tone: null },
  paper('putih', 'Putih', { paper: '#f9f7f3', panel: '#4c4a47', panelDeep: '#353331', ink: '#33302d', inkSoft: '#615c56', gold: '#a98a55', goldSoft: '#e3cb9c' }),
  paper('sakura', 'Merah muda', { paper: '#fbe9ea', panel: '#7c4550', panelDeep: '#5a303a', ink: '#4a2a31', inkSoft: '#744f58', gold: '#b87f6c', goldSoft: '#f3cfbe' }),
  paper('merlot', 'Merah anggur', { paper: '#f8edea', panel: '#64232f', panelDeep: '#471620', ink: '#42201f', inkSoft: '#6f4a48', gold: '#b08a52', goldSoft: '#e6c88f' }),
  paper('persik', 'Persik', { paper: '#fcebdc', panel: '#8a4d36', panelDeep: '#653624', ink: '#4e2e21', inkSoft: '#785343', gold: '#b27e45', goldSoft: '#f8d8ae' }),
  paper('sage', 'Hijau sage', { paper: '#ebf0e2', panel: '#4b5e46', panelDeep: '#354431', ink: '#2e3a2a', inkSoft: '#54624c', gold: '#a0874b', goldSoft: '#e2d09b' }),
  paper('langit', 'Biru langit', { paper: '#e8f0f7', panel: '#34506f', panelDeep: '#243a53', ink: '#23344a', inkSoft: '#4a5e77', gold: '#a88b5b', goldSoft: '#e5cf9f' }),
  paper('lavender', 'Lavender', { paper: '#f0ebf7', panel: '#57476f', panelDeep: '#3f3353', ink: '#372d48', inkSoft: '#61557a', gold: '#a7875c', goldSoft: '#e7cfa5' }),
]

// ---------------------------------------------------------------------------
// Judul & tombol
// ---------------------------------------------------------------------------

export type AccentOption = Option & { vars: Record<string, string> | null }

const accent = (id: string, label: string, title: string, btn: string, line: string): AccentOption => ({
  id,
  label,
  swatch: [title],
  vars: { '--inv-maroon': title, '--inv-btn-1': btn, '--inv-btn-2': title, '--inv-btn-line': line },
})

export const ACCENTS: AccentOption[] = [
  { id: 'marun', label: 'Marun & emas', swatch: ['#76251f', '#96703a'], vars: null },
  accent('mawar', 'Mawar', '#98244a', '#ab3359', '#e9b0bf'),
  accent('bata', 'Merah bata', '#8a3b1b', '#a04a25', '#eab899'),
  accent('emas', 'Emas', '#74501c', '#8a6426', '#dcbd84'),
  accent('zamrud', 'Zamrud', '#1f5540', '#2d6b53', '#a9d0bd'),
  accent('navy', 'Biru tua', '#1f3a63', '#2f5085', '#a9bfe0'),
  accent('ungu', 'Ungu', '#563178', '#6b4494', '#cdb5e4'),
  accent('hitam', 'Hitam', '#2e2a28', '#48433f', '#b8aea6'),
]

// ---------------------------------------------------------------------------
// Gapura
// ---------------------------------------------------------------------------

/** Warna asli di gapura.svg dan tiang.svg: gelap, kayu (tua → muda), ukiran, kilau, isian. */
const WOOD_BASE = ['#4a2b16', '#5f3a1e', '#6d4426', '#80522f', '#cda05e', '#eccf94', '#7d1f2c'] as const
export type WoodOption = Option & { colors: ColorMap | null }

/** Terang = kayu berwarna muda, supaya sela ukirannya tetap terlihat. */
function wood(id: string, label: string, c: { base: string; dark: string; carve: string; shine: string; inlay: string }): WoodOption {
  const to = [c.dark, mix(c.base, c.dark, 0.6), mix(c.base, c.dark, 0.35), c.base, c.carve, c.shine, c.inlay]
  return { id, label, swatch: [c.base, c.carve], colors: Object.fromEntries(WOOD_BASE.map((from, i) => [from, to[i]!])) }
}

export const WOODS: WoodOption[] = [
  { id: 'jati', label: 'Kayu jati', swatch: ['#80522f', '#cda05e'], colors: null },
  wood('sonokeling', 'Kayu gelap', { base: '#47301f', dark: '#21140c', carve: '#b98d4f', shine: '#e6c88a', inlay: '#5f141f' }),
  wood('marun', 'Marun', { base: '#74202c', dark: '#390a12', carve: '#d3a55c', shine: '#f2d596', inlay: '#2f4a3a' }),
  wood('hijau', 'Hijau keraton', { base: '#2c5c46', dark: '#12291f', carve: '#cfa75f', shine: '#f0d79b', inlay: '#8a2b2f' }),
  wood('biru', 'Biru keraton', { base: '#2b4d74', dark: '#12233a', carve: '#cfa75f', shine: '#f0d79b', inlay: '#8a2b2f' }),
  wood('rosegold', 'Rose gold', { base: '#bf8779', dark: '#75433b', carve: '#efc3b2', shine: '#ffe9df', inlay: '#8c3f4a' }),
  wood('emas', 'Emas', { base: '#bd9040', dark: '#6b4813', carve: '#ecca7c', shine: '#fff0c0', inlay: '#8a2b2f' }),
  wood('putih', 'Putih', { base: '#e9e0cf', dark: '#a8956f', carve: '#c9ab72', shine: '#fff9ea', inlay: '#b98d4f' }),
]

// ---------------------------------------------------------------------------
// Pilihan pengguna
// ---------------------------------------------------------------------------

export type ThemePart = keyof InvitationTheme

export const THEME_PARTS: { key: ThemePart; label: string; options: Option[] }[] = [
  { key: 'flower', label: 'Bunga', options: FLOWERS },
  { key: 'paper', label: 'Latar', options: PAPERS },
  { key: 'accent', label: 'Judul & tombol', options: ACCENTS },
  { key: 'wood', label: 'Gapura', options: WOODS },
]

export const DEFAULT_THEME: InvitationTheme = { flower: 'mawar', paper: 'gading', accent: 'marun', wood: 'jati' }

/** Paduan siap pakai. */
export const THEME_PRESETS: { id: string; label: string; theme: InvitationTheme }[] = [
  { id: 'klasik', label: 'Klasik Jawa', theme: DEFAULT_THEME },
  { id: 'sakura', label: 'Sakura', theme: { flower: 'sakura', paper: 'sakura', accent: 'mawar', wood: 'rosegold' } },
  { id: 'keraton', label: 'Biru keraton', theme: { flower: 'biru', paper: 'langit', accent: 'navy', wood: 'biru' } },
  { id: 'taman', label: 'Taman sage', theme: { flower: 'putih', paper: 'sage', accent: 'zamrud', wood: 'hijau' } },
  { id: 'lavender', label: 'Lavender', theme: { flower: 'ungu', paper: 'lavender', accent: 'ungu', wood: 'putih' } },
  { id: 'senja', label: 'Senja', theme: { flower: 'jingga', paper: 'persik', accent: 'bata', wood: 'jati' } },
  { id: 'anggur', label: 'Merah anggur', theme: { flower: 'merah', paper: 'merlot', accent: 'marun', wood: 'marun' } },
  { id: 'putih', label: 'Putih emas', theme: { flower: 'putih', paper: 'putih', accent: 'emas', wood: 'emas' } },
]

export const sameTheme = (a: InvitationTheme, b: InvitationTheme) => THEME_PARTS.every(({ key }) => a[key] === b[key])

/** Isi kolom `theme` → pilihan yang pasti ada; id tak dikenal kembali ke bawaan. */
export function normalizeTheme(raw: unknown): InvitationTheme {
  const o = typeof raw === 'object' && raw != null ? (raw as Record<string, unknown>) : {}
  const pick = (key: ThemePart, options: Option[]) => options.find((x) => x.id === o[key])?.id ?? DEFAULT_THEME[key]
  return { flower: pick('flower', FLOWERS), paper: pick('paper', PAPERS), accent: pick('accent', ACCENTS), wood: pick('wood', WOODS) }
}

const find = <T extends Option>(options: T[], id: string): T => options.find((x) => x.id === id) ?? options[0]!

export function resolveTheme(theme: InvitationTheme) {
  return { flower: find(FLOWERS, theme.flower), paper: find(PAPERS, theme.paper), accent: find(ACCENTS, theme.accent), wood: find(WOODS, theme.wood) }
}

/** Variabel CSS untuk .inv-root. Tema asli = kosong (nilainya sudah ada di invitation.css). */
export function themeVars(theme: InvitationTheme): Record<string, string> {
  const t = resolveTheme(theme)
  const petals = t.flower.colors && {
    '--inv-petal-1': t.flower.colors['#e89d78']!,
    '--inv-petal-2': t.flower.colors['#97303c']!,
    '--inv-petal-3': t.flower.colors['#f1e3c4']!,
    '--inv-petal-4': t.flower.colors['#cf8786']!,
  }
  return { ...t.paper.vars, ...t.accent.vars, ...petals }
}
