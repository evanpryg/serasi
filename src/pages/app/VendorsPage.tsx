import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { BellRing, Check, ChevronRight, LayoutGrid, Plus, Rows3, Store } from 'lucide-react'
import { useWedding } from '@/auth/WorkspaceProvider'
import { useVendorsData } from '@/hooks/usePlanningData'
import { EASE_OUT, m } from '@/components/motion'
import { Button } from '@/components/ui/Button'
import { PageHero, Section, StarterTemplate, StatPill, type Tone } from '@/components/ui/Dream'
import { ErrorState, Skeleton } from '@/components/ui/Feedback'
import { HelpButton, ScrollChips, SearchInput, type ChipOption } from '@/components/ui/PageKit'
import { calculateFinance, upcomingPayments, type DuePayment } from '@/lib/finance'
import { PAYMENT_TYPE_LABEL, VENDOR_STAGE_LABEL, lateText } from '@/lib/financeLabels'
import { formatDateShort, formatRupiah, formatRupiahShort } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { Payment, WeddingVendor, WeddingVendorStatus } from '@/lib/database.types'
import { VENDOR_CATEGORIES, VendorSheet, vendorCategoryLabel } from './vendors/VendorSheet'
import { VENDOR_TEMPLATE } from './vendors/template'

type SheetState = { kind: 'add' } | { kind: 'vendor'; id: string } | null
type Filter = 'all' | 'deal' | 'urus' | 'lirik' | 'batal'
type View = 'grid' | 'table'
type Due = DuePayment & { payment?: Payment }

const SEARCH_THRESHOLD = 6
const VIEW_KEY = 'serasi:vendor-view'

const HELP_STEPS = [
  'Catat vendor yang kamu lirik beserta harga penawarannya.',
  'Ketuk vendor untuk menggeser tahapnya sampai Deal.',
  'Catat DP dan pelunasan di Jadwal bayar. Angkanya ikut masuk ke Anggaran.',
]

/** Urutan tampil di "Semua": yang sudah deal dulu, lalu yang sedang diurus, lalu yang dilirik. */
const STAGE_RANK: Record<WeddingVendorStatus, number> = { dipilih: 0, dipertimbangkan: 1, dihubungi: 2, kandidat: 3, dibatalkan: 4 }

/** Tahap ditandai titik kecil + teks (bukan pil berwarna). */
const STAGE_DOT: Record<WeddingVendorStatus, string> = {
  kandidat: 'bg-border-strong',
  dihubungi: 'bg-sky-ink',
  dipertimbangkan: 'bg-gold',
  dipilih: 'bg-success',
  dibatalkan: 'bg-ink-subtle',
}

const CATEGORY_TONE: Record<string, Tone> = {
  venue: 'lilac',
  katering: 'peach',
  dekorasi: 'mint',
  foto_video: 'sky',
  mua: 'blush',
  undangan: 'butter',
  hiburan: 'lilac',
  wedding_organizer: 'mint',
  lainnya: 'peach',
}

function categoryTone(key: string | null | undefined): Tone {
  return CATEGORY_TONE[key ?? ''] ?? 'peach'
}

function CategoryGlyph({ category, className }: { category: string | null | undefined; className?: string }) {
  const Icon = VENDOR_CATEGORIES.find((c) => c.key === category)?.icon ?? Store
  return <Icon className={className} aria-hidden />
}

function matchesFilter(v: WeddingVendor, f: Filter): boolean {
  if (f === 'all') return v.status !== 'dibatalkan'
  if (f === 'deal') return v.status === 'dipilih'
  if (f === 'urus') return v.status === 'dihubungi' || v.status === 'dipertimbangkan'
  if (f === 'lirik') return v.status === 'kandidat'
  return v.status === 'dibatalkan'
}

type VendorPay = { paidSum: number; contract: number | null; pct: number; left: number; paidCount: number }

