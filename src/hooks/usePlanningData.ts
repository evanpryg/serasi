import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { db } from '@/lib/supabase'
import { getCurrentDemoAccount } from '@/lib/demoData'
import { toDateOnly } from '@/lib/format'
import { FREE_GUEST_LIMIT } from '@/lib/plans'
import { normalizeGuest } from '@/lib/guests'
import {
  addDemoCategory,
  addDemoEvent,
  deleteDemoEvent,
  updateDemoEvent,
  addDemoExpense,
  addDemoGuest,
  addDemoPayment,
  addDemoRundownItem,
  addDemoVendor,
  deleteDemoCategory,
  deleteDemoExpense,
  deleteDemoGuest,
  deleteDemoPayment,
  deleteDemoRundownItem,
  deleteDemoVendor,
  getDemoBudget,
  getDemoGuests,
  getDemoRundown,
  getDemoTasksKey,
  getDemoVendors,
  saveDemoGuests,
  updateDemoCategory,
  updateDemoExpense,
  updateDemoPayment,
  updateDemoRundownItem,
  updateDemoVendor,
  updateDemoVendorStatus,
} from '@/lib/demoStore'
import type {
  BudgetCategory,
  BudgetEvent,
  Expense,
  Guest,
  Payment,
  RundownItem,
  Task,
  WeddingVendor,
} from '@/lib/database.types'

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }

/** Batas undangan paket Gratis tercapai (dijaga trigger database `guests_free_limit`). */
export class GuestLimitError extends Error {
  constructor() {
    super(`Paket Gratis maksimal ${FREE_GUEST_LIMIT} undangan. Upgrade ke Premium untuk menambah tamu tanpa batas.`)
    this.name = 'GuestLimitError'
  }
}

// ---------------------------------------------------------------------------
// 1. BUDGET HOOK
// ---------------------------------------------------------------------------
export type BudgetData = {
  /** Acara (Lamaran, Prewedding, ...). Kosong bila migration 000012 belum dijalankan. */
  events: BudgetEvent[]
  /** false = tabel budget_events belum ada di database. */
  eventsReady: boolean
  categories: BudgetCategory[]
  expenses: Expense[]
  payments: Payment[]
  /** Dibutuhkan calculateFinance agar kontrak vendor & jadwal bayar tidak dihitung ganda. */
  vendors: WeddingVendor[]
}

export type ExpenseInput = {
  title: string
  amount: number
  /** Nominal yang benar-benar dibayar (null = sama dengan harga). */
  actual_amount?: number | null
  status?: Expense['status']
  expense_date?: string | null
  link_url?: string | null
  notes?: string | null
  /** Foto item (lihat lib/itemPhoto). */
  proof_path?: string | null
}

export type CategoryInput = { name: string; planned_amount: number; notes?: string | null; is_reserve?: boolean; event_id?: string | null }

export type EventInput = { name: string; icon: string; event_date?: string | null }

const todayStr = () => toDateOnly(new Date())

/** Jadwal bayar vendor (tabel `payments`). Lunas wajib bertanggal (constraint payments_paid_has_date). */
export type PaymentInput = {
  wedding_vendor_id: string | null
  payment_type: 'dp' | 'termin' | 'pelunasan' | 'lainnya'
  amount: number
  status: 'scheduled' | 'paid'
  due_date?: string | null
  payment_date?: string | null
  notes?: string | null
}

/**
 * Mutasi jadwal bayar yang dipakai bersama oleh useBudgetData dan useVendorsData.
 * Pola sama dengan mutasi lain: ubah state lokal dulu (terasa instan), lalu simpan; gagal = muat ulang + lempar error.
 */
