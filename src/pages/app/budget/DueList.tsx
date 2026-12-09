import { ArrowRight, CalendarClock } from 'lucide-react'
import { Section } from '@/components/ui/Dream'
import { cn } from '@/lib/cn'
import { formatRupiahShort } from '@/lib/format'
import { lateText, paymentTitle } from '@/lib/financeLabels'
import type { Payment } from '@/lib/database.types'
import { daysUntil, shortDate } from './PaySheet'

const MAX_CELLS = 3

type DueListProps = {
  payments: Payment[]
  vendorName: (vendorId: string | null) => string | null
  onPay: (payment: Payment) => void
  /** Buka dan gulir ke "Jadwal bayar vendor". */
  onShowAll: () => void
  className?: string
}

/**
 * "Tagihan terdekat": tiga jadwal bayar vendor berikutnya yang belum lunas (terlewat dulu, lalu menurut
 * tanggal), masing-masing dengan tombol Bayar. Ditaruh sebelum buku anggaran karena paling mendesak.
 */
export function DueList({ payments, vendorName, onPay, onShowAll, className }: DueListProps) {
  const today = new Date()
  const scheduled = payments
    .filter((p) => p.status === 'scheduled')
    .map((p) => ({ p, days: daysUntil(p.due_date, today) }))
    .sort((a, b) => (a.days ?? Number.POSITIVE_INFINITY) - (b.days ?? Number.POSITIVE_INFINITY))
  if (scheduled.length === 0) return null
  const shown = scheduled.slice(0, MAX_CELLS)
  const within30 = scheduled.filter((s) => s.days != null && s.days <= 30)
  const dueTotal = within30.reduce((acc, s) => acc + s.p.amount, 0)
  const lateCount = scheduled.filter((s) => s.days != null && s.days < 0).length

  return (
    <Section
      title="Tagihan terdekat"
      description={
        lateCount > 0
          ? `${lateCount} tagihan terlewat. Bayar dulu yang ini.`
          : within30.length > 0
            ? `${formatRupiahShort(dueTotal)} jatuh tempo dalam 30 hari`
            : `${scheduled.length} jadwal bayar vendor belum lunas`
      }
      action={
        <button
          type="button"
          onClick={onShowAll}
          className="group inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg px-2 text-meta font-semibold text-ink-muted transition-colors hover:bg-active/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-primary"
        >
          Semua jadwal ({payments.length})
          <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
        </button>
      }
      className={className}
      flush
    >
      <ol
        className={cn('grid grid-cols-1 divide-y divide-border lg:divide-x lg:divide-y-0', shown.length === 2 ? 'lg:grid-cols-2' : shown.length >= 3 && 'lg:grid-cols-3')}
        aria-label="Jadwal bayar terdekat"
      >
        {shown.map(({ p, days }) => {
          const late = days != null && days < 0
          const title = paymentTitle(p, vendorName(p.wedding_vendor_id))
          return (
            <li key={p.id} className="flex min-w-0 items-center gap-3 px-4 py-3 lg:px-5">
              <CalendarClock className={cn('size-4 shrink-0', late ? 'text-danger' : 'text-ink-subtle')} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{title}</span>
                <span className={cn('block truncate text-xs tabular', late ? 'font-semibold text-danger' : 'text-ink-muted')}>
                  {days == null ? 'Belum ada tanggal' : `${p.due_date ? shortDate(p.due_date, today) : ''} · ${lateText(days)}`}
                </span>
              </span>
              <span className="shrink-0 text-right text-sm font-semibold text-ink tabular">{formatRupiahShort(p.amount)}</span>
              <button
                type="button"
                onClick={() => onPay(p)}
                aria-haspopup="dialog"
                aria-label={`Bayar ${title} ${formatRupiahShort(p.amount)}`}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-full border border-border-strong bg-surface px-3.5 text-meta font-semibold text-ink transition-colors hover:border-ink/40 hover:bg-active/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Bayar
              </button>
            </li>
          )
        })}
      </ol>
    </Section>
  )
}
