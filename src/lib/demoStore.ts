import type {
  BudgetCategory,
  BudgetEvent,
  DeepTalkAnswer,
  Expense,
  Guest,
  Invitation,
  InvitationWish,
  Payment,
  PersonalityResult,
  RundownItem,
  SavingsEntry,
  MemberSide,
  Task,
  Wedding,
  WeddingDocument,
  WeddingVendor,
} from './database.types'
import { DEMO_ACCOUNTS, demoDay, getCurrentDemoAccount, type DemoAccountId } from './demoData'
import { parseDateOnly } from './format'
import { otherSide } from './side'
import type { DashboardData } from '@/hooks/useDashboardData'
import type { Member } from '@/auth/WorkspaceProvider'

/** Id unik untuk baris demo (Date.now() saja bentrok bila beberapa baris dibuat di milidetik yang sama). */
function demoUid(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
  }
}

// Keys untuk localStorage. Versi (_v2) dinaikkan saat data seed berubah agar cache lama dimuat ulang:
// v2 (2026-12) = tanggal demo relatif terhadap hari ini + DP vendor tidak lagi dicatat ganda sebagai rincian.
const keyWedding = (id: DemoAccountId) => `serasi:demo_wedding_v2_${id}`
const keyMembers = (id: DemoAccountId) => `serasi:demo_members_${id}`
const keyBudget = (id: DemoAccountId) => `serasi:demo_budget_v2_${id}`
const keyVendors = (id: DemoAccountId) => `serasi:demo_vendors_v2_${id}`
const keyGuests = (id: DemoAccountId) => `serasi:demo_guests_${id}`
const keyRundown = (id: DemoAccountId) => `serasi:demo_rundown_v2_${id}`
const keyPersonality = (id: DemoAccountId) => `serasi:demo_personality_${id}`
const keyDeepTalk = (id: DemoAccountId) => `serasi:demo_deeptalk_${id}`
const keyTasks = (id: DemoAccountId) => getDemoTasksKey(id)
const keySavings = (id: DemoAccountId) => `serasi:demo_savings_v2_${id}`

/** Kunci checklist demo (dipakai juga oleh useChecklistData). */
export function getDemoTasksKey(demoId: string): string {
  return `serasi:checklist_v2_${demoId}`
}
const keyDocuments = (id: DemoAccountId) => `serasi:demo_documents_${id}`
const keyInvitation = (id: DemoAccountId) => `serasi:demo_invitation_${id}`

function getStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function setStored<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// 1. WEDDING PROFILE
// ---------------------------------------------------------------------------
export function getDemoWedding(demoId: DemoAccountId): Wedding {
  const initial = DEMO_ACCOUNTS[demoId]?.wedding
  return getStored<Wedding>(keyWedding(demoId), initial)
}

export function updateDemoWedding(demoId: DemoAccountId, updates: Partial<Wedding>): Wedding {
  const curr = getDemoWedding(demoId)
  const next: Wedding = { ...curr, ...updates, updated_at: new Date().toISOString() }
  setStored(keyWedding(demoId), next)
  return next
}

// ---------------------------------------------------------------------------
// 2. BUDGET (Categories, Expenses, Payments)
// ---------------------------------------------------------------------------
type BudgetStore = {
  events: BudgetEvent[]
  categories: BudgetCategory[]
  expenses: Expense[]
  payments: Payment[]
}

/** Sama dengan seed_budget_events di database (migration 000012). */
function seedDemoEvents(demoId: DemoAccountId): BudgetEvent[] {
  const weddingId = DEMO_ACCOUNTS[demoId]?.wedding.id ?? demoId
  const weddingDate = DEMO_ACCOUNTS[demoId]?.wedding.wedding_date ?? null
  const at = '2026-10-13T00:00:00Z'
  return (
    [
      ['lamaran', 'Lamaran', 'heart-handshake'],
      ['prewedding', 'Prewedding', 'camera'],
      ['wedding', 'Wedding', 'gem'],
      ['honeymoon', 'Honeymoon', 'plane'],
    ] as const
  ).map(([key, name, icon], i) => ({
    id: `ev_${demoId}_${key}`,
    wedding_id: weddingId,
    name,
    icon,
    event_date: key === 'wedding' ? weddingDate : null,
    sort_order: i + 1,
    template_key: key,
    created_at: at,
    updated_at: at,
  }))
}

