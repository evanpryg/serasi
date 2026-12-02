import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { ChevronRight, Plus, Search } from 'lucide-react'
import { useWedding } from '@/auth/WorkspaceProvider'
import { useVendorsData } from '@/hooks/usePlanningData'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Disclosure, IconButton, ListCard, ListRow, PageHeader, SearchInput, SectionLabel, SummaryCard } from '@/components/ui/PageKit'
import { calculateFinance, upcomingPayments } from '@/lib/finance'
import { PAYMENT_TYPE_LABEL, lateText } from '@/lib/financeLabels'
import { formatRupiahShort } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { Payment, WeddingVendor } from '@/lib/database.types'
import { VendorCategoryIcon, VendorSheet, vendorCategoryLabel } from './vendors/VendorSheet'

type SheetState = { kind: 'add' } | { kind: 'vendor'; id: string } | null

const SEARCH_THRESHOLD = 8

/** Meta baris vendor: "Katering · penawaran" atau "Katering · DP lunas, belum Rp 12 jt". */
function vendorMeta(v: WeddingVendor, payments: Payment[]): string {
  const cat = vendorCategoryLabel(v.vendor_category)
  if (v.status === 'dibatalkan') return cat
  if (v.status !== 'dipilih') return v.quoted_amount != null ? `${cat} · penawaran` : `${cat} · belum ada harga`
  if (v.contract_amount == null) return `${cat} · harga deal belum diisi`
  const paid = payments.filter((p) => p.wedding_vendor_id === v.id && p.status === 'paid')
  const paidSum = paid.reduce((s, p) => s + p.amount, 0)
  const left = Math.max(v.contract_amount - paidSum, 0)
  if (paid.length === 0) return `${cat} · belum dibayar`
  if (left === 0) return `${cat} · lunas`
  const only = paid.length === 1 ? paid[0] : undefined
  const paidPart = only && only.payment_type !== 'lainnya' ? `${PAYMENT_TYPE_LABEL[only.payment_type]} lunas` : `dibayar ${formatRupiahShort(paidSum)}`
  return `${cat} · ${paidPart}, belum ${formatRupiahShort(left)}`
}

function vendorPrice(v: WeddingVendor): number | null {
  return v.status === 'dipilih' ? (v.contract_amount ?? v.quoted_amount) : v.quoted_amount
}

