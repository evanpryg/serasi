/**
 * Bahan Beranda bergaya editorial: buku besar angka (uang, checklist, vendor, tamu) yang dipisah
 * garis rambut, daftar "Yang perlu diurus" bergaris, tautan catat cepat, dan foto gapura Ruang kita.
 * Semua angka uang memakai moneyLines/FIN (kosakata yang sama dengan Anggaran).
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  ListPlus,
  MailOpen,
  PiggyBank,
  ReceiptText,
  UserPlus,
  type LucideIcon,
} from 'lucide-react'
import { EASE_OUT, m, Stagger, StaggerItem } from '@/components/motion'
import { Sera } from '@/components/brand/Sera'
import { ArchFrame, Section, type Tone } from '@/components/ui/Dream'
import { Skeleton } from '@/components/ui/Feedback'
import { percent, type FinanceSummary } from '@/lib/finance'
import { FIN, moneyLines, shortfallSentence, VENDOR_STAGE_LABEL } from '@/lib/financeLabels'
import { dayMonth, type PriorityItem } from '@/lib/priorities'
import { formatNumber, formatRupiah } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { WeddingVendorStatus } from '@/lib/database.types'
import { Ring } from './Ring'

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
const focusInset = 'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary'

/** Angka besar serif di buku besar. */
const figure = 'font-display font-normal leading-none tracking-tight text-ink tabular'

// ---------------------------------------------------------------------------
// Buku besar angka
// ---------------------------------------------------------------------------

export type GuestSummary = { status: 'loading' } | { status: 'error' } | { status: 'ready'; invites: number; people: number; hadir: number; menunggu: number }

/**
 * Satu baris lebar penuh berisi angka kunci, dipisah garis rambut tegak. HP: uang selebar layar,
 * lalu checklist, vendor, tamu bertiga (juga di lg, agar angka uang tidak terpotong). xl: empat kolom (uang lebih lebar).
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
    <m.section
      aria-label="Ringkasan rencana"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: EASE_OUT, delay: 0.1 }}
      className={cn(
        'grid grid-cols-3 border-y border-border xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]',
        className,
      )}
    >
      <MoneyFigure summary={summary} />
      <ChecklistFigure done={done} total={total} />
      <VendorFigure vendors={vendors} duePayments={duePayments} />
      <GuestFigure guests={guests} />
    </m.section>
  )
}

/** Sel angka yang seluruhnya tautan. Padding diberikan pemanggil (cn tidak menggabungkan kelas bentrok). */
function FigureCell({ to, eyebrow, label, className, children }: { to: string; eyebrow: string; label: string; className: string; children: ReactNode }) {
  return (
    <Link to={to} aria-label={label} className={cn('group flex min-w-0 flex-col py-4 transition-colors duration-200 hover:bg-surface/50 lg:py-7', focusInset, className)}>
      <span className="flex items-center justify-between gap-2">
        <span className="eyebrow truncate">{eyebrow}</span>
        <ArrowUpRight
          className="hidden size-3.5 shrink-0 text-ink-subtle opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 lg:block"
          aria-hidden
        />
      </span>
      {children}
    </Link>
  )
}

/**
 * Jarak garis progres: di HP menempel ke dasar sel (sel bertiga sama tinggi), di desktop tepat di
 * bawah teks agar sel yang direntang setinggi sel uang tidak menyisakan pita kosong.
 */
const BAR_GAP = 'mt-auto pt-3 lg:mt-4 lg:pt-0'

/** Garis progres setipis rambut. */
function Hairbar({ value, className = 'bg-primary' }: { value: number; className?: string }) {
  return (
    <span className={cn('block', BAR_GAP)} aria-hidden>
      <span className="block h-[3px] w-full overflow-hidden rounded-full bg-border">
        <m.span
          className={cn('block h-full rounded-full', className)}
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
          transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.3 }}
        />
      </span>
    </span>
  )
}

