import { ArrowRight, Plus, Sparkles, Tag } from 'lucide-react'
import { EASE_OUT, m } from '@/components/motion'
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

const thCls = 'pb-2.5 pt-1 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-subtle'
const linkBtn =
  'inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

/**
 * Semua acara. HP/tablet: tiap acara satu "bab" di atas kertas (judul serif, garis uang, baris bergaris).
 * Layar lebar: satu buku besar (tabel) dengan kepala tiap acara dan baris kebutuhannya.
 */
export function CategoryList(props: CategoryListProps) {
  return (
    <>
      <div className="grid grid-cols-1 gap-x-10 gap-y-10 md:grid-cols-2 lg:hidden">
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

function EventChapter({ group, index, summaries, onOpen, onAdd, onShow, onApplyTemplate, applying, searching = false }: GroupProps) {
  const headingId = `bab-${group.key}`
  const rows = searching ? group.categories : group.categories.slice(0, MAX_ROWS)
  const hidden = group.categories.length - rows.length
  const empty = group.categories.length === 0
  return (
    <m.section
      aria-labelledby={headingId}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE_OUT, delay: Math.min(index, 6) * 0.06 }}
      className={cn('min-w-0', `tone-${group.tone}`)}
    >
      {/* Eyebrow selebar penuh di atas; judul dan sisa berbagi satu garis dasar di bawahnya. */}
      <div className="border-b border-border pb-3">
        <p className="eyebrow flex min-w-0 items-center gap-2">
          <ToneDot tone={group.tone} />
          <span className="truncate">{groupSubtitle(group)}</span>
        </p>
        <div className="mt-1 flex items-baseline gap-3">
          <h3 id={headingId} className="min-w-0 flex-1 truncate font-display text-[1.375rem] leading-tight text-ink">
            {group.title}
          </h3>
          {!empty && (
            <p className="shrink-0 whitespace-nowrap text-right">
              <span className="eyebrow mr-1.5">{group.left < 0 ? 'lebih' : 'sisa'}</span>
              <span className={cn('font-num text-lg font-semibold leading-tight', group.left < 0 ? 'text-danger' : 'text-ink')}>
                {formatRupiahShort(Math.abs(group.left))}
              </span>
            </p>
          )}
        </div>
      </div>

      {!empty && (
        <div className="pt-3">
          <MoneyBar paid={group.paid} unpaid={group.unpaid} total={group.planned} label={`Pemakaian ${group.title}`} delay={0.2 + index * 0.06} />
          <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-xs text-ink-muted tabular">
            <span>
              dibayar {formatRupiahShort(group.paid)} · belum {formatRupiahShort(group.unpaid)}
            </span>
            <span>anggaran {formatRupiahShort(group.planned)}</span>
          </p>
        </div>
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
        <div className="flex items-center justify-between gap-2 border-t border-border">
          {group.canAdd ? (
            <button type="button" onClick={() => onAdd(group.key)} className={cn(linkBtn, 'text-[color:var(--tone-ink)] hover:text-ink')}>
              <Plus className="size-4" aria-hidden />
              Tambah kebutuhan
            </button>
          ) : (
            <span />
          )}
          <button type="button" onClick={() => onShow(group.key)} className={cn(linkBtn, 'group gap-1 text-ink-muted hover:text-ink')}>
            {hidden > 0 ? `${hidden} lainnya` : 'Detail'}
            <span className="sr-only"> di {group.title}</span>
            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
          </button>
        </div>
      )}
    </m.section>
  )
}