export function getDemoBudget(demoId: DemoAccountId): BudgetStore {
  const account = DEMO_ACCOUNTS[demoId]
  const initial = {
    categories: account?.categories ?? [],
    expenses: account?.expenses ?? [],
    payments: account?.payments ?? [],
  }
  const stored = getStored<Partial<BudgetStore>>(keyBudget(demoId), initial)
  // Data demo lama (sebelum ada acara): buat acara bawaan, pos lama masuk "Wedding", seperti migration.
  if (stored.events) return stored as BudgetStore
  const events = seedDemoEvents(demoId)
  const weddingEvent = events.find((e) => e.template_key === 'wedding')!.id
  return {
    events,
    categories: (stored.categories ?? []).map((c) => ({ ...c, event_id: c.event_id ?? weddingEvent })),
    expenses: stored.expenses ?? [],
    payments: stored.payments ?? [],
  }
}

export function addDemoEvent(demoId: DemoAccountId, ev: Omit<BudgetEvent, 'id' | 'created_at' | 'updated_at'>): BudgetEvent {
  const current = getDemoBudget(demoId)
  const now = new Date().toISOString()
  const row: BudgetEvent = { ...ev, id: `ev_demo_${demoUid()}`, created_at: now, updated_at: now }
  saveDemoBudget(demoId, { ...current, events: [...current.events, row] })
  return row
}

export function updateDemoEvent(demoId: DemoAccountId, id: string, updates: Partial<BudgetEvent>): void {
  const current = getDemoBudget(demoId)
  const now = new Date().toISOString()
  saveDemoBudget(demoId, { ...current, events: current.events.map((e) => (e.id === id ? { ...e, ...updates, updated_at: now } : e)) })
}

/** Hapus acara; pos di dalamnya tetap ada tanpa acara (sama dengan ON DELETE SET NULL). */
export function deleteDemoEvent(demoId: DemoAccountId, id: string): void {
  const current = getDemoBudget(demoId)
  saveDemoBudget(demoId, {
    ...current,
    events: current.events.filter((e) => e.id !== id),
    categories: current.categories.map((c) => (c.event_id === id ? { ...c, event_id: null } : c)),
  })
}

export function saveDemoBudget(demoId: DemoAccountId, store: BudgetStore): void {
  setStored(keyBudget(demoId), store)
}