/** Garis rambut bersegmen (tahap vendor, status RSVP). */
function SegBar({ total, segments, label }: { total: number; segments: { key: string; n: number; className: string }[]; label: string }) {
  return (
    <span className={cn('block', BAR_GAP)} role="img" aria-label={label}>
      <span className="flex h-[3px] w-full overflow-hidden rounded-full bg-border">
        {total > 0 &&
          segments.map((c, i) =>
            c.n > 0 ? (
              <m.span
                key={c.key}
                className={cn('h-full', c.className)}
                initial={{ width: 0 }}
                animate={{ width: `${(c.n / total) * 100}%` }}
                transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.3 + i * 0.1 }}
              />
            ) : null,
          )}
      </span>
    </span>
  )
}

function MoneyFigure({ summary }: { summary: FinanceSummary }) {
  const lines = moneyLines(summary)
  const total = lines.anggaran
  const paidShare = total > 0 ? lines.sudahDibayar / total : 0
  const unpaidShare = total > 0 ? Math.min(lines.belumDibayar / total, Math.max(0, 1 - paidShare)) : 0
  const used = percent(lines.sudahDibayar + lines.belumDibayar, total)
  const rows: { label: string; value: string; dot?: string; muted?: boolean }[] = [
    { label: FIN.sudahDibayar, value: formatRupiah(lines.sudahDibayar), dot: 'bg-primary' },
    { label: FIN.belumDibayar, value: formatRupiah(lines.belumDibayar), dot: 'bg-gold' },
    ...(lines.diLuarKebutuhan > 0 ? [{ label: FIN.diLuarKebutuhan, value: formatRupiah(lines.diLuarKebutuhan), muted: true }] : []),
  ]

  return (
    // Tautan "membentang" ke Anggaran; tautan Lihat tabungan berada di atasnya (tanpa <a> bersarang).
    <div className="group relative col-span-3 min-w-0 border-b border-border/70 py-5 transition-colors duration-200 hover:bg-surface/50 lg:py-7 xl:col-span-1 xl:border-b-0 xl:pr-14">
      <Link to="/app/budget" aria-label="Buka Anggaran" className={cn('absolute inset-0 z-[1]', focusInset)} />
      <p className="eyebrow">{lines.over ? FIN.melebihi : FIN.sisaAnggaran}</p>
      <div className="mt-2 flex items-center justify-between gap-4 lg:mt-3">
        <p className={cn(figure, 'min-w-0 break-words text-[2.125rem] sm:text-[2.5rem] lg:text-[3rem] xl:text-[3.5rem]', lines.over && '!text-danger')}>
          {lines.over ? `Lebih ${formatRupiah(-lines.sisa)}` : formatRupiah(lines.sisa)}
        </p>
        <Ring
          size={68}
          stroke={5}
          label={`Pemakaian anggaran ${used}%`}
          segments={[
            { value: paidShare, className: 'text-primary' },
            { value: unpaidShare, className: 'text-gold' },
          ]}
        >
          <span className="font-num text-sm font-semibold leading-none text-ink">{used}%</span>
          <span className="mt-0.5 text-[0.75rem] leading-none text-ink-muted">terpakai</span>
        </Ring>
      </div>
      <p className="mt-2 text-meta text-ink-muted tabular">dari anggaran {formatRupiah(lines.anggaran)}</p>

      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-meta lg:mt-4">
        {rows.map((r) => (
          <li key={r.label} className="flex min-w-0 items-center gap-2">
            {r.dot && <span className={cn('size-2 shrink-0 rounded-full', r.dot)} aria-hidden />}
            <span className="text-ink-muted">{r.label}</span>
            <span className={cn('font-semibold tabular', r.muted ? 'text-ink-muted' : 'text-ink')}>{r.value}</span>
          </li>
        ))}
      </ul>

      {lines.tabunganKurang != null && (
        <p className="mt-2 flex flex-wrap items-center gap-x-3 text-meta text-ink-muted">
          <span>{shortfallSentence(lines.tabunganKurang)}</span>
          <Link to="/app/tabungan" className={cn('relative z-[2] inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline', focusRing)}>
            Lihat tabungan
          </Link>
        </p>
      )}
    </div>
  )
}

/** Kata pelengkap yang hanya muat bila sel cukup lebar (sel bertiga di HP terlalu sempit). */
const WIDE = 'hidden sm:inline'

