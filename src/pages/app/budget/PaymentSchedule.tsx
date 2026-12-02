import { Card } from '@/components/ui/Card'
import { Disclosure, ListRow } from '@/components/ui/PageKit'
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
}

const STATUS_ORDER: Record<Payment['status'], number> = { scheduled: 0, paid: 1, cancelled: 2 }

/** Semua jadwal bayar vendor: yang belum dibayar dulu (urut tanggal), lalu yang sudah lunas. */
export function PaymentSchedule({ payments, vendorName, open, onOpenChange, onPay }: PaymentScheduleProps) {
  if (payments.length === 0) return null
  const today = new Date()
  const sorted = [...payments].sort((a, b) => {
    const byStatus = STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
    if (byStatus !== 0) return byStatus
    if (a.status === 'scheduled') return (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999')
    return (b.payment_date ?? '').localeCompare(a.payment_date ?? '')
  })

  return (
    <Card id={SCHEDULE_ID} className="scroll-mt-32 overflow-hidden lg:scroll-mt-6">
      <Disclosure summary={`Jadwal bayar vendor (${payments.length})`} open={open} onOpenChange={onOpenChange}>
        <div className="divide-y divide-border border-t border-border">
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
              return <ListRow key={p.id} title={title} meta={meta} trailing={amount} onClick={() => onPay(p)} />
            }
            const meta =
              p.status === 'paid' ? (
                <span className="text-success">lunas{p.payment_date ? ` ${shortDate(p.payment_date, today)}` : ''}</span>
              ) : (
                'dibatalkan'
              )
            return (
              <ListRow
                key={p.id}
                title={title}
                meta={meta}
                trailing={amount}
                to={p.wedding_vendor_id ? `/app/vendors#vendor-${p.wedding_vendor_id}` : undefined}
              />
            )
          })}
        </div>
      </Disclosure>
    </Card>
  )
}
