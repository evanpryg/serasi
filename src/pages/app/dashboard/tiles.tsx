/**
 * Panel Beranda bergaya workspace: strip angka kunci (uang, checklist, vendor, tamu) yang tiap selnya
 * bisa diklik, daftar "Yang perlu diurus", tombol catat cepat, dan pintu ke Ruang kita.
 * Semua angka uang memakai moneyLines/FIN (kosakata yang sama dengan Anggaran).
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import {
  CalendarClock,
  ChevronRight,
  ListChecks,
  ListPlus,
  MailOpen,
  PiggyBank,
  ReceiptText,
  UserPlus,
  UserRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { EASE_OUT, m } from '@/components/motion'
import { Sera } from '@/components/brand/Sera'
import { ImageSlot, Section } from '@/components/ui/Dream'
import { Skeleton } from '@/components/ui/Feedback'
import { StackBar } from '@/components/ui/PageKit'
import { percent, type FinanceSummary } from '@/lib/finance'
import { FIN, moneyLines, VENDOR_STAGE_LABEL } from '@/lib/financeLabels'
import { dayMonth, type PriorityItem } from '@/lib/priorities'
import { formatNumber, formatRupiah } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { WeddingVendorStatus } from '@/lib/database.types'

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
const focusInset = 'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary'

/** Angka sel: angka kerja, bukan angka pajangan. */
const figure = 'mt-1 font-num text-xl font-semibold leading-tight text-ink tabular lg:text-2xl'
const subLine = 'mt-1 text-xs text-ink-muted tabular lg:text-meta'
const subStrong = 'mt-0.5 text-xs font-semibold tabular lg:text-meta'

/** Tombol kecil di kepala panel ("Lihat checklist"). */
export const panelAction =
  'group inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg px-2 text-meta font-semibold text-ink-muted transition-colors hover:bg-active/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-primary'

// ---------------------------------------------------------------------------
// Strip angka kunci
// ---------------------------------------------------------------------------

export type GuestSummary = { status: 'loading' } | { status: 'error' } | { status: 'ready'; invites: number; people: number; hadir: number; menunggu: number }

/**
 * Satu panel berisi angka kunci; tiap sel membuka halamannya. HP: uang selebar panel lalu checklist,
 * vendor, tamu bertiga. xl: empat kolom (uang lebih lebar).
 */
export function Ledger({
  summary,
  done,
  total,
  vendors,
  duePayments,
  guests,
  className,
}: {
  summary: FinanceSummary
  done: number
  total: number
  vendors: { status: WeddingVendorStatus }[]
  duePayments: number
  guests: GuestSummary
  className?: string
}) {
  return (
    <section
      aria-label="Ringkasan rencana"
      className={cn(
        'grid grid-cols-3 overflow-hidden rounded-card border border-border bg-surface xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]',
        className,
      )}
    >
      <MoneyFigure summary={summary} />
      <ChecklistFigure done={done} total={total} />
      <VendorFigure vendors={vendors} duePayments={duePayments} />
      <GuestFigure guests={guests} />
    </section>
  )
}

/** Kepala sel: nama halaman + chevron (selalu tampak, tanda bisa diklik). */
function CellHead({ title, danger = false }: { title: string; danger?: boolean }) {
  return (
    <span className={cn('flex items-center justify-between gap-2 text-meta', danger ? 'font-semibold text-danger' : 'text-ink-muted')}>
      <span className="truncate">{title}</span>
      <ChevronRight className="size-4 shrink-0 text-ink-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
    </span>
  )
}

/** Sel angka yang seluruhnya tautan. Garis pemisah diberikan pemanggil. */
function FigureCell({ to, title, label, className, children }: { to: string; title: string; label: string; className?: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      aria-label={label}
      className={cn('group flex min-w-0 flex-col p-3 transition-colors duration-150 hover:bg-active/40 sm:p-4 lg:p-5', focusInset, className)}
    >
      <CellHead title={title} />
      {children}
    </Link>
  )
}

/** Garis progres; menempel ke dasar sel agar ketiga sel berakhir di garis yang sama. */
function Bar({ value, className = 'bg-primary' }: { value: number; className?: string }) {
  return (
    <span className="mt-auto block pt-3" aria-hidden>
      <span className="block h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
        <m.span
          className={cn('block h-full rounded-full', className)}
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
          transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.1 }}
        />
      </span>
    </span>
  )
}

