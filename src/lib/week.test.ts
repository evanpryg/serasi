import { describe, expect, it } from 'vitest'
import { weekStrip } from './week'

// Selasa, 22 Des 2026; minggunya 20 (Min) sampai 26 (Sab).
const today = new Date(2026, 11, 22, 9)
const at = (day: number, hour = 10) => new Date(2026, 11, day, hour).toISOString()

describe('weekStrip', () => {
  it('memuat Minggu sampai Sabtu dan menandai hari ini', () => {
    const { days } = weekStrip([], today)
    expect(days.map((d) => d.date)).toEqual([20, 21, 22, 23, 24, 25, 26])
    expect(days.filter((d) => d.isToday).map((d) => d.label)).toEqual(['Sel'])
  })

  it('menghitung hanya tugas yang beres minggu ini, menurut jam setempat', () => {
    const { days, doneCount } = weekStrip(
      [
        { status: 'done', due_date: null, completed_at: at(21, 0) },
        { status: 'done', due_date: null, completed_at: at(21, 23) },
        { status: 'done', due_date: null, completed_at: at(19) },
        { status: 'done', due_date: '2026-12-22', completed_at: null },
      ],
      today,
    )
    expect(doneCount).toBe(2)
    expect(days.filter((d) => d.done).map((d) => d.date)).toEqual([21])
    expect(days.some((d) => d.due)).toBe(false)
  })

  it('menandai hari dengan tugas terbuka, juga saat minggu melewati pergantian tahun', () => {
    const { days } = weekStrip([{ status: 'todo', due_date: '2027-01-01' }], new Date(2026, 11, 30))
    expect(days.map((d) => d.date)).toEqual([27, 28, 29, 30, 31, 1, 2])
    expect(days.filter((d) => d.due).map((d) => d.date)).toEqual([1])
  })
})
