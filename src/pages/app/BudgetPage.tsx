import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { AlertTriangle, Plus, Settings2 } from 'lucide-react'
import { useWedding } from '@/auth/WorkspaceProvider'
import { useBudgetData } from '@/hooks/usePlanningData'
import { Button } from '@/components/ui/Button'
import { ErrorState, Skeleton } from '@/components/ui/Feedback'
import { PageHero, Section, StarterTemplate } from '@/components/ui/Dream'
import { ConfirmDialog, HelpButton, PageHeader, SearchInput, Snackbar, useConfirm, useSnackbar } from '@/components/ui/PageKit'
import { formatRupiah, formatRupiahShort, toDateOnly } from '@/lib/format'
import { calculateFinance } from '@/lib/finance'
import { paymentTitle } from '@/lib/financeLabels'
import { posIcon } from '@/lib/budgetIcons'
import type { BudgetCategory, BudgetEvent, Expense, Payment } from '@/lib/database.types'
import { removeItemPhoto, uploadItemPhoto } from '@/lib/itemPhoto'
import { cn } from '@/lib/cn'
import { useIsDesktop } from '@/hooks/useIsDesktop'
import { BudgetSummary } from './budget/BudgetSummary'
import { CategoryList, groupSubtitle, type CategoryGroup } from './budget/CategoryList'
import { CategorySheet } from './budget/CategorySheet'
import type { VendorLine } from './budget/CategoryCard'
import { DueList } from './budget/DueList'
import { EventDetail, EventSummary } from './budget/EventDetail'
import { EventManager } from './budget/EventManager'
import { EventShare } from './budget/EventShare'
import { ALL, EventTabs, NO_EVENT } from './budget/EventTabs'
import { eventToneOf } from './budget/look'
import { PaySheet } from './budget/PaySheet'
import { PaymentSchedule, SCHEDULE_ID } from './budget/PaymentSchedule'
import { QuickAddSheet } from './budget/QuickAddSheet'
import { templateFor, templateKeyFor, templateTotal, withoutExisting, type TemplatePos } from './budget/template'

const HELP_STEPS = [
  'Pilih acara di deretan atas.',
  'Tambah kebutuhan dan anggarannya, misalnya Make up Rp 8 jt.',
  'Ketuk Bayar kalau sudah dibayar.',
]

/** Kunci "applying" untuk template semua acara sekaligus. */
const TEMPLATE_ALL = '__semua__'

