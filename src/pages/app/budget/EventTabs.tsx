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
  /** Ringkasan acara terpilih untuk baris meta di bawah chip. */
  selected?: { date: string | null; planned: number; left: number } | null
}

/** Chip acara yang menempel di bawah header HP, plus chip "Atur" untuk mengelola acara. */
export function EventTabs({ events, showOrphans, value, onChange, onManage, selected }: EventTabsProps) {
  const options: ChipOption<string>[] = [
    { value: ALL, label: 'Semua' },
    ...events.map((e) => ({ value: e.id, label: e.name })),
    ...(showOrphans ? [{ value: NO_EVENT, label: 'Tanpa acara' }] : []),
  ]

  return (
    // Elemen sticky harus anak langsung kolom daftar agar tetap menempel selama daftar digulir.
    <div className="sticky top-14 z-20 -mx-4 bg-canvas/95 px-4 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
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
            <span className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border border-border px-3 text-meta font-semibold text-ink-muted transition-colors group-hover:border-border-strong group-hover:text-ink group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary">
              <Settings2 className="size-4" aria-hidden />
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
