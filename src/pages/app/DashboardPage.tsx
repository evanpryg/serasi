import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Link } from 'react-router'
import { CalendarHeart, Camera, ListChecks, ListPlus, PiggyBank, ReceiptText, Store, UserPlus, Wallet, type LucideIcon } from 'lucide-react'
import { firstName, useWedding, useWorkspace } from '@/auth/WorkspaceProvider'
import { CoverImage, CoverPhotoControls } from '@/components/couple/Cover'
import { PartnerInvite } from '@/components/couple/PartnerInvite'
import { useDashboardData, type DashboardData } from '@/hooks/useDashboardData'
import { Card } from '@/components/ui/Card'
import { Alert, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { ListCard, ListRow, SectionLabel, StackBar, SummaryCard } from '@/components/ui/PageKit'
import { Sheet } from '@/components/ui/Sheet'
import { calculateFinance, percent, upcomingPayments } from '@/lib/finance'
import { FIN, moneyLines, shortfallSentence } from '@/lib/financeLabels'
import { buildPriorities, dayMonth, isChecklistTask, nextOpenTask, type PriorityItem } from '@/lib/priorities'
import { daysBetween, formatDateShort, formatRupiah, parseDateOnly } from '@/lib/format'
import { getCurrentDemoAccount } from '@/lib/demoData'
import { cn } from '@/lib/cn'
import type { Wedding } from '@/lib/database.types'
import { clearFlash, peekFlash } from '@/lib/flash'

const WEEKDAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

/** "Sab, 28 Nov 2026" */
function weddingDateLabel(value: string): string {
  return `${WEEKDAYS_SHORT[parseDateOnly(value).getDay()]}, ${formatDateShort(value)}`
}

const DESKTOP_QUERY = '(min-width: 64rem)'

function subscribeDesktop(onChange: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const mq = window.matchMedia(DESKTOP_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

/** true di layar >=1024px (6 baris "Yang perlu diurus"), false di HP (3 baris). */
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktop,
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(DESKTOP_QUERY).matches : false),
    () => false,
  )
}

function isDemo(): boolean {
  try {
    return getCurrentDemoAccount() != null
  } catch {
    return false
  }
}

export function DashboardPage() {
  const wedding = useWedding()
  const { partner } = useWorkspace()
  const [flash] = useState(peekFlash)
  useEffect(clearFlash, [])
  const [demo] = useState(isDemo)
  const { state, reload } = useDashboardData(wedding.id)

  return (
    <div className="space-y-5 lg:space-y-8">
      {demo && <DemoStrip />}
      <CoverCard wedding={wedding} />

      {flash && <Alert tone="success">{flash}</Alert>}

      {state.status === 'loading' && <DashboardSkeleton />}
      {state.status === 'error' && <ErrorState message="Beranda gagal dimuat. Cek internetmu lalu coba lagi." onRetry={() => void reload()} />}
      {state.status === 'ready' && <DashboardContent wedding={wedding} data={state.data} showInvite={!partner} />}
    </div>
  )
}

function DemoStrip() {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-surface-muted pl-3 text-meta text-ink-muted">
      <span className="min-w-0">Kamu sedang mencoba akun demo.</span>
      <a href="/register" className="inline-flex min-h-11 shrink-0 items-center px-3 font-semibold text-primary hover:underline">
        Daftar gratis
      </a>
    </div>
  )
}

