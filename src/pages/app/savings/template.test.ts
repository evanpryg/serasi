import { describe, expect, it } from 'vitest'
import { summarizeSavings } from '@/lib/savings'
import { DEFAULT_MONTHLY_SHARE, buildSavingsPlan } from './template'

const today = new Date(2026, 11, 9)

describe('buildSavingsPlan', () => {
  it('membagi kebutuhan per bulan ke dua orang, dibulatkan ke 50 rb', () => {
    const summary = summarizeSavings([], { available_funds: 10_000_000, budget_target: 100_000_000, wedding_date: '2027-12-09' }, today)
    const plan = buildSavingsPlan(summary, 2, today)
    expect(plan.fromTarget).toBe(true)
    expect(plan.myShare % 50_000).toBe(0)
    expect(plan.myShare * 2).toBeGreaterThanOrEqual(summary.monthlyNeeded ?? 0)
    expect(plan.months).toHaveLength(6)
    expect(plan.months[0]?.label).toBe('Desember 2026')
    expect(plan.months[1]?.label).toBe('Januari 2027')
  })

  it('memakai saran bawaan bila target belum diisi', () => {
    const summary = summarizeSavings([], { available_funds: 0, budget_target: 0, wedding_date: null }, today)
    const plan = buildSavingsPlan(summary, 1, today)
    expect(plan.fromTarget).toBe(false)
    expect(plan.myShare).toBe(DEFAULT_MONTHLY_SHARE)
  })

  it('tidak menampilkan bulan melewati hari H', () => {
    const summary = summarizeSavings([], { available_funds: 0, budget_target: 30_000_000, wedding_date: '2027-02-20' }, today)
    const plan = buildSavingsPlan(summary, 2, today)
    expect(plan.months.length).toBe(summary.monthsLeft)
  })
})
