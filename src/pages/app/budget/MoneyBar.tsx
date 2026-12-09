import { EASE_OUT, m } from '@/components/motion'
import { cn } from '@/lib/cn'
import { formatRupiahShort } from '@/lib/format'
import { pct } from './look'

/**
 * Garis uang satu acara/kebutuhan dengan warna nada (tone-*) induknya, setipis garis buku besar:
 * segmen tua = sudah dibayar, segmen muda = belum dibayar, merah bila melebihi anggaran.
 */
export function MoneyBar({
  paid,
  unpaid,
  total,
  label,
  className,
  size = 'md',
  delay = 0,
}: {
  paid: number
  unpaid: number
  total: number
  label: string
  className?: string
  /** thin = 3px; md = 4px; lg = 6px. */
  size?: 'thin' | 'md' | 'lg'
  delay?: number
}) {
  const over = paid + unpaid > total && total > 0
  const paidW = pct(paid, total)
  const unpaidW = Math.min(pct(unpaid, total), 100 - paidW)
  const description =
    total > 0
      ? `${label}: dibayar ${formatRupiahShort(paid)}, belum ${formatRupiahShort(unpaid)} dari ${formatRupiahShort(total)}${over ? ', melebihi anggaran' : ''}`
      : `${label}: belum ada anggaran`
  return (
    <div
      role="img"
      aria-label={description}
      className={cn('flex gap-px overflow-hidden rounded-full bg-border/70', size === 'thin' ? 'h-[3px]' : size === 'lg' ? 'h-1.5' : 'h-1', className)}
    >
      <m.span
        className={cn('block h-full', over ? 'bg-danger' : 'bg-[color:var(--tone-ink)]')}
        initial={{ width: 0 }}
        animate={{ width: `${paidW}%` }}
        transition={{ duration: 0.7, ease: EASE_OUT, delay }}
      />
      <m.span
        className={cn('block h-full', over ? 'bg-danger/40' : 'bg-gold/55')}
        initial={{ width: 0 }}
        animate={{ width: `${unpaidW}%` }}
        transition={{ duration: 0.7, ease: EASE_OUT, delay: delay + 0.08 }}
      />
    </div>
  )
}
