import { describe, expect, it } from 'vitest'
import type { Task } from './database.types'
import { buildChecklistSections, dueMeta, eventOf, groupByCategory, nextAfterThisWeek } from './checklistView'

// Kamis, 3 Desember 2026
const today = new Date(2026, 11, 3)

let seq = 0
function task(overrides: Partial<Task> = {}): Task {
  seq += 1
  return {
    id: `t${seq}`,
    wedding_id: 'w1',
    title: `Tugas ${seq}`,
    category: 'Umum',
    event: 'pernikahan',
    due_date: null,
    status: 'todo',
    priority: 'medium',
    assignee: null,
    notes: null,
    is_archived: false,
    sort_order: seq,
    template_key: null,
    completed_at: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('buildChecklistSections', () => {
  it('mengurutkan "Kerjakan dulu": 0 sampai 7 hari terdekat dulu, lalu yang terlewat paling sedikit dulu', () => {
    const tasks = [
      task({ id: 'late10', due_date: '2026-11-23' }),
      task({ id: 'in5', due_date: '2026-12-08' }),
      task({ id: 'late1', due_date: '2026-12-02' }),
      task({ id: 'today', due_date: '2026-12-03' }),
      task({ id: 'in7', due_date: '2026-12-10' }),
    ]
    const s = buildChecklistSections(tasks, today)
    expect(s.now.map((t) => t.id)).toEqual(['today', 'in5', 'in7', 'late1', 'late10'])
    expect(s.nowOverflow).toEqual([])
  })

  it('memakai prioritas untuk tanggal yang sama (high > medium > low)', () => {
    const tasks = [
      task({ id: 'low', due_date: '2026-12-05', priority: 'low' }),
      task({ id: 'high', due_date: '2026-12-05', priority: 'high' }),
      task({ id: 'med', due_date: '2026-12-05', priority: 'medium' }),
      task({ id: 'lateLow', due_date: '2026-12-01', priority: 'low' }),
      task({ id: 'lateHigh', due_date: '2026-12-01', priority: 'high' }),
    ]
    const s = buildChecklistSections(tasks, today)
    expect(s.now.map((t) => t.id)).toEqual(['high', 'med', 'low', 'lateHigh', 'lateLow'])
  })

  it('membatasi "Kerjakan dulu" dan memindahkan sisanya ke nowOverflow', () => {
    const tasks = Array.from({ length: 8 }, (_, i) => task({ id: `n${i}`, due_date: `2026-12-${String(3 + i).padStart(2, '0')}` }))
    const s = buildChecklistSections(tasks, today, { limitNow: 5 })
    expect(s.now).toHaveLength(5)
    expect(s.nowOverflow).toHaveLength(3)
    expect([...s.now, ...s.nowOverflow].map((t) => t.id)).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7'])
  })

  it('tidak memasukkan tugas Berkas KUA, tugas arsip, dan memisahkan yang beres', () => {
    const tasks = [
      task({ id: 'legal', event: 'legalitas', due_date: '2026-12-04' }),
      task({ id: 'arsip', is_archived: true, due_date: '2026-12-04' }),
      task({ id: 'beres', status: 'done', due_date: '2026-12-04', completed_at: '2026-12-01T10:00:00Z' }),
      task({ id: 'beresBaru', status: 'done', completed_at: '2026-12-02T10:00:00Z' }),
      task({ id: 'aktif', due_date: '2026-12-04' }),
    ]
    const s = buildChecklistSections(tasks, today)
    expect(s.now.map((t) => t.id)).toEqual(['aktif'])
    expect(s.done.map((t) => t.id)).toEqual(['beresBaru', 'beres'])
    const all = [...s.now, ...s.nowOverflow, ...s.month, ...s.later.flatMap((g) => g.tasks), ...s.noDate, ...s.done]
    expect(all.some((t) => t.id === 'legal' || t.id === 'arsip')).toBe(false)
  })

  it('membagi "Bulan ini" (8 sampai 30 hari), "Nanti" per bulan, dan "Tanpa target"', () => {
    const tasks = [
      task({ id: 'd8', due_date: '2026-12-11' }),
      task({ id: 'd30', due_date: '2027-01-02' }),
      task({ id: 'd31', due_date: '2027-01-03' }),
      task({ id: 'feb', due_date: '2027-02-14' }),
      task({ id: 'jan', due_date: '2027-01-20' }),
      task({ id: 'kosong' }),
    ]
    const s = buildChecklistSections(tasks, today)
    expect(s.month.map((t) => t.id)).toEqual(['d8', 'd30'])
    expect(s.later.map((g) => [g.monthKey, g.label, g.tasks.map((t) => t.id)])).toEqual([
      ['2027-01', 'Januari 2027', ['d31', 'jan']],
      ['2027-02', 'Februari 2027', ['feb']],
    ])
    expect(s.noDate.map((t) => t.id)).toEqual(['kosong'])
    expect(nextAfterThisWeek(s)?.id).toBe('d8')
  })
})

describe('dueMeta', () => {
  it('menulis Hari ini, Besok, hari + tanggal, dan Terlewat', () => {
    expect(dueMeta(task({ due_date: '2026-12-03' }), today)).toMatchObject({ text: 'Hari ini', late: false })
    expect(dueMeta(task({ due_date: '2026-12-04' }), today)).toMatchObject({ text: 'Besok', late: false })
    expect(dueMeta(task({ due_date: '2026-12-11' }), today)).toMatchObject({ text: 'Jum, 11 Des', late: false })
    expect(dueMeta(task({ due_date: '2026-09-13' }), today)).toMatchObject({ text: 'Terlewat · 13 Sep', late: true, date: '13 Sep' })
  })

  it('menambah tahun bila beda tahun, dan tidak pernah "Terlewat" untuk tugas beres atau tanpa target', () => {
    expect(dueMeta(task({ due_date: '2027-01-09' }), today)?.text).toBe('Sab, 9 Jan 2027')
    expect(dueMeta(task({ due_date: '2026-09-13', status: 'done' }), today)).toMatchObject({ late: false })
    expect(dueMeta(task({ due_date: null }), today)).toBeNull()
  })

  it('tidak memakai em dash atau kata tenggat', () => {
    const texts = ['2026-12-03', '2026-12-04', '2026-12-11', '2026-09-13'].map((d) => dueMeta(task({ due_date: d }), today)!.text)
    for (const t of texts) {
      expect(t).not.toContain(String.fromCharCode(0x2014))
      expect(t.toLowerCase()).not.toContain('tenggat')
    }
  })
})

describe('eventOf dan groupByCategory', () => {
  it('menganggap acara kosong atau tidak dikenal sebagai Pernikahan', () => {
    expect(eventOf({ event: null })).toBe('pernikahan')
    expect(eventOf({ event: 'entah' })).toBe('pernikahan')
    expect(eventOf({ event: 'adat' })).toBe('adat')
  })

  it('menaruh "Tugas kami" paling atas', () => {
    const groups = groupByCategory([task({ category: 'Venue' }), task({ category: 'Tugas kami' }), task({ category: 'Venue' })])
    expect(groups.map(([name, items]) => [name, items.length])).toEqual([
      ['Tugas kami', 1],
      ['Venue', 2],
    ])
  })
})
