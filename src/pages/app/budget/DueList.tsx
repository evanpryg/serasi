import { ListCard, ListRow, SectionLabel } from '@/components/ui/PageKit'
import { formatRupiahShort } from '@/lib/format'
import { upcomingPayments } from '@/lib/finance'
import { lateText, paymentTitle } from '@/lib/financeLabels'
import type { Payment } from '@/lib/database.types'
import { shortDate } from './PaySheet'

const MAX_ROWS = 3

type DueListProps = {
  payments: Payment[]
  vendorName: (vendorId: string | null) => string | null
  onPay: (payment: Payment) => void
  /** Buka dan gulir ke "Jadwal bayar vendor". */
  onShowAll: () => void
}

/** "Perlu dibayar": jadwal bayar yang terlewat atau jatuh tempo dalam 30 hari (maks. 3 baris). */
export function DueList({ payments, vendorName, onPay, onShowAll }: DueListProps) {
  const today = new Date()
  const due = upcomingPayments(payments, today, 30)
  if (due.length === 0) return null
  const byId = new Map(payments.map((p) => [p.id, p]))

  return (
    <section aria-labelledby="perlu-dibayar">
      <SectionLabel id="perlu-dibayar">Perlu dibayar</SectionLabel>
      <ListCard>
        {due.slice(0, MAX_ROWS).map((d) => {
          const p = byId.get(d.id)
          if (!p) return null
          return (
            <ListRow
              key={d.id}
              title={paymentTitle(p, vendorName(p.wedding_vendor_id))}
              meta={
                d.daysLeft < 0 ? (
                  <span className="text-danger">{lateText(d.daysLeft)}</span>
                ) : (
                  `${shortDate(d.due_date ?? p.due_date ?? '', today)} · ${lateText(d.daysLeft)}`
                )
              }
              trailing={formatRupiahShort(d.amount)}
              onClick={() => onPay(p)}
            />
          )
        })}
        {due.length > MAX_ROWS && (
          <button
            type="button"
            onClick={onShowAll}
            className="flex min-h-12 w-full cursor-pointer items-center px-4 text-left text-sm font-semibold text-primary transition-colors hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          >
            Semua jadwal bayar ({payments.length})
          </button>
        )}
      </ListCard>
    </section>
  )
}
