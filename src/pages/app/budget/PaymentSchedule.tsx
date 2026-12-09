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
  'flex min-h-14 w-full items-center gap-3 py-2.5 text-left transition-colors hover:bg-surface-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary'

function RowBody({ title, meta, amount }: { title: string; meta: ReactNode; amount: string }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">{title}</span>
        <span className="mt-0.5 block truncate text-xs text-ink-muted">{meta}</span>
      </span>
      <span className="shrink-0 text-right text-sm font-semibold text-ink tabular">{amount}</span>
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
    <section id={SCHEDULE_ID} aria-label="Jadwal bayar vendor" className={cn('min-w-0 scroll-mt-36 lg:scroll-mt-28', className)}>
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
        aria-controls={contentId}
        className="group flex min-h-14 w-full cursor-pointer items-end gap-4 border-b border-border pb-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="min-w-0 flex-1">
          <span className="eyebrow mb-1 block">{scheduled > 0 ? `${scheduled} belum dibayar` : `${payments.length} jadwal`}</span>
          <span className="block font-display text-[1.375rem] leading-tight text-ink lg:text-[1.75rem]">Jadwal bayar vendor</span>
        </span>
        <span className="mb-1 inline-flex shrink-0 items-center gap-1 text-meta font-semibold text-ink-muted group-hover:text-ink">
          {open ? 'Tutup' : 'Lihat'}
          <ChevronDown className={cn('size-4 transition-transform duration-200', open && 'rotate-180')} aria-hidden />
        </span>
      </button>
      <ul id={contentId} hidden={!open} className="grid grid-cols-1 gap-x-10 md:grid-cols-2 lg:grid-cols-1">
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
                  <RowBody title={title} meta={meta} amount={amount} />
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
