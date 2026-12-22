import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACCENTS, DEFAULT_THEME, DEFAULT_VARS, FLOWERS, PAPERS, THEME_PARTS, THEME_PRESETS, WOODS, contrast, normalizeTheme, recolorRiv, recolorSvg, themeVars } from './invitationTheme'

const asset = (name: string) => new URL(`../assets/undangan/${name}`, import.meta.url)
const svg = (name: string) => readFileSync(asset(name), 'utf8')
const riv = new Uint8Array(readFileSync(asset('bunga.riv')))
const count = (text: string, hex: string) => text.split(hex).length - 1

/** Berapa kali warna tersimpan di berkas .riv (B, G, R, FF). */
function countRiv(data: Uint8Array, hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  let n = 0
  for (let i = 0; i + 3 < data.length; i++) if (data[i] === b && data[i + 1] === g && data[i + 2] === r && data[i + 3] === 0xff) n++
  return n
}

describe('keterbacaan', () => {
  const combos = PAPERS.flatMap((p) => ACCENTS.map((a) => [`${p.label} + ${a.label}`, { ...DEFAULT_VARS, ...themeVars({ ...DEFAULT_THEME, paper: p.id, accent: a.id }) }] as const))

  it.each(combos)('%s terbaca', (_, v) => {
    const c = (a: string, b: string) => contrast(v[`--inv-${a}`]!, v[`--inv-${b}`]!)
    for (const bg of ['paper', 'cream', 'glow']) {
      expect(c('ink', bg)).toBeGreaterThan(7)
      expect(c('ink-soft', bg)).toBeGreaterThan(4.5)
      expect(c('maroon', bg)).toBeGreaterThan(4.5)
    }
    for (const fg of ['on-panel', 'on-panel-soft']) expect(c(fg, 'brown')).toBeGreaterThan(4.5)
    // Judul besar dan garis fokus tombol di atas panel gelap
    expect(c('gold-soft', 'brown')).toBeGreaterThan(3)
    expect(c('gold-soft', 'brown-deep')).toBeGreaterThan(4.5)
    expect(contrast('#fffaf0', v['--inv-btn-1']!)).toBeGreaterThan(4.2)
    expect(contrast('#fffaf0', v['--inv-maroon']!)).toBeGreaterThan(4.5)
  })

  it('DEFAULT_VARS sama dengan invitation.css', () => {
    const css = readFileSync(new URL('../pages/public/invitation/invitation.css', import.meta.url), 'utf8')
    for (const [name, hex] of Object.entries(DEFAULT_VARS)) expect(css).toContain(`${name}: ${hex};`)
  })
})

describe('pewarnaan ulang', () => {
  const flowers = svg('buket.svg') + svg('sudut.svg')

  it.each(FLOWERS.filter((f) => f.colors).map((f) => [f.label, f.colors!] as const))('bunga %s: animasi dan gambar diam berubah sama persis', (_, colors) => {
    const out = recolorRiv(riv, colors)
    expect(out).toHaveLength(riv.length)
    for (const [from, to] of Object.entries(colors)) {
      expect(count(flowers, from)).toBeGreaterThan(0)
      // Bentuk di .riv sama dengan di kedua SVG, jadi jumlah tiap warna harus sama.
      expect(countRiv(riv, from)).toBe(count(flowers, from))
      expect(countRiv(out, from)).toBe(0)
      expect(countRiv(out, to)).toBeGreaterThan(0)
    }
    expect(out.filter((b, i) => b !== riv[i]).length).toBeGreaterThan(0)
  })

  it('gapura: semua warna kayu asli terganti', () => {
    const used = new Set((svg('gapura.svg') + svg('tiang.svg')).match(/#[0-9a-f]{6}/g))
    for (const w of WOODS) if (w.colors) expect(new Set(Object.keys(w.colors))).toEqual(used)
  })

  it('warna diganti serentak, tidak berantai', () => {
    const swap: Record<string, string> = { '#aaaaaa': '#bbbbbb', '#bbbbbb': '#aaaaaa' }
    expect(recolorSvg('<a fill="#aaaaaa" stroke="#BBBBBB"/>', (h) => swap[h] ?? h)).toBe('<a fill="#bbbbbb" stroke="#aaaaaa"/>')
  })
})

describe('pilihan tersimpan', () => {
  it('tema bawaan tidak menimpa warna apa pun', () => {
    expect(themeVars(DEFAULT_THEME)).toEqual({})
  })

  it('kolom kosong, rusak, atau id tak dikenal kembali ke bawaan', () => {
    for (const raw of [undefined, null, {}, 'x', { flower: 'tidak-ada', paper: 3 }]) expect(normalizeTheme(raw)).toEqual(DEFAULT_THEME)
    expect(normalizeTheme({ flower: 'biru', paper: 'zzz' })).toEqual({ ...DEFAULT_THEME, flower: 'biru' })
  })

  it('paduan siap pakai memakai pilihan yang ada', () => {
    for (const p of THEME_PRESETS) expect(normalizeTheme(p.theme)).toEqual(p.theme)
    for (const { options } of THEME_PARTS) expect(new Set(options.map((o) => o.id)).size).toBe(options.length)
  })
})
