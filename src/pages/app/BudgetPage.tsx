import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { AlertTriangle, Plus } from 'lucide-react'
import { useWedding } from '@/auth/WorkspaceProvider'
import { useBudgetData } from '@/hooks/usePlanningData'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { ConfirmDialog, PageHeader, Snackbar, useConfirm, useSnackbar } from '@/components/ui/PageKit'
import { formatRupiah, toDateOnly } from '@/lib/format'
import { calculateFinance } from '@/lib/finance'
import { paymentTitle } from '@/lib/financeLabels'
import { POS_SUGGESTIONS, POS_SUGGESTIONS_DEFAULT } from '@/lib/budgetIcons'
import type { BudgetCategory, BudgetEvent, Expense, Payment } from '@/lib/database.types'
import { removeItemPhoto, uploadItemPhoto } from '@/lib/itemPhoto'
import { BudgetSummary } from './budget/BudgetSummary'
import { CategoryList, type CategoryGroup } from './budget/CategoryList'
import { CategorySheet } from './budget/CategorySheet'
import type { VendorLine } from './budget/CategoryCard'
import { DueList } from './budget/DueList'
import { EventManager } from './budget/EventManager'
import { ALL, EventTabs, NO_EVENT } from './budget/EventTabs'
import { PaySheet } from './budget/PaySheet'
import { PaymentSchedule, SCHEDULE_ID } from './budget/PaymentSchedule'
import { QuickAddSheet } from './budget/QuickAddSheet'

const HELP_STEPS = [
  'Pilih acara di deretan atas.',
  'Tambah kebutuhan dan anggarannya, misalnya Make up Rp 8 jt.',
  'Ketuk Bayar kalau sudah dibayar.',
]