/** Buku besar semua acara (layar lebar). Kolom dibayar/belum muncul mulai xl. */
function EventLedger({ groups, summaries, onOpen, onAdd, onShow, onApplyTemplate, applying, searching = false }: CategoryListProps) {
  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="sr-only">Kebutuhan semua acara</caption>
      <thead>
        <tr className="border-b border-border-strong/70">
          <th scope="col" className={cn(thCls, 'pr-3')}>
            Acara &amp; kebutuhan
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
        </tr>
      </thead>
      {groups.map((group, gi) => {
        const rows = searching ? group.categories : group.categories.slice(0, MAX_ROWS)
        const hidden = group.categories.length - rows.length
        const empty = group.categories.length === 0
        const headingId = `buku-${group.key}`
        return (
          <tbody key={group.key} aria-labelledby={headingId} className={`tone-${group.tone}`}>
            {/* Kepala acara */}
            <tr className="border-b border-border">
              <th scope="rowgroup" className="pb-3 pr-3 pt-8 text-left align-bottom font-normal">
                <p className="eyebrow flex items-center gap-2">
                  <ToneDot tone={group.tone} />
                  {groupSubtitle(group)}
                </p>
                <button
                  type="button"
                  onClick={() => onShow(group.key)}
                  className="group mt-1 inline-flex min-h-11 cursor-pointer items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span id={headingId} className="font-display text-[1.5rem] leading-tight text-ink xl:text-[1.75rem]">
                    {group.title}
                  </span>
                  <ArrowRight
                    className="size-4 text-ink-subtle opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100"
                    aria-hidden
                  />
                  <span className="sr-only">, buka detail</span>
                </button>
              </th>
              {empty ? (
                <td colSpan={4} className="pb-3 pt-8" />
              ) : (
                <>
                  <td className="whitespace-nowrap px-3 pb-4 pt-8 text-right align-bottom font-semibold text-ink tabular">{formatRupiah(group.planned)}</td>
                  <td className="hidden whitespace-nowrap px-3 pb-4 pt-8 text-right align-bottom text-ink-muted tabular xl:table-cell">
                    {group.paid > 0 ? formatRupiah(group.paid) : '–'}
                  </td>
                  <td className="hidden whitespace-nowrap px-3 pb-4 pt-8 text-right align-bottom text-ink-muted tabular xl:table-cell">
                    {group.unpaid > 0 ? formatRupiah(group.unpaid) : '–'}
                  </td>
                  {/* Garis uang menggantung di bawah angka (di dalam pb) agar semua angka kepala acara segaris. */}
                  <td className="pb-4 pl-3 pt-8 text-right align-bottom">
                    <span className="relative inline-block">
                      <span className={cn('whitespace-nowrap font-num text-base font-semibold leading-5', group.left < 0 ? 'text-danger' : 'text-ink')}>
                        {leftText(group.left)}
                      </span>
                      <MoneyBar
                        className="absolute right-0 top-full mt-1.5 w-28"
                        paid={group.paid}
                        unpaid={group.unpaid}
                        total={group.planned}
                        label={`Pemakaian ${group.title}`}
                        delay={0.15 + gi * 0.05}
                      />
                    </span>
                  </td>
                </>
              )}
            </tr>

            {empty ? (
              searching ? null : (
                <tr>
                  <td colSpan={5} className="pb-2">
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
                    className="group cursor-pointer border-b border-border/60 transition-colors hover:bg-surface-muted/50"
                  >
                    <td className="py-0.5 pr-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpen(cat.id)
                        }}
                        aria-haspopup="dialog"
                        className="flex min-h-12 w-full cursor-pointer items-center gap-3 pl-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                      >
                        <Icon className="size-4 shrink-0 text-ink-subtle transition-colors group-hover:text-[color:var(--tone-ink)]" strokeWidth={1.6} aria-hidden />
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
                      <span className={cn('font-medium tabular', left < 0 ? 'text-danger' : 'text-ink')}>{leftText(left)}</span>
                    </td>
                  </tr>
                )
              })
            )}

            {!empty && (
              <tr>
                <td colSpan={5}>
                  <div className="flex items-center justify-between gap-2 pl-4">
                    {group.canAdd ? (
                      <button type="button" onClick={() => onAdd(group.key)} className={cn(linkBtn, 'text-[color:var(--tone-ink)] hover:text-ink')}>
                        <Plus className="size-4" aria-hidden />
                        Tambah kebutuhan
                        <span className="sr-only"> di {group.title}</span>
                      </button>
                    ) : (
                      <span />
                    )}
                    {hidden > 0 && (
                      <button type="button" onClick={() => onShow(group.key)} className={cn(linkBtn, 'group gap-1 text-ink-muted hover:text-ink')}>
                        {hidden} kebutuhan lainnya
                        <span className="sr-only"> di {group.title}</span>
                        <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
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
        'group flex min-h-14 w-full cursor-pointer items-center gap-3 py-2 text-left transition-colors duration-200 hover:bg-surface-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
        `tone-${tone}`,
      )}
    >
      <Icon className="size-4 shrink-0 text-ink-subtle transition-colors group-hover:text-[color:var(--tone-ink)]" strokeWidth={1.6} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">{category.name}</span>
        <span className="block truncate text-xs text-ink-muted tabular">{categoryMeta(category, summary)}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5">
        <span className={cn('whitespace-nowrap text-right text-sm font-semibold tabular', left < 0 ? 'text-danger' : 'text-ink')}>{leftText(left)}</span>
        <MoneyBar size="thin" className="w-14" paid={summary?.actual ?? 0} unpaid={summary?.unpaid ?? 0} total={category.planned_amount} label={category.name} />
      </span>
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
      <p className="eyebrow inline-flex items-center gap-1.5 !text-gold-text">
        <Sparkles className="size-3" aria-hidden />
        Isi cepat {group.title}
      </p>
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