function usePaymentMutations<D extends { payments: Payment[] }>(
  weddingId: string,
  state: Load<D>,
  setState: Dispatch<SetStateAction<Load<D>>>,
  load: () => Promise<void>,
) {
  const stateRef = useRef(state)
  stateRef.current = state

  const patchPayments = useCallback(
    (fn: (list: Payment[]) => Payment[]) => {
      setState((s) => (s.status === 'ready' ? { status: 'ready', data: { ...s.data, payments: fn(s.data.payments) } } : s))
    },
    [setState],
  )

  const createPayment = useCallback(
    async (input: PaymentInput) => {
      const row = {
        wedding_id: weddingId,
        wedding_vendor_id: input.wedding_vendor_id,
        payment_type: input.payment_type,
        amount: input.amount,
        status: input.status,
        due_date: input.due_date ?? null,
        payment_date: input.status === 'paid' ? (input.payment_date ?? todayStr()) : (input.payment_date ?? null),
        notes: input.notes ?? null,
      }
      const demo = getCurrentDemoAccount()
      if (demo) {
        addDemoPayment(demo.id, { ...row, fund_source: null, proof_path: null })
        void load()
        return
      }
      const { error } = await db().from('payments').insert(row)
      void load()
      if (error) throw error
    },
    [weddingId, load],
  )

  const updatePayment = useCallback(
    async (id: string, input: Partial<PaymentInput>) => {
      const patch: Partial<Payment> = { ...input }
      if (input.status === 'paid' && !input.payment_date) {
        const s = stateRef.current
        const current = s.status === 'ready' ? s.data.payments.find((p) => p.id === id) : undefined
        patch.payment_date = current?.payment_date ?? todayStr()
      }
      patchPayments((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)))
      const demo = getCurrentDemoAccount()
      if (demo) {
        updateDemoPayment(demo.id, id, patch)
        return
      }
      const { error } = await db().from('payments').update(patch).eq('id', id)
      if (error) {
        void load()
        throw error
      }
    },
    [patchPayments, load],
  )

  const deletePayment = useCallback(
    async (id: string) => {
      patchPayments((list) => list.filter((p) => p.id !== id))
      const demo = getCurrentDemoAccount()
      if (demo) {
        deleteDemoPayment(demo.id, id)
        return
      }
      const { error } = await db().from('payments').delete().eq('id', id)
      if (error) {
        void load()
        throw error
      }
    },
    [patchPayments, load],
  )

  /** Tandai lunas: tanggal bayar default hari ini, nominal boleh disesuaikan. */
  const markPaymentPaid = useCallback(
    (id: string, opts: { amount?: number; payment_date?: string } = {}) =>
      updatePayment(id, {
        status: 'paid',
        payment_date: opts.payment_date ?? todayStr(),
        ...(opts.amount != null && { amount: opts.amount }),
      }),
    [updatePayment],
  )

  return { createPayment, updatePayment, deletePayment, markPaymentPaid }
}