/** Garis bersegmen (tahap vendor, status RSVP). */
function SegBar({ total, segments, label }: { total: number; segments: { key: string; n: number; className: string }[]; label: string }) {
  return (
    <span className="mt-auto block pt-3" role="img" aria-label={label}>
      <span className="flex h-1.5 w-full gap-px overflow-hidden rounded-full bg-surface-muted">
        {total > 0 &&
          segments.map((c, i) =>
            c.n > 0 ? (
              <m.span
                key={c.key}
                className={cn('h-full', c.className)}
                initial={{ width: 0 }}
                animate={{ width: `${(c.n / total) * 100}%` }}
                transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.1 + i * 0.06 }}
              />
            ) : null,
          )}
      </span>
    </span>
  )
}

function MoneyFigure({ summary }: { summary: FinanceSummary }) {
  const lines = moneyLines(summary)
  const rows: { label: string; value: number; dot?: string; muted?: boolean }[] = [
    { label: FIN.sudahDibayar, value: lines.sudahDibayar, dot: 'bg-primary' },
    { label: FIN.belumDibayar, value: lines.belumDibayar, dot: 'bg-gold' },
    ...(lines.diLuarKebutuhan > 0 ? [{ label: FIN.diLuarKebutuhan, value: lines.diLuarKebutuhan, muted: true }] : []),
  ]

  return (
    // Kekurangan tabungan sudah muncul di "Yang perlu diurus"; sel ini cukup angka uangnya.
    <Link
      to="/app/budget"
      aria-label="Buka Anggaran"
      className={cn('group col-span-3 flex min-w-0 flex-col border-b border-border p-4 transition-colors duration-150 hover:bg-active/40 lg:p-5 xl:col-span-1 xl:border-b-0 xl:border-r', focusInset)}
    >
      <CellHead title={lines.over ? FIN.melebihi : FIN.sisaAnggaran} danger={lines.over} />
      <p className={cn('mt-1 break-words font-num text-money font-semibold tabular lg:text-money-lg', lines.over ? 'text-danger' : 'text-ink')}>
        {lines.over ? `Lebih ${formatRupiah(-lines.sisa)}` : formatRupiah(lines.sisa)}
      </p>
      <p className="mt-1 text-meta text-ink-muted tabular">dari anggaran {formatRupiah(lines.anggaran)}</p>
      <StackBar
        className="mt-3"
        segments={[
          { value: lines.sudahDibayar, tone: 'primary', label: FIN.sudahDibayar },
          { value: lines.belumDibayar, tone: 'gold', label: FIN.belumDibayar },
        ]}
        total={lines.anggaran}
        label="Pemakaian anggaran"
      />
      <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-meta">
        {rows.map((r) => (
          <li key={r.label} className="flex min-w-0 items-center gap-2">
            {r.dot && <span className={cn('size-2 shrink-0 rounded-full', r.dot)} aria-hidden />}
            <span className="text-ink-muted">{r.label}</span>
            <span className={cn('font-semibold tabular', r.muted ? 'text-ink-muted' : 'text-ink')}>{formatRupiah(r.value)}</span>
          </li>
        ))}
      </ul>
    </Link>
  )
}

/** Kata pelengkap yang hanya muat bila sel cukup lebar (sel bertiga di HP terlalu sempit). */
const WIDE = 'hidden sm:inline'

function ChecklistFigure({ done, total }: { done: number; total: number }) {
  const pct = percent(done, total)
  return (
    <FigureCell to="/app/checklist" title="Checklist" label={`Checklist: ${done} dari ${total} tugas beres`} className="border-r border-border">
      <p className={figure}>
        {formatNumber(done)}
        <span className="font-medium text-ink-subtle">/{formatNumber(total)}</span>
      </p>
      <p className={subLine}>
        <span className={WIDE}>tugas </span>beres · {pct}%
      </p>
      <p className={cn(subStrong, 'text-ink')}>{formatNumber(Math.max(0, total - done))} tersisa</p>
      <Bar value={pct} className="bg-mint-ink" />
    </FigureCell>
  )
}

const STAGES: { status: WeddingVendorStatus; className: string }[] = [
  { status: 'kandidat', className: 'bg-border-strong' },
  { status: 'dihubungi', className: 'bg-gold' },
  { status: 'dipertimbangkan', className: 'bg-primary/50' },
  { status: 'dipilih', className: 'bg-primary' },
]

