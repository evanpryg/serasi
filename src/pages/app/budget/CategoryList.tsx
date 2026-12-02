import { AddRow, ListCard, ListRow } from '@/components/ui/PageKit'
import { cn } from '@/lib/cn'
import { formatRupiahShort } from '@/lib/format'
import type { CategorySummary } from '@/lib/finance'
import { leftText } from '@/lib/financeLabels'
import { posIcon } from '@/lib/budgetIcons'
import type { BudgetCategory } from '@/lib/database.types'

export type CategoryGroup = {
  key: string
  title: string
  categories: BudgetCategory[]
  /** Σ sisa kebutuhan di acara ini. */
  left: number
  /** Kebutuhan baru boleh ditambahkan ke grup ini (acara nyata, atau belum ada acara sama sekali). */
  canAdd: boolean
  /** Contoh kebutuhan untuk grup kosong. */
  examples: string[]
}

/** "Rp 4 jt · dibayar Rp 1,8 jt · belum Rp 2 jt" (bagian nol tidak ditampilkan). */
export function categoryMeta(category: BudgetCategory, summary: CategorySummary | undefined): string {
  const parts: string[] = [category.planned_amount > 0 ? formatRupiahShort(category.planned_amount) : 'Belum ada anggaran']
  if (summary && summary.actual > 0) parts.push(`dibayar ${formatRupiahShort(summary.actual)}`)
  if (summary && summary.unpaid > 0) parts.push(`belum ${formatRupiahShort(summary.unpaid)}`)
  if (category.is_reserve) parts.push('dana darurat')
  return parts.join(' · ')
}

type CategoryListProps = {
  groups: CategoryGroup[]
  summaries: Map<string, CategorySummary>
  onOpen: (categoryId: string) => void
  onAdd: (groupKey: string) => void
}

/** Satu kartu per acara: kepala acara (nama + sisa), baris kebutuhan, lalu "Tambah kebutuhan". */
export function CategoryList({ groups, summaries, onOpen, onAdd }: CategoryListProps) {
  return (
    <div className="space-y-4">
      {groups.map((group) => {
        const headingId = `acara-${group.key}`
        return (
          <section key={group.key} aria-labelledby={headingId}>
            <ListCard>
              <div className="flex min-h-11 items-center justify-between gap-3 px-4 py-2.5">
                <h3 id={headingId} className="min-w-0 truncate text-section font-semibold text-ink lg:text-base">
                  {group.title}
                </h3>
                <span className={cn('shrink-0 text-meta tabular', group.left < 0 ? 'text-danger' : 'text-ink-muted')}>{leftText(group.left)}</span>
              </div>

              {group.categories.length === 0 && (
                <p className="px-4 py-3 text-meta text-ink-muted">
                  Belum ada kebutuhan.{group.examples.length > 0 && ` Contoh: ${group.examples.slice(0, 3).join(', ')}.`}
                </p>
              )}

              {group.categories.map((cat) => {
                const summary = summaries.get(cat.id)
                const left = summary?.left ?? cat.planned_amount
                const Icon = posIcon(cat.name, cat.is_reserve)
                return (
                  <ListRow
                    key={cat.id}
                    id={`pos-${cat.id}`}
                    leading={<Icon className="size-5 text-ink-subtle" aria-hidden />}
                    title={cat.name}
                    meta={categoryMeta(cat, summary)}
                    metaLines={2}
                    trailing={<span className={cn(left < 0 && 'text-danger')}>{leftText(left)}</span>}
                    onClick={() => onOpen(cat.id)}
                  />
                )
              })}

              {group.canAdd && <AddRow label="Tambah kebutuhan" onClick={() => onAdd(group.key)} />}
            </ListCard>
          </section>
        )
      })}
    </div>
  )
}
