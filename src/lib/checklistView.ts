/**
 * Susunan tampilan Checklist (tanpa React): bagian "Kerjakan dulu", "Bulan ini", "Nanti" per bulan,
 * "Tanpa target", dan "Sudah beres". Tugas Berkas KUA (event 'legalitas') tampil di segmen Berkas, bukan di sini.
 */
import type { Task } from './database.types'
import { CHECKLIST_EVENTS, type ChecklistEventKey } from './checklistTypes'
import { daysBetween, parseDateOnly } from './format'

/** Kategori untuk tugas yang ditambah lewat kolom cepat. */
export const CUSTOM_CATEGORY = 'Tugas kami'

/** Nama acara singkat untuk meta baris dan chip. */
export const EVENT_LABEL: Record<ChecklistEventKey, string> = {
  lamaran: 'Lamaran',
  pernikahan: 'Pernikahan',
  adat: 'Adat',
  hari_h_pasca: 'Hari H',
  legalitas: 'Berkas KUA',
}

/** Acara satu tugas; kosong atau tidak dikenal dianggap Pernikahan. */
export function eventOf(task: Pick<Task, 'event'>): ChecklistEventKey {
  const ev = task.event as ChecklistEventKey | null | undefined
  return ev && ev in CHECKLIST_EVENTS ? ev : 'pernikahan'
}

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const PRIORITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 }

const rank = (t: Pick<Task, 'priority'>) => PRIORITY_RANK[t.priority] ?? 1

/** "13 Sep", ditambah tahun bila beda tahun dengan hari ini ("9 Jan 2027"). */
export function shortDate(value: string, today: Date): string {
  const d = parseDateOnly(value)
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
  return d.getFullYear() === today.getFullYear() ? base : `${base} ${d.getFullYear()}`
}

export type DueMeta = {
  /** 'Hari ini' | 'Besok' | 'Jum, 12 Des' | 'Terlewat · 13 Sep' */
  text: string
  late: boolean
  /** Bagian tanggal saja, mis. '13 Sep'. */
  date: string
}

/** Teks target selesai untuk baris tugas. Null bila tugas tanpa target. Tugas beres tidak pernah "Terlewat". */
export function dueMeta(task: Pick<Task, 'due_date' | 'status'>, today: Date = new Date()): DueMeta | null {
  if (!task.due_date) return null
  const due = parseDateOnly(task.due_date)
  const days = daysBetween(today, due)
  const date = shortDate(task.due_date, today)
  if (days < 0 && task.status !== 'done') return { text: `Terlewat · ${date}`, late: true, date }
  if (days === 0) return { text: 'Hari ini', late: false, date }
  if (days === 1) return { text: 'Besok', late: false, date }
  return { text: `${DAYS_SHORT[due.getDay()]}, ${date}`, late: false, date }
}

export type LaterGroup = { monthKey: string; label: string; tasks: Task[] }

export type ChecklistSections = {
  /** Target 0 sampai 7 hari lagi (terdekat dulu), lalu yang terlewat (paling sedikit terlewat dulu). Maksimal `limitNow`. */
  now: Task[]
  /** Sisa "Kerjakan dulu" di luar batas. */
  nowOverflow: Task[]
  /** Target 8 sampai 30 hari lagi. */
  month: Task[]
  /** Target lebih dari 30 hari lagi, per bulan. */
  later: LaterGroup[]
  noDate: Task[]
  done: Task[]
}

/** Bagian-bagian tampilan Prioritas. Tugas Berkas KUA dan yang diarsipkan tidak ikut. */
export function buildChecklistSections(tasks: Task[], today: Date = new Date(), { limitNow = 5 }: { limitNow?: number } = {}): ChecklistSections {
  const soon: { t: Task; days: number }[] = []
  const overdue: { t: Task; days: number }[] = []
  const month: { t: Task; days: number }[] = []
  const later: { t: Task; days: number }[] = []
  const noDate: Task[] = []
  const done: Task[] = []

  for (const t of tasks) {
    if (t.is_archived || eventOf(t) === 'legalitas') continue
    if (t.status === 'done') {
      done.push(t)
      continue
    }
    if (!t.due_date) {
      noDate.push(t)
      continue
    }
    const days = daysBetween(today, parseDateOnly(t.due_date))
    if (days < 0) overdue.push({ t, days })
    else if (days <= 7) soon.push({ t, days })
    else if (days <= 30) month.push({ t, days })
    else later.push({ t, days })
  }

  const ascending = (a: { t: Task; days: number }, b: { t: Task; days: number }) =>
    a.days - b.days || rank(a.t) - rank(b.t) || a.t.sort_order - b.t.sort_order
  // Terlewat: yang paling sedikit terlewat dulu (-1 sebelum -30).
  const leastLate = (a: { t: Task; days: number }, b: { t: Task; days: number }) =>
    b.days - a.days || rank(a.t) - rank(b.t) || a.t.sort_order - b.t.sort_order

  const nowAll = [...soon.sort(ascending), ...overdue.sort(leastLate)].map((x) => x.t)

  const laterGroups = new Map<string, LaterGroup>()
  for (const { t } of later.sort(ascending)) {
    const d = parseDateOnly(t.due_date!)
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const group = laterGroups.get(monthKey) ?? { monthKey, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, tasks: [] }
    group.tasks.push(t)
    laterGroups.set(monthKey, group)
  }

  return {
    now: nowAll.slice(0, limitNow),
    nowOverflow: nowAll.slice(limitNow),
    month: month.sort(ascending).map((x) => x.t),
    later: [...laterGroups.values()].sort((a, b) => a.monthKey.localeCompare(b.monthKey)),
    noDate: noDate.sort((a, b) => rank(a) - rank(b) || a.sort_order - b.sort_order),
    done: done.sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? '') || a.sort_order - b.sort_order),
  }
}

/** Tugas berikutnya setelah minggu ini (untuk kalimat "Minggu ini aman. Berikutnya: ..."). */
export function nextAfterThisWeek(sections: ChecklistSections): Task | undefined {
  return sections.month[0] ?? sections.later[0]?.tasks[0]
}

/** Kelompokkan per kategori, urutan sesuai templat (tugas tambahan "Tugas kami" di paling atas). */
export function groupByCategory(tasks: Task[]): [string, Task[]][] {
  const groups = new Map<string, Task[]>()
  for (const t of [...tasks].sort((a, b) => a.sort_order - b.sort_order)) {
    const key = t.category || 'Lainnya'
    groups.set(key, [...(groups.get(key) ?? []), t])
  }
  const custom = groups.get(CUSTOM_CATEGORY)
  if (custom) {
    groups.delete(CUSTOM_CATEGORY)
    return [[CUSTOM_CATEGORY, custom], ...groups.entries()]
  }
  return [...groups.entries()]
}