function VendorFigure({ vendors, duePayments }: { vendors: { status: WeddingVendorStatus }[]; duePayments: number }) {
  const active = vendors.filter((v) => v.status !== 'dibatalkan')
  const deal = active.filter((v) => v.status === 'dipilih').length
  const counts = STAGES.map((s) => ({ key: s.status, className: s.className, n: active.filter((v) => v.status === s.status).length }))
  return (
    <FigureCell
      to="/app/vendors"
      title="Vendor"
      label={`Vendor: ${deal} deal dari ${active.length} dicatat, ${duePayments} tagihan dalam 30 hari`}
      className="border-r border-border"
    >
      <p className={cn(figure, 'flex flex-wrap items-baseline gap-x-1.5')}>
        {formatNumber(deal)}
        <span className="font-sans text-xs font-semibold text-ink-muted lg:text-sm">deal</span>
      </p>
      <p className={subLine}>
        dari {formatNumber(active.length)} <span className={WIDE}>vendor </span>dicatat
      </p>
      <p className={cn(subStrong, duePayments > 0 ? 'text-gold-text' : 'text-ink-muted')}>
        {formatNumber(duePayments)} tagihan<span className={WIDE}> dalam 30 hari</span>
      </p>
      <SegBar total={active.length} segments={counts} label={counts.map((c) => `${VENDOR_STAGE_LABEL[c.key]} ${c.n}`).join(', ')} />
    </FigureCell>
  )
}

function GuestFigure({ guests }: { guests: GuestSummary }) {
  const ready = guests.status === 'ready' ? guests : null
  return (
    <FigureCell to="/app/guests" title="Tamu" label="Buka daftar tamu">
      {guests.status === 'loading' ? (
        <>
          <Skeleton className="mt-2 h-7 w-16 rounded-md" />
          <Skeleton className="mt-2 h-3 w-20 rounded-md" />
        </>
      ) : guests.status === 'error' ? (
        <p className="mt-2 text-meta text-ink-muted">Buka daftar tamu</p>
      ) : guests.invites === 0 ? (
        <>
          <p className={cn(figure, 'text-ink-subtle')}>0</p>
          <p className={subLine}>Belum ada tamu</p>
          <p className={cn(subStrong, 'text-primary')}>+ Tambah tamu</p>
        </>
      ) : (
        <>
          <p className={cn(figure, 'flex flex-wrap items-baseline gap-x-1.5')}>
            {formatNumber(guests.invites)}
            <span className="font-sans text-xs font-semibold text-ink-muted lg:text-sm">undangan</span>
          </p>
          <p className={subLine}>± {formatNumber(guests.people)} orang</p>
          <p className={cn(subStrong, 'flex flex-wrap gap-x-2')}>
            <span className="text-success">{formatNumber(guests.hadir)} hadir</span>
            <span className="hidden font-medium text-ink-muted sm:inline">{formatNumber(guests.menunggu)} menunggu</span>
          </p>
        </>
      )}
      {/* Garis RSVP selalu ada (0% saat kosong/gagal) agar ketiga sel berakhir di garis yang sama. */}
      <SegBar
        total={ready?.invites ?? 0}
        segments={[
          { key: 'hadir', n: ready?.hadir ?? 0, className: 'bg-success' },
          { key: 'menunggu', n: ready?.menunggu ?? 0, className: 'bg-border-strong' },
        ]}
        label={ready ? `RSVP: ${ready.hadir} hadir, ${ready.menunggu} menunggu dari ${ready.invites} undangan` : 'RSVP belum ada'}
      />
    </FigureCell>
  )
}

// ---------------------------------------------------------------------------
// Yang perlu diurus
// ---------------------------------------------------------------------------

const KIND: Record<PriorityItem['kind'], { label: string; icon: LucideIcon }> = {
  task: { label: 'Tugas', icon: ListChecks },
  payment: { label: 'Pembayaran', icon: ReceiptText },
  budget: { label: 'Anggaran', icon: Wallet },
  savings: { label: 'Tabungan', icon: PiggyBank },
  profile: { label: 'Profil', icon: UserRound },
}

/** Baris daftar dalam panel: ikon, judul + keterangan, label jenis, chevron. */
const rowLink = cn('group flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-active/40 lg:px-5', focusInset)