/** Kebutuhan yang terbuka disimpan di hash (#pos-<id>) agar bisa dibuka langsung dari halaman lain. */
function posFromHash(hash: string): string | null {
  return hash.match(/^#pos-(.+)$/)?.[1] ?? null
}

/** Ganti hash tanpa navigasi router (state riwayat router dipertahankan). */
function setHash(hash: string) {
  const { pathname, search } = window.location
  history.replaceState(window.history.state, '', `${pathname}${search}${hash}`)
}

export function BudgetPage() {
  const wedding = useWedding()
  const budget = useBudgetData(wedding.id)
  const { state, reload, createExpense, updateExpense, deleteExpense, createCategory, updateCategory, deleteCategory, createEvent, updateEvent, deleteEvent, markPaymentPaid, updatePayment } =
    budget
  // /app/budget = semua acara; /app/budget/:eventKey = chip acara itu aktif (ringkasan tetap global).
  const { eventKey } = useParams<{ eventKey?: string }>()
  const navigate = useNavigate()
  const location = useLocation()

  const [openPos, setOpenPos] = useState<string | null>(() => posFromHash(location.hash))
  const [catat, setCatat] = useState<{ open: boolean; eventId: string | null | undefined; key: number }>(() => ({
    open: location.hash === '#catat',
    eventId: undefined,
    key: 0,
  }))
  const [payingId, setPayingId] = useState<string | null>(null)
  const [managerOpen, setManagerOpen] = useState(false)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const confirmItem = useConfirm<Expense>()
  const confirmPos = useConfirm<BudgetCategory>()
  const confirmEvent = useConfirm<BudgetEvent>()
  const snack = useSnackbar()

  // Tautan dari halaman lain: #pos-<id> membuka lembar Kebutuhan, #catat membuka lembar Catat.
  useEffect(() => {
    const id = posFromHash(location.hash)
    if (id) setOpenPos(id)
    else if (location.hash === '#catat') setCatat((c) => (c.open ? c : { open: true, eventId: undefined, key: c.key + 1 }))
    // location.key: jalan lagi setiap kali tautan yang sama diketuk ulang.
  }, [location.key])

  const uploadPhoto = (file: File) => uploadItemPhoto(wedding.id, file)
  const removePhoto = async (path: string | null | undefined) => {
    try {
      await removeItemPhoto(path)
    } catch {
      /* file yatim tidak memengaruhi data */
    }
  }

  if (state.status === 'loading') {
    return (
      <div className="space-y-5 lg:space-y-8" aria-busy="true">
        <Skeleton className="h-8 w-40" />
        <div className="space-y-5 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-8 lg:space-y-0">
          <Skeleton className="h-52 rounded-card" />
          <div className="space-y-4">
            <Skeleton className="h-9 w-64 rounded-full" />
            <Skeleton className="h-44 rounded-card" />
            <Skeleton className="h-32 rounded-card" />
          </div>
        </div>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="space-y-5">
        <PageHeader title="Anggaran" />
        <ErrorState message="Gagal memuat data anggaran." onRetry={() => void reload()} />
      </div>
    )
  }

  const { expenses, payments, vendors, eventsReady } = state.data
  const events = [...state.data.events].sort((a, b) => a.sort_order - b.sort_order)
  const eventIds = new Set(events.map((e) => e.id))
  const categories = state.data.categories.filter((c) => !c.is_archived)
  const groupOf = (c: BudgetCategory) => (c.event_id && eventIds.has(c.event_id) ? c.event_id : NO_EVENT)
  const catsIn = (key: string) => categories.filter((c) => groupOf(c) === key)
  const orphanCount = catsIn(NO_EVENT).length

  // Rumus resmi (lib/finance), sama dengan Beranda.
  const fin = calculateFinance({ wedding, ...state.data })
  const catSummary = new Map(fin.categories.map((c) => [c.id, c]))

  const groupKeys = events.length === 0 ? [NO_EVENT] : [...events.map((e) => e.id), ...(orphanCount > 0 ? [NO_EVENT] : [])]
  // Acara di URL sudah tidak ada (dihapus / tautan salah) → kembali ke semua acara.
  if (eventKey && !groupKeys.includes(eventKey)) return <Navigate to="/app/budget" replace />

  const groupTitle = (key: string) => (key === NO_EVENT ? (events.length ? 'Tanpa acara' : 'Kebutuhan') : (events.find((e) => e.id === key)?.name ?? ''))
  const leftOf = (cats: BudgetCategory[]) => cats.reduce((acc, c) => acc + (catSummary.get(c.id)?.left ?? c.planned_amount), 0)
  const groups: CategoryGroup[] = (eventKey ? [eventKey] : groupKeys).map((key) => {
    const ev = events.find((e) => e.id === key)
    const cats = catsIn(key)
    return {
      key,
      title: groupTitle(key),
      categories: cats,
      left: leftOf(cats),
      // Grup "Tanpa acara" hanya untuk kebutuhan lama; kebutuhan baru selalu masuk acara.
      canAdd: Boolean(ev) || events.length === 0,
      examples: (ev?.template_key && POS_SUGGESTIONS[ev.template_key]) || POS_SUGGESTIONS_DEFAULT,
    }
  })

  const selectedEvent = eventKey ? events.find((e) => e.id === eventKey) : undefined
  const selectedMeta = eventKey
    ? {
        date: selectedEvent?.event_date ?? null,
        planned: catsIn(eventKey).reduce((acc, c) => acc + c.planned_amount, 0),
        left: leftOf(catsIn(eventKey)),
      }
    : null

  // Acara bawaan lembar Catat: tab aktif, lalu acara terdekat yang belum lewat, lalu Wedding, lalu yang pertama.
  function defaultEventId(): string | null {
    if (events.length === 0) return null
    if (eventKey && eventIds.has(eventKey)) return eventKey
    const today = toDateOnly(new Date())
    const upcoming = events
      .filter((e) => e.event_date && e.event_date >= today)
      .sort((a, b) => (a.event_date ?? '').localeCompare(b.event_date ?? ''))[0]
    return upcoming?.id ?? events.find((e) => e.template_key === 'wedding')?.id ?? events[0]?.id ?? null
  }

  function openCatat(eventId?: string | null) {
    setCatat((c) => ({ open: true, eventId, key: c.key + 1 }))
  }
  function closeCatat() {
    setCatat((c) => ({ ...c, open: false }))
    if (window.location.hash === '#catat') setHash('')
  }

  function openCategory(id: string) {
    setOpenPos(id)
    setHash(`#pos-${id}`)
  }
  function closeCategory() {
    setOpenPos(null)
    if (window.location.hash.startsWith('#pos-')) setHash('')
  }

  function selectTab(key: string) {
    const path = key === ALL ? '/app/budget' : `/app/budget/${key}`
    navigate(`${path}${window.location.hash}`, { replace: true, preventScrollReset: true })
  }

  function showAllPayments() {
    setScheduleOpen(true)
    requestAnimationFrame(() => document.getElementById(SCHEDULE_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const vendorName = (vendorId: string | null) => (vendorId ? (vendors.find((v) => v.id === vendorId)?.custom_name ?? null) : null)

  // Kontrak vendor per kebutuhan (hanya dibaca; pembayaran dicatat di jadwal bayar vendor).
  const paidByVendor = new Map<string, number>()
  const scheduledByVendor = new Map<string, number>()
  for (const p of payments) {
    if (!p.wedding_vendor_id) continue
    const map = p.status === 'paid' ? paidByVendor : p.status === 'scheduled' ? scheduledByVendor : null
    map?.set(p.wedding_vendor_id, (map.get(p.wedding_vendor_id) ?? 0) + p.amount)
  }
  const vendorLines = (catId: string): VendorLine[] =>
    vendors
      .filter((v) => v.category_id === catId && v.status !== 'dibatalkan')
      .map((v) => {
        const vPaid = paidByVendor.get(v.id) ?? 0
        const outstanding =
          v.status === 'dipilih' && v.contract_amount != null ? Math.max(v.contract_amount - vPaid, 0) : (scheduledByVendor.get(v.id) ?? 0)
        return { id: v.id, name: v.custom_name ?? 'Vendor tanpa nama', contract: v.contract_amount ?? 0, paid: vPaid, outstanding }
      })
      .filter((v) => v.paid > 0 || v.outstanding > 0)

  const existingNames = (eventId: string | null) => categories.filter((c) => (c.event_id ?? null) === eventId).map((c) => c.name)
  const itemsOf = (catId: string) => expenses.filter((e) => e.category_id === catId).sort((a, b) => a.created_at.localeCompare(b.created_at))

  const sheetCategory = openPos ? categories.find((c) => c.id === openPos) : undefined
  const paying = payingId ? (payments.find((p) => p.id === payingId && p.status === 'scheduled') ?? null) : null

  async function payPayment(p: Payment, opts: { amount?: number; payment_date: string }) {
    await markPaymentPaid(p.id, opts)
    setPayingId(null)
    const before = { amount: p.amount, payment_date: p.payment_date }
    snack.show(`${paymentTitle(p, vendorName(p.wedding_vendor_id))} lunas ${formatRupiah(opts.amount ?? p.amount)}.`, {
      label: 'Urungkan',
      onAction: () => void updatePayment(p.id, { status: 'scheduled', amount: before.amount, payment_date: before.payment_date }),
    })
  }

  const isEmpty = categories.length === 0

  return (
    <div className="space-y-5 lg:space-y-8">
      <PageHeader
        title="Anggaran"
        description="Uang tiap acara dan apa yang sudah dibayar."
        help={HELP_STEPS}
        actions={
          <Button size="md" icon={<Plus className="size-4" aria-hidden />} onClick={() => openCatat()}>
            Catat
          </Button>
        }
      />

      {import.meta.env.DEV && !eventsReady && (
        <p className="flex items-start gap-2 rounded-card border border-warning/30 bg-warning-soft px-4 py-3 text-meta text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Pengelompokan per acara belum aktif karena database belum diperbarui. Jalankan migration{' '}
            <code className="rounded bg-surface px-1">20261018000012_budget_events.sql</code> di Supabase.
          </span>
        </p>
      )}

      {isEmpty ? (
        <div className="space-y-5">
          <EmptyState
            title="Belum ada kebutuhan"
            description="Mulai dari satu kebutuhan, misalnya Make up Rp 8 jt."
            action={
              <div className="flex flex-col items-center gap-1">
                <Button size="md" icon={<Plus className="size-4" aria-hidden />} onClick={() => openCatat()}>
                  Tambah kebutuhan pertama
                </Button>
                {eventsReady && (
                  <Button variant="link" size="sm" onClick={() => setManagerOpen(true)}>
                    Atur acara
                  </Button>
                )}
              </div>
            }
          />
          <DueList payments={payments} vendorName={vendorName} onPay={(p) => setPayingId(p.id)} onShowAll={showAllPayments} />
          <PaymentSchedule payments={payments} vendorName={vendorName} open={scheduleOpen} onOpenChange={setScheduleOpen} onPay={(p) => setPayingId(p.id)} />
        </div>
      ) : (
        <div className="space-y-5 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-8 lg:space-y-0">
          <div className="space-y-5 lg:sticky lg:top-10">
            <BudgetSummary fin={fin} />
            <DueList payments={payments} vendorName={vendorName} onPay={(p) => setPayingId(p.id)} onShowAll={showAllPayments} />
          </div>

          <div className="space-y-4">
            {eventsReady && (
              <EventTabs
                events={events}
                showOrphans={events.length > 0 && orphanCount > 0}
                value={eventKey ?? ALL}
                onChange={selectTab}
                onManage={() => setManagerOpen(true)}
                selected={selectedMeta}
              />
            )}
            <CategoryList
              groups={groups}
              summaries={catSummary}
              onOpen={openCategory}
              onAdd={(key) => openCatat(key === NO_EVENT ? null : key)}
            />
            <PaymentSchedule payments={payments} vendorName={vendorName} open={scheduleOpen} onOpenChange={setScheduleOpen} onPay={(p) => setPayingId(p.id)} />
          </div>
        </div>
      )}

      {sheetCategory && (
        <CategorySheet
          key={sheetCategory.id}
          category={sheetCategory}
          summary={catSummary.get(sheetCategory.id)}
          items={itemsOf(sheetCategory.id)}
          vendors={vendorLines(sheetCategory.id)}
          events={events}
          existingNames={existingNames}
          onClose={closeCategory}
          onAddItem={(input) => createExpense({ ...input, category_id: sheetCategory.id })}
          onUpdateItem={updateExpense}
          onAskDeleteItem={confirmItem.ask}
          onUpdateCategory={(input) => updateCategory(sheetCategory.id, input)}
          onAskDeleteCategory={() => confirmPos.ask(sheetCategory)}
          uploadPhoto={uploadPhoto}
          removePhoto={removePhoto}
        />
      )}

      <QuickAddSheet
        key={catat.key}
        open={catat.open}
        onClose={closeCatat}
        events={eventsReady ? events : []}
        categories={categories}
        summaries={catSummary}
        defaultEventId={catat.eventId === undefined ? defaultEventId() : catat.eventId}
        createCategory={createCategory}
        createExpense={createExpense}
      />

      <PaySheet payment={paying} vendorName={paying ? vendorName(paying.wedding_vendor_id) : null} onClose={() => setPayingId(null)} onPay={payPayment} />

      <EventManager
        open={managerOpen}
        events={events}
        posCount={(id) => catsIn(id).length}
        onClose={() => setManagerOpen(false)}
        onCreate={(input) => createEvent(input)}
        onUpdate={(id, input) => updateEvent(id, input)}
        onAskDelete={confirmEvent.ask}
      />

      <ConfirmDialog
        open={confirmEvent.target != null}
        title="Hapus acara ini?"
        message={(() => {
          const target = confirmEvent.target
          if (!target) return null
          const n = catsIn(target.id).length
          return (
            <>
              Acara <strong className="text-ink">{target.name}</strong> akan dihapus.
              {n > 0 ? ` ${n} kebutuhan di dalamnya tidak ikut terhapus dan pindah ke "Tanpa acara".` : ''}
            </>
          )
        })()}
        confirmLabel="Ya, hapus acara"
        onConfirm={async () => {
          const target = confirmEvent.target
          if (!target) return
          await deleteEvent(target.id)
          if (eventKey === target.id) navigate('/app/budget', { replace: true })
        }}
        onClose={confirmEvent.close}
      />
      <ConfirmDialog
        open={confirmItem.target != null}
        title="Hapus rincian ini?"
        message={
          <>
            <strong className="text-ink">{confirmItem.target?.title}</strong> ({formatRupiah(confirmItem.target?.amount ?? 0)}) akan dihapus dan sisa
            anggaran dihitung ulang.
          </>
        }
        onConfirm={async () => {
          const target = confirmItem.target
          if (!target) return
          await deleteExpense(target.id)
          void removePhoto(target.proof_path)
        }}
        onClose={confirmItem.close}
      />
      <ConfirmDialog
        open={confirmPos.target != null}
        title="Hapus kebutuhan ini?"
        message={(() => {
          const target = confirmPos.target
          if (!target) return null
          const n = expenses.filter((e) => e.category_id === target.id).length
          return (
            <>
              <strong className="text-ink">{target.name}</strong>
              {n > 0 ? ` beserta ${n} rincian di dalamnya` : ''} akan dihapus. Vendor yang terhubung tetap ada di halaman Vendor.
            </>
          )
        })()}
        confirmLabel="Ya, hapus kebutuhan"
        onConfirm={async () => {
          const target = confirmPos.target
          if (!target) return
          const photos = expenses.filter((e) => e.category_id === target.id).map((e) => e.proof_path)
          await deleteCategory(target.id)
          if (openPos === target.id) closeCategory()
          photos.forEach((path) => void removePhoto(path))
        }}
        onClose={confirmPos.close}
      />

      <Snackbar {...snack.props} />
    </div>
  )
}