export function useBudgetData(weddingId: string) {
  const [state, setState] = useState<Load<BudgetData>>({ status: 'loading' })

  const load = useCallback(async () => {
    const demo = getCurrentDemoAccount()
    if (demo) {
      const { events, categories, expenses, payments } = getDemoBudget(demo.id)
      setState({ status: 'ready', data: { events, eventsReady: true, categories, expenses, payments, vendors: getDemoVendors(demo.id) } })
      return
    }

    const client = db()
    const [evs, cats, exps, pays, vends] = await Promise.all([
      client.from('budget_events').select('*').eq('wedding_id', weddingId).order('sort_order'),
      client.from('budget_categories').select('*').eq('wedding_id', weddingId).order('sort_order'),
      client.from('expenses').select('*').eq('wedding_id', weddingId).order('expense_date', { ascending: false }),
      client.from('payments').select('*').eq('wedding_id', weddingId).order('due_date', { ascending: true }),
      client.from('wedding_vendors').select('*').eq('wedding_id', weddingId),
    ])

    // Acara opsional: tanpa migration 000012 halaman tetap jalan, pos tampil tanpa pengelompokan.
    if (cats.error || exps.error || pays.error || vends.error) {
      setState({ status: 'error' })
      return
    }

    setState({
      status: 'ready',
      data: {
        events: evs.error ? [] : (evs.data ?? []),
        eventsReady: !evs.error,
        categories: cats.data ?? [],
        expenses: exps.data ?? [],
        payments: pays.data ?? [],
        vendors: vends.data ?? [],
      },
    })
  }, [weddingId])

  useEffect(() => {
    void load()
  }, [load])

  /** Perbarui state lokal dulu agar terasa instan; data server dimuat ulang setelahnya. */
  const patchLocal = useCallback((fn: (d: BudgetData) => BudgetData) => {
    setState((s) => (s.status === 'ready' ? { status: 'ready', data: fn(s.data) } : s))
  }, [])

  const createExpense = useCallback(
    async (input: ExpenseInput & { category_id: string }) => {
      const row = {
        wedding_id: weddingId,
        category_id: input.category_id,
        title: input.title,
        amount: input.amount,
        // Hanya dikirim bila ada, agar tetap bisa menyimpan sebelum migration 000012 dijalankan.
        ...(input.actual_amount != null && { actual_amount: input.actual_amount }),
        status: input.status ?? 'planned',
        expense_date: input.status === 'paid' ? (input.expense_date ?? todayStr()) : (input.expense_date ?? null),
        link_url: input.link_url ?? null,
        notes: input.notes ?? null,
        proof_path: input.proof_path ?? null,
        fund_source: null,
      }
      const demo = getCurrentDemoAccount()
      if (demo) {
        addDemoExpense(demo.id, { ...row, vendor_id: null })
        void load()
        return
      }
      const { error } = await db().from('expenses').insert(row)
      void load()
      if (error) throw error
    },
    [weddingId, load],
  )

  const paymentMutations = usePaymentMutations(weddingId, state, setState, load)

  const updateExpense = useCallback(
    async (id: string, input: Partial<ExpenseInput>) => {
      const patch: Partial<Expense> = { ...input }
      // Item lunas wajib bertanggal (constraint expenses_paid_has_date).
      if (input.status === 'paid' && !input.expense_date) {
        const current = state.status === 'ready' ? state.data.expenses.find((e) => e.id === id) : undefined
        patch.expense_date = current?.expense_date ?? todayStr()
      }
      patchLocal((d) => ({ ...d, expenses: d.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)) }))
      const demo = getCurrentDemoAccount()
      if (demo) {
        updateDemoExpense(demo.id, id, patch)
        return
      }
      const { error } = await db().from('expenses').update(patch).eq('id', id)
      if (error) {
        void load()
        throw error
      }
    },
    [state, patchLocal, load],
  )

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      patchLocal((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== expenseId) }))
      const demo = getCurrentDemoAccount()
      if (demo) {
        deleteDemoExpense(demo.id, expenseId)
        return
      }
      const { error } = await db().from('expenses').delete().eq('id', expenseId)
      if (error) {
        void load()
        throw error
      }
    },
    [patchLocal, load],
  )

  /** Mengembalikan id pos baru agar halaman bisa langsung membukanya. */
  const createCategory = useCallback(
    async (input: CategoryInput): Promise<string> => {
      const nextOrder = state.status === 'ready' ? Math.max(0, ...state.data.categories.map((c) => c.sort_order)) + 1 : 1
      const row = {
        wedding_id: weddingId,
        name: input.name,
        planned_amount: input.planned_amount,
        notes: input.notes ?? null,
        is_reserve: Boolean(input.is_reserve),
        sort_order: nextOrder,
        ...(input.event_id && { event_id: input.event_id }),
      }
      const demo = getCurrentDemoAccount()
      if (demo) {
        const cat = addDemoCategory(demo.id, { event_id: null, ...row, is_archived: false, template_key: null })
        void load()
        return cat.id
      }
      const { data, error } = await db().from('budget_categories').insert(row).select('id').single()
      if (error) throw error
      await load()
      return data.id
    },
    [weddingId, state, load],
  )

  const updateCategory = useCallback(
    async (id: string, input: Partial<CategoryInput>) => {
      patchLocal((d) => ({ ...d, categories: d.categories.map((c) => (c.id === id ? { ...c, ...input } : c)) }))
      const demo = getCurrentDemoAccount()
      if (demo) {
        updateDemoCategory(demo.id, id, input)
        return
      }
      const { error } = await db().from('budget_categories').update(input).eq('id', id)
      if (error) {
        void load()
        throw error
      }
    },
    [patchLocal, load],
  )

  /** Hapus pos beserta semua itemnya (RPC atomik). Kontrak vendor di pos ini menjadi "tanpa pos". */
  const deleteCategory = useCallback(
    async (id: string) => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        deleteDemoCategory(demo.id, id)
        void load()
        return
      }
      const { error } = await db().rpc('delete_budget_category', { p_category_id: id })
      void load()
      if (error) throw error
    },
    [load],
  )

  /** Acara baru diletakkan paling akhir; mengembalikan id agar halaman bisa langsung memilihnya. */
  const createEvent = useCallback(
    async (input: EventInput): Promise<string> => {
      const nextOrder = state.status === 'ready' ? Math.max(0, ...state.data.events.map((e) => e.sort_order)) + 1 : 1
      const row = { wedding_id: weddingId, name: input.name, icon: input.icon, event_date: input.event_date ?? null, sort_order: nextOrder }
      const demo = getCurrentDemoAccount()
      if (demo) {
        const ev = addDemoEvent(demo.id, { ...row, template_key: null })
        void load()
        return ev.id
      }
      const { data, error } = await db().from('budget_events').insert(row).select('id').single()
      if (error) throw error
      await load()
      return data.id
    },
    [weddingId, state, load],
  )

  const updateEvent = useCallback(
    async (id: string, input: Partial<EventInput>) => {
      patchLocal((d) => ({ ...d, events: d.events.map((e) => (e.id === id ? { ...e, ...input } : e)) }))
      const demo = getCurrentDemoAccount()
      if (demo) {
        updateDemoEvent(demo.id, id, input)
        return
      }
      const { error } = await db().from('budget_events').update(input).eq('id', id)
      if (error) {
        void load()
        throw error
      }
    },
    [patchLocal, load],
  )

  /** Hapus acara; pos di dalamnya tetap ada sebagai "tanpa acara" (FK ON DELETE SET NULL). */
  const deleteEvent = useCallback(
    async (id: string) => {
      patchLocal((d) => ({
        ...d,
        events: d.events.filter((e) => e.id !== id),
        categories: d.categories.map((c) => (c.event_id === id ? { ...c, event_id: null } : c)),
      }))
      const demo = getCurrentDemoAccount()
      if (demo) {
        deleteDemoEvent(demo.id, id)
        return
      }
      const { error } = await db().from('budget_events').delete().eq('id', id)
      if (error) {
        void load()
        throw error
      }
    },
    [patchLocal, load],
  )

  return {
    state,
    reload: load,
    createExpense,
    updateExpense,
    deleteExpense,
    createCategory,
    updateCategory,
    deleteCategory,
    createEvent,
    updateEvent,
    deleteEvent,
    ...paymentMutations,
  }
}

