import { describe, expect, it } from 'vitest'
import { calculateFinance, type FinanceInput } from './finance'
import {
  ENOUGH_SENTENCE,
  FIN,
  PAYMENT_TYPE_LABEL,
  VENDOR_STAGE_LABEL,
  lateText,
  leftText,
  moneyLines,
  paymentTitle,
  shortfallSentence,
} from './financeLabels'

const input = (overrides: Partial<FinanceInput> = {}): FinanceInput => ({
  wedding: { budget_target: 85_000_000, available_funds: 20_000_000 },
  categories: [
    { id: 'venue', name: 'Venue', planned_amount: 40_000_000, is_archived: false, is_reserve: false },
    { id: 'foto', name: 'Foto', planned_amount: 10_000_000, is_archived: false, is_reserve: false },
  ],
  expenses: [{ category_id: 'foto', amount: 2_000_000, status: 'paid' }],
  vendors: [
    { id: 'v1', category_id: 'venue', status: 'dipilih', contract_amount: 45_000_000 },
    { id: 'wo', category_id: null, status: 'dipilih', contract_amount: 5_000_000 },
  ],
  payments: [{ id: 'p1', wedding_vendor_id: 'v1', amount: 15_000_000, status: 'paid', due_date: null }],
  ...overrides,
})

const nb = (s: string) => s.replace(/ /g, ' ')

describe('moneyLines', () => {
  it('memetakan ringkasan ke satu kata per konsep', () => {
    const s = calculateFinance(input())
    const m = moneyLines(s)
    expect(m.anggaran).toBe(50_000_000)
    expect(m.sudahDibayar).toBe(17_000_000)
    // sisa kontrak venue 30 jt + WO 5 jt
    expect(m.belumDibayar).toBe(35_000_000)
    expect(m.sisa).toBe(50_000_000 - 17_000_000 - 35_000_000)
    expect(m.over).toBe(true)
    expect(m.diLuarKebutuhan).toBe(5_000_000)
    expect(m.sisaTabungan).toBe(3_000_000)
    expect(m.tabunganKurang).toBe(32_000_000)
  })

  it('tabunganKurang null bila tabungan cukup', () => {
    const m = moneyLines(calculateFinance(input({ wedding: { budget_target: 0, available_funds: 100_000_000 } })))
    expect(m.tabunganKurang).toBeNull()
    expect(m.over).toBe(true)
  })

  it('sisa tidak negatif saat semua masih di dalam anggaran', () => {
    const m = moneyLines(calculateFinance(input({ vendors: [], payments: [] })))
    expect(m.sisa).toBe(48_000_000)
    expect(m.over).toBe(false)
    expect(m.diLuarKebutuhan).toBe(0)
  })
})

describe('kalimat dan label', () => {
  it('kalimat kekurangan memakai rupiah lengkap', () => {
    expect(nb(shortfallSentence(36_050_000))).toBe('Tabungan kurang Rp 36.050.000 untuk melunasi semuanya.')
    expect(ENOUGH_SENTENCE).toBe('Tabungan cukup untuk melunasi semuanya.')
  })

  it('leftText memakai format singkat', () => {
    expect(leftText(6_500_000)).toBe('sisa Rp 6,5 jt')
    expect(leftText(-15_000_000)).toBe('lebih Rp 15 jt')
    expect(leftText(0)).toBe('sisa Rp 0')
  })

  it('label jenis pembayaran dan tahap vendor', () => {
    expect(PAYMENT_TYPE_LABEL).toEqual({ dp: 'DP', termin: 'Cicilan', pelunasan: 'Pelunasan', lainnya: 'Lainnya' })
    expect(VENDOR_STAGE_LABEL).toEqual({ kandidat: 'Dilirik', dihubungi: 'Dihubungi', dipertimbangkan: 'Nego', dipilih: 'Deal', dibatalkan: 'Batal' })
    expect(FIN.sisaAnggaran).toBe('Sisa anggaran')
    expect(FIN.diLuarKebutuhan).toBe('Tagihan di luar kebutuhan')
  })

  it('lateText', () => {
    expect(lateText(-18)).toBe('terlewat 18 hari')
    expect(lateText(0)).toBe('hari ini')
    expect(lateText(1)).toBe('besok')
    expect(lateText(12)).toBe('12 hari lagi')
  })

  it('paymentTitle', () => {
    expect(paymentTitle({ payment_type: 'pelunasan' }, 'Puri Suryalaya')).toBe('Pelunasan · Puri Suryalaya')
    expect(paymentTitle({ payment_type: 'termin' }, '  ')).toBe('Cicilan')
    expect(paymentTitle({ payment_type: 'dp' })).toBe('DP')
  })

  it('tidak ada tanda pisah panjang di label', () => {
    const all = [...Object.values(FIN), ...Object.values(PAYMENT_TYPE_LABEL), ...Object.values(VENDOR_STAGE_LABEL), ENOUGH_SENTENCE]
    for (const label of all) expect(label).not.toContain('—')
  })
})
