import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatRupiahShort } from '@/lib/format'
import { lateText, paymentTitle } from '@/lib/financeLabels'
import type { Payment } from '@/lib/database.types'
import { daysUntil, shortDate } from './PaySheet'

export const SCHEDULE_ID = 'jadwal-bayar-vendor'

type PaymentScheduleProps = {
  payments: Payment[]
  vendorName: (vendorId: string | null) => string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onPay: (payment: Payment) => void
  className?: string
}

const STATUS_ORDER: Record<Payment['status'], number> = { scheduled: 0, paid: 1, cancelled: 2 }

const rowCls =
  'group flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-active/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary lg:px-5'

function RowBody({ title, meta, amount, action }: { title: string; meta: ReactNode; amount: string; action?: ReactNode }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">{title}</span>
        <span className="mt-0.5 block truncate text-xs text-ink-muted">{meta}</span>
      </span>
      <span className="shrink-0 text-right text-sm font-semibold text-ink tabular">{amount}</span>
      {action}
    </>
  )
}

/** Semua jadwal bayar vendor (bisa dilipat), di atas kertas: yang belum dibayar dulu (urut tanggal), lalu yang sudah lunas. */
export function PaymentSchedule({ payments, vendorName, open, onOpenChange, onPay, className }: PaymentScheduleProps) {
  const contentId = useId()
  if (payments.length === 0) return null
  const today = new Date()
  const scheduled = payments.filter((p) => p.status === 'scheduled').length
  const sorted = [...payments].sort((a, b) => {
    const byStatus = STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
    if (byStatus !== 0) return byStatus
    if (a.status === 'scheduled') return (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999')
    return (b.payment_date ?? '').localeCompare(a.payment_date ?? '')
  })

  return (
    <section
      id={SCHEDULE_ID}
      aria-label="Jadwal bayar vendor"
      className={cn('min-w-0 scroll-mt-36 overflow-hidden rounded-card border border-border bg-surface lg:scroll-mt-8', className)}
    >
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
        aria-controls={contentId}
        className={cn(
          'group flex min-h-14 w-full cursor-pointer items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-active/30 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary lg:px-5',
          open && 'border-b border-border',
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-snug text-ink">Jadwal bayar vendor</span>
          <span className="mt-0.5 block text-meta text-ink-muted">
            {scheduled > 0 ? `${scheduled} belum dibayar dari ${payments.length} jadwal` : `${payments.length} jadwal, semua lunas`}
          </span>
        </span>
        <span className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-border-strong px-3.5 text-meta font-semibold text-ink transition-colors group-hover:border-ink/40">
          {open ? 'Tutup' : 'Lihat semua'}
          <ChevronDown className={cn('size-4 transition-transform duration-200', open && 'rotate-180')} aria-hidden />
        </span>
      </button>
      <ul id={contentId} hidden={!open} className="grid grid-cols-1 md:grid-cols-2 md:gap-x-px">
        {sorted.map((p) => {
          const title = paymentTitle(p, vendorName(p.wedding_vendor_id))
          const amount = formatRupiahShort(p.amount)
          if (p.status === 'scheduled') {
            const days = daysUntil(p.due_date, today)
            const meta =
              days == null ? (
                'Belum ada tanggal'
              ) : days < 0 ? (
                <span className="text-danger">{lateText(days)}</span>
              ) : (
                shortDate(p.due_date ?? '', today)
              )
            return (
              <li key={p.id} className="min-w-0 border-b border-border/70">
                <button type="button" onClick={() => onPay(p)} aria-haspopup="dialog" className={cn(rowCls, 'cursor-pointer')}>
                  <RowBody
                    title={title}
                    meta={meta}
                    amount={amount}
                    action={
                      <span className="inline-flex h-8 shrink-0 items-center rounded-full border border-border-strong px-3 text-xs font-semibold text-ink transition-colors group-hover:border-ink/40">
                        Bayar
                      </span>
                    }
                  />
                </button>
              </li>
            )
          }
          const meta =
            p.status === 'paid' ? <span className="text-success">lunas{p.payment_date ? ` ${shortDate(p.payment_date, today)}` : ''}</span> : 'dibatalkan'
          return (
            <li key={p.id} className="min-w-0 border-b border-border/70">
              {p.wedding_vendor_id ? (
                <Link to={`/app/vendors#vendor-${p.wedding_vendor_id}`} className={rowCls}>
                  <RowBody title={title} meta={meta} amount={amount} />
                </Link>
              ) : (
                <div className={cn(rowCls, 'hover:bg-transparent')}>
                  <RowBody title={title} meta={meta} amount={amount} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
