import { Settings2 } from 'lucide-react'
import { ScrollChips, type ChipOption } from '@/components/ui/PageKit'
import { cn } from '@/lib/cn'
import { formatDateShort, formatRupiahShort } from '@/lib/format'
import { leftText } from '@/lib/financeLabels'
import type { BudgetEvent } from '@/lib/database.types'

/** Kelompok kebutuhan tanpa acara (acaranya dihapus, atau tabel acara belum ada). Kunci URL lama dipertahankan. */
export const NO_EVENT = 'tanpa-acara'
/** Nilai chip "Semua" (bukan kunci URL). */
export const ALL = 'semua'

type EventTabsProps = {
  events: BudgetEvent[]
  /** Tampilkan chip "Tanpa acara" (ada kebutuhan yang tidak masuk acara mana pun). */
  showOrphans: boolean
  /** Kunci aktif: id acara, NO_EVENT, atau ALL. */
  value: string
  onChange: (key: string) => void
  onManage: () => void
  /** Jumlah kebutuhan per kunci acara (angka kecil di chip). */
  counts?: (key: string) => number
  /** Ringkasan acara terpilih untuk baris meta di bawah chip. */
  selected?: { date: string | null; planned: number; left: number } | null
}

/** Chip acara yang menempel di bawah topbar HP, plus chip "Atur" untuk mengelola acara. */
export function EventTabs({ events, showOrphans, value, onChange, onManage, counts, selected }: EventTabsProps) {
  const options: ChipOption<string>[] = [
    { value: ALL, label: 'Semua' },
    ...events.map((e) => ({ value: e.id, label: e.name, count: counts?.(e.id) })),
    ...(showOrphans ? [{ value: NO_EVENT, label: 'Tanpa acara', count: counts?.(NO_EVENT) }] : []),
  ]

  return (
    <div className="sticky top-[4.25rem] z-20 -mx-4 bg-canvas/80 px-4 backdrop-blur-md sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
      <ScrollChips
        label="Pilih acara"
        options={options}
        value={value}
        onChange={onChange}
        trailing={
          <button
            type="button"
            onClick={onManage}
            aria-label="Atur acara"
            aria-haspopup="dialog"
            className="group flex min-h-11 shrink-0 cursor-pointer items-center focus-visible:outline-none"
          >
            <span className="flex h-9 items-center gap-1.5 whitespace-nowrap border-l border-border pl-3.5 pr-1 text-meta font-semibold text-ink-muted transition-colors duration-200 group-hover:text-ink group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary">
              <Settings2 className="size-4" strokeWidth={1.75} aria-hidden />
              Atur
            </span>
          </button>
        }
      />
      {selected && (
        <p className="pb-2 text-meta text-ink-muted tabular">
          {selected.date && `${formatDateShort(selected.date)} · `}
          anggaran {formatRupiahShort(selected.planned)} ·{' '}
          <span className={cn(selected.left < 0 && 'text-danger')}>{leftText(selected.left)}</span>
        </p>
      )}
    </div>
  )
}