/** Kartu sampul ringkas (pengganti hero 336px): foto, sapaan, nama pasangan, tanggal dan hitung mundur. */
function CoverCard({ wedding }: { wedding: Wedding }) {
  const { me, partner, couple } = useWorkspace()
  const [coverOpen, setCoverOpen] = useState(false)
  const names = me && partner ? couple.map((mb) => firstName(mb.name)).join(' & ') : wedding.title
  const daysLeft = wedding.wedding_date ? daysBetween(new Date(), parseDateOnly(wedding.wedding_date)) : null
  const countdown = daysLeft == null ? null : daysLeft < 0 ? 'Hari H sudah lewat' : daysLeft === 0 ? 'Hari ini' : `${daysLeft} hari lagi`
  const meta = [wedding.wedding_date ? weddingDateLabel(wedding.wedding_date) : 'Tanggal belum ditentukan', wedding.city?.trim() || null, countdown]
    .filter(Boolean)
    .join(' · ')

  return (
    <header className="relative h-36 overflow-hidden rounded-card shadow-card lg:h-48">
      <CoverImage path={wedding.cover_photo_path} alt={`Foto ${names}`} className="absolute inset-0" imgClassName="object-[center_45%]" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/30 to-transparent" aria-hidden />
      <div className="absolute inset-x-0 bottom-0 p-4 text-white lg:p-5">
        <p className="text-xs text-white/85">{me ? `Halo, ${firstName(me.name)}` : 'Halo'}</p>
        <h1 className="truncate font-display text-[1.375rem] font-semibold leading-tight lg:text-[1.75rem]">{names}</h1>
        <p className="mt-0.5 truncate text-xs text-white/85 tabular">{meta}</p>
      </div>
      <button
        type="button"
        onClick={() => setCoverOpen(true)}
        aria-label="Ganti foto sampul"
        aria-haspopup="dialog"
        className="group absolute right-1 top-1 flex size-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-ink/45 text-white transition-colors group-hover:bg-ink/65">
          <Camera className="size-4" aria-hidden />
        </span>
      </button>
      <Sheet open={coverOpen} onClose={() => setCoverOpen(false)} title="Foto sampul" description="Tampil di atas Beranda. Pakai foto prewedding kalian.">
        <CoverImage path={wedding.cover_photo_path} alt={`Foto ${names}`} className="h-40 rounded-xl" imgClassName="object-[center_45%]" />
        <CoverPhotoControls tone="dark" />
      </Sheet>
    </header>
  )
}

/** Kelas posisi statis (Tailwind harus bisa membaca string utuh). */
const ROW_START = ['lg:row-start-1', 'lg:row-start-2', 'lg:row-start-3', 'lg:row-start-4']
const LEFT_SPAN: Record<number, string> = { 1: 'lg:row-span-1', 2: 'lg:row-span-2', 3: 'lg:row-span-3', 4: 'lg:row-span-4' }
const GRID_ROWS: Record<number, string> = {
  1: 'lg:grid-rows-[auto]',
  2: 'lg:grid-rows-[auto_1fr]',
  3: 'lg:grid-rows-[auto_auto_1fr]',
  4: 'lg:grid-rows-[auto_auto_auto_1fr]',
}

function DashboardContent({ wedding, data, showInvite }: { wedding: Wedding; data: DashboardData; showInvite: boolean }) {
  const isDesktop = useIsDesktop()
  const summary = useMemo(() => calculateFinance({ wedding, ...data }), [wedding, data])
  const vendorNames = useMemo(() => new Map(data.vendors.map((v) => [v.id, v.custom_name ?? 'vendor'])), [data.vendors])
  const priorities = useMemo(
    () => buildPriorities({ wedding, summary, tasks: data.tasks, payments: data.payments, vendorNames, limit: isDesktop ? 6 : 3 }),
    [wedding, summary, data, vendorNames, isDesktop],
  )
  const checklistTasks = data.tasks.filter(isChecklistTask)
  const doneTasks = checklistTasks.filter((t) => t.status === 'done').length
  const dealVendors = data.vendors.filter((v) => v.status === 'dipilih').length
  const duePayments = upcomingPayments(data.payments, new Date(), 30).length
  const next = useMemo(() => nextOpenTask(data.tasks), [data.tasks])
  const isFresh = data.expenses.length === 0 && data.vendors.length === 0 && data.payments.length === 0

  // Urutan DOM = urutan HP. Di desktop: kiri = Yang perlu diurus, kanan = uang, (undang pasangan), progress, Catat cepat.
  const right: { key: string; node: ReactNode }[] = [{ key: 'money', node: <MoneyCard summary={summary} /> }]
  if (showInvite) right.push({ key: 'invite', node: <PartnerInvite /> })
  if (!isFresh) {
    right.push({
      key: 'progress',
      node: <PlanningProgress done={doneTasks} total={checklistTasks.length} dealVendors={dealVendors} duePayments={duePayments} />,
    })
  }
  right.push({ key: 'quick', node: <QuickActions /> })
  const place = (key: string) => cn('lg:col-start-2', ROW_START[right.findIndex((r) => r.key === key)])
  const block = (key: string) => right.find((r) => r.key === key)?.node

  return (
    <div className={cn('grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start lg:gap-x-8 lg:gap-y-6', GRID_ROWS[right.length])}>
      <div className={place('money')}>{block('money')}</div>
      {showInvite && <div className={place('invite')}>{block('invite')}</div>}
      <div className={cn('lg:col-start-1 lg:row-start-1', LEFT_SPAN[right.length])}>
        {isFresh ? <GettingStarted /> : <PriorityList items={priorities} next={next} />}
      </div>
      <div className={place('quick')}>{block('quick')}</div>
      {!isFresh && <div className={place('progress')}>{block('progress')}</div>}
    </div>
  )
}

