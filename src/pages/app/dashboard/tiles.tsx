/**
 * Kartu Beranda: angka kunci (checklist, uang, vendor, tamu) yang seluruhnya tautan, dan satu kartu sorotan.
 * Semua angka uang memakai moneyLines/FIN (kosakata yang sama dengan Anggaran).
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Check, ChevronRight, Store, Users } from 'lucide-react'
import { EASE_OUT, m } from '@/components/motion'
import { Maskot, type MaskotScene } from '@/components/brand/Maskot'
import { IconBlob } from '@/components/ui/Dream'
import { Skeleton } from '@/components/ui/Feedback'
import { percent, type FinanceSummary } from '@/lib/finance'
import { FIN, moneyLines } from '@/lib/financeLabels'
import { formatNumber, formatRupiah, formatRupiahShort } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { WeddingVendorStatus } from '@/lib/database.types'
import { ProgressRing } from '@/pages/app/kita/parts'

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

// ---------------------------------------------------------------------------
// Kartu angka
// ---------------------------------------------------------------------------

export type GuestSummary = { status: 'loading' } | { status: 'error' } | { status: 'ready'; invites: number; people: number; hadir: number; menunggu: number }

/** Empat kartu angka; HP dua kolom, laptop lebar empat kolom. Tiap kartu membuka halamannya. */
export function StatCards({
  summary,
  done,
  total,
  vendors,
  duePayments,
  guests,
}: {
  summary: FinanceSummary
  done: number
  total: number
  vendors: { status: WeddingVendorStatus }[]
  duePayments: number
  guests: GuestSummary
}) {
  return (
    <section aria-label="Ringkasan rencana" className="grid grid-cols-2 gap-3 lg:gap-5 xl:grid-cols-4">
      <ChecklistCard done={done} total={total} />
      <MoneyCard summary={summary} />
      <VendorCard vendors={vendors} duePayments={duePayments} />
      <GuestCard guests={guests} />
    </section>
  )
}

function StatCard({ to, label, top, title, sub, tone }: { to: string; label: string; top: ReactNode; title: ReactNode; sub: ReactNode; tone?: 'danger' }) {
  return (
    <Link to={to} aria-label={label} className={cn('lift group flex min-w-0 flex-col rounded-card border border-border bg-surface p-4 lg:p-5', focusRing)}>
      <span className="flex min-h-16 items-center justify-between gap-2">{top}</span>
      <span className={cn('mt-3 block font-display text-title leading-tight lg:text-lg', tone === 'danger' ? 'text-danger' : 'text-ink')}>{title}</span>
      <span className="mt-1 block text-meta text-ink-muted tabular">{sub}</span>
    </Link>
  )
}

function Pill({ children, className }: { children: ReactNode; className: string }) {
  return <span className={cn('whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold tabular', className)}>{children}</span>
}

function ChecklistCard({ done, total }: { done: number; total: number }) {
  const pct = percent(done, total)
  const left = Math.max(0, total - done)
  return (
    <StatCard
      to="/app/checklist"
      label={`Checklist: ${done} dari ${total} tugas beres`}
      top={
        <>
          <span className="relative flex size-16 items-center justify-center text-success">
            <ProgressRing value={pct} size={64} stroke={7} className="absolute inset-0" />
            {left === 0 && total > 0 ? <Check className="size-6 stroke-[3]" aria-hidden /> : <span className="font-num text-sm font-bold text-ink">{pct}%</span>}
          </span>
        </>
      }
      title="Checklist"
      sub={total === 0 ? 'Belum ada tugas' : left === 0 ? 'Semua beres' : `${formatNumber(left)} tugas lagi`}
    />
  )
}