// ---------------------------------------------------------------------------
// 2. VENDORS HOOK
// ---------------------------------------------------------------------------
export type VendorsData = {
  vendors: WeddingVendor[]
  categories: BudgetCategory[]
  /** Jadwal bayar semua vendor. */
  payments: Payment[]
  /** Acara (untuk pilihan "Hitung di anggaran": Wedding · Katering). Kosong bila migration 000012 belum ada. */
  events: BudgetEvent[]
}

export type VendorPatch = Partial<
  Pick<WeddingVendor, 'custom_name' | 'vendor_category' | 'category_id' | 'contract_amount' | 'quoted_amount' | 'status' | 'contact_note' | 'service_scope' | 'notes'>
>

export function useVendorsData(weddingId: string) {
  const [state, setState] = useState<Load<VendorsData>>({ status: 'loading' })

  const load = useCallback(async () => {
    const demo = getCurrentDemoAccount()
    if (demo) {
      const vendors = getDemoVendors(demo.id)
      const { categories, payments, events } = getDemoBudget(demo.id)
      setState({ status: 'ready', data: { vendors, categories, payments, events } })
      return
    }

    const client = db()
    const [vendors, cats, pays, evs] = await Promise.all([
      client.from('wedding_vendors').select('*').eq('wedding_id', weddingId).order('created_at'),
      client.from('budget_categories').select('*').eq('wedding_id', weddingId).order('sort_order'),
      client.from('payments').select('*').eq('wedding_id', weddingId).order('due_date', { ascending: true }),
      client.from('budget_events').select('*').eq('wedding_id', weddingId).order('sort_order'),
    ])

    // Acara opsional (seperti useBudgetData): tanpa migration 000012 halaman tetap jalan.
    if (vendors.error || cats.error || pays.error) {
      setState({ status: 'error' })
      return
    }

    setState({
      status: 'ready',
      data: {
        vendors: vendors.data ?? [],
        categories: cats.data ?? [],
        payments: pays.data ?? [],
        events: evs.error ? [] : (evs.data ?? []),
      },
    })
  }, [weddingId])

  useEffect(() => {
    void load()
  }, [load])

  const createVendor = useCallback(
    async (input: { custom_name: string; vendor_category: string; category_id?: string | null; contract_amount?: number | null; quoted_amount?: number | null; status?: WeddingVendor['status']; contact_note?: string | null; service_scope?: string | null; notes?: string | null }) => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        addDemoVendor(demo.id, {
          wedding_id: weddingId,
          custom_name: input.custom_name,
          vendor_category: input.vendor_category,
          category_id: input.category_id ?? null,
          status: input.status ?? 'kandidat',
          contract_amount: input.contract_amount ?? null,
          quoted_amount: input.quoted_amount ?? null,
          contact_note: input.contact_note ?? null,
          service_scope: input.service_scope ?? null,
          notes: input.notes ?? null,
          vendor_id: null,
          extra_costs_note: null,
        })
        void load()
        return
      }
      const { error } = await db().from('wedding_vendors').insert({
        wedding_id: weddingId,
        custom_name: input.custom_name,
        vendor_category: input.vendor_category,
        category_id: input.category_id ?? null,
        status: input.status ?? 'kandidat',
        contract_amount: input.contract_amount ?? null,
        quoted_amount: input.quoted_amount ?? null,
        contact_note: input.contact_note ?? null,
        service_scope: input.service_scope ?? null,
        notes: input.notes ?? null,
      })
      void load()
      if (error) throw error
    },
    [weddingId, load],
  )

  const updateVendorStatus = useCallback(
    async (vendorId: string, status: WeddingVendor['status']) => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        updateDemoVendorStatus(demo.id, vendorId, status)
        void load()
        return
      }
      const { error } = await db().from('wedding_vendors').update({ status }).eq('id', vendorId)
      void load()
      if (error) throw error
    },
    [load],
  )

  const deleteVendor = useCallback(
    async (vendorId: string) => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        deleteDemoVendor(demo.id, vendorId)
        void load()
        return
      }
      const { error } = await db().from('wedding_vendors').delete().eq('id', vendorId)
      void load()
      if (error) throw error
    },
    [load],
  )

  const updateVendor = useCallback(
    async (vendorId: string, patch: VendorPatch) => {
      const now = new Date().toISOString()
      setState((s) =>
        s.status === 'ready'
          ? { status: 'ready', data: { ...s.data, vendors: s.data.vendors.map((v) => (v.id === vendorId ? { ...v, ...patch, updated_at: now } : v)) } }
          : s,
      )
      const demo = getCurrentDemoAccount()
      if (demo) {
        updateDemoVendor(demo.id, vendorId, patch)
        return
      }
      const { error } = await db().from('wedding_vendors').update(patch).eq('id', vendorId)
      if (error) {
        void load()
        throw error
      }
    },
    [load],
  )

  const paymentMutations = usePaymentMutations(weddingId, state, setState, load)

  return { state, reload: load, createVendor, updateVendorStatus, updateVendor, deleteVendor, ...paymentMutations }
}

