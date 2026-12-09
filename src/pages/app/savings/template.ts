/**
 * Rencana menabung contoh untuk halaman Tabungan yang belum punya setoran.
 * Tidak menyisipkan setoran palsu: rencana ini hanya dipakai untuk mengisi form celengan
 * dengan nominal saran (bagianku per bulan). User tinggal ganti angkanya.
 */
import type { SavingsSummary } from '@/lib/savings'

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** Saran bawaan bila target atau tanggal belum diisi. */
export const DEFAULT_MONTHLY_SHARE = 1_000_000

/** Bulatkan ke atas ke kelipatan Rp 50 rb supaya angkanya enak dibaca dan diingat. */
function roundUp(value: number, step = 50_000): number {
  return Math.max(step, Math.ceil(value / step) * step)
}

export type SavingsPlanMonth = { key: string; label: string; total: number; perPerson: number }

export type SavingsPlan = {
  /** Saran setoran per orang per bulan (untuk mengisi form). */
  myShare: number
  /** Setoran berdua per bulan. */
  monthlyTotal: number
  /** Pratinjau beberapa bulan ke depan. */
  months: SavingsPlanMonth[]
  /** true bila dihitung dari target & tanggal; false bila memakai saran bawaan. */
  fromTarget: boolean
}

export function buildSavingsPlan(summary: SavingsSummary, people: number, today: Date = new Date(), maxMonths = 6): SavingsPlan {
  const n = Math.max(people, 1)
  const fromTarget = summary.monthlyNeeded != null && summary.monthlyNeeded > 0
  const myShare = fromTarget ? roundUp((summary.monthlyNeeded ?? 0) / n) : DEFAULT_MONTHLY_SHARE
  const monthlyTotal = myShare * n
  const count = Math.max(1, Math.min(maxMonths, summary.monthsLeft ?? maxMonths))
  const months: SavingsPlanMonth[] = []
  for (let i = 0; i < count; i++) {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1)
    months.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
      total: monthlyTotal,
      perPerson: myShare,
    })
  }
  return { myShare, monthlyTotal, months, fromTarget }
}

export const PLAN_NOTE = 'Setoran bulan ini'