type TemplateTarget = { eventId: string | null; items: TemplatePos[] }

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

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
  // /app/budget = semua acara; /app/budget/:eventKey = halaman acara itu (ringkasan semua acara pindah ke kolom samping).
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
  // null = belum disentuh: terbuka di layar lebar (mengisi kolom samping), terlipat di HP.
  const [scheduleChoice, setScheduleChoice] = useState<boolean | null>(null)
  const isDesktop = useIsDesktop()
  const scheduleOpen = scheduleChoice ?? isDesktop
  const [query, setQuery] = useState('')
  const [applying, setApplying] = useState<string | null>(null)
  const confirmItem = useConfirm<Expense>()
  const confirmPos = useConfirm<BudgetCategory>()
  const confirmEvent = useConfirm<BudgetEvent>()
  const snack = useSnackbar()

  // Template dipasang berurutan; selalu pakai createCategory terbaru (urutan dihitung dari data terkini).
  const createRef = useRef(createCategory)
  useEffect(() => {
    createRef.current = createCategory
  }, [createCategory])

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
      <div className="space-y-8 lg:space-y-10" aria-busy="true">
        <Skeleton className="h-56 rounded-card lg:h-72" />
        <Skeleton className="h-10 w-72 rounded-full" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
          <Skeleton className="h-96 rounded-card" />
          <Skeleton className="hidden h-72 rounded-card lg:block" />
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

  // Dana cadangan cukup satu: template tidak menambah pos cadangan bila sudah ada di acara mana pun.
  const hasReserve = categories.some((c) => c.is_reserve)
  const groupTitle = (key: string) => (key === NO_EVENT ? (events.length ? 'Tanpa acara' : 'Kebutuhan') : (events.find((e) => e.id === key)?.name ?? ''))
  const allGroups: CategoryGroup[] = groupKeys.map((key, index) => {
    const ev = events.find((e) => e.id === key)
    const cats = catsIn(key)
    let planned = 0
    let paid = 0
    let unpaid = 0
    let left = 0
    for (const c of cats) {
      const s = catSummary.get(c.id)
      planned += c.planned_amount
      paid += s?.actual ?? 0
      unpaid += s?.unpaid ?? 0
      left += s?.left ?? c.planned_amount
    }
    return {
      key,
      title: groupTitle(key),
      event: ev,
      tone: eventToneOf(ev, index),
      categories: cats,
      planned,
      paid,
      unpaid,
      left,
      // Grup "Tanpa acara" hanya untuk kebutuhan lama; kebutuhan baru selalu masuk acara.
      canAdd: Boolean(ev) || events.length === 0,
      template: withoutExisting(
        templateFor(ev, events.length > 0).filter((it) => !(hasReserve && it.reserve)),
        cats.map((c) => c.name),
      ),
    }
  })
  const activeGroup = eventKey ? allGroups.find((g) => g.key === eventKey) : undefined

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
    setScheduleChoice(true)
    requestAnimationFrame(() => document.getElementById(SCHEDULE_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  /** Pasang kebutuhan template lewat createCategory yang sama dengan form (demo & Supabase). Bisa diurungkan. */
  async function applyTemplate(key: string, targets: TemplateTarget[]) {
    if (applying) return
    setApplying(key)
    const created: string[] = []
    try {
      for (const t of targets) {
        for (const it of t.items) {
          created.push(await createRef.current({ name: it.name, planned_amount: it.planned, is_reserve: it.reserve ?? false, event_id: t.eventId }))
          // Beri waktu data dimuat ulang agar urutan & id kebutuhan berikutnya unik.
          await pause(40)
        }
      }
      if (created.length > 0) {
        snack.show(`${created.length} kebutuhan siap. Ganti angkanya sesukamu.`, {
          label: 'Urungkan',
          onAction: () => void undoTemplate(created),
        })
      }
    } catch {
      snack.show(
        created.length > 0
          ? `Baru ${created.length} kebutuhan yang masuk. Coba lagi untuk sisanya.`
          : 'Template gagal dipasang. Periksa koneksi lalu coba lagi.',
      )
    } finally {
      setApplying(null)
    }
  }
  async function undoTemplate(ids: string[]) {
    for (const id of ids) {
      try {
        await deleteCategory(id)
      } catch {
        /* lanjutkan yang lain */
      }
    }
  }
  function applyGroupTemplate(key: string) {
    const group = allGroups.find((g) => g.key === key)
    if (!group || !group.canAdd) return
    void applyTemplate(key, [{ eventId: key === NO_EVENT ? null : key, items: group.template }])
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
  const showShare = !isEmpty && allGroups.length > 1
  // Kolom samping (Perlu dibayar, Bagi per acara, Jadwal bayar) kosong → konten utama selebar halaman.
  const hasSide = showShare || payments.length > 0
  const showOverviewTemplate = isEmpty && !activeGroup

  // Template semua acara sekaligus (pengguna baru tanpa kebutuhan sama sekali).
  const allTargets: TemplateTarget[] =
    events.length > 0 ? events.map((e) => ({ eventId: e.id, items: templateFor(e) })) : [{ eventId: null, items: templateFor(null, false) }]
  const allTemplateCount = allTargets.reduce((acc, t) => acc + t.items.length, 0)
  const allTemplateTotal = allTargets.reduce((acc, t) => acc + templateTotal(t.items), 0)
  const allTemplatePreview = allTargets
    .flatMap((t) => {
      const evName = t.eventId ? (events.find((e) => e.id === t.eventId)?.name ?? '') : ''
      return t.items.slice(0, allTargets.length > 1 ? 3 : 9).map((it) => {
        const Icon = posIcon(it.name, it.reserve)
        return { title: it.name, meta: evName || undefined, trailing: formatRupiahShort(it.planned), icon: <Icon aria-hidden /> }
      })
    })
    .slice(0, 12)

  // Pencarian kebutuhan di semua acara.
  const q = query.trim().toLowerCase()
  const showSearch = categories.length > 8
  const shownGroups = q
    ? allGroups.map((g) => ({ ...g, categories: g.categories.filter((c) => c.name.toLowerCase().includes(q)) })).filter((g) => g.categories.length > 0)
    : allGroups

  const activeTemplateKey = activeGroup?.event ? templateKeyFor(activeGroup.event) : null
  const eventCount = events.length
  const overviewDescription =
    eventCount > 0 && !isEmpty
      ? `${eventCount} acara · ${categories.length} kebutuhan. Uang tiap acara dan apa yang sudah dibayar.`
      : 'Uang tiap acara dan apa yang sudah dibayar.'

  const manageButton = eventsReady ? (
    <Button variant="secondary" size="md" icon={<Settings2 className="size-4" aria-hidden />} onClick={() => setManagerOpen(true)}>
      Atur acara
    </Button>
  ) : null

  return (
    <div className="space-y-6 lg:space-y-10">
      {activeGroup ? (
        <PageHero
          key={activeGroup.key}
          tone={activeGroup.tone}
          eyebrow="Anggaran acara"
          title={activeGroup.title}
          description={groupSubtitle(activeGroup)}
          slot={activeTemplateKey ? `anggaran-${activeTemplateKey}` : undefined}
          mood="love"
          actions={
            <>
              {activeGroup.canAdd ? (
                <Button size="md" icon={<Plus className="size-4" aria-hidden />} onClick={() => openCatat(activeGroup.key)}>
                  Tambah kebutuhan
                </Button>
              ) : (
                <Button size="md" icon={<Plus className="size-4" aria-hidden />} onClick={() => openCatat()}>
                  Catat
                </Button>
              )}
              {manageButton}
              <HelpButton steps={HELP_STEPS} />
            </>
          }
        >
          <EventSummary group={activeGroup} />
        </PageHero>
      ) : (
        <PageHero
          tone="butter"
          eyebrow="Keuangan pernikahan"
          title="Anggaran"
          accent="kita"
          description={overviewDescription}
          slot="anggaran-hero"
          mood="love"
          actions={
            <>
              <Button size="md" icon={<Plus className="size-4" aria-hidden />} onClick={() => openCatat()}>
                Catat
              </Button>
              {manageButton}
              <HelpButton steps={HELP_STEPS} />
            </>
          }
        >
          {!isEmpty && <BudgetSummary fin={fin} />}
        </PageHero>
      )}

      {import.meta.env.DEV && !eventsReady && (
        <p className="flex items-start gap-2 rounded-card border border-warning/30 bg-warning-soft px-4 py-3 text-meta text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Pengelompokan per acara belum aktif karena database belum diperbarui. Jalankan migration{' '}
            <code className="rounded bg-surface px-1">20261018000012_budget_events.sql</code> di Supabase.
          </span>
        </p>
      )}

      {eventsReady && events.length > 0 && !showOverviewTemplate && (
        <EventTabs
          events={events}
          showOrphans={orphanCount > 0}
          value={eventKey ?? ALL}
          onChange={selectTab}
          onManage={() => setManagerOpen(true)}
          counts={(key) => catsIn(key).length}
        />
      )}

      {/* Konten utama + kolom samping (Perlu dibayar, Bagi per acara, Jadwal bayar) mulai lg.
          Di HP urutannya: Perlu dibayar → konten → Bagi per acara → Jadwal bayar. */}
      <div
        className={cn(
          'grid grid-cols-1 gap-10',
          hasSide && 'lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-x-10 xl:grid-cols-[minmax(0,1fr)_26rem] xl:gap-x-14',
        )}
      >
        <div className="min-w-0 max-lg:order-2">
          {showOverviewTemplate ? (
            <StarterTemplate
              tone="butter"
              mood="love"
              title="Anggaran nikah siap pakai"
              description={`${allTemplateCount} kebutuhan${events.length > 0 ? ` untuk ${events.map((e) => e.name).join(', ')}` : ''} · total ${formatRupiahShort(allTemplateTotal)}`}
              items={allTemplatePreview}
              applying={applying === TEMPLATE_ALL}
              onApply={() => applyTemplate(TEMPLATE_ALL, allTargets)}
              secondary={
                <>
                  <Button variant="ghost" size="md" icon={<Plus className="size-4" aria-hidden />} onClick={() => openCatat()}>
                    Isi sendiri
                  </Button>
                  {eventsReady && (
                    <Button variant="ghost" size="md" icon={<Settings2 className="size-4" aria-hidden />} onClick={() => setManagerOpen(true)}>
                      Atur acara
                    </Button>
                  )}
                </>
              }
            />
          ) : activeGroup ? (
            <EventDetail
              key={activeGroup.key}
              group={activeGroup}
              summaries={catSummary}
              items={expenses.filter((e) => activeGroup.categories.some((c) => c.id === e.category_id))}
              onOpen={openCategory}
              onAdd={() => openCatat(activeGroup.key === NO_EVENT ? null : activeGroup.key)}
              onApplyTemplate={() => applyGroupTemplate(activeGroup.key)}
              applying={applying === activeGroup.key}
            />
          ) : (
            <Section
              eyebrow="Buku anggaran"
              title={events.length > 0 ? 'Semua acara' : 'Kebutuhan'}
              action={
                showSearch ? (
                  <SearchInput value={query} onChange={setQuery} placeholder="Cari kebutuhan" label="Cari kebutuhan di semua acara" className="hidden sm:block sm:w-64" />
                ) : undefined
              }
            >
              {/* HP: kolom cari selebar layar di bawah judul (di samping judul terlalu sempit). */}
              {showSearch && (
                <SearchInput value={query} onChange={setQuery} placeholder="Cari kebutuhan" label="Cari kebutuhan di semua acara" className="mb-4 sm:hidden" />
              )}
              {shownGroups.length > 0 ? (
                <CategoryList
                  groups={shownGroups}
                  summaries={catSummary}
                  onOpen={openCategory}
                  onAdd={(key) => openCatat(key === NO_EVENT ? null : key)}
                  onShow={selectTab}
                  onApplyTemplate={applyGroupTemplate}
                  applying={applying}
                  searching={q.length > 0}
                />
              ) : (
                <p className="border-b border-border/70 py-4 text-meta text-ink-muted">Tidak ada kebutuhan bernama "{query.trim()}".</p>
              )}
            </Section>
          )}
        </div>

        {hasSide && (
          <div className="contents lg:block lg:space-y-12">
            <DueList
              className="max-lg:order-1"
              payments={payments}
              vendorName={vendorName}
              onPay={(p) => setPayingId(p.id)}
              onShowAll={showAllPayments}
            />
            {showShare && (
              <EventShare
                className="max-lg:order-3"
                wide
                groups={allGroups}
                activeKey={activeGroup?.key}
                onSelect={selectTab}
                fin={activeGroup ? fin : undefined}
                onShowAll={activeGroup ? () => selectTab(ALL) : undefined}
              />
            )}
            <PaymentSchedule
              className="max-lg:order-4"
              payments={payments}
              vendorName={vendorName}
              open={scheduleOpen}
              onOpenChange={setScheduleChoice}
              onPay={(p) => setPayingId(p.id)}
            />
          </div>
        )}
      </div>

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
