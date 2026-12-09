import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { Navigate } from 'react-router'
import { Check, Crown, Inbox, RefreshCw, Search, ShieldAlert, Users, X } from 'lucide-react'
import { EASE_OUT, m } from '@/components/motion'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Card'
import { Alert, EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { ChipGroup, Segmented } from '@/components/ui/PageKit'
import { PageHero } from '@/components/ui/Dream'
import { inputClass } from '@/components/ui/Field'
import { cn } from '@/lib/cn'
import { usePremium } from '@/hooks/usePremium'
import { db } from '@/lib/supabase'
import { formatDate, formatRupiah } from '@/lib/format'
import type { AdminPaymentOrder, AdminWorkspaceItem, PaymentOrderStatus } from '@/lib/database.types'

type Filter = 'awaiting_verification' | 'pending' | 'paid' | 'all'
type MainTab = 'orders' | 'workspaces'

const timeFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

const STATUS: Record<PaymentOrderStatus, { label: string; tone: 'gold' | 'neutral' | 'success' | 'danger' }> = {
  awaiting_verification: { label: 'Perlu dicek', tone: 'gold' },
  pending: { label: 'Belum bayar', tone: 'neutral' },
  paid: { label: 'Lunas', tone: 'success' },
  rejected: { label: 'Ditolak', tone: 'danger' },
  expired: { label: 'Kedaluwarsa', tone: 'neutral' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
}

/** Tabel di layar lebar (>=1024px), kartu ringkas di HP. */
const DESKTOP_QUERY = '(min-width: 64rem)'
function subscribeDesktop(cb: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}
function useIsDesktop() {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  )
}

/** Tabel editorial: tanpa kartu, garis rambut atas-bawah, kepala kolom eyebrow. */
const tableShell = 'border-y border-border'
const thClass = 'eyebrow border-b border-border px-4 py-3 text-left first:pl-0 last:pr-0'
const tdClass = 'px-4 py-4 align-top first:pl-0 last:pr-0'
const rowClass = 'border-t border-border/60 transition-colors hover:bg-active/40'
/** Daftar ringkas HP: baris bergaris rambut, dua kolom mulai sm. */
const mobileList = 'grid grid-cols-1 border-t border-border sm:grid-cols-2 sm:gap-x-8'

/** Khusus admin aplikasi: verifikasi bukti pembayaran QRIS dan kelola hak Premium user. */
export function AdminPaymentsPage() {
  const { isAdmin, loading } = usePremium()
  const [tab, setTab] = useState<MainTab>('orders')

  if (loading) return <Skeleton className="h-64 rounded-card" />
  if (!isAdmin) return <Navigate to="/app/dashboard" replace />

  return (
    <div className="space-y-6 lg:space-y-10">
      <PageHero
        tone="sky"
        eyebrow="Khusus admin"
        title="Panel"
        accent="admin"
        mood="think"
        description={
          tab === 'orders'
            ? 'Cocokkan nominal unik dengan dana masuk di aplikasi merchant QRIS, lalu tandai lunas.'
            : 'Semua workspace dan status Premium. Aktifkan atau cabut Premium secara manual.'
        }
      >
        <h2 className="sr-only">{tab === 'orders' ? 'Verifikasi pembayaran' : 'Akun Premium'}</h2>
        <Segmented<MainTab>
          label="Bagian panel admin"
          className="max-w-sm lg:max-w-xs"
          asTabs={{ idPrefix: 'admin-tab', panelId: 'admin-panel' }}
          options={[
            { value: 'orders', label: 'Pesanan' },
            { value: 'workspaces', label: 'Akun Premium' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </PageHero>

      <div id="admin-panel" role="tabpanel" aria-labelledby={`admin-tab-${tab}`}>
        {tab === 'orders' ? <OrdersTab /> : <WorkspacesTab />}
      </div>
    </div>
  )
}

function OrdersTab() {
  const isDesktop = useIsDesktop()
  const [filter, setFilter] = useState<Filter>('awaiting_verification')
  const [rows, setRows] = useState<AdminPaymentOrder[] | null>(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    setFailed(false)
    const { data, error } = await db().rpc('admin_payment_orders', { p_status: filter === 'all' ? null : filter })
    if (error) return setFailed(true)
    setRows(data ?? [])
  }, [filter])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <ChipGroup<Filter>
          label="Saring status pembayaran"
          value={filter}
          onChange={(v) => {
            setRows(null)
            setFilter(v)
          }}
          options={[
            { value: 'awaiting_verification', label: 'Perlu dicek' },
            { value: 'pending', label: 'Belum bayar' },
            { value: 'paid', label: 'Lunas' },
            { value: 'all', label: 'Semua' },
          ]}
        />
        <div className="flex items-center gap-3">
          {rows && <span className="text-meta font-semibold text-ink-muted tabular">{rows.length} pesanan</span>}
          <Button variant="secondary" onClick={() => void load()} icon={<RefreshCw className="size-4" aria-hidden />}>
            Muat ulang
          </Button>
        </div>
      </div>

      {failed ? (
        <ErrorState message="Daftar pembayaran gagal dimuat. Pastikan migration pembayaran sudah dijalankan di Supabase." onRetry={() => void load()} />
      ) : rows == null ? (
        <Skeleton className="h-48 rounded-card" />
      ) : rows.length === 0 ? (
        <EmptyState icon={<Inbox aria-hidden />} title="Tidak ada pembayaran" description="Belum ada pembayaran dengan status ini." />
      ) : isDesktop ? (
        <div className={tableShell}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-sm">
              <caption className="sr-only">Daftar pembayaran</caption>
              <thead>
                <tr>
                  <th scope="col" className={thClass}>Nominal</th>
                  <th scope="col" className={thClass}>Workspace & pemesan</th>
                  <th scope="col" className={thClass}>Nama pembayar</th>
                  <th scope="col" className={thClass}>Waktu</th>
                  <th scope="col" className={thClass}>Status</th>
                  <th scope="col" className={cn(thClass, 'text-right')}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <OrderTableRow key={r.id} row={r} onDone={load} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <ul className={mobileList}>
          {rows.map((r, i) => (
            <m.li key={r.id} className="border-b border-border/70" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE_OUT, delay: Math.min(i, 8) * 0.04 }}>
              <OrderCard row={r} onDone={load} />
            </m.li>
          ))}
        </ul>
      )}
    </div>
  )
}

