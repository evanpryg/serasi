import type { Tone } from '@/components/ui/Dream'
import type { ChecklistEventKey } from '@/lib/checklistTypes'

/** Nada per acara: dipakai titik acara dan aksen kecil (bukan isian besar). */
export const EVENT_TONE: Record<ChecklistEventKey, Tone> = {
  lamaran: 'blush',
  pernikahan: 'lilac',
  adat: 'peach',
  hari_h_pasca: 'sky',
  legalitas: 'mint',
}

/** Titik warna kecil per acara (warna tinta nada, cukup kontras di atas kertas gading). */
export const EVENT_DOT: Record<ChecklistEventKey, string> = {
  lamaran: 'bg-blush-ink',
  pernikahan: 'bg-lilac-ink',
  adat: 'bg-peach-ink',
  hari_h_pasca: 'bg-sky-ink',
  legalitas: 'bg-mint-ink',
}

/** Urutan nada untuk kategori/kolom agar berwarna tapi tetap serasi. */
export const TONE_CYCLE: Tone[] = ['lilac', 'mint', 'blush', 'sky', 'butter', 'peach']

export const toneAt = (i: number): Tone => TONE_CYCLE[i % TONE_CYCLE.length] ?? 'lilac'
