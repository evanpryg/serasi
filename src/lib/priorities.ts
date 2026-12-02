import type { Wedding } from './database.types'
import { daysBetween, formatRupiahShort, parseDateOnly, relativeDueLabel } from './format'
import { upcomingPayments, type FinanceInput, type FinanceSummary } from './finance'

export type PriorityItem = {
  id: string
  kind: 'task' | 'payment' | 'budget' | 'savings' | 'profile'
  title: string
  detail: string
  tone: 'danger' | 'warning' | 'neutral'
  /** Sudah lewat tanggalnya (tugas atau jadwal bayar). Hanya baris ini yang meta-nya berwarna danger. */
  late?: boolean
  to: string
}

export type PriorityTask = { id: string; title: string; status: string; due_date: string | null; event?: string | null }

type Input = {
  wedding: Pick<Wedding, 'wedding_date' | 'guest_estimate'>
  summary: FinanceSummary
  tasks: PriorityTask[]
  payments: FinanceInput['payments']
  vendorNames: Map<string, string>
  today?: Date
  limit?: number
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** "2026-12-05" → "5 Des" (tanpa tahun, untuk baris daftar). */
export function dayMonth(value: string): string {
  const d = parseDateOnly(value)
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
}

/** Tugas Berkas KUA punya tempat sendiri; Beranda dan Checklist "Tugas" tidak menghitungnya. */
export function isChecklistTask(t: Pick<PriorityTask, 'event'>): boolean {
  return t.event !== 'legalitas'
}

/** Tugas belum beres berikutnya yang punya target selesai hari ini atau nanti (untuk "Berikutnya: ..."). */
export function nextOpenTask<T extends PriorityTask>(tasks: T[], today: Date = new Date()): (T & { due_date: string }) | null {
  let best: (T & { due_date: string }) | null = null
  let bestDays = Infinity
  for (const t of tasks) {
    if (t.status === 'done' || !t.due_date || !isChecklistTask(t)) continue
    const days = daysBetween(today, parseDateOnly(t.due_date))
    if (days < 0 || days >= bestDays) continue
    best = t as T & { due_date: string }
    bestDays = days
  }
  return best
}

/** Susun "Yang perlu diurus" dari data tersimpan. Urutan: terlewat, dekat tanggal, lalu saran. */
export function buildPriorities({ wedding, summary, tasks, payments, vendorNames, today = new Date(), limit = 6 }: Input): PriorityItem[] {
  const items: (PriorityItem & { rank: number })[] = []

  for (const p of upcomingPayments(payments, today, 30)) {
    const vendor = p.wedding_vendor_id ? vendorNames.get(p.wedding_vendor_id) : undefined
    const late = p.daysLeft < 0
    items.push({
      id: `payment-${p.id}`,
      kind: 'payment',
      title: `Bayar ${formatRupiahShort(p.amount)}${vendor ? ` ke ${vendor}` : ''}`,
      detail: late ? `Terlewat ${-p.daysLeft} hari` : p.daysLeft === 0 ? 'Bayar hari ini' : `Bayar sebelum ${dayMonth(p.due_date!)}`,
      tone: late ? 'danger' : p.daysLeft <= 7 ? 'warning' : 'neutral',
      late,
      to: vendor && p.wedding_vendor_id ? `/app/vendors#vendor-${p.wedding_vendor_id}` : '/app/budget',
      // Tagihan terlewat paling atas (paling lama dulu), lalu sesuai jarak hari.
      rank: late ? p.daysLeft - 1000 : p.daysLeft,
    })
  }

  const overdue: { task: PriorityTask; days: number }[] = []
  for (const t of tasks) {
    if (t.status === 'done' || !t.due_date || !isChecklistTask(t)) continue
    const days = daysBetween(today, parseDateOnly(t.due_date))
    if (days < 0) {
      overdue.push({ task: t, days })
      continue
    }
    if (days > 14) continue
    items.push({
      id: `task-${t.id}`,
      kind: 'task',
      title: t.title,
      detail: relativeDueLabel(t.due_date, today),
      tone: days <= 3 ? 'warning' : 'neutral',
      to: '/app/checklist',
      rank: days + 0.5,
    })
  }

  // Semua tugas terlewat dirangkum jadi satu baris agar daftar tidak penuh tugas lama.
  if (overdue.length > 0) {
    overdue.sort((a, b) => a.days - b.days)
    const oldest = overdue[0]!.task
    const single = overdue.length === 1
    items.push({
      id: single ? `task-${oldest.id}` : 'tasks-overdue',
      kind: 'task',
      title: single ? oldest.title : `${overdue.length} tugas terlewat`,
      detail: single ? `Terlewat · ${dayMonth(oldest.due_date!)}` : `Mulai dari: ${oldest.title}`,
      tone: 'danger',
      late: true,
      to: '/app/checklist',
      // Setelah tagihan terlewat, sebelum hal yang jatuh hari ini.
      rank: -0.5,
    })
  }

  for (const c of summary.categories) {
    if (!c.isOverBudget) continue
    const parts = [
      `Anggaran ${formatRupiahShort(c.planned)}`,
      c.actual > 0 ? `dibayar ${formatRupiahShort(c.actual)}` : null,
      c.unpaid > 0 ? `belum ${formatRupiahShort(c.unpaid)}` : null,
    ].filter(Boolean)
    items.push({
      id: `budget-${c.id}`,
      kind: 'budget',
      title: `${c.name} lebih ${formatRupiahShort(c.committed - c.planned)}`,
      detail: parts.join(' · '),
      tone: 'danger',
      to: `/app/budget#pos-${c.id}`,
      rank: 100,
    })
  }

  if (summary.unallocatedFunds < 0) {
    items.push({
      id: 'funds-shortfall',
      kind: 'savings',
      title: `Tabungan kurang ${formatRupiahShort(-summary.unallocatedFunds)}`,
      detail: 'Tambah tabungan atau kurangi rencana belanja.',
      tone: 'warning',
      to: '/app/tabungan',
      rank: 110,
    })
  }

  if (!wedding.wedding_date) {
    items.push({
      id: 'profile-date',
      kind: 'profile',
      title: 'Tentukan tanggal pernikahan',
      detail: 'Target selesai checklist dihitung dari tanggal ini.',
      tone: 'neutral',
      to: '/app/settings',
      rank: 200,
    })
  }

  if (summary.allocationGap !== 0 && summary.budgetTarget > 0) {
    const gap = formatRupiahShort(Math.abs(summary.allocationGap))
    const over = summary.allocationGap > 0
    items.push({
      id: 'budget-gap',
      kind: 'budget',
      title: over ? `Anggaran lebih ${gap} dari target tabungan` : `Masih ada ${gap} dari target tabungan yang belum jadi kebutuhan`,
      detail: over ? 'Naikkan target tabungan atau kecilkan anggaran.' : 'Tambah kebutuhan di Anggaran kalau perlu.',
      tone: over ? 'warning' : 'neutral',
      to: '/app/budget',
      rank: 210,
    })
  }

  if (wedding.guest_estimate == null) {
    items.push({
      id: 'profile-guests',
      kind: 'profile',
      title: 'Isi perkiraan jumlah tamu',
      detail: 'Membantu memperkirakan porsi katering.',
      tone: 'neutral',
      to: '/app/settings',
      rank: 220,
    })
  }

  return items
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ rank: _rank, ...item }) => item)
}