// ---------------------------------------------------------------------------
// 3. CHECKLIST / TASKS HOOK
// ---------------------------------------------------------------------------
// Sama dengan kunci di demoStore (versi dinaikkan saat seed tanggal demo berubah).
const getDemoChecklistStorageKey = (demoId: string) => getDemoTasksKey(demoId)

export function useChecklistData(weddingId: string, _weddingDateStr: string | null = null) {
  const [state, setState] = useState<Load<Task[]>>({ status: 'loading' })

  const load = useCallback(async () => {
    const demo = getCurrentDemoAccount()
    if (demo) {
      const storageKey = getDemoChecklistStorageKey(demo.id)
      const cached = localStorage.getItem(storageKey)
      if (cached) {
        try {
          const parsed = JSON.parse(cached) as Task[]
          if (Array.isArray(parsed) && parsed.length > 0) {
            setState({ status: 'ready', data: parsed })
            return
          }
        } catch {
          // ignore error and re-init
        }
      }

      // Initialize demo tasks
      const initial = demo.tasks && demo.tasks.length > 0 ? [...demo.tasks] : []
      localStorage.setItem(storageKey, JSON.stringify(initial))
      setState({ status: 'ready', data: initial })
      return
    }

    const client = db()
    const { data, error } = await client
      .from('tasks')
      .select('*')
      .eq('wedding_id', weddingId)
      .eq('is_archived', false)
      .order('due_date', { ascending: true, nullsFirst: false })

    if (error) {
      setState({ status: 'error' })
      return
    }

    setState({ status: 'ready', data: data ?? [] })
  }, [weddingId])

  useEffect(() => {
    void load()
  }, [load])

  const saveDemoState = useCallback((updater: (prev: Task[]) => Task[]) => {
    const demo = getCurrentDemoAccount()
    if (!demo) return
    const storageKey = getDemoChecklistStorageKey(demo.id)
    setState((curr) => {
      const prevList = curr.status === 'ready' ? curr.data : []
      const nextList = updater(prevList)
      localStorage.setItem(storageKey, JSON.stringify(nextList))
      return { status: 'ready', data: nextList }
    })
  }, [])

  const toggleTask = useCallback(
    async (taskId: string) => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        saveDemoState((tasks) =>
          tasks.map((t) => {
            if (t.id !== taskId) return t
            const nextStatus: Task['status'] = t.status === 'done' ? 'todo' : 'done'
            return {
              ...t,
              status: nextStatus,
              completed_at: nextStatus === 'done' ? new Date().toISOString() : null,
              updated_at: new Date().toISOString(),
            }
          }),
        )
        return
      }

      if (state.status !== 'ready') return
      const target = state.data.find((t) => t.id === taskId)
      if (!target) return
      const nextStatus: Task['status'] = target.status === 'done' ? 'todo' : 'done'
      const completedAt = nextStatus === 'done' ? new Date().toISOString() : null

      // Optimistic update
      setState((curr) => {
        if (curr.status !== 'ready') return curr
        return {
          status: 'ready',
          data: curr.data.map((t) => (t.id === taskId ? { ...t, status: nextStatus, completed_at: completedAt } : t)),
        }
      })

      const { error } = await db()
        .from('tasks')
        .update({ status: nextStatus, completed_at: completedAt })
        .eq('id', taskId)

      if (error) void load()
    },
    [state, load, saveDemoState],
  )

  const createTask = useCallback(
    async (taskData: Partial<Task>) => {
      const demo = getCurrentDemoAccount()
      const now = new Date().toISOString()
      const newTask: Task = {
        // Kolom tasks.id bertipe uuid: ID teks (mis. custom_123) ditolak database.
        id: crypto.randomUUID(),
        wedding_id: weddingId,
        title: taskData.title?.trim() || 'Tugas Baru',
        category: taskData.category?.trim() || 'Lainnya',
        subcategory: taskData.subcategory?.trim() || null,
        event: taskData.event || 'pernikahan',
        status: taskData.status || 'todo',
        priority: taskData.priority || 'medium',
        due_date: taskData.due_date || null,
        assignee: taskData.assignee || null,
        notes: taskData.notes || null,
        estimated_cost: taskData.estimated_cost ?? null,
        actual_cost: taskData.actual_cost ?? null,
        quantity: taskData.quantity ?? null,
        unit: taskData.unit ?? null,
        product_url: taskData.product_url ?? null,
        vendor_store_name: taskData.vendor_store_name ?? null,
        item_status: taskData.item_status ?? null,
        is_custom: true,
        is_archived: false,
        sort_order: (state.status === 'ready' ? state.data.length : 0) + 1,
        template_key: null,
        completed_at: taskData.status === 'done' ? now : null,
        created_at: now,
        updated_at: now,
      }

      if (demo) {
        saveDemoState((tasks) => [newTask, ...tasks])
        return newTask
      }

      const client = db()
      const { data, error } = await client.from('tasks').insert(newTask as any).select().single()
      if (error) {
        throw error
      }
      setState((curr) => (curr.status === 'ready' ? { status: 'ready', data: [data as Task, ...curr.data] } : curr))
      return data as Task
    },
    [weddingId, state, saveDemoState],
  )

  const updateTask = useCallback(
    async (taskId: string, updates: Partial<Task>) => {
      const demo = getCurrentDemoAccount()
      const now = new Date().toISOString()

      if (demo) {
        saveDemoState((tasks) =>
          tasks.map((t) => {
            if (t.id !== taskId) return t
            const nextStatus = updates.status !== undefined ? updates.status : t.status
            const completedAt =
              nextStatus === 'done'
                ? t.completed_at || now
                : null
            return {
              ...t,
              ...updates,
              completed_at: completedAt,
              updated_at: now,
            }
          }),
        )
        return
      }

      // Optimistic update
      setState((curr) => {
        if (curr.status !== 'ready') return curr
        return {
          status: 'ready',
          data: curr.data.map((t) => (t.id === taskId ? { ...t, ...updates, updated_at: now } : t)),
        }
      })

      const client = db()
      const { error } = await client
        .from('tasks')
        .update({ ...updates, updated_at: now } as any)
        .eq('id', taskId)

      if (error) {
        void load()
        throw error
      }
    },
    [load, saveDemoState],
  )

  const deleteTask = useCallback(
    async (taskId: string) => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        saveDemoState((tasks) => tasks.filter((t) => t.id !== taskId))
        return
      }

      setState((curr) => {
        if (curr.status !== 'ready') return curr
        return {
          status: 'ready',
          data: curr.data.filter((t) => t.id !== taskId),
        }
      })

      const client = db()
      const { error } = await client.from('tasks').delete().eq('id', taskId)
      if (error) void load()
    },
    [load, saveDemoState],
  )

  const resetToTemplates = useCallback(
    async (newTasks: Task[]) => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        const storageKey = getDemoChecklistStorageKey(demo.id)
        localStorage.setItem(storageKey, JSON.stringify(newTasks))
        setState({ status: 'ready', data: newTasks })
        return
      }

      const rows = newTasks.map((t) => ({ ...t, id: crypto.randomUUID() }))
      const client = db()
      const del = await client.from('tasks').delete().eq('wedding_id', weddingId)
      if (del.error) throw del.error
      const { error } = await client.from('tasks').insert(rows as any)
      if (error) {
        void load()
        throw error
      }
      setState({ status: 'ready', data: rows })
    },
    [weddingId, load],
  )

  return {
    state,
    reload: load,
    toggleTask,
    createTask,
    updateTask,
    deleteTask,
    resetToTemplates,
  }
}