/** Tiga batang: sudah dibayar, belum dibayar, sisa anggaran. Tinggi sebanding dengan nilai terbesar. */
function MoneyCard({ summary }: { summary: FinanceSummary }) {
  const lines = moneyLines(summary)
  const bars = [
    { label: 'Dibayar', value: lines.sudahDibayar, className: 'bg-primary' },
    { label: 'Belum', value: lines.belumDibayar, className: 'bg-gradient-to-t from-[#ff9250] to-[#ffc58d]' },
    { label: 'Sisa', value: Math.max(0, lines.sisa), className: 'bg-primary-light' },
  ]
  const max = Math.max(...bars.map((b) => b.value), 1)
  const amount = Math.abs(lines.sisa)
  return (
    <StatCard
      to="/app/budget"
      label={`Buka Anggaran. ${lines.over ? FIN.melebihi : FIN.sisaAnggaran} ${formatRupiah(amount)}`}
      tone={lines.over ? 'danger' : undefined}
      top={
        <span className="grid h-16 w-full grid-cols-3 gap-2" role="img" aria-label={bars.map((b) => `${b.label} ${formatRupiahShort(b.value)}`).join(', ')}>
          {bars.map((b, i) => (
            <span key={b.label} className="flex min-w-0 flex-col items-center gap-1">
              <span className="flex w-full max-w-8 flex-1 items-end">
                <m.span
                  className={cn('block w-full rounded-lg', b.className)}
                  initial={{ height: '12%' }}
                  animate={{ height: `${Math.max(12, (b.value / max) * 100)}%` }}
                  transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.08 * i }}
                />
              </span>
              <span className="text-xs leading-none text-ink-muted">{b.label}</span>
            </span>
          ))}
        </span>
      }
      title={
        <>
          {lines.over && 'Lebih '}
          <span className="sm:hidden">{formatRupiahShort(amount)}</span>
          <span className="hidden sm:inline">{formatRupiah(amount)}</span>
        </>
      }
      sub={lines.over ? FIN.melebihi : FIN.sisaAnggaran}
    />
  )
}

function VendorCard({ vendors, duePayments }: { vendors: { status: WeddingVendorStatus }[]; duePayments: number }) {
  const active = vendors.filter((v) => v.status !== 'dibatalkan')
  const deal = active.filter((v) => v.status === 'dipilih').length
  return (
    <StatCard
      to="/app/vendors"
      label={`Vendor: ${deal} deal dari ${active.length} dicatat, ${duePayments} tagihan dalam 30 hari`}
      top={
        <>
          <IconBlob tone="peach" size="lg">
            <Store aria-hidden />
          </IconBlob>
          {deal < active.length && <Pill className="self-start bg-peach-soft text-peach-ink">{formatNumber(deal)} deal</Pill>}
        </>
      }
      title={`${formatNumber(active.length)} vendor`}
      sub={duePayments > 0 ? `${formatNumber(duePayments)} tagihan 30 hari ini` : 'Tidak ada tagihan dekat'}
    />
  )
}

function GuestCard({ guests }: { guests: GuestSummary }) {
  const ready = guests.status === 'ready' ? guests : null
  return (
    <StatCard
      to="/app/guests"
      label={ready ? `Tamu: ${ready.invites} undangan, ${ready.hadir} hadir` : 'Buka daftar tamu'}
      top={
        <>
          <IconBlob tone="lilac" size="lg">
            <Users aria-hidden />
          </IconBlob>
          {ready && ready.invites > 0 && <Pill className="self-start bg-lilac-soft text-lilac-ink">{formatNumber(ready.hadir)} hadir</Pill>}
        </>
      }
      title={ready ? (ready.invites > 0 ? `${formatNumber(ready.invites)} undangan` : 'Tamu') : guests.status === 'loading' ? <Skeleton className="h-6 w-24 rounded-full" /> : 'Tamu'}
      sub={ready ? (ready.invites > 0 ? `± ${formatNumber(ready.people)} orang` : 'Tambah tamu pertama') : guests.status === 'loading' ? 'Memuat' : 'Buka daftar tamu'}
    />
  )
}

// ---------------------------------------------------------------------------
// Kartu sorotan oranye
// ---------------------------------------------------------------------------

/** Satu hal terdekat yang perlu dikerjakan, dengan maskot pasangan dan satu tombol. */
export function SpotlightCard({ title, detail, to, action, scene }: { title: string; detail: string; to: string; action: string; scene: MaskotScene }) {
  return (
    <section aria-label="Paling dekat" className="sun-card relative flex min-w-0 items-center gap-2 overflow-hidden rounded-card p-5 pr-3 lg:p-6 lg:pr-5">
      <div className="min-w-0 flex-1">
        <h2 className="line-clamp-3 text-title font-bold leading-snug text-ink lg:text-xl">{title}</h2>
        <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{detail}</p>
        <Link
          to={to}
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-[#231a1d] px-5 text-sm font-bold text-white transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#231a1d]"
        >
          {action}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <Maskot scene={scene} className="w-[42%] max-w-56 self-end" />
    </section>
  )
}
