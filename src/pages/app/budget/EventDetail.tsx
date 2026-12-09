/**
 * Isi halaman /app/budget/:eventKey: kebutuhan satu acara sebagai buku besar (layar lebar) atau
 * baris bergaris (HP), filter cepat, dan daftar rincian belanja acara itu. Semua langsung di atas kertas.
 */
import { useState } from 'react'
import { Camera, Check, ChevronRight, Plus } from 'lucide-react'
import { AnimatePresence, EASE_OUT, m } from '@/components/motion'
import { Button } from '@/components/ui/Button'
import { Section, StarterTemplate, StatPill } from '@/components/ui/Dream'
import { ChipGroup, SearchInput, type ChipOption } from '@/components/ui/PageKit'
import { cn } from '@/lib/cn'
import { formatRupiah, formatRupiahShort } from '@/lib/format'
import { expenseValue, type CategorySummary } from '@/lib/finance'
import { leftText } from '@/lib/financeLabels'
import { posIcon } from '@/lib/budgetIcons'
import type { BudgetCategory, Expense } from '@/lib/database.types'
import { CategoryRow, type CategoryGroup } from './CategoryList'
import { MoneyBar } from './MoneyBar'
import { shortDate } from './PaySheet'

type Filter = 'semua' | 'belum' | 'lebih'

type EventDetailProps = {
  group: CategoryGroup
  summaries: Map<string, CategorySummary>
  /** Rincian belanja di semua kebutuhan acara ini. */
  items: Expense[]
  onOpen: (categoryId: string) => void
  onAdd: () => void
  onApplyTemplate: () => void
  applying: boolean
}

const ITEM_PREVIEW = 8

const thCls = 'h-10 text-xs font-medium text-ink-muted'

