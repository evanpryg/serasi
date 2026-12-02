import { Check, ChevronRight } from 'lucide-react'
import { m } from '@/components/motion'
import { cn } from '@/lib/cn'
import type { ChecklistItem } from '@/lib/checklistTypes'
import { EVENT_LABEL, dueMeta, eventOf } from '@/lib/checklistView'

/**
 * Satu baris tugas: lingkaran centang (area 44px) · judul 2 baris + meta kecil · chevron.
 * Tanpa pil, kategori, cuplikan catatan, atau ikon. Hanya kata "Terlewat" yang berwarna.
 * Saat dicentang (`leaving`) baris tampil tercoret sebentar, lalu induk melepasnya dan baris menyusut.
 */
export function TaskRow({
  task,
  showEvent,
  onToggle,
  onOpen,
  highlight = false,
  leaving = false,
}: {
  task: ChecklistItem
  /** Tampilkan nama acara di meta (hanya di filter "Semua"). */
  showEvent: boolean
  onToggle: () => void
  onOpen: () => void
  /** Sorotan singkat untuk tugas yang baru ditambah. */
  highlight?: boolean
  /** Baru saja dicentang: tampil beres sebelum pindah ke "Sudah beres". */
  leaving?: boolean
}) {
  const done = task.status === 'done' || leaving
  const due = done ? null : dueMeta(task)
  const eventLabel = showEvent ? EVENT_LABEL[eventOf(task)] : null

  return (
    <m.div
      initial={false}
      exit={{ height: 0, opacity: 0, transition: { duration: 0.22 } }}
      className="overflow-hidden"
    >
      <div className={cn('flex items-center gap-1 pl-1.5 pr-3 transition-colors duration-700', highlight ? 'bg-primary-soft' : 'bg-transparent')}>
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={done}
          aria-label={`${done ? 'Batalkan beres' : 'Tandai beres'}: ${task.title}`}
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span
            className={cn(
              'flex size-5 items-center justify-center rounded-full border-[1.5px] transition-colors duration-200',
              done ? 'border-primary bg-primary text-white' : 'border-border-strong bg-surface hover:border-primary',
            )}
          >
            {done && <Check className="size-3" strokeWidth={3.5} aria-hidden />}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpen}
          className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-2 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          <span className="block min-w-0 flex-1">
            <span
              className={cn(
                'line-clamp-2 text-body font-medium transition-colors duration-200',
                done ? 'text-ink-subtle line-through decoration-ink-subtle/60' : 'text-ink',
              )}
            >
              {task.title}
            </span>
            {(eventLabel || due) && (
              <span className="mt-0.5 block truncate text-xs text-ink-subtle tabular">
                {eventLabel}
                {eventLabel && due && ' · '}
                {due &&
                  (due.late ? (
                    <>
                      <span className="font-medium text-warning">Terlewat</span> · {due.date}
                    </>
                  ) : (
                    due.text
                  ))}
              </span>
            )}
          </span>
          <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />
        </button>
      </div>
    </m.div>
  )
}
