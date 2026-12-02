import { describe, expect, it } from 'vitest'
import { buildPriorities, dayMonth, nextOpenTask } from './priorities'
import { calculateFinance } from './finance'

const today = new Date(2026, 9, 13)
const summary = (overrides: Partial<Parameters<typeof calculateFinance>[0]> = {}) =>
  calculateFinance({
    wedding: { budget_target: 10_000_000, available_funds: 10_000_000 },
    categories: [{ id: 'c1', name: 'Venue', planned_amount: 10_000_000, is_archived: false, is_reserve: false }],
    expenses: [],
    vendors: [],
    payments: [],
    ...overrides,
  })

const BANNED = /kategori|\bpos\b|komitmen|alokasi|kewajiban|tenggat|—/i

describe('buildPriorities', () => {
  it('mendahulukan pembayaran terlewat, lalu tugas dekat target selesai', () => {
    const payments = [{ id: 'p1', wedding_vendor_id: 'v1', amount: 2_000_000, status: 'scheduled' as const, due_date: '2026-10-10' }]
    const items = buildPriorities({
      wedding: { wedding_date: '2027-05-01', guest_estimate: 200 },
      summary: summary({ payments }),
      tasks: [
        { id: 't1', title: 'Pilih venue', status: 'todo', due_date: '2026-10-16' },
        { id: 't2', title: 'Selesai', status: 'done', due_date: '2026-10-14' },
        { id: 't3', title: 'Jauh', status: 'todo', due_date: '2027-01-01' },
      ],
      payments,
      vendorNames: new Map([['v1', 'Gedung Serbaguna']]),
      today,
    })
    expect(items.map((i) => i.id)).toEqual(['payment-p1', 'task-t1'])
    expect(items[0]).toMatchObject({
      title: 'Bayar Rp 2 jt ke Gedung Serbaguna',
      detail: 'Terlewat 3 hari',
      tone: 'danger',
      late: true,
      to: '/app/vendors#vendor-v1',
    })
    expect(items[1]!.detail).toBe('3 hari lagi')
  })

  it('pembayaran mendatang: "Bayar sebelum <tgl>", tanpa vendor ke Anggaran', () => {
    const payments = [{ id: 'p2', wedding_vendor_id: null, amount: 500_000, status: 'scheduled' as const, due_date: '2026-11-05' }]
    const [item] = buildPriorities({
      wedding: { wedding_date: '2027-05-01', guest_estimate: 200 },
      summary: summary({ payments }),
      tasks: [],
      payments,
      vendorNames: new Map(),
      today,
    })
    expect(item).toMatchObject({ title: 'Bayar Rp 500 rb', detail: 'Bayar sebelum 5 Nov', to: '/app/budget' })
    expect(item!.late).toBeFalsy()
  })

  it('merangkum semua tugas terlewat jadi satu baris, mulai dari yang paling lama', () => {
    const items = buildPriorities({
      wedding: { wedding_date: '2027-05-01', guest_estimate: 200 },
      summary: summary(),
      tasks: [
        { id: 't1', title: 'Cari MUA', status: 'todo', due_date: '2026-10-01' },
        { id: 't2', title: 'Food tasting', status: 'todo', due_date: '2026-09-20' },
        { id: 't3', title: 'Survey gedung', status: 'in_progress', due_date: '2026-10-12' },
        { id: 't4', title: 'Sudah beres', status: 'done', due_date: '2026-09-01' },
      ],
      payments: [],
      vendorNames: new Map(),
      today,
    })
    expect(items).toHaveLength(1)
    expect(items[0]).toEqual({
      id: 'tasks-overdue',
      kind: 'task',
      title: '3 tugas terlewat',
      detail: 'Mulai dari: Food tasting',
      tone: 'danger',
      late: true,
      to: '/app/checklist',
    })
  })

  it('satu tugas terlewat memakai judul tugasnya', () => {
    const [item] = buildPriorities({
      wedding: { wedding_date: '2027-05-01', guest_estimate: 200 },
      summary: summary(),
      tasks: [{ id: 't1', title: 'Food tasting', status: 'todo', due_date: '2026-09-13' }],
      payments: [],
      vendorNames: new Map(),
      today,
    })
    expect(item).toMatchObject({ id: 'task-t1', title: 'Food tasting', detail: 'Terlewat · 13 Sep', late: true })
  })

  it('mengabaikan tugas Berkas KUA (legalitas)', () => {
    const items = buildPriorities({
      wedding: { wedding_date: '2027-05-01', guest_estimate: 200 },
      summary: summary(),
      tasks: [
        { id: 't1', title: 'Daftar ke KUA', status: 'todo', due_date: '2026-10-01', event: 'legalitas' },
        { id: 't2', title: 'Fitting baju', status: 'todo', due_date: '2026-10-14', event: 'pernikahan' },
      ],
      payments: [],
      vendorNames: new Map(),
      today,
    })
    expect(items.map((i) => i.id)).toEqual(['task-t2'])
  })

  it('menyarankan melengkapi profil untuk workspace baru', () => {
    const items = buildPriorities({
      wedding: { wedding_date: null, guest_estimate: null },
      summary: summary(),
      tasks: [],
      payments: [],
      vendorNames: new Map(),
      today,
    })
    expect(items.map((i) => i.id)).toEqual(['profile-date', 'profile-guests'])
  })

  it('memperingatkan kebutuhan yang lebih dari anggaran dan tabungan yang kurang', () => {
    const items = buildPriorities({
      wedding: { wedding_date: '2027-05-01', guest_estimate: 100 },
      summary: summary({ vendors: [{ id: 'v1', category_id: 'c1', status: 'dipilih', contract_amount: 12_000_000 }] }),
      tasks: [],
      payments: [],
      vendorNames: new Map(),
      today,
    })
    const over = items.find((i) => i.id === 'budget-c1')
    expect(over).toMatchObject({ title: 'Venue lebih Rp 2 jt', tone: 'danger', to: '/app/budget#pos-c1' })
    expect(over!.late).toBeFalsy()
    const shortfall = items.find((i) => i.id === 'funds-shortfall')
    expect(shortfall).toMatchObject({
      title: 'Tabungan kurang Rp 2 jt',
      detail: 'Tambah tabungan atau kurangi rencana belanja.',
      to: '/app/tabungan',
    })
  })

  it('selisih anggaran dan target tabungan memakai kosakata baru', () => {
    const items = buildPriorities({
      wedding: { wedding_date: '2027-05-01', guest_estimate: 100 },
      summary: summary({ wedding: { budget_target: 15_000_000, available_funds: 15_000_000 } }),
      tasks: [],
      payments: [],
      vendorNames: new Map(),
      today,
    })
    expect(items.find((i) => i.id === 'budget-gap')!.title).toBe('Masih ada Rp 5 jt dari target tabungan yang belum jadi kebutuhan')
  })

  it('tidak memakai kata terlarang di judul atau keterangan', () => {
    const payments = [{ id: 'p1', wedding_vendor_id: 'v1', amount: 2_000_000, status: 'scheduled' as const, due_date: '2026-10-20' }]
    const items = buildPriorities({
      wedding: { wedding_date: null, guest_estimate: null },
      summary: summary({
        wedding: { budget_target: 5_000_000, available_funds: 0 },
        vendors: [{ id: 'v1', category_id: 'c1', status: 'dipilih', contract_amount: 12_000_000 }],
        payments,
      }),
      tasks: [
        { id: 't1', title: 'A', status: 'todo', due_date: '2026-10-01' },
        { id: 't2', title: 'B', status: 'todo', due_date: '2026-10-02' },
        { id: 't3', title: 'C', status: 'todo', due_date: '2026-10-15' },
      ],
      payments,
      vendorNames: new Map([['v1', 'Gedung']]),
      today,
      limit: 20,
    })
    expect(items.length).toBeGreaterThan(5)
    for (const i of items) {
      expect(i.title).not.toMatch(BANNED)
      expect(i.detail).not.toMatch(BANNED)
    }
  })

  it('menghormati batas jumlah baris', () => {
    const items = buildPriorities({
      wedding: { wedding_date: null, guest_estimate: null },
      summary: summary({ vendors: [{ id: 'v1', category_id: 'c1', status: 'dipilih', contract_amount: 12_000_000 }] }),
      tasks: [],
      payments: [],
      vendorNames: new Map(),
      today,
      limit: 3,
    })
    expect(items).toHaveLength(3)
  })
})

describe('nextOpenTask & dayMonth', () => {
  it('memilih tugas belum beres terdekat yang belum terlewat, tanpa legalitas', () => {
    const next = nextOpenTask(
      [
        { id: 'a', title: 'Lewat', status: 'todo', due_date: '2026-10-01' },
        { id: 'b', title: 'KUA', status: 'todo', due_date: '2026-10-20', event: 'legalitas' },
        { id: 'c', title: 'Jauh', status: 'todo', due_date: '2026-12-01' },
        { id: 'd', title: 'Dekat', status: 'todo', due_date: '2026-11-02' },
        { id: 'e', title: 'Beres', status: 'done', due_date: '2026-10-14' },
      ],
      today,
    )
    expect(next?.id).toBe('d')
    expect(dayMonth('2026-12-05')).toBe('5 Des')
  })
})