function vendorPay(v: WeddingVendor, payments: Payment[]): VendorPay {
  const paid = payments.filter((p) => p.wedding_vendor_id === v.id && p.status === 'paid')
  const paidSum = paid.reduce((s, p) => s + p.amount, 0)
  const contract = v.contract_amount
  const pct = contract && contract > 0 ? Math.min(100, Math.round((paidSum / contract) * 100)) : 0
  return { paidSum, contract, pct, left: contract != null ? Math.max(contract - paidSum, 0) : 0, paidCount: paid.length }
}

/** Keterangan singkat: "penawaran", "DP lunas, belum Rp 12 jt", "lunas". */
function vendorStatusText(v: WeddingVendor, payments: Payment[]): string {
  if (v.status === 'dibatalkan') return 'Tidak jadi dipakai'
  if (v.status !== 'dipilih') return v.quoted_amount != null ? 'Harga penawaran' : 'Belum ada harga'
  if (v.contract_amount == null) return 'Harga deal belum diisi'
  const paid = payments.filter((p) => p.wedding_vendor_id === v.id && p.status === 'paid')
  const paidSum = paid.reduce((s, p) => s + p.amount, 0)
  const left = Math.max(v.contract_amount - paidSum, 0)
  if (paid.length === 0) return 'Belum dibayar'
  if (left === 0) return 'Lunas'
  const only = paid.length === 1 ? paid[0] : undefined
  const paidPart = only && only.payment_type !== 'lainnya' ? `${PAYMENT_TYPE_LABEL[only.payment_type]} lunas` : `Dibayar ${formatRupiahShort(paidSum)}`
  return `${paidPart}, belum ${formatRupiahShort(left)}`
}

function vendorPrice(v: WeddingVendor): number | null {
  return v.status === 'dipilih' ? (v.contract_amount ?? v.quoted_amount) : v.quoted_amount
}

/** Bawaan desktop: tabel buku besar. Grid hanya bila pernah dipilih. */
function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'table'
  } catch {
    return 'table'
  }
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