/** Kartu uang yang sama dengan ringkasan Anggaran (angka dari moneyLines, tanpa target, tanpa animasi angka). */
function MoneyCard({ summary }: { summary: ReturnType<typeof calculateFinance> }) {
  const lines = moneyLines(summary)
  const rows = [
    { label: FIN.sudahDibayar, value: formatRupiah(lines.sudahDibayar), dot: 'primary' as const },
    { label: FIN.belumDibayar, value: formatRupiah(lines.belumDibayar), dot: 'gold' as const },
    ...(lines.diLuarKebutuhan > 0 ? [{ label: FIN.diLuarKebutuhan, value: formatRupiah(lines.diLuarKebutuhan), tone: 'muted' as const }] : []),
  ]
  return (
    // Tautan "membentang" ke Anggaran; tautan Lihat tabungan di catatan berada di atasnya (tanpa <a> bersarang).
    <section aria-label="Ringkasan uang" className="group relative">
      <Link
        to="/app/budget"
        aria-label="Buka Anggaran"
        className="absolute inset-0 z-[1] rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      />
      <SummaryCard
        className="transition-colors group-hover:border-border-strong"
        label={lines.over ? FIN.melebihi : FIN.sisaAnggaran}
        value={lines.over ? `Lebih ${formatRupiah(-lines.sisa)}` : formatRupiah(lines.sisa)}
        tone={lines.over ? 'danger' : 'ink'}
        sub={`dari anggaran ${formatRupiah(lines.anggaran)}`}
        bar={{
          segments: [
            { value: lines.sudahDibayar, tone: 'primary', label: FIN.sudahDibayar },
            { value: lines.belumDibayar, tone: 'gold', label: FIN.belumDibayar },
          ],
          total: lines.anggaran,
          label: 'Pemakaian anggaran',
        }}
        rows={rows}
        note={
          lines.tabunganKurang != null ? (
            <>
              <p>{shortfallSentence(lines.tabunganKurang)}</p>
              <Link to="/app/tabungan" className="relative z-10 -mb-2 inline-flex min-h-11 items-center font-semibold text-primary hover:underline">
                Lihat tabungan
              </Link>
            </>
          ) : undefined
        }
      />
    </section>
  )
}

const kindIcon: Record<PriorityItem['kind'], LucideIcon> = {
  task: ListChecks,
  payment: ReceiptText,
  budget: Wallet,
  savings: PiggyBank,
  profile: CalendarHeart,
}

function PriorityList({ items, next }: { items: PriorityItem[]; next: { title: string; due_date: string } | null }) {
  return (
    <section aria-labelledby="beranda-urus">
      <SectionLabel id="beranda-urus" action={<Link to="/app/checklist">Lihat semua</Link>}>
        Yang perlu diurus
      </SectionLabel>
      {items.length === 0 ? (
        <Card className="px-4 py-4 text-meta text-ink-muted">
          Tidak ada yang mendesak.
          {next && (
            <>
              {' '}
              Berikutnya: <span className="font-medium text-ink">{next.title}</span>, {dayMonth(next.due_date)}.
            </>
          )}
        </Card>
      ) : (
        <ListCard>
          {items.map((item) => {
            const Icon = kindIcon[item.kind]
            return (
              <ListRow
                key={item.id}
                to={item.to}
                leading={<Icon className="size-5 text-ink-subtle" aria-hidden />}
                title={item.title}
                titleLines={2}
                meta={item.late ? <span className="text-danger">{item.detail}</span> : item.detail}
                chevron
              />
            )
          })}
        </ListCard>
      )}
    </section>
  )
}

