import { toDateOnly } from './format'

export type WeekDay = {
  key: string
  /** Min, Sen, ... */
  label: string
  date: number
  isToday: boolean
  /** Ada tugas yang dicentang beres pada hari ini. */
  done: boolean
  /** Ada tugas terbuka yang jatuh pada hari ini. */
  due: boolean
}

type WeekTask = { status: string; due_date: string | null; completed_at?: string | null }

const LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

/** Strip minggu berjalan (Minggu sampai Sabtu) dari tugas yang beres dan yang jatuh tempo. */
export function weekStrip(tasks: WeekTask[], today: Date = new Date()): { days: WeekDay[]; doneCount: number } {
  const doneOn = new Map<string, number>()
  const dueOn = new Set<string>()
  for (const t of tasks) {
    if (t.status === 'done') {
      if (!t.completed_at) continue
      const key = toDateOnly(new Date(t.completed_at))
      doneOn.set(key, (doneOn.get(key) ?? 0) + 1)
    } else if (t.due_date) dueOn.add(t.due_date.slice(0, 10))
  }
  const todayKey = toDateOnly(today)
  let doneCount = 0
  const days = LABELS.map((label, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() + i)
    const key = toDateOnly(d)
    doneCount += doneOn.get(key) ?? 0
    return { key, label, date: d.getDate(), isToday: key === todayKey, done: doneOn.has(key), due: dueOn.has(key) }
  })
  return { days, doneCount }
}
