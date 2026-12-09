import { EASE_OUT, m } from '@/components/motion'
import { Section } from '@/components/ui/Dream'
import { cn } from '@/lib/cn'
import { formatRupiahShort, parseDateOnly } from '@/lib/format'
import { upcomingPayments } from '@/lib/finance'
import { lateText, paymentTitle } from '@/lib/financeLabels'
import type { Payment } from '@/lib/database.types'

const MAX_ROWS = 4
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

type DueListProps = {
  payments: Payment[]
  vendorName: (vendorId: string | null) => string | null
  onPay: (payment: Payment) => void
  /** Buka dan gulir ke "Jadwal bayar vendor". */
  onShowAll: () => void
  className?: string
}

/** "Perlu dibayar": jadwal bayar yang terlewat atau jatuh tempo dalam 30 hari, sebagai baris bergaris bertanggal. */
export function DueList({ payments, vendorName, onPay, onShowAll, className }: DueListProps) {
  const today = new Date()
  const due = upcomingPayments(payments, today, 30)
  if (due.length === 0) return null
  const byId = new Map(payments.map((p) => [p.id, p]))
  const total = due.reduce((acc, d) => acc + d.amount, 0)

  return (
    <Section
      eyebrow="30 hari ke depan"
      title="Perlu dibayar"
      action={<span className="font-num text-sm font-semibold text-gold-text">{formatRupiahShort(total)}</span>}
      className={className}
    >
      <ol className="grid grid-cols-1 gap-x-10 md:grid-cols-2 lg:grid-cols-1" aria-label="Jadwal bayar terdekat">
        {due.slice(0, MAX_ROWS).map((d, i) => {
          const p = byId.get(d.id)
          if (!p) return null
          const late = d.daysLeft < 0
          const dueDate = d.due_date ?? p.due_date
          const date = dueDate ? parseDateOnly(dueDate) : null
          const title = paymentTitle(p, vendorName(p.wedding_vendor_id))
          return (
            <m.li
              key={d.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE_OUT, delay: 0.1 + i * 0.05 }}
              className="min-w-0 border-b border-border/70"
            >
              <button
                type="button"
                onClick={() => onPay(p)}
                aria-haspopup="dialog"
                className="group flex min-h-16 w-full cursor-pointer items-center gap-3.5 py-2 text-left transition-colors duration-200 hover:bg-surface-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              >
                <span className={cn('flex w-10 shrink-0 flex-col items-center border-r pr-3 leading-none', late ? 'border-danger/40 text-danger' : 'border-gold/50 text-ink')} aria-hidden>
                  <span className="font-display text-xl tabular">{date ? date.getDate() : '?'}</span>
                  <span className={cn('mt-1 text-xs font-semibold uppercase tracking-wider', late ? 'text-danger' : 'text-gold-text')}>{date ? MONTHS[date.getMonth()] : ''}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{title}</span>
                  <span className={cn('block text-xs', late ? 'font-semibold text-danger' : 'text-ink-muted')}>{lateText(d.daysLeft)}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-0.5">
                  <span className="text-sm font-semibold text-ink tabular">{formatRupiahShort(d.amount)}</span>
                  <span className="text-xs font-semibold text-primary underline-offset-4 group-hover:underline">Bayar</span>
                </span>
              </button>
            </m.li>
          )
        })}
      </ol>

      {due.length > MAX_ROWS && (
        <button
          type="button"
          onClick={onShowAll}
          className="mt-1 inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Semua jadwal bayar ({payments.length})
        </button>
      )}
    </Section>
  )
}