export function EventDetail({ group, summaries, items, onOpen, onAdd, onApplyTemplate, applying }: EventDetailProps) {
  const [filter, setFilter] = useState<Filter>('semua')
  const [query, setQuery] = useState('')
  const [allItems, setAllItems] = useState(false)

  if (group.categories.length === 0) {
    return (
      <StarterTemplate
        tone={group.tone}
        mood="love"
        title={`Kebutuhan ${group.title}`}
        description={`Yang biasanya disiapkan untuk ${group.title}, lengkap dengan kisaran anggarannya.`}
        items={group.template.map((it) => {
          const Icon = posIcon(it.name, it.reserve)
          return { title: it.name, trailing: formatRupiahShort(it.planned), icon: <Icon aria-hidden /> }
        })}
        onApply={onApplyTemplate}
        applying={applying}
        secondary={
          group.canAdd ? (
            <Button variant="ghost" onClick={onAdd} icon={<Plus className="size-4" aria-hidden />}>
              Isi sendiri
            </Button>
          ) : undefined
        }
      />
    )
  }

  const leftOf = (c: BudgetCategory) => summaries.get(c.id)?.left ?? c.planned_amount
  const unpaidCount = group.categories.filter((c) => (summaries.get(c.id)?.unpaid ?? 0) > 0).length
  const overCount = group.categories.filter((c) => leftOf(c) < 0).length
  const options: ChipOption<Filter>[] = [
    { value: 'semua', label: 'Semua', count: group.categories.length },
    ...(unpaidCount > 0 ? [{ value: 'belum' as const, label: 'Belum dibayar', count: unpaidCount }] : []),
    ...(overCount > 0 ? [{ value: 'lebih' as const, label: 'Lebih anggaran', count: overCount }] : []),
  ]
  const activeFilter = options.some((o) => o.value === filter) ? filter : 'semua'
  const q = query.trim().toLowerCase()
  const rows = group.categories.filter((c) => {
    if (q && !c.name.toLowerCase().includes(q)) return false
    if (activeFilter === 'belum') return (summaries.get(c.id)?.unpaid ?? 0) > 0
    if (activeFilter === 'lebih') return leftOf(c) < 0
    return true
  })

  const catName = new Map(group.categories.map((c) => [c.id, c.name]))
  const sortedItems = [...items].sort((a, b) => {
    // Yang belum dibayar dulu, lalu terbaru.
    const rank = (e: Expense) => (e.status === 'planned' ? 0 : e.status === 'paid' ? 1 : 2)
    return rank(a) - rank(b) || b.created_at.localeCompare(a.created_at)
  })
  const shownItems = allItems ? sortedItems : sortedItems.slice(0, ITEM_PREVIEW)

  return (
    <div className={cn('space-y-5 lg:space-y-6', `tone-${group.tone}`)}>
      <Section
        eyebrow={`${group.categories.length} kebutuhan`}
        title={`Kebutuhan ${group.title}`}
        description="Klik kebutuhan untuk isi rincian dan tandai lunas."
        action={
          group.categories.length > 6 ? (
            <SearchInput value={query} onChange={setQuery} placeholder="Cari kebutuhan" label="Cari kebutuhan" className="w-40 sm:w-60" />
          ) : undefined
        }
      >
        {options.length > 1 && <ChipGroup label="Saring kebutuhan" options={options} value={activeFilter} onChange={setFilter} className="mb-3" />}

        {/* HP & tablet: baris bergaris (dua kolom di tablet) */}
        <m.ul layout className="grid grid-cols-1 gap-x-10 md:grid-cols-2 lg:hidden">
          <AnimatePresence initial={false} mode="popLayout">
            {rows.map((cat, i) => (
              <m.li
                key={cat.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, ease: EASE_OUT, delay: Math.min(i, 8) * 0.03 }}
                className="min-w-0 border-b border-border/70"
              >
                <CategoryRow category={cat} summary={summaries.get(cat.id)} tone={group.tone} onOpen={() => onOpen(cat.id)} />
              </m.li>
            ))}
          </AnimatePresence>
          {group.canAdd && (
            <li className="min-w-0 border-b border-border/70">
              <button
                type="button"
                onClick={onAdd}
                className="flex min-h-14 w-full cursor-pointer items-center gap-3 text-left text-sm font-semibold text-[color:var(--tone-ink)] transition-colors hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              >
                <Plus className="size-4" aria-hidden />
                Tambah kebutuhan
              </button>
            </li>
          )}
        </m.ul>

        {/* Layar lebar: buku besar. Kolom dibayar/belum muncul mulai xl. */}
        <table className="hidden w-full border-collapse text-left text-sm lg:table">
          <caption className="sr-only">Kebutuhan {group.title}</caption>
          <thead>
            <tr className="border-b border-border-strong/70">
              <th scope="col" className={cn(thCls, 'pr-3')}>
                Kebutuhan
              </th>
              <th scope="col" className={cn(thCls, 'px-3 text-right')}>
                Anggaran
              </th>
              <th scope="col" className={cn(thCls, 'hidden px-3 text-right xl:table-cell')}>
                Sudah dibayar
              </th>
              <th scope="col" className={cn(thCls, 'hidden px-3 text-right xl:table-cell')}>
                Belum dibayar
              </th>
              <th scope="col" className={cn(thCls, 'pl-3 text-right')}>
                Sisa
              </th>
              <th scope="col" className="w-8">
                <span className="sr-only">Buka</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {rows.map((cat, i) => {
                const s = summaries.get(cat.id)
                const left = leftOf(cat)
                const Icon = posIcon(cat.name, cat.is_reserve)
                return (
                  <m.tr
                    key={cat.id}
                    layout="position"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3, ease: EASE_OUT, delay: Math.min(i, 10) * 0.025 }}
                    onClick={() => onOpen(cat.id)}
                    className="group cursor-pointer border-b border-border/60 transition-colors hover:bg-active/40"
                  >
                    <td className="py-0.5 pr-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpen(cat.id)
                        }}
                        aria-haspopup="dialog"
                        className="flex min-h-12 w-full cursor-pointer items-center gap-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                      >
                        <Icon className="size-4 shrink-0 text-ink-subtle" strokeWidth={1.6} aria-hidden />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink">{cat.name}</span>
                          {cat.is_reserve && <span className="block text-xs text-ink-muted">dana darurat</span>}
                        </span>
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right text-ink tabular">
                      {cat.planned_amount > 0 ? formatRupiah(cat.planned_amount) : <span className="text-ink-subtle">Belum ada</span>}
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-2 text-right tabular text-ink-muted xl:table-cell">{(s?.actual ?? 0) > 0 ? formatRupiah(s?.actual ?? 0) : '–'}</td>
                    <td className="hidden whitespace-nowrap px-3 py-2 text-right tabular text-ink-muted xl:table-cell">{(s?.unpaid ?? 0) > 0 ? formatRupiah(s?.unpaid ?? 0) : '–'}</td>
                    <td className="py-2 pl-3">
                      <div className="flex flex-col items-end gap-1.5">
                        <span className={cn('whitespace-nowrap font-medium tabular', left < 0 ? 'text-danger' : 'text-ink')}>{leftText(left)}</span>
                        <MoneyBar size="thin" className="w-24" paid={s?.actual ?? 0} unpaid={s?.unpaid ?? 0} total={cat.planned_amount} label={cat.name} />
                      </div>
                    </td>
                    <td className="pl-2 text-right">
                      <ChevronRight className="ml-auto size-4 text-ink-subtle transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                    </td>
                  </m.tr>
                )
              })}
            </AnimatePresence>
          </tbody>
          <tfoot>
            <tr className="border-t border-border-strong/70 text-sm font-semibold text-ink">
              <td className="py-2 pr-3">
                {group.canAdd ? (
                  <button
                    type="button"
                    onClick={onAdd}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-[color:var(--tone-ink)] transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <Plus className="size-4" aria-hidden />
                    Tambah kebutuhan
                  </button>
                ) : (
                  <span className="text-meta text-ink-muted">Total</span>
                )}
              </td>
              <td className="whitespace-nowrap px-3 py-2 text-right tabular">{formatRupiah(group.planned)}</td>
              <td className="hidden whitespace-nowrap px-3 py-2 text-right tabular xl:table-cell">{formatRupiah(group.paid)}</td>
              <td className="hidden whitespace-nowrap px-3 py-2 text-right tabular xl:table-cell">{formatRupiah(group.unpaid)}</td>
              <td className={cn('whitespace-nowrap py-2 pl-3 text-right tabular', group.left < 0 && 'text-danger')}>{leftText(group.left)}</td>
              <td />
            </tr>
          </tfoot>
        </table>

        {rows.length === 0 && (
          <p className="border-b border-border/70 py-4 text-meta text-ink-muted">
            Tidak ada kebutuhan{q ? ` bernama "${query.trim()}"` : ' di saringan ini'}.
          </p>
        )}
      </Section>

      {items.length > 0 && (
        <Section description={`${items.length} rincian`} title="Rincian belanja">
          <ul className="grid grid-cols-1 gap-x-10 md:grid-cols-2">
            {shownItems.map((item, i) => (
              <m.li
                key={item.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: EASE_OUT, delay: Math.min(i, 10) * 0.03 }}
                className="min-w-0 border-b border-border/70"
              >
                <ItemRow item={item} posName={catName.get(item.category_id) ?? ''} onOpen={() => onOpen(item.category_id)} />
              </m.li>
            ))}
          </ul>
          {sortedItems.length > ITEM_PREVIEW && (
            <button
              type="button"
              onClick={() => setAllItems((v) => !v)}
              aria-expanded={allItems}
              className="mt-1 inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-[color:var(--tone-ink)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {allItems ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${sortedItems.length})`}
            </button>
          )}
        </Section>
      )}
    </div>
  )
}