/** Teks pendek di bawah angka; tiap sel memakai dua baris agar garis progres sejajar. */
const subLine = 'mt-1.5 text-xs text-ink-muted tabular lg:text-meta'
const subStrong = 'mt-1 text-xs font-semibold tabular'

function ChecklistFigure({ done, total }: { done: number; total: number }) {
  const pct = percent(done, total)
  return (
    <FigureCell to="/app/checklist" eyebrow="Checklist" label={`Checklist: ${done} dari ${total} tugas beres`} className="pr-2 lg:pr-7 xl:border-l xl:border-border/70 xl:px-9">
      <p className={cn(figure, 'mt-2 text-[1.75rem] lg:mt-3 lg:text-[2.5rem]')}>
        {formatNumber(done)}
        <span className="text-[0.55em] text-ink-subtle">/{formatNumber(total)}</span>
      </p>
      <p className={subLine}>tugas beres · {pct}%</p>
      <p className={cn(subStrong, 'text-mint-ink')}>{formatNumber(Math.max(0, total - done))} tersisa</p>
      <Hairbar value={pct} className="bg-mint-ink" />
    </FigureCell>
  )
}

const STAGES: { status: WeddingVendorStatus; className: string }[] = [
  { status: 'kandidat', className: 'bg-peach' },
  { status: 'dihubungi', className: 'bg-butter' },
  { status: 'dipertimbangkan', className: 'bg-sky-ink/60' },
  { status: 'dipilih', className: 'bg-mint-ink' },
]

function VendorFigure({ vendors, duePayments }: { vendors: { status: WeddingVendorStatus }[]; duePayments: number }) {
  const active = vendors.filter((v) => v.status !== 'dibatalkan')
  const deal = active.filter((v) => v.status === 'dipilih').length
  const counts = STAGES.map((s) => ({ key: s.status, className: s.className, n: active.filter((v) => v.status === s.status).length }))
  return (
    <FigureCell
      to="/app/vendors"
      eyebrow="Vendor"
      label={`Vendor: ${deal} deal dari ${active.length} dicatat, ${duePayments} tagihan dalam 30 hari`}
      className="border-l border-border/70 pl-3 pr-2 sm:pl-5 lg:px-7 xl:px-9"
    >
      <p className={cn(figure, 'mt-2 flex flex-wrap items-baseline gap-x-1.5 text-[1.75rem] lg:mt-3 lg:text-[2.5rem]')}>
        {formatNumber(deal)}
        <span className="font-sans text-xs font-semibold tracking-normal text-ink-muted lg:text-sm">deal</span>
      </p>
      <p className={subLine}>
        dari {formatNumber(active.length)} <span className={WIDE}>vendor </span>dicatat
      </p>
      <p className={cn(subStrong, 'text-gold-text')}>
        {formatNumber(duePayments)} tagihan<span className={WIDE}> dalam 30 hari</span>
      </p>
      <SegBar total={active.length} segments={counts} label={counts.map((c) => `${VENDOR_STAGE_LABEL[c.key]} ${c.n}`).join(', ')} />
    </FigureCell>
  )
}

function GuestFigure({ guests }: { guests: GuestSummary }) {
  const ready = guests.status === 'ready' ? guests : null
  return (
    <FigureCell to="/app/guests" eyebrow="Tamu" label="Buka daftar tamu" className="border-l border-border/70 pl-3 sm:pl-5 lg:pl-7 xl:pl-9">
      {guests.status === 'loading' ? (
        <>
          <Skeleton className="mt-3 h-8 w-16 rounded-md" />
          <Skeleton className="mt-2 h-3 w-20 rounded-md" />
        </>
      ) : guests.status === 'error' ? (
        <p className="mt-3 text-meta text-ink-muted">Buka daftar tamu</p>
      ) : guests.invites === 0 ? (
        <>
          <p className={cn(figure, 'mt-2 text-[1.75rem] text-ink-subtle lg:mt-3 lg:text-[2.5rem]')}>0</p>
          <p className={subLine}>Belum ada tamu. Mulai dari keluarga inti dulu.</p>
        </>
      ) : (
        <>
          <p className={cn(figure, 'mt-2 flex flex-wrap items-baseline gap-x-1.5 text-[1.75rem] lg:mt-3 lg:text-[2.5rem]')}>
            {formatNumber(guests.invites)}
            <span className="font-sans text-xs font-semibold tracking-normal text-ink-muted lg:text-sm">undangan</span>
          </p>
          <p className={subLine}>± {formatNumber(guests.people)} orang</p>
          <p className={cn(subStrong, 'flex flex-wrap gap-x-2')}>
            <span className="text-success">{formatNumber(guests.hadir)} hadir</span>
            <span className="hidden text-ink-subtle sm:inline">{formatNumber(guests.menunggu)} menunggu</span>
          </p>
        </>
      )}
      {/* Garis RSVP selalu ada (0% saat kosong/gagal) agar ketiga sel berakhir di garis yang sama. */}
      <SegBar
        total={ready?.invites ?? 0}
        segments={[
          { key: 'hadir', n: ready?.hadir ?? 0, className: 'bg-mint-ink' },
          { key: 'menunggu', n: ready?.menunggu ?? 0, className: 'bg-ink-subtle/40' },
        ]}
        label={ready ? `RSVP: ${ready.hadir} hadir, ${ready.menunggu} menunggu dari ${ready.invites} undangan` : 'RSVP belum ada'}
      />
    </FigureCell>
  )
}

