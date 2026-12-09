import { ArrowRight, ChevronRight, Plus, Sparkles, Tag } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconBlob, type Tone } from '@/components/ui/Dream'
import { cn } from '@/lib/cn'
import { formatDateShort, formatRupiah, formatRupiahShort } from '@/lib/format'
import type { CategorySummary } from '@/lib/finance'
import { leftText } from '@/lib/financeLabels'
import { eventIcon, posIcon } from '@/lib/budgetIcons'
import type { BudgetCategory, BudgetEvent } from '@/lib/database.types'
import { daysUntil } from './PaySheet'
import { MoneyBar } from './MoneyBar'
import { countdownText } from './look'
import type { TemplatePos } from './template'

export type CategoryGroup = {
  key: string
  title: string
  event?: BudgetEvent
  tone: Tone
  categories: BudgetCategory[]
  /** Σ anggaran kebutuhan di acara ini. */
  planned: number
  /** Σ sudah dibayar. */
  paid: number
  /** Σ belum dibayar. */
  unpaid: number
  /** Σ sisa kebutuhan di acara ini. */
  left: number
  /** Kebutuhan baru boleh ditambahkan ke grup ini (acara nyata, atau belum ada acara sama sekali). */
  canAdd: boolean
  /** Saran kebutuhan (template) untuk grup kosong. */
  template: TemplatePos[]
}

/** "Rp 4 jt · dibayar Rp 1,8 jt · belum Rp 2 jt" (bagian nol tidak ditampilkan). */
export function categoryMeta(category: BudgetCategory, summary: CategorySummary | undefined): string {
  const parts: string[] = [category.planned_amount > 0 ? formatRupiahShort(category.planned_amount) : 'Belum ada anggaran']
  if (summary && summary.actual > 0) parts.push(`dibayar ${formatRupiahShort(summary.actual)}`)
  if (summary && summary.unpaid > 0) parts.push(`belum ${formatRupiahShort(summary.unpaid)}`)
  if (category.is_reserve) parts.push('dana darurat')
  return parts.join(' · ')
}

/** "12 Des 2026 · 3 hari lagi" atau "5 kebutuhan". */
export function groupSubtitle(group: CategoryGroup): string {
  const date = group.event?.event_date
  const n = `${group.categories.length} kebutuhan`
  if (!date) return n
  const countdown = countdownText(daysUntil(date))
  return [formatDateShort(date), countdown, n].filter(Boolean).join(' · ')
}

export function GroupIcon({ group, size = 'md' }: { group: CategoryGroup; size?: 'sm' | 'md' | 'lg' }) {
  const Icon = group.event ? eventIcon(group.event.icon) : Tag
  return (
    <IconBlob size={size} tone={group.tone}>
      <Icon aria-hidden />
    </IconBlob>
  )
}

/** Titik kecil warna acara (pengganti blok warna besar). */
export function ToneDot({ tone, className }: { tone: Tone; className?: string }) {
  return <span aria-hidden className={cn('inline-block size-2 shrink-0 rounded-full bg-[color:var(--tone-ink)]', `tone-${tone}`, className)} />
}

type CategoryListProps = {
  groups: CategoryGroup[]
  summaries: Map<string, CategorySummary>
  onOpen: (categoryId: string) => void
  onAdd: (groupKey: string) => void
  /** Buka halaman detail acara. */
  onShow: (groupKey: string) => void
  onApplyTemplate: (groupKey: string) => void
  /** Kunci grup yang sedang memasang template. */
  applying: string | null
  /** Sedang mencari: semua hasil tampil, saran template disembunyikan. */
  searching?: boolean
}

const MAX_ROWS = 5

const thCls = 'h-10 text-xs font-medium text-ink-muted'
const addBtn =
  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3.5 text-meta font-semibold text-ink transition-colors hover:border-ink/40 hover:bg-active/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
const moreBtn =
  'group inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg px-2 text-meta font-semibold text-ink-muted transition-colors hover:bg-active/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-primary'

