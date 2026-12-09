/**
 * Template kebutuhan per acara: dipakai saat acara masih kosong supaya pengguna baru tidak bingung
 * mau mengisi apa. Angkanya kisaran wajar pernikahan menengah di kota besar; semua bisa diganti/dihapus.
 */
import type { BudgetEvent } from '@/lib/database.types'

export type TemplatePos = { name: string; planned: number; reserve?: boolean }
export type TemplateKey = 'lamaran' | 'prewedding' | 'wedding' | 'honeymoon'

const jt = (n: number) => Math.round(n * 1_000_000)

export const POS_TEMPLATES: Record<TemplateKey, TemplatePos[]> = {
  lamaran: [
    { name: 'Seserahan', planned: jt(5) },
    { name: 'Cincin', planned: jt(6) },
    { name: 'Konsumsi', planned: jt(4) },
    { name: 'Busana', planned: jt(2.5) },
    { name: 'Make up', planned: jt(1.5) },
    { name: 'Dekorasi', planned: jt(3) },
    { name: 'Dokumentasi', planned: jt(2) },
  ],
  prewedding: [
    { name: 'Fotografer', planned: jt(5) },
    { name: 'Make up', planned: jt(1.5) },
    { name: 'Busana', planned: jt(2) },
    { name: 'Sewa lokasi', planned: jt(1) },
    { name: 'Transportasi', planned: jt(0.75) },
  ],
  wedding: [
    { name: 'Venue', planned: jt(30) },
    { name: 'Katering', planned: jt(45) },
    { name: 'Dekorasi', planned: jt(15) },
    { name: 'Make up', planned: jt(8) },
    { name: 'Busana', planned: jt(7) },
    { name: 'Dokumentasi', planned: jt(10) },
    { name: 'Undangan', planned: jt(3) },
    { name: 'Souvenir', planned: jt(4) },
    { name: 'Mahar', planned: jt(5) },
    { name: 'Hiburan', planned: jt(5) },
    { name: 'Dana cadangan', planned: jt(10), reserve: true },
  ],
  honeymoon: [
    { name: 'Tiket pesawat', planned: jt(6) },
    { name: 'Hotel', planned: jt(8) },
    { name: 'Transportasi', planned: jt(1.5) },
    { name: 'Makan', planned: jt(3) },
    { name: 'Wisata & aktivitas', planned: jt(2.5) },
  ],
}

/** Untuk acara buatan sendiri (Siraman, Pengajian, Ngunduh mantu, ...). */
export const POS_TEMPLATE_DEFAULT: TemplatePos[] = [
  { name: 'Konsumsi', planned: jt(3) },
  { name: 'Dekorasi', planned: jt(2) },
  { name: 'Make up', planned: jt(1.5) },
  { name: 'Busana', planned: jt(1.5) },
  { name: 'Dokumentasi', planned: jt(1.5) },
]

/** Kunci template dari template_key bawaan, atau ditebak dari nama acara. */
export function templateKeyFor(ev: Pick<BudgetEvent, 'template_key' | 'name'> | null | undefined): TemplateKey | null {
  if (!ev) return null
  const key = ev.template_key?.toLowerCase()
  if (key === 'lamaran' || key === 'prewedding' || key === 'wedding' || key === 'honeymoon') return key
  const name = ev.name.toLowerCase()
  if (/pre-?\s?wed/.test(name)) return 'prewedding'
  if (/lamaran|tunangan|khitbah|engagement/.test(name)) return 'lamaran'
  if (/honeymoon|bulan madu/.test(name)) return 'honeymoon'
  if (/wedding|nikah|resepsi|akad|pernikahan/.test(name)) return 'wedding'
  return null
}

/** Template untuk satu acara; tanpa acara sama sekali = template Wedding (kebutuhan utama). */
export function templateFor(ev: Pick<BudgetEvent, 'template_key' | 'name'> | null | undefined, hasEvents = true): TemplatePos[] {
  if (!ev) return hasEvents ? POS_TEMPLATE_DEFAULT : POS_TEMPLATES.wedding
  const key = templateKeyFor(ev)
  return key ? POS_TEMPLATES[key] : POS_TEMPLATE_DEFAULT
}

/** Buang nama yang sudah ada di acara itu (tidak peka huruf besar/kecil). */
export function withoutExisting(items: TemplatePos[], existing: string[]): TemplatePos[] {
  const taken = new Set(existing.map((n) => n.trim().toLowerCase()))
  return items.filter((it) => !taken.has(it.name.toLowerCase()))
}

export function templateTotal(items: TemplatePos[]): number {
  return items.reduce((acc, it) => acc + it.planned, 0)
}