export function VendorsPage() {
  const wedding = useWedding()
  const location = useLocation()
  const { state, reload, createVendor, updateVendor, deleteVendor, createPayment, updatePayment, deletePayment, markPaymentPaid } = useVendorsData(wedding.id)
  const [sheet, setSheet] = useState<SheetState>(null)
  const [sheetKey, setSheetKey] = useState(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [view, setViewState] = useState<View>(readView)
  const [applying, setApplying] = useState(false)
  const [templateError, setTemplateError] = useState<string | null>(null)
  const handledKey = useRef<string | null>(null)
  const ready = state.status === 'ready'

  const baseUrl = `${location.pathname}${location.search}`
  function setHash(hash: string) {
    window.history.replaceState(window.history.state, '', `${baseUrl}${hash}`)
  }
  function openAdd() {
    setSheetKey((k) => k + 1)
    setSheet({ kind: 'add' })
  }
  function openVendor(id: string) {
    setSheetKey((k) => k + 1)
    setSheet({ kind: 'vendor', id })
    setHash(`#vendor-${id}`)
  }
  function closeSheet() {
    setSheet(null)
    setHash('')
  }
  function setView(v: View) {
    setViewState(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      // localStorage bisa diblokir; pilihan tetap berlaku untuk sesi ini.
    }
  }

  // Tautan dalam: #tambah membuka lembar tambah, #vendor-<id> membuka lembar vendor itu.
  useEffect(() => {
    if (!ready || handledKey.current === location.key) return
    handledKey.current = location.key
    const hash = location.hash
    if (hash === '#tambah') {
      setSheetKey((k) => k + 1)
      setSheet({ kind: 'add' })
    } else if (hash.startsWith('#vendor-')) {
      const id = decodeURIComponent(hash.slice('#vendor-'.length))
      if (state.data.vendors.some((v) => v.id === id)) {
        setSheetKey((k) => k + 1)
        setSheet({ kind: 'vendor', id })
      }
    }
    // state.data sengaja tidak jadi dependensi: hanya dibaca sekali per navigasi.
  }, [ready, location.key, location.hash])

  if (state.status === 'loading') {
    return (
      <div className="space-y-8 lg:space-y-10" aria-busy="true">
        <Skeleton className="h-56 rounded-card lg:h-72" />
        <Skeleton className="h-11 w-full max-w-md rounded-full" />
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14 rounded-xl" />
          ))}
        </div>
      </div>
    )
  }

  if (state.status === 'error') {
    return <ErrorState message="Gagal memuat daftar vendor." onRetry={() => void reload()} />
  }

  const data = state.data
  const { vendors, categories, payments } = data
  const active = vendors.filter((v) => v.status !== 'dibatalkan')
  const deals = vendors.filter((v) => v.status === 'dipilih')
  // Sama dengan Anggaran: kontrak dan sisa tagihan dari calculateFinance (rincian tidak memengaruhi dua angka ini).
  const finance = calculateFinance({ wedding, categories, expenses: [], vendors, payments })
  const vendorById = new Map(vendors.map((v) => [v.id, v]))
  const urgent = upcomingPayments(payments).find((p) => p.wedding_vendor_id && vendorById.has(p.wedding_vendor_id))
  const urgentPayment = urgent ? payments.find((p) => p.id === urgent.id) : undefined
  const urgentVendor = urgent?.wedding_vendor_id ? vendorById.get(urgent.wedding_vendor_id) : undefined

  // Semua pembayaran terjadwal milik vendor (termasuk yang terlambat), terdekat dulu.
  const allDue: Due[] = upcomingPayments(payments, new Date(), 36_500)
    .filter((d) => d.wedding_vendor_id && vendorById.has(d.wedding_vendor_id))
    .map((d) => ({ ...d, payment: payments.find((p) => p.id === d.id) }))
  // Pembayaran terjadwal berikutnya per vendor.
  const nextDue = new Map<string, Due>()
  for (const due of allDue) {
    if (due.wedding_vendor_id && !nextDue.has(due.wedding_vendor_id)) nextDue.set(due.wedding_vendor_id, due)
  }

  const q = query.trim().toLowerCase()
  const matches = (v: WeddingVendor) =>
    !q || [v.custom_name, v.service_scope, v.notes, vendorCategoryLabel(v.vendor_category)].some((f) => (f ?? '').toLowerCase().includes(q))
  const searched = vendors.filter(matches)
  const count = (f: Filter) => searched.filter((v) => matchesFilter(v, f)).length
  const cancelledCount = count('batal')
  const filterOptions: ChipOption<Filter>[] = [
    { value: 'all', label: 'Semua', count: count('all') },
    { value: 'deal', label: 'Deal', count: count('deal') },
    { value: 'urus', label: 'Diurus', count: count('urus') },
    { value: 'lirik', label: 'Dilirik', count: count('lirik') },
    ...(cancelledCount > 0 || filter === 'batal' ? [{ value: 'batal' as const, label: 'Batal', count: cancelledCount }] : []),
  ]
  const shown = searched.filter((v) => matchesFilter(v, filter)).sort((a, b) => STAGE_RANK[a.status] - STAGE_RANK[b.status])
  // Tetap tampil selama masih ada kata kunci, supaya pencarian aktif tidak tersembunyi setelah vendor dihapus.
  const canSearch = vendors.length > SEARCH_THRESHOLD || query !== ''
  const sheetVendor = sheet?.kind === 'vendor' ? vendorById.get(sheet.id) : undefined

  // Kebutuhan per kategori: sudah ada yang deal, masih dilirik, atau belum ada sama sekali.
  const coverage = VENDOR_CATEGORIES.filter((c) => c.key !== 'lainnya').map((c) => {
    const inCat = active.filter((v) => v.vendor_category === c.key)
    return { ...c, deal: inCat.find((v) => v.status === 'dipilih'), count: inCat.length }
  })
  const coveredCount = coverage.filter((c) => c.deal).length

  async function applyTemplate() {
    setApplying(true)
    setTemplateError(null)
    try {
      // Berurutan agar urutan tampil sama dengan template.
      for (const t of VENDOR_TEMPLATE) {
        await createVendor({ custom_name: t.custom_name, vendor_category: t.vendor_category, status: 'kandidat', notes: t.notes })
      }
    } catch {
      setTemplateError('Sebagian template gagal dipasang. Cek internetmu lalu coba lagi.')
    } finally {
      setApplying(false)
      void reload()
    }
  }

  function pickCategory(label: string) {
    setFilter('all')
    setQuery(label)
  }

  const urgentLate = urgent ? urgent.daysLeft < 0 : false

  return (
    <div className="space-y-8 lg:space-y-12">
      <PageHero
        title="Vendor"
        accent="andalan"
        eyebrow="Daftar vendor"
        tone="peach"
        mood="wink"
        slot="vendor-hero"
        description="Vendor yang masih diurus dan yang belum dibayar."
        actions={
          <>
            <Button size="lg" onClick={openAdd} aria-label="Tambah vendor" icon={<Plus className="size-4" aria-hidden />}>
              Tambah vendor
            </Button>
            <HelpButton steps={HELP_STEPS} />
          </>
        }
      >
        <div className="grid max-w-2xl grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4 lg:grid-cols-2 2xl:grid-cols-4">
          <StatPill size="sm" label="Dilirik & diurus" value={`${active.length - deals.length} vendor`} />
          <StatPill size="sm" label="Sudah deal" value={`${deals.length} dari ${active.length}`} />
          <StatPill size="sm" label="Nilai deal" value={formatRupiahShort(finance.contractTotal)} />
          <StatPill size="sm" label="Belum dibayar" value={formatRupiahShort(finance.outstandingBills)} />
        </div>
        {urgent && urgentPayment && urgentVendor && (
          <button
            type="button"
            onClick={() => openVendor(urgentVendor.id)}
            className={cn(
              'group mt-5 flex min-h-11 w-full max-w-2xl cursor-pointer items-center gap-2 border-t border-border pt-3 text-left text-meta font-semibold',
              focusRing,
              urgentLate ? 'text-danger' : 'text-primary',
            )}
          >
            <BellRing className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 line-clamp-2">
              {PAYMENT_TYPE_LABEL[urgentPayment.payment_type]} {urgentVendor.custom_name ?? vendorCategoryLabel(urgentVendor.vendor_category)}{' '}
              {urgentLate ? lateText(urgent.daysLeft) : `jatuh tempo ${lateText(urgent.daysLeft)}`}
            </span>
            <ChevronRight className="ml-auto size-4 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
          </button>
        )}
      </PageHero>

      {templateError && (
        <p role="alert" className="border-l-2 border-danger pl-3 text-meta text-danger">
          {templateError}
        </p>
      )}

      {vendors.length === 0 ? (
        <StarterTemplate
          tone="peach"
          mood="wink"
          title="Vendor yang biasa dibutuhkan"
          description="Delapan slot vendor penting. Ganti namanya dan isi harga setelah survei."
          items={VENDOR_TEMPLATE.map((t) => ({
            icon: <CategoryGlyph category={t.vendor_category} />,
            title: t.custom_name,
            meta: 'Dilirik · belum ada harga',
          }))}
          applying={applying}
          onApply={applyTemplate}
          secondary={
            <Button variant="secondary" size="lg" onClick={openAdd} icon={<Plus className="size-4" aria-hidden />}>
              Isi sendiri
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_24rem] xl:gap-12 2xl:grid-cols-[minmax(0,1fr)_24rem] 2xl:gap-16">
          <Section
            title="Semua vendor"
            eyebrow={`${shown.length} di daftar`}
            action={<ViewToggle value={view} onChange={setView} />}
            className="min-w-0"
          >
            <div aria-label="Daftar vendor" role="region" className="space-y-4">
              <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-3">
                <ScrollChips label="Saring tahap vendor" options={filterOptions} value={filter} onChange={setFilter} className="min-w-0 lg:flex-1" />
                {canSearch && (
                  <SearchInput label="Cari vendor" value={query} onChange={setQuery} placeholder="Cari nama, kategori, atau isi paket" className="min-w-0 lg:w-72" />
                )}
              </div>

              {shown.length === 0 ? (
                <div className="flex flex-col items-center gap-3 border-y border-border py-12 text-center">
                  <p className="font-display text-xl text-ink">{q ? 'Tidak ada vendor yang cocok' : 'Belum ada vendor di tahap ini'}</p>
                  {q ? (
                    <Button variant="secondary" onClick={() => setQuery('')}>
                      Hapus pencarian
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={() => setFilter('all')}>
                      Lihat semua
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  {/* HP & tablet: baris bergaris rambut. */}
                  <ul className="border-t border-border lg:hidden">
                    {shown.map((v, i) => (
                      <VendorRow key={v.id} vendor={v} index={i} payments={payments} due={nextDue.get(v.id)} onOpen={() => openVendor(v.id)} />
                    ))}
                  </ul>
                  {/* Desktop: buku besar (bawaan) atau grid entri ringkas. */}
                  {view === 'table' ? (
                    <VendorTable vendors={shown} payments={payments} nextDue={nextDue} onOpen={openVendor} />
                  ) : (
                    <VendorGrid vendors={shown} payments={payments} nextDue={nextDue} onOpen={openVendor} />
                  )}
                </>
              )}
            </div>
          </Section>

          <aside aria-label="Ringkasan vendor" className="grid min-w-0 grid-cols-1 content-start gap-10 lg:grid-cols-2 lg:gap-12 xl:grid-cols-1">
            {allDue.length > 0 && (
              <Section title="Bayar berikutnya" eyebrow="Jadwal bayar">
                <ol className="divide-y divide-border/70">
                  {allDue.slice(0, 5).map((d) => {
                    const v = d.wedding_vendor_id ? vendorById.get(d.wedding_vendor_id) : undefined
                    if (!v) return null
                    const [day, month] = formatDateShort(d.due_date).split(' ')
                    const late = d.daysLeft < 0
                    return (
                      <li key={d.id}>
                        <button type="button" onClick={() => openVendor(v.id)} className={cn('group flex min-h-16 w-full cursor-pointer items-center gap-4 py-3 text-left', focusRing)}>
                          <span className="flex w-10 shrink-0 flex-col items-center leading-none" aria-hidden>
                            <span className="font-display text-[1.625rem] text-ink tabular">{day}</span>
                            <span className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-gold-text">{month}</span>
                          </span>
                          <span className="min-w-0 flex-1 border-l border-border pl-4">
                            <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink transition-colors group-hover:text-primary">
                              {v.custom_name ?? vendorCategoryLabel(v.vendor_category)}
                            </span>
                            <span className={cn('block truncate text-xs', late ? 'font-semibold text-danger' : d.daysLeft <= 14 ? 'font-semibold text-warning' : 'text-ink-muted')}>
                              {d.payment ? PAYMENT_TYPE_LABEL[d.payment.payment_type] : 'Bayar'} · {lateText(d.daysLeft)}
                            </span>
                          </span>
                          <span className="shrink-0 font-num text-sm font-semibold text-ink">{formatRupiahShort(d.amount)}</span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              </Section>
            )}

            <Section title="Kebutuhan vendor" eyebrow={`${coveredCount} dari ${coverage.length} sudah deal`}>
              <ul className="grid grid-cols-1 gap-x-8 divide-y divide-border/70 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-1 lg:divide-y">
                {coverage.map((c) => {
                  const tone = categoryTone(c.key)
                  const onClick = c.deal ? () => openVendor(c.deal!.id) : c.count > 0 ? () => pickCategory(c.label) : openAdd
                  return (
                    <li key={c.key} className="min-w-0 sm:border-b sm:border-border/70 lg:border-b-0">
                      <button type="button" onClick={onClick} className={cn('group flex min-h-12 w-full cursor-pointer items-center gap-3 py-2 text-left', focusRing, `tone-${tone}`)}>
                        <CategoryGlyph category={c.key} className="size-4 shrink-0 text-[color:var(--tone-ink)]" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm text-ink transition-colors group-hover:text-primary">{c.label}</span>
                          {c.deal && (
                            <span className="mt-0.5 flex min-w-0 items-start gap-1 text-xs font-semibold text-success">
                              <Check className="mt-px size-3.5 shrink-0" aria-hidden />
                              <span className="line-clamp-2">{c.deal.custom_name ?? 'Deal'}</span>
                            </span>
                          )}
                        </span>
                        {c.deal ? null : c.count > 0 ? (
                          <span className="shrink-0 text-xs text-ink-muted tabular">{c.count} dilirik</span>
                        ) : (
                          <span className="shrink-0 text-xs text-ink-subtle">Belum ada</span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </Section>
          </aside>
        </div>
      )}

      {sheet && (sheet.kind === 'add' || sheetVendor) && (
        <VendorSheet
          key={sheetKey}
          open
          onClose={closeSheet}
          vendor={sheet.kind === 'vendor' ? (sheetVendor ?? null) : null}
          data={data}
          api={{ createVendor, updateVendor, deleteVendor, createPayment, updatePayment, deletePayment, markPaymentPaid }}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Bagian kecil
// ---------------------------------------------------------------------------

/** Tahap vendor: titik kecil + label (tanpa latar berwarna). */
function StageMark({ status, className }: { status: WeddingVendorStatus; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-semibold', status === 'dipilih' ? 'text-success' : 'text-ink-muted', className)}>
      <span aria-hidden className={cn('size-1.5 rounded-full', STAGE_DOT[status])} />
      {VENDOR_STAGE_LABEL[status]}
    </span>
  )
}

function PayBar({ pct, className }: { pct: number; className?: string }) {
  return (
    <span className={cn('block h-[3px] overflow-hidden rounded-full bg-border/70', className)} aria-hidden>
      <m.span
        className="block h-full rounded-full bg-success"
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.2 }}
      />
    </span>
  )
}

function ViewToggle({ value, onChange }: { value: View; onChange: (v: View) => void }) {
  const options: { value: View; label: string; Icon: typeof LayoutGrid }[] = [
    { value: 'table', label: 'Tampilan tabel', Icon: Rows3 },
    { value: 'grid', label: 'Tampilan grid', Icon: LayoutGrid },
  ]
  return (
    <div role="radiogroup" aria-label="Pilih tampilan" className="hidden shrink-0 items-center gap-0.5 rounded-full border border-border p-0.5 lg:flex">
      {options.map(({ value: v, label, Icon }) => {
        const active = v === value
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => onChange(v)}
            className={cn(
              'relative flex size-10 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
              active ? 'text-ink' : 'text-ink-subtle hover:text-ink',
            )}
          >
            {active && <m.span layoutId="vendor-view-pill" className="absolute inset-0 rounded-full bg-surface ring-1 ring-border-strong" aria-hidden />}
            <Icon className="relative size-4" aria-hidden />
          </button>
        )
      })}
    </div>
  )
}

function DueText({ due, className }: { due?: Due; className?: string }) {
  if (!due) return null
  const late = due.daysLeft < 0
  const type = due.payment ? PAYMENT_TYPE_LABEL[due.payment.payment_type] : 'Bayar'
  return (
    <span className={cn('block truncate text-xs font-semibold', late ? 'text-danger' : due.daysLeft <= 14 ? 'text-warning' : 'text-ink-muted', className)}>
      {type} {lateText(due.daysLeft)}
    </span>
  )
}

/** Satu baris vendor (HP & tablet). */
function VendorRow({ vendor: v, index, payments, due, onOpen }: { vendor: WeddingVendor; index: number; payments: Payment[]; due?: Due; onOpen: () => void }) {
  const tone = categoryTone(v.vendor_category)
  const price = vendorPrice(v)
  const pay = vendorPay(v, payments)
  const isDeal = v.status === 'dipilih'
  const cancelled = v.status === 'dibatalkan'
  return (
    <m.li
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT, delay: Math.min(index, 10) * 0.025 }}
      className="border-b border-border/70"
    >
      <button
        type="button"
        id={`vendor-row-${v.id}`}
        onClick={onOpen}
        className={cn('group flex min-h-16 w-full cursor-pointer items-center gap-3 py-3 text-left', focusRing, `tone-${tone}`, cancelled && 'opacity-70')}
      >
        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-[color:var(--tone-ink)]">
          <CategoryGlyph category={v.vendor_category} className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-body font-semibold leading-tight text-ink">{v.custom_name ?? 'Tanpa nama'}</span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
            <StageMark status={v.status} />
            <span aria-hidden className="text-border-strong">·</span>
            <span className="truncate">{vendorCategoryLabel(v.vendor_category)}</span>
          </span>
          {due ? <DueText due={due} className="mt-0.5" /> : isDeal && <span className="mt-0.5 block truncate text-xs text-ink-muted">{vendorStatusText(v, payments)}</span>}
        </span>
        <span className="flex w-[5.5rem] shrink-0 flex-col items-end">
          {price != null ? (
            <span className="block max-w-full truncate font-num text-sm font-semibold text-ink">{formatRupiahShort(price)}</span>
          ) : (
            <span className="block text-xs text-ink-subtle">Belum ada harga</span>
          )}
          {isDeal && pay.contract != null && pay.contract > 0 && (
            <>
              <PayBar pct={pay.pct} className="mt-1.5 w-full" />
              <span className="mt-1 text-xs text-ink-muted tabular">{pay.pct}% dibayar</span>
            </>
          )}
        </span>
      </button>
    </m.li>
  )
}

type ListProps = {
  vendors: WeddingVendor[]
  payments: Payment[]
  nextDue: Map<string, Due>
  onOpen: (id: string) => void
}

const TH = 'py-3 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-subtle'

/** Buku besar vendor (desktop): garis rambut, tanpa kartu. */
function VendorTable({ vendors, payments, nextDue, onOpen }: ListProps) {
  const total = vendors.reduce((s, v) => s + (vendorPrice(v) ?? 0), 0)
  return (
    <div className="hidden overflow-x-auto lg:block">
      <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
        <caption className="sr-only">Daftar vendor. Klik baris untuk membuka rincian.</caption>
        <thead>
          <tr className="border-y border-border">
            <th scope="col" className={cn(TH, 'w-12 pl-1')}>
              No.
            </th>
            <th scope="col" className={TH}>
              Vendor
            </th>
            <th scope="col" className={cn(TH, 'w-36')}>
              Tahap
            </th>
            <th scope="col" className={cn(TH, 'w-40 text-right')}>
              Harga
            </th>
            <th scope="col" className={cn(TH, 'w-56 pl-4')}>
              Pembayaran
            </th>
            <th scope="col" className={cn(TH, 'w-44')}>
              Bayar berikutnya
            </th>
            <th scope="col" className="w-10 py-3">
              <span className="sr-only">Buka</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {vendors.map((v, i) => {
            const tone = categoryTone(v.vendor_category)
            const price = vendorPrice(v)
            const pay = vendorPay(v, payments)
            const isDeal = v.status === 'dipilih'
            const due = nextDue.get(v.id)
            return (
              <m.tr
                key={v.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: EASE_OUT, delay: Math.min(i, 12) * 0.025 }}
                onClick={() => onOpen(v.id)}
                className={cn('group cursor-pointer border-b border-border/70 transition-colors hover:bg-surface/70', `tone-${tone}`, v.status === 'dibatalkan' && 'opacity-70')}
              >
                <td className="py-4 pl-1 pr-4 align-top font-display text-base italic text-gold-text tabular">{String(i + 1).padStart(2, '0')}</td>
                <td className="py-4 pr-4">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpen(v.id)
                    }}
                    className={cn('block max-w-[22rem] cursor-pointer truncate rounded text-left font-display text-[1.125rem] leading-snug text-ink transition-colors group-hover:text-primary', focusRing)}
                  >
                    {v.custom_name ?? 'Tanpa nama'}
                  </button>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-ink-muted">
                    <CategoryGlyph category={v.vendor_category} className="size-3.5 shrink-0 text-[color:var(--tone-ink)]" />
                    {vendorCategoryLabel(v.vendor_category)}
                  </p>
                </td>
                <td className="py-4 pr-4">
                  <StageMark status={v.status} />
                </td>
                <td className="py-4 pr-4 text-right font-num font-semibold text-ink">
                  {price != null ? formatRupiah(price) : <span className="font-sans font-normal text-ink-subtle">Belum ada</span>}
                </td>
                <td className="py-4 pl-4 pr-4">
                  {isDeal && pay.contract != null && pay.contract > 0 && <PayBar pct={pay.pct} className="mb-1.5" />}
                  <span className="block truncate text-xs text-ink-muted">
                    {isDeal && pay.contract ? <span className="font-semibold text-ink tabular">{pay.pct}% · </span> : null}
                    {vendorStatusText(v, payments)}
                  </span>
                </td>
                <td className="py-4 pr-4">{due ? <DueText due={due} /> : <span className="text-xs text-ink-subtle">-</span>}</td>
                <td className="py-4 text-ink-subtle">
                  <ChevronRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
                </td>
              </m.tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr className="border-b border-border-strong">
            <td />
            <td colSpan={2} className="py-3 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-subtle">
              Jumlah · <span className="tabular">{vendors.length} vendor</span>
            </td>
            <td className="py-3 pr-4 text-right font-num text-base font-semibold text-ink">{formatRupiah(total)}</td>
            <td colSpan={3} />
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

/** Grid entri ringkas (desktop, opsional): garis rambut di atas tiap entri, tanpa kotak. */
function VendorGrid({ vendors, payments, nextDue, onOpen }: ListProps) {
  return (
    <ul className="hidden gap-x-8 lg:grid lg:grid-cols-3 2xl:grid-cols-4">
      {vendors.map((v, i) => {
        const tone = categoryTone(v.vendor_category)
        const price = vendorPrice(v)
        const pay = vendorPay(v, payments)
        const isDeal = v.status === 'dipilih'
        return (
          <m.li
            key={v.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE_OUT, delay: Math.min(i, 12) * 0.03 }}
            className="min-w-0 border-t border-border"
          >
            <button
              type="button"
              onClick={() => onOpen(v.id)}
              className={cn('group flex h-full w-full cursor-pointer flex-col py-5 text-left', focusRing, `tone-${tone}`, v.status === 'dibatalkan' && 'opacity-70')}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-ink-subtle">
                  <CategoryGlyph category={v.vendor_category} className="size-3.5 shrink-0 text-[color:var(--tone-ink)]" />
                  <span className="truncate">{vendorCategoryLabel(v.vendor_category)}</span>
                </span>
                <StageMark status={v.status} />
              </span>
              <span className="mt-2.5 line-clamp-2 font-display text-[1.375rem] leading-tight text-ink transition-colors group-hover:text-primary">
                {v.custom_name ?? 'Tanpa nama'}
              </span>
              <span className="mt-auto block pt-5">
                <span className="flex items-end justify-between gap-3">
                  {price != null ? (
                    <span className="truncate font-num text-lg font-semibold text-ink">{formatRupiahShort(price)}</span>
                  ) : (
                    <span className="text-meta text-ink-subtle">Belum ada harga</span>
                  )}
                  <ChevronRight className="mb-1 size-4 shrink-0 text-ink-subtle transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
                </span>
                {isDeal && pay.contract != null && pay.contract > 0 && <PayBar pct={pay.pct} className="mt-2" />}
                <span className="mt-1.5 block truncate text-xs text-ink-muted">
                  {isDeal && pay.contract ? `${pay.pct}% · ` : ''}
                  {vendorStatusText(v, payments)}
                </span>
                <DueText due={nextDue.get(v.id)} className="mt-0.5" />
              </span>
            </button>
          </m.li>
        )
      })}
    </ul>
  )
}