/**
 * Buku anggaran semua acara, di dalam satu panel.
 * HP/tablet: tiap acara satu blok (kepala acara yang bisa diklik, garis uang, baris kebutuhan ber-chevron).
 * Layar lebar: satu tabel dengan baris kepala per acara; setiap baris kebutuhan membuka lembar rinciannya.
 */
export function CategoryList(props: CategoryListProps) {
  return (
    <>
      <div className="divide-y divide-border lg:hidden">
        {props.groups.map((group, gi) => (
          <EventChapter key={group.key} group={group} index={gi} {...props} />
        ))}
      </div>
      <div className="hidden lg:block">
        <EventLedger {...props} />
      </div>
    </>
  )
}

type GroupProps = CategoryListProps & { group: CategoryGroup; index: number }

function EventChapter({ group, summaries, onOpen, onAdd, onShow, onApplyTemplate, applying, searching = false }: GroupProps) {
  const headingId = `bab-${group.key}`
  const rows = searching ? group.categories : group.categories.slice(0, MAX_ROWS)
  const hidden = group.categories.length - rows.length
  const empty = group.categories.length === 0
  return (
    <section aria-labelledby={headingId} className={cn('min-w-0 px-4 py-4', `tone-${group.tone}`)}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onShow(group.key)}
          className="group -my-1 flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col justify-center text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="flex items-center gap-2">
            <ToneDot tone={group.tone} />
            <h3 id={headingId} className="truncate text-body font-semibold text-ink group-hover:underline group-hover:underline-offset-4">
              {group.title}
            </h3>
            <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />
          </span>
          <span className="mt-0.5 block truncate pl-4 text-xs text-ink-muted tabular">{groupSubtitle(group)}</span>
        </button>
        {!empty && (
          <p className="shrink-0 pt-1 text-right">
            <span className={cn('block font-num text-body font-semibold leading-tight', group.left < 0 ? 'text-danger' : 'text-ink')}>{leftText(group.left)}</span>
            <span className="block text-xs text-ink-muted tabular">dari {formatRupiahShort(group.planned)}</span>
          </p>
        )}
      </div>

      {!empty && (
        <MoneyBar className="mt-3" paid={group.paid} unpaid={group.unpaid} total={group.planned} label={`Pemakaian ${group.title}`} />
      )}

      {empty ? (
        searching ? null : (
          <InlineTemplate
            group={group}
            applying={applying === group.key}
            disabled={applying != null}
            onApply={() => onApplyTemplate(group.key)}
            onAdd={() => onAdd(group.key)}
          />
        )
      ) : (
        <ul className="mt-2 divide-y divide-border/70">
          {rows.map((cat) => (
            <li key={cat.id}>
              <CategoryRow category={cat} summary={summaries.get(cat.id)} tone={group.tone} onOpen={() => onOpen(cat.id)} />
            </li>
          ))}
        </ul>
      )}

      {!empty && (
        <div className="mt-2 flex items-center justify-between gap-2">
          {group.canAdd ? (
            <button type="button" onClick={() => onAdd(group.key)} className={addBtn}>
              <Plus className="size-4" aria-hidden />
              Kebutuhan
              <span className="sr-only"> di {group.title}</span>
            </button>
          ) : (
            <span />
          )}
          <button type="button" onClick={() => onShow(group.key)} className={moreBtn}>
            {hidden > 0 ? `${hidden} lainnya` : 'Buka acara'}
            <span className="sr-only"> {group.title}</span>
            <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
          </button>
        </div>
      )}
    </section>
  )
}

