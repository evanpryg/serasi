import { ArrowRight } from 'lucide-react'
import { EASE_OUT, m } from '@/components/motion'
import { Section } from '@/components/ui/Dream'
import { cn } from '@/lib/cn'
import { formatRupiah, formatRupiahShort } from '@/lib/format'
import type { FinanceSummary } from '@/lib/finance'
import { FIN, moneyLines } from '@/lib/financeLabels'
import { ToneDot, type CategoryGroup } from './CategoryList'
import { pct } from './look'

type EventShareProps = {
  groups: CategoryGroup[]
  /** Acara yang sedang dibuka (disorot). */
  activeKey?: string
  onSelect: (key: string) => void
  /** Tampilkan Sisa anggaran semua acara di atas daftar (di halaman detail acara). */
  fin?: FinanceSummary
  onShowAll?: () => void
  /** Selebar halaman (tablet, tanpa kolom samping): daftar acara jadi dua kolom. */
  wide?: boolean
  className?: string
}

/** "Bagi per acara" di atas kertas: garis bertumpuk warna acara + daftar acara bergaris yang bisa diketuk. */
export function EventShare({ groups, activeKey, onSelect, fin, onShowAll, wide = false, className }: EventShareProps) {
  const total = groups.reduce((acc, g) => acc + Math.max(g.planned, 0), 0)
  if (groups.length === 0) return null
  const money = fin ? moneyLines(fin) : null

  return (
    <Section
      eyebrow="Pembagian anggaran"
      title="Bagi per acara"
      action={<span className="font-num text-sm font-semibold text-ink-muted">{formatRupiahShort(total)}</span>}
      className={className}
    >
      {money && (
        <div className="mb-5 border-l border-gold/60 pl-3">
          <p className={cn('eyebrow', money.over && '!text-danger')}>{money.over ? FIN.melebihi : `${FIN.sisaAnggaran} semua acara`}</p>
          <p className={cn('mt-1 font-num text-2xl font-medium leading-none', money.over ? 'text-danger' : 'text-ink')}>
            {money.over ? `Lebih ${formatRupiah(-money.sisa)}` : formatRupiah(money.sisa)}
          </p>
          <p className="mt-1.5 text-xs text-ink-muted tabular">dari anggaran {formatRupiah(money.anggaran)}</p>
          {onShowAll && (
            <button
              type="button"
              onClick={onShowAll}
              className="group -mb-2 inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Lihat semua acara
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
            </button>
          )}
        </div>
      )}

      {total > 0 && (
        <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-border/70" aria-hidden>
          {groups.map((g, i) => (
            <m.span
              key={g.key}
              className={cn('block h-full bg-[color:var(--tone-ink)] opacity-80', `tone-${g.tone}`)}
              initial={{ width: 0 }}
              animate={{ width: `${pct(Math.max(g.planned, 0), total)}%` }}
              transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.1 + i * 0.06 }}
            />
          ))}
        </div>
      )}

      <ul className={cn('mt-2', wide && 'md:grid md:grid-cols-2 md:gap-x-10 lg:block')}>
        {groups.map((g) => {
          const share = Math.round(pct(Math.max(g.planned, 0), total))
          const active = g.key === activeKey
          return (
            <li key={g.key} className="min-w-0 border-b border-border/70">
              <button
                type="button"
                onClick={() => onSelect(g.key)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group relative flex min-h-12 w-full cursor-pointer items-center gap-3 py-2 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
                  active ? 'bg-surface-muted/60 pl-3' : 'hover:bg-surface-muted/40',
                )}
              >
                {active && <span aria-hidden className="absolute inset-y-2 left-0 w-px bg-gold" />}
                <ToneDot tone={g.tone} />
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-sm text-ink', active ? 'font-semibold' : 'font-medium')}>{g.title}</span>
                  <span className="block text-xs text-ink-muted tabular">
                    {share}% · {g.categories.length} kebutuhan
                  </span>
                </span>
                <span className="shrink-0 pr-1 text-right text-sm font-semibold text-ink tabular">{formatRupiahShort(g.planned)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