/** Baris rincian belanja: ikon garis, judul + kebutuhan, harga + status. Membuka lembar kebutuhannya. */
function ItemRow({ item, posName, onOpen }: { item: Expense; posName: string; onOpen: () => void }) {
  const value = expenseValue(item)
  const paid = item.status === 'paid'
  const cancelled = item.status === 'cancelled'
  const Icon = item.proof_path ? Camera : posIcon(posName)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="group flex min-h-14 w-full cursor-pointer items-center gap-3 py-2.5 text-left transition-colors hover:bg-active/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
    >
      <Icon className="size-4 shrink-0 text-ink-subtle transition-colors group-hover:text-[color:var(--tone-ink)]" strokeWidth={1.6} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-sm font-medium', cancelled ? 'text-ink-muted line-through' : 'text-ink')}>{item.title}</span>
        <span className="block truncate text-xs text-ink-muted">{posName}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-sm font-semibold text-ink tabular">{value > 0 ? formatRupiahShort(value) : '–'}</span>
        <span className={cn('inline-flex items-center gap-0.5 text-xs', paid ? 'text-success' : 'text-ink-muted')}>
          {paid && <Check className="size-3" strokeWidth={2.5} aria-hidden />}
          {cancelled ? 'Batal' : paid ? `Lunas${item.expense_date ? ` ${shortDate(item.expense_date)}` : ''}` : 'Belum dibayar'}
        </span>
      </span>
    </button>
  )
}

/** Angka utama acara di PageHero: sisa acara besar, garis uang, dan angka kecil. */
export function EventSummary({ group }: { group: CategoryGroup }) {
  const over = group.left < 0
  return (
    <section aria-label={`Ringkasan ${group.title}`} className="space-y-4">
      <div>
        <p className={cn('eyebrow', over && '!text-danger')}>{over ? 'Melebihi anggaran acara' : `Sisa anggaran ${group.title}`}</p>
        <p className={cn('mt-1 break-words font-num text-money font-semibold lg:text-money-lg', over ? 'text-danger' : 'text-ink')}>
          {over ? `Lebih ${formatRupiah(-group.left)}` : formatRupiah(group.left)}
        </p>
        <p className="mt-2 text-meta text-ink-muted tabular">dari anggaran {formatRupiah(group.planned)}</p>
      </div>
      {group.categories.length > 0 && (
        <MoneyBar size="lg" className="max-w-xl" paid={group.paid} unpaid={group.unpaid} total={group.planned} label={`Pemakaian ${group.title}`} delay={0.15} />
      )}
      <div className="grid max-w-xl grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <StatPill size="sm" label="Sudah dibayar" value={formatRupiahShort(group.paid)} />
        <StatPill size="sm" label="Belum dibayar" value={formatRupiahShort(group.unpaid)} />
        <StatPill size="sm" label="Kebutuhan" value={group.categories.length} className="hidden sm:block" />
      </div>
    </section>
  )
}