export function VendorsPage() {
  const wedding = useWedding()
  const location = useLocation()
  const { state, reload, createVendor, updateVendor, deleteVendor, createPayment, updatePayment, deletePayment, markPaymentPaid } = useVendorsData(wedding.id)
  const [sheet, setSheet] = useState<SheetState>(null)
  const [sheetKey, setSheetKey] = useState(0)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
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
  },[ready, location.key, location.hash])

  if (state.status === 'loading') {
    return (
      <div className="space-y-5 lg:space-y-8" aria-busy="true">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-32 rounded-card" />
        <div className="space-y-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-56 rounded-card" />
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

  const q = query.trim().toLowerCase()
  const matches = (v: WeddingVendor) =>
    !q || [v.custom_name, v.service_scope, v.notes, vendorCategoryLabel(v.vendor_category)].some((f) => (f ?? '').toLowerCase().includes(q))
  const shown = vendors.filter(matches)
  const groups = [
    { key: 'deal', label: 'Deal', items: shown.filter((v) => v.status === 'dipilih') },
    { key: 'urus', label: 'Sedang diurus', items: shown.filter((v) => v.status === 'dihubungi' || v.status === 'dipertimbangkan') },
    { key: 'lirik', label: 'Dilirik', items: shown.filter((v) => v.status === 'kandidat') },
  ].filter((g) => g.items.length > 0)
  const cancelled = shown.filter((v) => v.status === 'dibatalkan')
  const canSearch = vendors.length > SEARCH_THRESHOLD

  const row = (v: WeddingVendor) => {
    const price = vendorPrice(v)
    return (
      <ListRow
        key={v.id}
        id={`vendor-row-${v.id}`}
        leading={<VendorCategoryIcon category={v.vendor_category} />}
        title={v.custom_name ?? 'Tanpa nama'}
        meta={vendorMeta(v, payments)}
        trailing={price != null ? formatRupiahShort(price) : null}
        onClick={() => openVendor(v.id)}
      />
    )
  }

  const sheetVendor = sheet?.kind === 'vendor' ? vendorById.get(sheet.id) : undefined

  return (
    <div className="space-y-5 lg:space-y-8">
      <PageHeader
        title="Vendor"
        description="Vendor yang masih diurus dan yang belum dibayar."
        help={[
          'Catat vendor yang kamu lirik beserta harga penawarannya.',
          'Ketuk vendor untuk menggeser tahapnya sampai Deal.',
          'Catat DP dan pelunasan di Jadwal bayar. Angkanya ikut masuk ke Anggaran.',
        ]}
        actions={
          <>
            {canSearch && (
              <IconButton label="Cari vendor" aria-expanded={searchOpen} onClick={() => setSearchOpen((o) => !o)}>
                <Search className="size-5" aria-hidden />
              </IconButton>
            )}
            <Button size="md" onClick={openAdd} aria-label="Tambah vendor" icon={<Plus className="size-4" aria-hidden />}>
              Vendor
            </Button>
          </>
        }
      />

      {vendors.length === 0 ? (
        <EmptyState
          title="Belum ada vendor"
          description="Mulai dari vendor yang paling penting dulu, misalnya venue dan katering."
          action={
            <Button onClick={openAdd} icon={<Plus className="size-4" aria-hidden />}>
              Tambah vendor pertama
            </Button>
          }
        />
      ) : (
        <>
          <SummaryCard
            label="Sudah deal"
            value={`${deals.length} dari ${active.length} vendor`}
            sub={`Kontrak ${formatRupiahShort(finance.contractTotal)} · belum dibayar ${formatRupiahShort(finance.outstandingBills)}`}
            note={
              urgent && urgentPayment && urgentVendor ? (
                <button
                  type="button"
                  onClick={() => openVendor(urgentVendor.id)}
                  className={cn(
                    '-my-2 flex min-h-11 w-full cursor-pointer items-center gap-1 text-left font-semibold hover:underline',
                    urgent.daysLeft < 0 ? 'text-danger' : 'text-primary',
                  )}
                >
                  <span className="min-w-0 flex-1">
                    {PAYMENT_TYPE_LABEL[urgentPayment.payment_type]} {urgentVendor.custom_name ?? vendorCategoryLabel(urgentVendor.vendor_category)}{' '}
                    {urgent.daysLeft < 0 ? lateText(urgent.daysLeft) : `jatuh tempo ${lateText(urgent.daysLeft)}`}
                  </span>
                  <ChevronRight className="size-4 shrink-0" aria-hidden />
                </button>
              ) : undefined
            }
          />

          {canSearch && searchOpen && (
            <SearchInput label="Cari vendor" value={query} onChange={setQuery} placeholder="Cari nama, kategori, atau isi paket" autoFocus />
          )}

          {groups.length === 0 && cancelled.length === 0 ? (
            <EmptyState
              title="Tidak ada vendor yang cocok"
              description="Coba kata kunci lain."
              action={
                <Button variant="secondary" onClick={() => setQuery('')}>
                  Hapus pencarian
                </Button>
              }
            />
          ) : (
            <div className="space-y-5 lg:space-y-6">
              {groups.map((g) => (
                <section key={g.key} aria-labelledby={`vendor-group-${g.key}`}>
                  <SectionLabel id={`vendor-group-${g.key}`}>
                    {g.label} <span className="ml-1 font-normal text-ink-subtle tabular">{g.items.length}</span>
                  </SectionLabel>
                  <ListCard>{g.items.map(row)}</ListCard>
                </section>
              ))}

              {cancelled.length > 0 && (
                <Card className="overflow-hidden">
                  <Disclosure summary={`Batal (${cancelled.length})`}>
                    <div className="divide-y divide-border border-t border-border">{cancelled.map(row)}</div>
                  </Disclosure>
                </Card>
              )}
            </div>
          )}
        </>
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