// ---------------------------------------------------------------------------
// 4. GUESTS HOOK
// ---------------------------------------------------------------------------
export type GuestDraft = Pick<Guest, 'name' | 'side' | 'group_name' | 'guest_count' | 'notes'>

function isMissingSideColumn(error: { code?: string; message?: string }) {
  return (error.code === 'PGRST204' || error.code === '42703') && /side/.test(error.message ?? '')
}

function omitSide<T extends { side?: unknown }>(row: T): Omit<T, 'side'> {
  const { side: _side, ...rest } = row
  return rest
}

export function useGuestsData(weddingId: string) {
  const [state, setState] = useState<Load<Guest[]>>({ status: 'loading' })

  const load = useCallback(async () => {
    const demo = getCurrentDemoAccount()
    if (demo) {
      setState({ status: 'ready', data: getDemoGuests(demo.id).map(normalizeGuest) })
      return
    }

    const client = db()
    const { data, error } = await client.from('guests').select('*').eq('wedding_id', weddingId).order('name')

    if (error) {
      setState({ status: 'error' })
      return
    }

    setState({ status: 'ready', data: (data ?? []).map(normalizeGuest) })
  }, [weddingId])

  useEffect(() => {
    void load()
  }, [load])

  const updateGuestRsvp = useCallback(
    async (guestId: string, rsvp: Guest['rsvp_status']) => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        setState((curr) => {
          if (curr.status !== 'ready') return curr
          const next = curr.data.map((g) => (g.id === guestId ? { ...g, rsvp_status: rsvp } : g))
          saveDemoGuests(demo.id, next)
          return { status: 'ready', data: next }
        })
        return
      }

      setState((curr) => {
        if (curr.status !== 'ready') return curr
        return {
          status: 'ready',
          data: curr.data.map((g) => (g.id === guestId ? { ...g, rsvp_status: rsvp } : g)),
        }
      })

      const { error } = await db().from('guests').update({ rsvp_status: rsvp }).eq('id', guestId)
      if (error) void load()
    },
    [load],
  )

  const updateGuestInvitation = useCallback(
    async (guestId: string, invitationStatus: Guest['invitation_status']) => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        setState((curr) => {
          if (curr.status !== 'ready') return curr
          const next = curr.data.map((g) => (g.id === guestId ? { ...g, invitation_status: invitationStatus } : g))
          saveDemoGuests(demo.id, next)
          return { status: 'ready', data: next }
        })
        return
      }

      setState((curr) => {
        if (curr.status !== 'ready') return curr
        return {
          status: 'ready',
          data: curr.data.map((g) => (g.id === guestId ? { ...g, invitation_status: invitationStatus } : g)),
        }
      })

      const { error } = await db().from('guests').update({ invitation_status: invitationStatus }).eq('id', guestId)
      if (error) void load()
    },
    [load],
  )

  const createGuest = useCallback(
    async (input: GuestDraft) => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        if (!demo.isPremium && getDemoGuests(demo.id).length >= FREE_GUEST_LIMIT) throw new GuestLimitError()
        addDemoGuest(demo.id, {
          wedding_id: weddingId,
          ...input,
          invitation_status: 'belum',
          rsvp_status: 'menunggu',
        })
        void load()
        return
      }
      const row = { wedding_id: weddingId, ...input, invitation_status: 'belum' as const, rsvp_status: 'menunggu' as const }
      let { error } = await db().from('guests').insert(row)
      // Kolom `side` belum ada (migration 000011 belum dijalankan): simpan tanpa pihak.
      if (error && isMissingSideColumn(error)) ({ error } = await db().from('guests').insert(omitSide(row)))
      void load()
      if (error) throw error.hint === 'premium_required' ? new GuestLimitError() : new Error('Gagal menambahkan tamu. Coba lagi.')
    },
    [weddingId, load],
  )

  const updateGuest = useCallback(
    async (guestId: string, patch: GuestDraft) => {
      const apply = (list: Guest[]) => list.map((g) => (g.id === guestId ? { ...g, ...patch } : g))
      const demo = getCurrentDemoAccount()
      if (demo) {
        saveDemoGuests(demo.id, apply(getDemoGuests(demo.id)))
        setState((curr) => (curr.status === 'ready' ? { status: 'ready', data: apply(curr.data) } : curr))
        return
      }
      let { error } = await db().from('guests').update(patch).eq('id', guestId)
      if (error && isMissingSideColumn(error)) ({ error } = await db().from('guests').update(omitSide(patch)).eq('id', guestId))
      if (error) throw new Error('Gagal menyimpan tamu. Coba lagi.')
      setState((curr) => (curr.status === 'ready' ? { status: 'ready', data: apply(curr.data) } : curr))
    },
    [],
  )

  const deleteGuest = useCallback(
    async (guestId: string) => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        deleteDemoGuest(demo.id, guestId)
        void load()
        return
      }
      const { error } = await db().from('guests').delete().eq('id', guestId)
      if (error) void load()
      else void load()
    },
    [load],
  )

  return { state, reload: load, updateGuestRsvp, updateGuestInvitation, createGuest, updateGuest, deleteGuest }
}