/** Buku besar semua acara (layar lebar). Kolom dibayar/belum muncul mulai xl. */
function EventLedger({ groups, summaries, onOpen, onAdd, onShow, onApplyTemplate, applying, searching = false }: CategoryListProps) {
  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="sr-only">Kebutuhan semua acara</caption>
      <thead>
        <tr>
          <th scope="col" className={cn(thCls, 'pl-5 pr-3')}>
            Acara dan kebutuhan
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
          <th scope="col" className="w-12 pr-4">
            <span className="sr-only">Buka</span>
          </th>
        </tr>
      </thead>
      {groups.map((group) => {
        const rows = searching ? group.categories : group.categories.slice(0, MAX_ROWS)
        const hidden = group.categories.length - rows.length
        const empty = group.categories.length === 0
        const headingId = `buku-${group.key}`
        return (
          <tbody key={group.key} aria-labelledby={headingId} className={`tone-${group.tone}`}>
            {/* Kepala acara: nama bisa diklik ke halaman acara; angkanya subtotal acara. */}
            <tr className="border-t border-border">
              <th scope="rowgroup" className="pb-2 pl-5 pr-3 pt-4 text-left align-top font-normal">
                <button
                  type="button"
                  onClick={() => onShow(group.key)}
                  className="group -ml-1 inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-1 text-left transition-colors hover:bg-active/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <ToneDot tone={group.tone} />
                  <span id={headingId} className="text-[0.9375rem] font-semibold text-ink">
                    {group.title}
                  </span>
                  <ChevronRight className="size-4 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
                  <span className="sr-only">, buka halaman acara</span>
                </button>
                <p className="pl-5 text-xs text-ink-muted tabular">{groupSubtitle(group)}</p>
              </th>
              {empty ? (
                <td colSpan={5} />
              ) : (
                <>
                  <td className="whitespace-nowrap px-3 pt-5 text-right align-top font-semibold text-ink tabular">{formatRupiah(group.planned)}</td>
                  <td className="hidden whitespace-nowrap px-3 pt-5 text-right align-top font-semibold text-ink tabular xl:table-cell">
                    {group.paid > 0 ? formatRupiah(group.paid) : <span className="font-normal text-ink-subtle">–</span>}
                  </td>
                  <td className="hidden whitespace-nowrap px-3 pt-5 text-right align-top font-semibold text-ink tabular xl:table-cell">
                    {group.unpaid > 0 ? formatRupiah(group.unpaid) : <span className="font-normal text-ink-subtle">–</span>}
                  </td>
                  <td className="pl-3 pt-5 text-right align-top">
                    <span className={cn('block whitespace-nowrap font-semibold tabular', group.left < 0 ? 'text-danger' : 'text-ink')}>{leftText(group.left)}</span>
                    <MoneyBar className="ml-auto mt-1.5 w-24" paid={group.paid} unpaid={group.unpaid} total={group.planned} label={`Pemakaian ${group.title}`} />
                  </td>
                  <td className="pr-4" />
                </>
              )}
            </tr>

            {empty ? (
              searching ? null : (
                <tr>
                  <td colSpan={6} className="px-5 pb-4">
                    <InlineTemplate
                      group={group}
                      applying={applying === group.key}
                      disabled={applying != null}
                      onApply={() => onApplyTemplate(group.key)}
                      onAdd={() => onAdd(group.key)}
                    />
                  </td>
                </tr>
              )
            ) : (
              rows.map((cat) => {
                const s = summaries.get(cat.id)
                const left = s?.left ?? cat.planned_amount
                const Icon = posIcon(cat.name, cat.is_reserve)
                return (
                  <tr
                    key={cat.id}
                    onClick={() => onOpen(cat.id)}
                    className="group cursor-pointer border-t border-border/60 transition-colors duration-150 hover:bg-active/40"
                  >
                    <td className="py-0.5 pl-5 pr-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpen(cat.id)
                        }}
                        aria-haspopup="dialog"
                        className="flex min-h-11 w-full cursor-pointer items-center gap-3 pl-5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                      >
                        <Icon className="size-4 shrink-0 text-ink-subtle" strokeWidth={1.6} aria-hidden />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink">{cat.name}</span>
                          {cat.is_reserve && <span className="block text-xs text-ink-muted">dana darurat</span>}
                        </span>
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3 text-right text-ink tabular">
                      {cat.planned_amount > 0 ? formatRupiah(cat.planned_amount) : <span className="text-ink-subtle">Belum ada</span>}
                    </td>
                    <td className="hidden whitespace-nowrap px-3 text-right text-ink-muted tabular xl:table-cell">{(s?.actual ?? 0) > 0 ? formatRupiah(s?.actual ?? 0) : '–'}</td>
                    <td className="hidden whitespace-nowrap px-3 text-right text-ink-muted tabular xl:table-cell">{(s?.unpaid ?? 0) > 0 ? formatRupiah(s?.unpaid ?? 0) : '–'}</td>
                    <td className="whitespace-nowrap pl-3 text-right">
                      <span className={cn('tabular', left < 0 ? 'font-semibold text-danger' : 'text-ink')}>{leftText(left)}</span>
                    </td>
                    <td className="pr-4 text-right">
                      <ChevronRight className="ml-auto size-4 text-ink-subtle transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                    </td>
                  </tr>
                )
              })
            )}

            {!empty && (
              <tr className="border-t border-border/60">
                <td colSpan={6} className="px-5 py-2">
                  <div className="flex items-center justify-between gap-2 pl-5">
                    {group.canAdd ? (
                      <button type="button" onClick={() => onAdd(group.key)} className={addBtn}>
                        <Plus className="size-4" aria-hidden />
                        Kebutuhan
                        <span className="sr-only"> di {group.title}</span>
                      </button>
                    ) : (
                      <span />
                    )}
                    {hidden > 0 && (
                      <button type="button" onClick={() => onShow(group.key)} className={moreBtn}>
                        {hidden} kebutuhan lainnya
                        <span className="sr-only"> di {group.title}</span>
                        <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        )
      })}
    </table>
  )
}

/** Satu baris kebutuhan di atas kertas: ikon garis, nama + meta uang, sisa + garis uang mini. */
export function CategoryRow({
  category,
  summary,
  tone,
  onOpen,
}: {
  category: BudgetCategory
  summary: CategorySummary | undefined
  tone: Tone
  onOpen: () => void
}) {
  const left = summary?.left ?? category.planned_amount
  const Icon = posIcon(category.name, category.is_reserve)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className={cn(
        'group flex min-h-14 w-full cursor-pointer items-center gap-3 py-2 text-left transition-colors duration-150 hover:bg-active/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
        `tone-${tone}`,
      )}
    >
      <Icon className="size-4 shrink-0 text-ink-subtle" strokeWidth={1.6} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">{category.name}</span>
        <span className="block truncate text-xs text-ink-muted tabular">{categoryMeta(category, summary)}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5">
        <span className={cn('whitespace-nowrap text-right text-sm font-semibold tabular', left < 0 ? 'text-danger' : 'text-ink')}>{leftText(left)}</span>
        <MoneyBar size="thin" className="w-14" paid={summary?.actual ?? 0} unpaid={summary?.unpaid ?? 0} total={category.planned_amount} label={category.name} />
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
    </button>
  )
}

