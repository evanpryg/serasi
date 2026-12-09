/** Nada pastel per acara: acara bawaan punya warna tetap, acara buatan sendiri bergilir. */
import type { Tone } from '@/components/ui/Dream'
import type { BudgetEvent } from '@/lib/database.types'
import { templateKeyFor } from './template'

const BY_KEY: Record<string, Tone> = { lamaran: 'blush', prewedding: 'sky', wedding: 'lilac', honeymoon: 'mint' }
const CYCLE: Tone[] = ['peach', 'mint', 'sky', 'blush', 'lilac', 'butter']

export function eventToneOf(ev: Pick<BudgetEvent, 'template_key' | 'name'> | null | undefined, index: number): Tone {
  const key = templateKeyFor(ev)
  if (key) return BY_KEY[key] ?? 'lilac'
  if (!ev) return 'butter'
  return CYCLE[((index % CYCLE.length) + CYCLE.length) % CYCLE.length] ?? 'peach'
}

/** "12 hari lagi", "hari ini", "sudah lewat"; null bila tanpa tanggal. */
export function countdownText(days: number | null): string | null {
  if (days == null) return null
  if (days < 0) return 'sudah lewat'
  if (days === 0) return 'hari ini'
  if (days === 1) return 'besok'
  return `${days} hari lagi`
}

/** Persen aman 0–100 untuk lebar bar. */
export function pct(part: number, whole: number): number {
  if (whole <= 0) return 0
  return Math.max(0, Math.min(100, (part / whole) * 100))
}
