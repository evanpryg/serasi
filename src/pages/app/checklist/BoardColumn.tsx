import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { AnimatePresence, EASE_OUT, m } from '@/components/motion'
import type { Tone } from '@/components/ui/Dream'
import { cn } from '@/lib/cn'
import type { ChecklistItem } from '@/lib/checklistTypes'

export type BoardGroup = { key: string; label?: string; tasks: ChecklistItem[] }

/** Baris yang tampil sebelum tombol "Lihat semua". */
export const COLUMN_LIMIT = 7

/**
 * Satu kolom papan tugas langsung di atas kertas (tanpa kartu): kepala serif dengan ikon kecil
 * bernada dan jumlah, baris bergaris rambut, lalu "Lihat n lainnya" agar kolom panjang tidak
 * membuat halaman memanjang. Di desktop garis rambut vertikal duduk di tengah celah kiri kolom;
 * wadah papan memotongnya (overflow-x-clip) sehingga kolom pertama tiap baris tetap rata kiri.
 */
export function BoardColumn({
  id,
  title,
  icon,
  tone,
  groups,
  renderRow,
  expanded,
  onExpandedChange,
  index = 0,
  footer,
}: {
  id: string
  title: string
  icon?: ReactNode
  tone: Tone
  groups: BoardGroup[]
  renderRow: (t: ChecklistItem) => ReactNode
  expanded: boolean
  onExpandedChange: (v: boolean) => void
  index?: number
  footer?: ReactNode
}) {
  const total = groups.reduce((a, g) => a + g.tasks.length, 0)
  let budget = expanded ? Infinity : COLUMN_LIMIT
  const visible = groups
    .map((g) => {
      const tasks = g.tasks.slice(0, Math.max(budget, 0))
      budget -= tasks.length
      return { ...g, tasks }
    })
    .filter((g) => g.tasks.length > 0)
  const hidden = total - visible.reduce((a, g) => a + g.tasks.length, 0)
  const headingId = `kolom-${id}`

  return (
    <m.section
      aria-labelledby={headingId}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.05 + index * 0.06 }}
      className={cn(`tone-${tone}`, 'relative flex min-w-0 flex-col lg:before:absolute lg:before:inset-y-0 lg:before:-left-6 lg:before:w-px lg:before:bg-border/70')}
    >
      <header className="flex items-center gap-2.5 border-b border-border-strong/80 pb-2.5">
        {icon ? (
          <span className="flex size-4 shrink-0 items-center justify-center text-[color:var(--tone-ink)] [&>svg]:size-4 [&>svg]:stroke-[1.75]" aria-hidden>
            {icon}
          </span>
        ) : (
          <span className="size-1.5 shrink-0 rounded-full bg-[color:var(--tone-ink)]" aria-hidden />
        )}
        <h3 id={headingId} className="min-w-0 flex-1 truncate font-display text-lg leading-tight text-ink lg:text-xl">
          {title}
        </h3>
        <span className="shrink-0 font-num text-sm font-medium text-ink-subtle">{total}</span>
      </header>

      <div className="flex-1">
        {visible.map((g) => (
          <div key={g.key}>
            {g.label && <p className="eyebrow pb-1 pt-4 !text-[color:var(--tone-ink)]">{g.label}</p>}
            <AnimatePresence initial={false}>{g.tasks.map(renderRow)}</AnimatePresence>
          </div>
        ))}
      </div>

      {(hidden > 0 || (expanded && total > COLUMN_LIMIT)) && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => onExpandedChange(!expanded)}
          className="flex min-h-11 cursor-pointer items-center gap-1.5 self-start text-meta font-semibold text-primary transition-colors hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-primary"
        >
          {expanded ? 'Tampilkan lebih sedikit' : `Lihat ${hidden} lainnya`}
          <ChevronDown className={cn('size-4 transition-transform duration-300', expanded && 'rotate-180')} aria-hidden />
        </button>
      )}
      {footer}
    </m.section>
  )
}