/** Daftar tugas, tagihan, dan hal lain yang mendesak; tiap baris membuka tempat mengurusnya. */
export function PriorityList({
  items,
  total = items.length,
  next,
  className,
}: {
  items: PriorityItem[]
  /** Jumlah semua hal yang perlu diurus (daftar bisa dipotong 3 di HP / 6 di desktop). */
  total?: number
  next: { id: string; title: string; due_date: string } | null
  className?: string
}) {
  // Tugas berikutnya sering sudah tampil di daftar; jangan diulang di baris "Berikutnya".
  const nextListed = next != null && items.some((i) => i.id === `task-${next.id}`)
  const late = items.filter((i) => i.late).length
  return (
    <Section
      id="beranda-urus"
      title="Yang perlu diurus"
      description={
        total === 0
          ? 'Semua aman untuk saat ini'
          : late > 0
            ? `${total} hal · ${late} sudah lewat jatuh tempo`
            : `${total} hal, urutkan dari yang paling dekat`
      }
      action={
        <Link to="/app/checklist" className={panelAction}>
          Buka checklist <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      }
      flush
      className={className}
    >
      {items.length === 0 ? (
        <div className="flex items-center gap-3 px-4 py-4 lg:px-5">
          <Sera mood="wink" size={36} sparkles={false} />
          <p className="text-meta text-ink-muted">
            <span className="block font-semibold text-ink">Tidak ada yang mendesak.</span>
            {next && (
              <>
                Berikutnya: <span className="font-medium text-ink">{next.title}</span>, {dayMonth(next.due_date)}.
              </>
            )}
          </p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border">
            {items.map((item) => {
              const kind = KIND[item.kind]
              const Icon = kind.icon
              const urgent = item.late || item.tone === 'danger'
              return (
                <li key={item.id}>
                  <Link to={item.to} className={rowLink}>
                    <Icon className={cn('size-4 shrink-0 stroke-[1.75]', urgent ? 'text-danger' : 'text-ink-muted')} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink lg:text-body">{item.title}</span>
                      <span className={cn('mt-0.5 block line-clamp-2 text-xs lg:text-meta', item.late ? 'font-semibold text-danger' : item.tone === 'warning' ? 'text-gold-text' : 'text-ink-muted')}>
                        {item.detail}
                      </span>
                    </span>
                    <span className="hidden shrink-0 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-ink-muted sm:block">{kind.label}</span>
                    <ChevronRight className="size-4 shrink-0 text-ink-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                  </Link>
                </li>
              )
            })}
          </ul>
          {next && !nextListed && (
            <p className="flex min-w-0 items-baseline gap-2 border-t border-border px-4 py-3 text-meta text-ink-muted lg:px-5">
              <span className="shrink-0 font-semibold text-ink">Berikutnya</span>
              <span className="min-w-0 truncate">
                {next.title}, {dayMonth(next.due_date)}
              </span>
            </p>
          )}
        </>
      )}
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Catat cepat
// ---------------------------------------------------------------------------

const QUICK: { label: string; to: string; icon: LucideIcon }[] = [
  { label: 'Catat bayar', to: '/app/budget#catat', icon: ReceiptText },
  { label: 'Setor tabungan', to: '/app/tabungan#catat', icon: PiggyBank },
  { label: 'Tambah tamu', to: '/app/guests#tambah', icon: UserPlus },
  { label: 'Tambah tugas', to: '/app/checklist#tambah', icon: ListPlus },
  { label: 'Isi rundown', to: '/app/rundown#tambah', icon: CalendarClock },
  { label: 'Kirim undangan', to: '/app/undangan#kirim', icon: MailOpen },
]

/** Pintasan sebagai tombol bergaris (dua kolom): langsung membuka form di halamannya. */
export function QuickLinks({ className }: { className?: string }) {
  return (
    <Section title="Catat cepat" description="Langsung buka formnya" className={className}>
      <ul className="grid grid-cols-2 gap-2">
        {QUICK.map(({ label, to, icon: Icon }) => (
          <li key={label} className="min-w-0">
            <Link
              to={to}
              className={cn(
                'flex h-full min-h-11 min-w-0 items-center gap-2 rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm font-medium leading-tight text-ink transition-colors duration-150 hover:border-ink/30 hover:bg-surface-muted active:bg-active',
                focusRing,
              )}
            >
              <Icon className="size-4 shrink-0 stroke-[1.75] text-ink-muted" aria-hidden />
              <span className="min-w-0">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Ruang kita
// ---------------------------------------------------------------------------

/**
 * Pintu ke Ruang kita. HP: foto kecil + kalimat sebaris. Desktop: foto mengisi sisa tinggi rel kanan
 * agar rel berakhir sejajar dengan daftar "Yang perlu diurus".
 */
export function MoodArch({ className }: { className?: string }) {
  return (
    <Link
      to="/app/kita"
      className={cn(
        'group flex min-w-0 items-center gap-4 overflow-hidden rounded-card border border-border bg-surface p-3 pr-4 transition-colors duration-150 hover:border-border-strong hover:bg-active/30 lg:flex-col lg:items-stretch lg:gap-3 lg:pr-3',
        focusRing,
        className,
      )}
    >
      <ImageSlot name="dashboard-moodboard" alt="" tone="blush" mood="love" className="size-16 shrink-0 rounded-xl lg:h-auto lg:min-h-28 lg:w-full lg:flex-1" />
      <span className="flex min-w-0 flex-1 items-center gap-3 lg:flex-none lg:px-2 lg:pb-1">
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-snug text-ink">Ruang kita</span>
          <span className="mt-0.5 block text-meta text-ink-muted">Tes kepribadian dan deep talk berdua</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-ink-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
      </span>
    </Link>
  )
}