function WorkspacesTab() {
  const isDesktop = useIsDesktop()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<AdminWorkspaceItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)

  const load = useCallback(async () => {
    setFailed(false)
    setActionError(null)
    const { data, error } = await db().rpc('admin_list_workspaces', { p_search: query.trim() || null })
    if (error) return setFailed(true)
    setItems(data ?? [])
  }, [query])

  useEffect(() => {
    void load()
  }, [load])

  const handleToggle = async (weddingId: string, currentPremium: boolean, title: string) => {
    setActionError(null)
    setActionSuccess(null)
    const nextState = !currentPremium
    const confirmed = window.confirm(
      nextState
        ? `Aktifkan paket Premium untuk workspace "${title}"?`
        : `Cabut status Premium dari workspace "${title}"?`,
    )
    if (!confirmed) return

    const { error } = await db().rpc('admin_set_wedding_premium', {
      p_wedding_id: weddingId,
      p_is_premium: nextState,
    })

    if (error) {
      setActionError(`Gagal memperbarui status: ${error.message}`)
      return
    }

    setActionSuccess(`Status Premium untuk "${title}" berhasil ${nextState ? 'diaktifkan' : 'dinonaktifkan'}.`)
    void load()
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setQuery(search)
        }}
        className="flex flex-wrap gap-2"
      >
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Cari workspace"
            placeholder="Nama pernikahan atau email"
            className={cn(inputClass, 'pl-11 placeholder:text-ink-subtle')}
          />
        </div>
        <Button type="submit" variant="secondary">
          Cari
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setSearch('')
            setQuery('')
          }}
        >
          Reset
        </Button>
      </form>

      {actionError && <Alert tone="danger">{actionError}</Alert>}
      {actionSuccess && <Alert tone="success">{actionSuccess}</Alert>}

      {failed ? (
        <ErrorState message="Gagal memuat daftar workspace. Pastikan migration 20261014000010_admin_evanpray.sql sudah dijalankan di Supabase." onRetry={() => void load()} />
      ) : items == null ? (
        <Skeleton className="h-48 rounded-card" />
      ) : items.length === 0 ? (
        <EmptyState icon={<Users aria-hidden />} title="Tidak ada workspace" description="Tidak ditemukan workspace pernikahan sesuai kriteria pencarian." />
      ) : isDesktop ? (
        <div className={tableShell}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-sm">
              <caption className="sr-only">Daftar workspace</caption>
              <thead>
                <tr>
                  <th scope="col" className={thClass}>Workspace</th>
                  <th scope="col" className={thClass}>Pemilik</th>
                  <th scope="col" className={thClass}>Pasangan</th>
                  <th scope="col" className={thClass}>Status</th>
                  <th scope="col" className={cn(thClass, 'text-right')}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((w) => (
                  <tr key={w.wedding_id} className={rowClass}>
                    <td className={tdClass}>
                      <p className="text-body font-semibold text-ink">{w.title}</p>
                      <p className="text-xs text-ink-subtle">Dibuat {formatDate(w.created_at.slice(0, 10))}</p>
                    </td>
                    <td className={tdClass}>
                      <p className="text-ink">{w.owner_name ?? '-'}</p>
                      <p className="text-xs text-ink-muted">{w.owner_email ?? '-'}</p>
                    </td>
                    <td className={tdClass}>
                      {w.partner_email ? (
                        <>
                          <p className="text-ink">{w.partner_name ?? '-'}</p>
                          <p className="text-xs text-ink-muted">{w.partner_email}</p>
                        </>
                      ) : (
                        <span className="text-ink-subtle">-</span>
                      )}
                    </td>
                    <td className={tdClass}>
                      <Badge tone={w.is_premium ? 'success' : 'neutral'}>{w.is_premium ? 'Premium' : 'Gratis'}</Badge>
                      {w.is_premium && w.activated_at && <p className="mt-1 text-xs text-ink-subtle">Sejak {formatDate(w.activated_at.slice(0, 10))}</p>}
                    </td>
                    <td className={cn(tdClass, 'text-right')}>
                      <Button
                        variant={w.is_premium ? 'danger' : 'primary'}
                        icon={w.is_premium ? <ShieldAlert className="size-4" aria-hidden /> : <Crown className="size-4" aria-hidden />}
                        onClick={() => void handleToggle(w.wedding_id, w.is_premium, w.title)}
                      >
                        {w.is_premium ? 'Cabut Premium' : 'Aktifkan Premium'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <ul className={mobileList}>
          {items.map((w) => (
            <li key={w.wedding_id} className="flex flex-col gap-3 border-b border-border/70 py-4">
              <div className="min-w-0 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 truncate text-body font-semibold leading-snug text-ink">{w.title}</h3>
                  <Badge tone={w.is_premium ? 'success' : 'neutral'}>{w.is_premium ? 'Premium' : 'Gratis'}</Badge>
                </div>
                <div className="space-y-0.5 text-xs text-ink-muted">
                  <p className="truncate">
                    <strong className="text-ink">Pemilik:</strong> {w.owner_name ?? '-'} ({w.owner_email ?? '-'})
                  </p>
                  {w.partner_email && (
                    <p className="truncate">
                      <strong className="text-ink">Pasangan:</strong> {w.partner_name ?? '-'} ({w.partner_email})
                    </p>
                  )}
                  <p className="text-ink-subtle">
                    Dibuat: {formatDate(w.created_at.slice(0, 10))}
                    {w.is_premium && w.activated_at && ` · Premium aktif sejak: ${formatDate(w.activated_at.slice(0, 10))}`}
                  </p>
                </div>
              </div>
              <Button
                className="w-full sm:w-auto sm:self-start"
                variant={w.is_premium ? 'danger' : 'primary'}
                icon={w.is_premium ? <ShieldAlert className="size-4" aria-hidden /> : <Crown className="size-4" aria-hidden />}
                onClick={() => void handleToggle(w.wedding_id, w.is_premium, w.title)}
              >
                {w.is_premium ? 'Cabut Premium' : 'Aktifkan Premium'}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Status & aksi tinjau satu pesanan (dipakai baris tabel dan kartu). */
function useReview(row: AdminPaymentOrder, onDone: () => Promise<void>) {
  const [mode, setMode] = useState<'idle' | 'approve' | 'reject'>('idle')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const reviewable = row.status === 'awaiting_verification' || row.status === 'pending' || row.status === 'expired' || row.status === 'rejected'

  async function review(approve: boolean) {
    setBusy(true)
    setError(null)
    const { error: err } = await db().rpc('admin_review_payment', { p_order_id: row.id, p_approve: approve, p_note: note.trim() || null })
    setBusy(false)
    if (err) return setError('Gagal menyimpan. Coba lagi.')
    setMode('idle')
    await onDone()
  }

  return { mode, setMode, note, setNote, busy, error, reviewable, review }
}

type Review = ReturnType<typeof useReview>

function ReviewActions({ row, r, className }: { row: AdminPaymentOrder; r: Review; className?: string }) {
  if (!r.reviewable || r.mode !== 'idle') return null
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      <Button onClick={() => r.setMode('approve')} icon={<Check className="size-4" aria-hidden />}>
        Tandai lunas
      </Button>
      {row.status !== 'rejected' && (
        <Button variant="ghost" onClick={() => r.setMode('reject')} icon={<X className="size-4" aria-hidden />}>
          Tolak
        </Button>
      )}
    </div>
  )
}

function ReviewForm({ row, r }: { row: AdminPaymentOrder; r: Review }) {
  if (r.mode === 'idle') return null
  return (
    <m.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: EASE_OUT }}
      className={cn('space-y-2 border-l-2 py-1 pl-4', r.mode === 'approve' ? 'border-success' : 'border-danger')}
    >
      <p className="text-meta font-semibold text-ink">
        {r.mode === 'approve' ? `Dana ${formatRupiah(row.amount)} sudah masuk? Premium akan langsung aktif.` : 'Tolak pembayaran ini?'}
      </p>
      <div className="flex flex-col gap-2 lg:flex-row">
        <input
          value={r.note}
          onChange={(e) => r.setNote(e.target.value)}
          maxLength={300}
          aria-label="Catatan untuk pengguna"
          placeholder={r.mode === 'approve' ? 'Catatan (opsional)' : 'Alasan, contoh: dana tidak ditemukan'}
          className={cn(inputClass, 'min-w-0 flex-1')}
        />
        <div className="flex gap-2">
          <Button variant={r.mode === 'approve' ? 'primary' : 'danger'} loading={r.busy} onClick={() => void r.review(r.mode === 'approve')}>
            {r.mode === 'approve' ? 'Ya, lunas' : 'Ya, tolak'}
          </Button>
          <Button variant="ghost" disabled={r.busy} onClick={() => r.setMode('idle')}>
            Batal
          </Button>
        </div>
      </div>
    </m.div>
  )
}

function OrderTableRow({ row, onDone }: { row: AdminPaymentOrder; onDone: () => Promise<void> }) {
  const r = useReview(row, onDone)
  const st = STATUS[row.status]
  const open = r.mode !== 'idle' || Boolean(r.error)
  return (
    <>
      <tr className={cn(rowClass, open && 'bg-active/30')}>
        <td className={tdClass}>
          <p className="font-num font-semibold text-lg leading-tight text-ink tabular">{formatRupiah(row.amount)}</p>
          <p className="text-xs text-ink-subtle tabular">
            {row.code} · kode unik {row.unique_code}
          </p>
        </td>
        <td className={cn(tdClass, 'max-w-[18rem]')}>
          <p className="truncate font-semibold text-ink">{row.wedding_title}</p>
          <p className="truncate text-xs text-ink-muted">{[row.user_name, row.user_email].filter(Boolean).join(' · ')}</p>
          {row.admin_note && <p className="mt-1 text-xs text-ink-muted">Catatan: {row.admin_note}</p>}
        </td>
        <td className={cn(tdClass, 'font-medium text-ink')}>{row.payer_name ?? '-'}</td>
        <td className={cn(tdClass, 'whitespace-nowrap')}>
          <p className="text-xs text-ink-muted">{row.claimed_at ? 'Konfirmasi' : 'Dibuat'}</p>
          <p className="text-ink">{timeFmt.format(new Date(row.claimed_at ?? row.created_at))}</p>
        </td>
        <td className={tdClass}>
          <Badge tone={st.tone}>{st.label}</Badge>
        </td>
        <td className={cn(tdClass, 'text-right')}>
          <ReviewActions row={row} r={r} className="justify-end" />
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={6} className="pb-4">
            <div className="space-y-2">
              {r.error && <Alert tone="danger">{r.error}</Alert>}
              <ReviewForm row={row} r={r} />
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

function OrderCard({ row, onDone }: { row: AdminPaymentOrder; onDone: () => Promise<void> }) {
  const r = useReview(row, onDone)
  const st = STATUS[row.status]
  return (
    <article className="h-full space-y-3 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-num font-semibold text-xl leading-tight text-ink tabular">{formatRupiah(row.amount)}</p>
          <p className="text-xs text-ink-subtle tabular">
            {row.code} · kode unik {row.unique_code}
          </p>
        </div>
        <Badge tone={st.tone}>{st.label}</Badge>
      </div>
      <dl className="grid gap-y-1 border-l border-gold/50 pl-3 text-meta">
        <div className="min-w-0">
          <dt className="sr-only">Workspace</dt>
          <dd className="truncate font-semibold text-ink">{row.wedding_title}</dd>
        </div>
        <div className="min-w-0">
          <dt className="sr-only">Pemesan</dt>
          <dd className="truncate text-ink-muted">{[row.user_name, row.user_email].filter(Boolean).join(' · ')}</dd>
        </div>
        <div>
          <dt className="inline text-ink-muted">Nama pembayar: </dt>
          <dd className="inline font-medium text-ink">{row.payer_name ?? '-'}</dd>
        </div>
        <div>
          <dt className="inline text-ink-muted">{row.claimed_at ? 'Konfirmasi: ' : 'Dibuat: '}</dt>
          <dd className="inline text-ink">{timeFmt.format(new Date(row.claimed_at ?? row.created_at))}</dd>
        </div>
        {row.admin_note && (
          <div>
            <dt className="inline text-ink-muted">Catatan: </dt>
            <dd className="inline text-ink">{row.admin_note}</dd>
          </div>
        )}
      </dl>

      {r.error && <Alert tone="danger">{r.error}</Alert>}
      <ReviewActions row={row} r={r} />
      <ReviewForm row={row} r={r} />
    </article>
  )
}
