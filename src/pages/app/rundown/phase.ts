/**
 * Acara (fase) tiap sesi rundown, ditebak dari nama sesinya. Rundown belum punya kolom acara,
 * jadi sesi tanpa kata kunci mengikuti sesi sebelumnya (urutan jam), sehingga blok tetap utuh.
 */
import type { Tone } from '@/components/ui/Dream'

export type PhaseKey = 'persiapan' | 'akad' | 'resepsi' | 'acara'

export const PHASES: Record<PhaseKey, { label: string; tone: Tone; dot: string }> = {
  persiapan: { label: 'Persiapan', tone: 'butter', dot: 'bg-butter-ink' },
  akad: { label: 'Akad', tone: 'mint', dot: 'bg-mint-ink' },
  resepsi: { label: 'Resepsi', tone: 'blush', dot: 'bg-blush-ink' },
  acara: { label: 'Acara', tone: 'sky', dot: 'bg-sky-ink' },
}

const RULES: [PhaseKey, RegExp][] = [
  ['akad', /\b(akad|ijab|kabul|qabul|qobul|sungkem|sungkeman|mahar|buku nikah|penghulu|siraman|midodareni|penjemputan|penyambutan|khutbah|khotbah|nasihat)/i],
  ['resepsi', /\b(resepsi|kirab|prosesi|sambutan|makan|hiburan|ramah tamah|pelaminan|salam|tamu|lempar|potong kue|foto|penutupan|panggih|sawer)/i],
  ['persiapan', /\b(rias|makeup|make up|persiapan|gladi|briefing|berangkat|kumpul|busana|dekorasi|loading)/i],
]

/** Tebak fase satu judul; null bila tidak ada kata kunci. */
export function guessPhase(title: string): PhaseKey | null {
  for (const [key, re] of RULES) if (re.test(title)) return key
  return null
}

/** Fase untuk daftar sesi yang sudah terurut: tanpa kata kunci → ikut sesi sebelumnya. */
export function phasesFor(titles: string[]): PhaseKey[] {
  let prev: PhaseKey = 'acara'
  return titles.map((t, i) => {
    const g = guessPhase(t)
    // Sesi pertama tanpa kata kunci: lihat sesi berikutnya yang dikenali (mis. "Pembukaan" sebelum akad).
    if (!g && i === 0) {
      const ahead = titles.map(guessPhase).find((x): x is PhaseKey => x != null)
      prev = ahead ?? 'acara'
      return prev
    }
    prev = g ?? prev
    return prev
  })
}

/** "45 mnt", "1 jam", "1 j 30 mnt". */
export function durationLabel(minutes: number): string {
  if (minutes <= 0) return ''
  const h = Math.floor(minutes / 60)
  const mm = minutes % 60
  if (h === 0) return `${mm} mnt`
  if (mm === 0) return `${h} jam`
  return `${h} j ${mm} mnt`
}