// ---------------------------------------------------------------------------
// Yang perlu diurus
// ---------------------------------------------------------------------------

const KIND: Record<PriorityItem['kind'], { label: string; tone: Tone }> = {
  task: { label: 'Tugas', tone: 'mint' },
  payment: { label: 'Pembayaran', tone: 'peach' },
  budget: { label: 'Anggaran', tone: 'butter' },
  savings: { label: 'Tabungan', tone: 'sky' },
  profile: { label: 'Profil', tone: 'lilac' },
}

/** Daftar bergaris bernomor: tugas, tagihan, dan hal lain yang mendesak. */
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
  return (
    <Section
      id="beranda-urus"
      eyebrow="Agenda"
      title={
        <span className="inline-flex items-baseline gap-2">
          Yang perlu diurus
          {total > 0 && <span className="font-display text-[1rem] italic text-gold-text tabular lg:text-[1.25rem]">({total})</span>}
        </span>
      }
      action={
        <Link to="/app/checklist" className={cn('inline-flex min-h-11 items-center gap-0.5 text-sm font-semibold text-primary underline-offset-4 hover:underline', focusRing)}>
          Lihat semua <ChevronRight className="size-4" aria-hidden />
        </Link>
      }
      className={className}
    >
      {items.length === 0 ? (
        <div className="flex items-center gap-4 border-b border-border/70 pb-5">
          <Sera mood="wink" size={44} sparkles={false} />
          <p className="text-meta text-ink-muted">
            <span className="block font-display text-[1.125rem] text-ink">Tidak ada yang mendesak.</span>
            {next && (
              <>
                Berikutnya: <span className="font-medium text-ink">{next.title}</span>, {dayMonth(next.due_date)}.
              </>
            )}
          </p>
        </div>
      ) : (
        <>
          <Stagger as="ol" inView={false} stagger={0.05} delay={0.2} className="-mt-1 divide-y divide-border/70 border-b border-border/70 lg:-mt-2">
            {items.map((item, i) => {
              const kind = KIND[item.kind]
              const urgent = item.late || item.tone === 'danger'
              return (
                <StaggerItem as="li" key={item.id}>
                  <Link to={item.to} className={cn('group flex min-h-16 items-center gap-3 py-3 sm:gap-4 lg:gap-6 lg:py-4', focusRing)}>
                    <span className="w-7 shrink-0 font-display text-lg italic text-gold-text tabular lg:w-9 lg:text-xl">{String(i + 1).padStart(2, '0')}</span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink transition-colors group-hover:text-primary lg:text-body">{item.title}</span>
                      <span className={cn('mt-0.5 flex min-w-0 items-start gap-1.5 text-xs lg:text-meta', item.late ? 'font-semibold text-danger' : 'text-ink-muted')}>
                        {urgent && <span className="mt-[0.4em] size-1.5 shrink-0 rounded-full bg-danger" aria-hidden />}
                        {item.tone === 'warning' && !urgent && <span className="mt-[0.4em] size-1.5 shrink-0 rounded-full bg-gold" aria-hidden />}
                        <span className="line-clamp-2 min-w-0">{item.detail}</span>
                      </span>
                    </span>
                    <span className={cn('eyebrow hidden shrink-0 !text-[color:var(--tone-ink)] sm:block', `tone-${kind.tone}`)}>{kind.label}</span>
                    <ChevronRight className="size-4 shrink-0 text-ink-subtle transition-transform duration-300 ease-out-soft group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                  </Link>
                </StaggerItem>
              )
            })}
          </Stagger>
          {next && !nextListed && (
            <p className="mt-4 flex min-w-0 items-baseline gap-3 text-meta text-ink-muted">
              <span className="eyebrow shrink-0 !text-gold-text">Berikutnya</span>
              <span className="min-w-0 truncate">
                <span className="font-medium text-ink">{next.title}</span>, {dayMonth(next.due_date)}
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

const QUICK: { label: string; to: string; icon: LucideIcon; tone: Tone }[] = [
  { label: 'Bayar', to: '/app/budget#catat', icon: ReceiptText, tone: 'butter' },
  { label: 'Setor tabungan', to: '/app/tabungan#catat', icon: PiggyBank, tone: 'mint' },
  { label: 'Tambah tamu', to: '/app/guests#tambah', icon: UserPlus, tone: 'blush' },
  { label: 'Tambah tugas', to: '/app/checklist#tambah', icon: ListPlus, tone: 'sky' },
  { label: 'Isi rundown', to: '/app/rundown#tambah', icon: CalendarClock, tone: 'peach' },
  { label: 'Kirim undangan', to: '/app/undangan#kirim', icon: MailOpen, tone: 'lilac' },
]

/** Pintasan sebagai daftar tautan bergaris (dua kolom di HP, satu kolom di rel kanan desktop). */
export function QuickLinks({ className }: { className?: string }) {
  return (
    <Section eyebrow="Pintasan" title="Catat cepat" className={className}>
      <ul className="-mt-1 grid grid-cols-2 gap-x-5 lg:-mt-2 lg:grid-cols-1">
        {QUICK.map(({ label, to, icon: Icon, tone }) => (
          <li key={label} className="min-w-0 border-b border-border/70">
            <Link to={to} className={cn('group flex min-h-12 items-center gap-3 py-2 text-sm font-medium text-ink transition-colors hover:text-primary', `tone-${tone}`, focusRing)}>
              <Icon className="size-4 shrink-0 stroke-[1.75] text-[color:var(--tone-ink)]" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{label}</span>
              <ArrowRight
                className="size-3.5 shrink-0 text-ink-subtle transition-transform duration-300 ease-out-soft group-hover:translate-x-0.5 group-hover:text-primary"
                aria-hidden
              />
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

/** Foto gapura (slot dashboard-moodboard) yang mengarah ke Ruang kita. */
export function MoodArch({ className }: { className?: string }) {
  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.25 }}
      className={cn('min-w-0', className)}
    >
      <Link
        to="/app/kita"
        className={cn(
          'group flex items-center gap-5 border-y border-border/70 py-4 lg:flex-col lg:items-stretch lg:gap-0 lg:border-y-0 lg:py-0',
          focusRing,
        )}
      >
        <ArchFrame slot="dashboard-moodboard" tone="blush" mood="love" className="m-2 h-28 w-[5.25rem] shrink-0 lg:h-[20rem] lg:w-auto xl:h-[21rem]" />
        <span className="flex min-w-0 flex-1 items-end justify-between gap-3 lg:mt-5 lg:border-b lg:border-border/70 lg:pb-4">
          <span className="min-w-0">
            <span className="eyebrow block !text-gold-text">Ruang kita</span>
            <span className="mt-1 block text-balance font-display text-[1.25rem] leading-snug text-ink transition-colors group-hover:text-primary lg:text-[1.5rem]">
              Kenali satu sama{'\u00a0'}<span className="italic">lain</span>
            </span>
          </span>
          <ArrowUpRight
            className="mb-1 size-4 shrink-0 text-ink-subtle transition-transform duration-300 ease-out-soft group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
            aria-hidden
          />
        </span>
      </Link>
    </m.div>
  )
}