function GettingStarted() {
  const steps: { title: string; text: string; to: string; icon: LucideIcon }[] = [
    { title: 'Atur anggaran per acara', text: 'Isi kebutuhan dan anggarannya, misalnya Make up Rp 8 jt.', to: '/app/budget', icon: Wallet },
    { title: 'Catat vendor incaran', text: 'Simpan vendor yang sedang dilirik beserta harganya.', to: '/app/vendors', icon: Store },
    { title: 'Centang checklist pertama', text: 'Checklist dasar sudah disiapkan. Centang yang sudah beres.', to: '/app/checklist', icon: ListChecks },
  ]
  return (
    <section aria-labelledby="beranda-mulai">
      <SectionLabel id="beranda-mulai">Mulai dari sini</SectionLabel>
      <ListCard>
        {steps.map(({ title, text, to, icon: Icon }) => (
          <ListRow key={to} to={to} leading={<Icon className="size-5 text-ink-subtle" aria-hidden />} title={title} meta={text} metaLines={2} chevron />
        ))}
      </ListCard>
    </section>
  )
}

function PlanningProgress({ done, total, dealVendors, duePayments }: { done: number; total: number; dealVendors: number; duePayments: number }) {
  const pct = percent(done, total)
  return (
    <Link
      to="/app/checklist"
      className="block rounded-card border border-border bg-surface p-4 shadow-card transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:p-6"
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-body font-medium text-ink">
          <span className="tabular">{done}</span> dari <span className="tabular">{total}</span> tugas beres
        </p>
        <p className="font-num text-lg font-semibold text-ink tabular">{pct}%</p>
      </div>
      <StackBar className="mt-3" segments={[{ value: done, tone: 'primary', label: 'Beres' }]} total={total} label="Progress checklist" />
      <p className="mt-2 text-meta text-ink-muted tabular">
        {dealVendors} vendor deal · {duePayments} tagihan dalam 30 hari
      </p>
    </Link>
  )
}

function QuickActions() {
  const actions: { label: string; to: string; icon: LucideIcon }[] = [
    { label: 'Bayar', to: '/app/budget#catat', icon: ReceiptText },
    { label: 'Setor tabungan', to: '/app/tabungan#catat', icon: PiggyBank },
    { label: 'Tambah tamu', to: '/app/guests#tambah', icon: UserPlus },
    { label: 'Tambah tugas', to: '/app/checklist#tambah', icon: ListPlus },
  ]
  return (
    <section aria-labelledby="beranda-catat">
      <SectionLabel id="beranda-catat">Catat cepat</SectionLabel>
      <ul className="grid grid-cols-4 gap-2 lg:grid-cols-2">
        {actions.map(({ label, to, icon: Icon }) => (
          <li key={label}>
            <Link
              to={to}
              className="flex h-full min-h-[4.25rem] flex-col items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-1 py-2 text-center text-xs font-semibold leading-tight text-ink transition-colors hover:border-primary/40 hover:bg-primary-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Icon className="size-5 text-primary" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function DashboardSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:items-start lg:gap-x-8 lg:gap-y-6"
      aria-busy="true"
      aria-label="Memuat Beranda"
    >
      <Skeleton className="h-48 rounded-card lg:col-start-2 lg:row-start-1" />
      <div className="space-y-2 lg:col-start-1 lg:row-span-3 lg:row-start-1">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-44 rounded-card" />
      </div>
      <div className="space-y-2 lg:col-start-2 lg:row-start-3">
        <Skeleton className="h-5 w-24" />
        <div className="grid grid-cols-4 gap-2 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-[4.25rem] rounded-xl" />
          ))}
        </div>
      </div>
      <Skeleton className="h-24 rounded-card lg:col-start-2 lg:row-start-2" />
    </div>
  )
}