export function addDemoCategory(demoId: DemoAccountId, cat: Omit<BudgetCategory, 'id' | 'created_at' | 'updated_at'>): BudgetCategory {
  const current = getDemoBudget(demoId)
  const newCat: BudgetCategory = {
    ...cat,
    id: `cat_demo_${demoUid()}`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
  const next = { ...current, categories: [...current.categories, newCat] }
  saveDemoBudget(demoId, next)
  return newCat
}

export function addDemoExpense(demoId: DemoAccountId, exp: Omit<Expense, 'id' | 'created_at' | 'updated_at'>): Expense {
  const current = getDemoBudget(demoId)
  const newExp: Expense = {
    ...exp,
    id: `exp_demo_${demoUid()}`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
  const next = { ...current, expenses: [newExp, ...current.expenses] }
  saveDemoBudget(demoId, next)
  return newExp
}

export function deleteDemoExpense(demoId: DemoAccountId, expId: string): void {
  const current = getDemoBudget(demoId)
  const next = { ...current, expenses: current.expenses.filter((e) => e.id !== expId) }
  saveDemoBudget(demoId, next)
}

export function updateDemoExpense(demoId: DemoAccountId, expId: string, updates: Partial<Expense>): void {
  const current = getDemoBudget(demoId)
  const now = new Date().toISOString()
  const expenses = current.expenses.map((e) => (e.id === expId ? { ...e, ...updates, updated_at: now } : e))
  saveDemoBudget(demoId, { ...current, expenses })
}

export function updateDemoCategory(demoId: DemoAccountId, catId: string, updates: Partial<BudgetCategory>): void {
  const current = getDemoBudget(demoId)
  const now = new Date().toISOString()
  const categories = current.categories.map((c) => (c.id === catId ? { ...c, ...updates, updated_at: now } : c))
  saveDemoBudget(demoId, { ...current, categories })
}

/** Hapus pos beserta item di dalamnya (sama dengan RPC delete_budget_category). */
export function deleteDemoCategory(demoId: DemoAccountId, catId: string): void {
  const current = getDemoBudget(demoId)
  saveDemoBudget(demoId, {
    ...current,
    categories: current.categories.filter((c) => c.id !== catId),
    expenses: current.expenses.filter((e) => e.category_id !== catId),
  })
}

// Jadwal bayar vendor (tabel payments) disimpan di BudgetStore yang sama.
export function addDemoPayment(demoId: DemoAccountId, payment: Omit<Payment, 'id' | 'created_at' | 'updated_at'>): Payment {
  const current = getDemoBudget(demoId)
  const now = new Date().toISOString()
  const row: Payment = { ...payment, id: `pay_demo_${demoUid()}`, created_at: now, updated_at: now }
  saveDemoBudget(demoId, { ...current, payments: [...current.payments, row] })
  return row
}

export function updateDemoPayment(demoId: DemoAccountId, paymentId: string, updates: Partial<Payment>): void {
  const current = getDemoBudget(demoId)
  const now = new Date().toISOString()
  const payments = current.payments.map((p) => (p.id === paymentId ? { ...p, ...updates, updated_at: now } : p))
  saveDemoBudget(demoId, { ...current, payments })
}

export function deleteDemoPayment(demoId: DemoAccountId, paymentId: string): void {
  const current = getDemoBudget(demoId)
  saveDemoBudget(demoId, { ...current, payments: current.payments.filter((p) => p.id !== paymentId) })
}

// ---------------------------------------------------------------------------
// 3. VENDORS
// ---------------------------------------------------------------------------
export function getDemoVendors(demoId: DemoAccountId): WeddingVendor[] {
  const initial = DEMO_ACCOUNTS[demoId]?.vendors ?? []
  return getStored<WeddingVendor[]>(keyVendors(demoId), initial)
}

export function saveDemoVendors(demoId: DemoAccountId, list: WeddingVendor[]): void {
  setStored(keyVendors(demoId), list)
}

export function addDemoVendor(demoId: DemoAccountId, vendor: Omit<WeddingVendor, 'id' | 'created_at' | 'updated_at'>): WeddingVendor {
  const current = getDemoVendors(demoId)
  const newVendor: WeddingVendor = {
    ...vendor,
    id: `v_demo_${demoUid()}`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
  const next = [newVendor, ...current]
  saveDemoVendors(demoId, next)
  return newVendor
}

export function updateDemoVendorStatus(demoId: DemoAccountId, vendorId: string, status: WeddingVendor['status']): void {
  const current = getDemoVendors(demoId)
  const next = current.map((v) => (v.id === vendorId ? { ...v, status, updated_at: new Date().toISOString() } : v))
  saveDemoVendors(demoId, next)
}

export function updateDemoVendor(demoId: DemoAccountId, vendorId: string, updates: Partial<WeddingVendor>): void {
  const now = new Date().toISOString()
  saveDemoVendors(
    demoId,
    getDemoVendors(demoId).map((v) => (v.id === vendorId ? { ...v, ...updates, updated_at: now } : v)),
  )
}

/** Sama dengan FK payments_vendor_fk (on delete no action): vendor yang punya jadwal bayar tidak bisa dihapus. */
export function deleteDemoVendor(demoId: DemoAccountId, vendorId: string): void {
  if (getDemoBudget(demoId).payments.some((p) => p.wedding_vendor_id === vendorId)) {
    throw new Error('Vendor ini punya riwayat pembayaran, jadi tidak bisa dihapus.')
  }
  const current = getDemoVendors(demoId)
  const next = current.filter((v) => v.id !== vendorId)
  saveDemoVendors(demoId, next)
}

// ---------------------------------------------------------------------------
// 4. GUESTS
// ---------------------------------------------------------------------------
export function getDemoGuests(demoId: DemoAccountId): Guest[] {
  const initial = DEMO_ACCOUNTS[demoId]?.guests ?? []
  return getStored<Guest[]>(keyGuests(demoId), initial)
}

export function saveDemoGuests(demoId: DemoAccountId, list: Guest[]): void {
  setStored(keyGuests(demoId), list)
}

export function addDemoGuest(demoId: DemoAccountId, guest: Omit<Guest, 'id' | 'created_at' | 'updated_at'>): Guest {
  const current = getDemoGuests(demoId)
  const newGuest: Guest = {
    ...guest,
    id: `g_demo_${demoUid()}`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
  const next = [newGuest, ...current]
  saveDemoGuests(demoId, next)
  return newGuest
}

export function updateDemoGuest(demoId: DemoAccountId, guestId: string, updates: Partial<Guest>): void {
  const current = getDemoGuests(demoId)
  const next = current.map((g) => (g.id === guestId ? { ...g, ...updates, updated_at: new Date().toISOString() } : g))
  saveDemoGuests(demoId, next)
}

export function deleteDemoGuest(demoId: DemoAccountId, guestId: string): void {
  const current = getDemoGuests(demoId)
  const next = current.filter((g) => g.id !== guestId)
  saveDemoGuests(demoId, next)
}

// ---------------------------------------------------------------------------
// 5. RUNDOWN
// ---------------------------------------------------------------------------
export function getDemoRundown(demoId: DemoAccountId): RundownItem[] {
  const initial = DEMO_ACCOUNTS[demoId]?.rundown ?? []
  return getStored<RundownItem[]>(keyRundown(demoId), initial)
}

export function saveDemoRundown(demoId: DemoAccountId, list: RundownItem[]): void {
  setStored(keyRundown(demoId), list)
}

export function addDemoRundownItem(demoId: DemoAccountId, item: Omit<RundownItem, 'id' | 'created_at' | 'updated_at'>): RundownItem {
  const current = getDemoRundown(demoId)
  const newItem: RundownItem = {
    ...item,
    id: `rd_demo_${demoUid()}`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
  const next = [...current, newItem].sort((a, b) => a.sort_order - b.sort_order)
  saveDemoRundown(demoId, next)
  return newItem
}

export function updateDemoRundownItem(demoId: DemoAccountId, itemId: string, updates: Partial<RundownItem>): void {
  const now = new Date().toISOString()
  const next = getDemoRundown(demoId)
    .map((r) => (r.id === itemId ? { ...r, ...updates, updated_at: now } : r))
    .sort((a, b) => a.sort_order - b.sort_order)
  saveDemoRundown(demoId, next)
}

export function deleteDemoRundownItem(demoId: DemoAccountId, itemId: string): void {
  const current = getDemoRundown(demoId)
  const next = current.filter((r) => r.id !== itemId)
  saveDemoRundown(demoId, next)
}

// ---------------------------------------------------------------------------
// 6. PERSONALITY
// ---------------------------------------------------------------------------
type PersonalityStore = {
  results: PersonalityResult[]
  completedBy: string[]
}

export function getDemoPersonality(demoId: DemoAccountId): PersonalityStore {
  const initial = DEMO_ACCOUNTS[demoId]?.personalityData ?? { results: [], completedBy: [] }
  return getStored<PersonalityStore>(keyPersonality(demoId), initial)
}

export function saveDemoPersonalityResult(
  demoId: DemoAccountId,
  weddingId: string,
  userId: string,
  typeCode: PersonalityResult['type_code'],
  scores: PersonalityResult['scores'],
  answers: PersonalityResult['answers'],
): PersonalityResult {
  const current = getDemoPersonality(demoId)
  const existingIdx = current.results.findIndex((r) => r.user_id === userId)
  const newRow: PersonalityResult = {
    wedding_id: weddingId,
    user_id: userId,
    type_code: typeCode,
    scores,
    answers,
    completed_at: new Date().toISOString(),
  }

  const nextResults = [...current.results]
  if (existingIdx >= 0) {
    nextResults[existingIdx] = newRow
  } else {
    nextResults.push(newRow)
  }

  const nextCompletedBy = Array.from(new Set([...current.completedBy, userId]))
  setStored<PersonalityStore>(keyPersonality(demoId), {
    results: nextResults,
    completedBy: nextCompletedBy,
  })
  return newRow
}

// ---------------------------------------------------------------------------
// 7. DEEP TALK
// ---------------------------------------------------------------------------
type DeepTalkStore = {
  answers: DeepTalkAnswer[]
}

export function getDemoDeepTalk(demoId: DemoAccountId): { answers: DeepTalkAnswer[]; answered: Set<string> } {
  const initial = DEMO_ACCOUNTS[demoId]?.deepTalkData?.answers ?? []
  const store = getStored<DeepTalkStore>(keyDeepTalk(demoId), { answers: initial })
  const answeredSet = new Set<string>()
  for (const a of store.answers) {
    answeredSet.add(`${a.user_id}:${a.question_id}`)
  }
  return { answers: store.answers, answered: answeredSet }
}

export function saveDemoDeepTalkAnswer(
  demoId: DemoAccountId,
  weddingId: string,
  userId: string,
  questionId: string,
  answerText: string,
  alignment: DeepTalkAnswer['alignment'] = null,
): DeepTalkAnswer {
  const current = getDemoDeepTalk(demoId)
  const existingIdx = current.answers.findIndex((a) => a.user_id === userId && a.question_id === questionId)
  const newRow: DeepTalkAnswer = {
    wedding_id: weddingId,
    user_id: userId,
    question_id: questionId,
    answer: answerText,
    alignment: alignment ?? null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  const nextAnswers = [...current.answers]
  if (existingIdx >= 0) {
    nextAnswers[existingIdx] = newRow
  } else {
    nextAnswers.push(newRow)
  }

  setStored<DeepTalkStore>(keyDeepTalk(demoId), { answers: nextAnswers })
  return newRow
}

// ---------------------------------------------------------------------------
// 7b. TABUNGAN BERSAMA
// Seperti trigger database: setiap perubahan setoran ikut mengubah available_funds.
// ---------------------------------------------------------------------------
/** Contoh setoran rutin kedua anggota (sudah termasuk dalam available_funds data demo). */
function seedSavings(demoId: DemoAccountId): SavingsEntry[] {
  const account = DEMO_ACCOUNTS[demoId]
  if (!account) return []
  // Tanggal relatif terhadap hari ini (lihat demoDay) agar riwayat selalu terasa baru.
  const gaji = (offset: number) => `Gaji ${parseDateOnly(demoDay(offset)).toLocaleDateString('id-ID', { month: 'long' })}`
  const plan: [string, number, number, string | null][] =
    demoId === 'demo-gratis'
      ? [
          [account.me.userId, 3_000_000, -80, gaji(-80)],
          [account.partner.userId, 2_500_000, -78, gaji(-78)],
          [account.me.userId, 3_000_000, -49, gaji(-49)],
          [account.partner.userId, 2_500_000, -47, null],
          [account.partner.userId, 4_000_000, -33, 'Bonus proyek'],
          [account.me.userId, 3_000_000, -18, gaji(-18)],
          [account.partner.userId, 2_500_000, -16, gaji(-16)],
          [account.me.userId, 1_500_000, -10, 'Jual motor lama (cicilan 1)'],
          [account.partner.userId, 6_000_000, -5, 'Arisan keluarga'],
        ]
      : [
          [account.me.userId, 10_000_000, -104, 'Gaji + THR'],
          [account.partner.userId, 8_000_000, -103, gaji(-103)],
          [account.me.userId, 7_500_000, -73, null],
          [account.partner.userId, 7_500_000, -72, gaji(-72)],
          [account.me.userId, 7_000_000, -42, gaji(-42)],
          [account.partner.userId, 5_000_000, -11, gaji(-11)],
        ]
  const rows = plan.map(([user_id, amount, offset, note]) => [user_id, amount, demoDay(offset), note] as const)
  return rows.map(([user_id, amount, saved_on, note], i) => ({
    id: `sav_seed_${i}`,
    wedding_id: account.wedding.id,
    user_id,
    amount,
    saved_on,
    note,
    created_at: `${saved_on}T08:00:00Z`,
    updated_at: `${saved_on}T08:00:00Z`,
  }))
}

export function getDemoSavings(demoId: DemoAccountId): SavingsEntry[] {
  return getStored<SavingsEntry[]>(keySavings(demoId), seedSavings(demoId))
}

function adjustDemoFunds(demoId: DemoAccountId, delta: number): void {
  if (delta === 0) return
  const w = getDemoWedding(demoId)
  updateDemoWedding(demoId, { available_funds: Math.max(w.available_funds + delta, 0) })
}

export function addDemoSavings(demoId: DemoAccountId, entry: Pick<SavingsEntry, 'wedding_id' | 'user_id' | 'amount' | 'saved_on' | 'note'>): SavingsEntry {
  const now = new Date().toISOString()
  const row: SavingsEntry = { ...entry, id: `sav_demo_${demoUid()}`, created_at: now, updated_at: now }
  setStored(keySavings(demoId), [row, ...getDemoSavings(demoId)])
  adjustDemoFunds(demoId, row.amount)
  return row
}

export function updateDemoSavings(demoId: DemoAccountId, id: string, updates: Partial<Pick<SavingsEntry, 'amount' | 'saved_on' | 'note'>>): void {
  const list = getDemoSavings(demoId)
  const prev = list.find((e) => e.id === id)
  if (!prev) return
  setStored(
    keySavings(demoId),
    list.map((e) => (e.id === id ? { ...e, ...updates, updated_at: new Date().toISOString() } : e)),
  )
  if (updates.amount != null) adjustDemoFunds(demoId, updates.amount - prev.amount)
}

export function deleteDemoSavings(demoId: DemoAccountId, id: string): void {
  const list = getDemoSavings(demoId)
  const prev = list.find((e) => e.id === id)
  if (!prev) return
  setStored(keySavings(demoId), list.filter((e) => e.id !== id))
  adjustDemoFunds(demoId, -prev.amount)
}

// ---------------------------------------------------------------------------
// 8. DYNAMIC DASHBOARD DATA GENERATOR FOR DEMO ACCOUNTS
// ---------------------------------------------------------------------------
export function getDynamicDemoDashboardData(demoId: DemoAccountId): DashboardData {
  const budget = getDemoBudget(demoId)
  const vendors = getDemoVendors(demoId)
  const tasksRaw = getStored<Task[]>(keyTasks(demoId), DEMO_ACCOUNTS[demoId]?.tasks ?? [])

  return {
    categories: budget.categories.map((c) => ({
      id: c.id,
      name: c.name,
      planned_amount: c.planned_amount,
      is_archived: c.is_archived,
      is_reserve: c.is_reserve,
    })),
    expenses: budget.expenses.map((e) => ({
      category_id: e.category_id,
      amount: e.amount,
      actual_amount: e.actual_amount ?? null,
      status: e.status,
    })),
    vendors: vendors.map((v) => ({
      id: v.id,
      category_id: v.category_id,
      status: v.status,
      contract_amount: v.contract_amount,
      custom_name: v.custom_name,
    })),
    payments: budget.payments.map((p) => ({
      id: p.id,
      wedding_vendor_id: p.wedding_vendor_id,
      amount: p.amount,
      status: p.status,
      due_date: p.due_date,
    })),
    tasks: tasksRaw.map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      due_date: t.due_date,
      priority: t.priority,
      is_archived: t.is_archived,
      event: t.event,
      completed_at: t.completed_at,
    })),
  }
}

// ---------------------------------------------------------------------------
// 9. DEMO MEMBERS & AVATARS
// ---------------------------------------------------------------------------
export function getDemoMembers(demoId: DemoAccountId): Member[] {
  const account = DEMO_ACCOUNTS[demoId]
  const initial: Member[] = account ? [account.me, account.partner] : []
  // isMe mengikuti sudut pandang demo yang aktif (CPP/CPW); data lama tanpa side diisi dari role.
  const meId = getCurrentDemoAccount()?.user.id ?? account?.me.userId
  return getStored<Member[]>(keyMembers(demoId), initial).map((m) => ({
    ...m,
    side: m.side ?? (m.role === 'owner' ? 'cpp' : 'cpw'),
    isMe: m.userId === meId,
  }))
}

/** Tukar peran CPP/CPW di akun demo (meniru RPC set_my_side). */
export function setDemoMySide(demoId: DemoAccountId, side: MemberSide): Member[] {
  const next = getDemoMembers(demoId).map((m) => ({ ...m, side: m.isMe ? side : otherSide(side) }))
  saveDemoMembers(demoId, next)
  return next
}

export function saveDemoMembers(demoId: DemoAccountId, members: Member[]): void {
  setStored(keyMembers(demoId), members)
}

export function updateDemoMemberAvatar(demoId: DemoAccountId, userId: string, avatarUrl: string | null): Member[] {
  const members = getDemoMembers(demoId)
  const next = members.map((m) => (m.userId === userId ? { ...m, avatarUrl } : m))
  saveDemoMembers(demoId, next)
  return next
}

export function updateDemoMemberName(demoId: DemoAccountId, userId: string, name: string): Member[] {
  const members = getDemoMembers(demoId)
  const next = members.map((m) => (m.userId === userId ? { ...m, name } : m))
  saveDemoMembers(demoId, next)
  return next
}

// ---------------------------------------------------------------------------
// BERKAS KUA
// ---------------------------------------------------------------------------
export function getDemoDocuments(demoId: DemoAccountId): WeddingDocument[] {
  return getStored<WeddingDocument[]>(keyDocuments(demoId), [])
}

export function saveDemoDocuments(demoId: DemoAccountId, list: WeddingDocument[]): void {
  setStored(keyDocuments(demoId), list)
}

// ---------------------------------------------------------------------------
// UNDANGAN DIGITAL
// ---------------------------------------------------------------------------
export function getDemoInvitation(demoId: DemoAccountId): Invitation | null {
  return getStored<Invitation | null>(keyInvitation(demoId), null)
}

export function saveDemoInvitation(demoId: DemoAccountId, data: Omit<Invitation, 'id' | 'created_at' | 'updated_at'>): Invitation {
  const now = new Date().toISOString()
  const curr = getDemoInvitation(demoId)
  const next: Invitation = {
    id: curr?.id ?? `inv_${demoId}`,
    created_at: curr?.created_at ?? now,
    ...data,
    updated_at: now,
  }
  setStored(keyInvitation(demoId), next)
  return next
}

/** Halaman publik /u/:slug saat akun demo aktif: cari undangan demo dengan slug sama di browser ini. */
export function findDemoInvitationBySlug(slug: string): Invitation | null {
  for (const id of Object.keys(DEMO_ACCOUNTS) as DemoAccountId[]) {
    const inv = getDemoInvitation(id)
    if (inv && inv.slug === slug) return inv
  }
  return null
}

// ---------------------------------------------------------------------------
// UCAPAN & DOA UNDANGAN
// Kunci per undangan (bukan per akun) karena ditulis "tamu" dari halaman publik.
// ---------------------------------------------------------------------------
const keyWishes = (invitationId: string) => `serasi:demo_wishes_${invitationId}`

export function getDemoWishes(invitationId: string): InvitationWish[] {
  return getStored<InvitationWish[]>(keyWishes(invitationId), [])
}

export function addDemoWish(invitationId: string, data: Pick<InvitationWish, 'name' | 'attendance' | 'message'>): InvitationWish {
  const wish: InvitationWish = {
    id: crypto.randomUUID(),
    invitation_id: invitationId,
    created_at: new Date().toISOString(),
    ...data,
  }
  const list = [wish, ...getDemoWishes(invitationId)].slice(0, 100)
  setStored(keyWishes(invitationId), list)
  return wish
}

export function deleteDemoWish(invitationId: string, wishId: string) {
  setStored(
    keyWishes(invitationId),
    getDemoWishes(invitationId).filter((w) => w.id !== wishId),
  )
}