/** Acara masih kosong: saran kebutuhan lazim (daftar bergaris) + satu tombol untuk memakainya. */
function InlineTemplate({
  group,
  applying,
  disabled,
  onApply,
  onAdd,
}: {
  group: CategoryGroup
  applying: boolean
  disabled: boolean
  onApply: () => void
  onAdd: () => void
}) {
  const items = group.template
  return (
    <div className="pt-3">
      <p className="text-meta text-ink-muted">Belum ada kebutuhan. Saran untuk {group.title}:</p>
      {items.length > 0 && (
        <ul className="mt-2 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3" aria-label={`Contoh kebutuhan ${group.title}`}>
          {items.map((it) => (
            <li key={it.name} className="flex min-h-10 items-center justify-between gap-3 border-b border-border/60 text-sm">
              <span className="min-w-0 truncate text-ink">{it.name}</span>
              <span className="shrink-0 text-xs text-ink-muted tabular">{formatRupiahShort(it.planned)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {group.canAdd && items.length > 0 && (
          <Button size="md" loading={applying} disabled={disabled} onClick={onApply} icon={<Sparkles className="size-4" aria-hidden />}>
            Pakai template ini
          </Button>
        )}
        {group.canAdd && (
          <Button size="md" variant="ghost" onClick={onAdd} icon={<Plus className="size-4" aria-hidden />}>
            Isi sendiri
          </Button>
        )}
      </div>
    </div>
  )
}