// ---------------------------------------------------------------------------
// 5. RUNDOWN HOOK
// ---------------------------------------------------------------------------
export function useRundownData(weddingId: string) {
  const [state, setState] = useState<Load<RundownItem[]>>({ status: 'loading' })

  const load = useCallback(async () => {
    const demo = getCurrentDemoAccount()
    if (demo) {
      setState({ status: 'ready', data: getDemoRundown(demo.id) })
      return
    }

    const client = db()
    const { data, error } = await client
      .from('rundown_items')
      .select('*')
      .eq('wedding_id', weddingId)
      .order('sort_order', { ascending: true })

    if (error) {
      setState({ status: 'error' })
      return
    }

    setState({ status: 'ready', data: data ?? [] })
  }, [weddingId])

  useEffect(() => {
    void load()
  }, [load])

  const createRundownItem = useCallback(
    async (input: { title: string; starts_at?: string | null; ends_at?: string | null; location?: string | null; person_in_charge?: string | null; notes?: string | null }) => {
      const demo = getCurrentDemoAccount()
      const nextSort = state.status === 'ready' ? state.data.length + 1 : 1
      if (demo) {
        addDemoRundownItem(demo.id, {
          wedding_id: weddingId,
          title: input.title,
          starts_at: input.starts_at ?? null,
          ends_at: input.ends_at ?? null,
          location: input.location ?? null,
          person_in_charge: input.person_in_charge ?? null,
          sort_order: nextSort,
          notes: input.notes ?? null,
        })
        void load()
        return
      }
      const { error } = await db().from('rundown_items').insert({
        wedding_id: weddingId,
        title: input.title,
        starts_at: input.starts_at ?? null,
        ends_at: input.ends_at ?? null,
        location: input.location ?? null,
        person_in_charge: input.person_in_charge ?? null,
        sort_order: nextSort,
        notes: input.notes ?? null,
      })
      void load()
      if (error) throw error
    },
    [weddingId, state, load],
  )

  const deleteRundownItem = useCallback(
    async (itemId: string) => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        deleteDemoRundownItem(demo.id, itemId)
        void load()
        return
      }
      const { error } = await db().from('rundown_items').delete().eq('id', itemId)
      void load()
      if (error) throw error
    },
    [load],
  )

  const updateRundownItem = useCallback(
    async (
      itemId: string,
      patch: Partial<Pick<RundownItem, 'title' | 'starts_at' | 'ends_at' | 'location' | 'person_in_charge' | 'notes' | 'sort_order'>>,
    ) => {
      setState((s) =>
        s.status === 'ready'
          ? { status: 'ready', data: s.data.map((r) => (r.id === itemId ? { ...r, ...patch } : r)).sort((a, b) => a.sort_order - b.sort_order) }
          : s,
      )
      const demo = getCurrentDemoAccount()
      if (demo) {
        updateDemoRundownItem(demo.id, itemId, patch)
        return
      }
      const { error } = await db().from('rundown_items').update(patch).eq('id', itemId)
      if (error) {
        void load()
        throw error
      }
    },
    [load],
  )

  return { state, reload: load, createRundownItem, updateRundownItem, deleteRundownItem }
}
