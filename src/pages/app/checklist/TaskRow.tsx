import { ChevronRight } from 'lucide-react'
import { m } from '@/components/motion'
import { cn } from '@/lib/cn'
import type { ChecklistItem } from '@/lib/checklistTypes'
import { EVENT_LABEL, dueMeta, eventOf } from '@/lib/checklistView'
import { CheckDot } from './CheckDot'
import { EVENT_DOT } from './tones'

/**
 * Satu baris tugas bergaris rambut (gaya buku catatan): lingkaran centang (area 44px) · judul 2 baris + meta kecil · chevron.
 * Titik warna kecil menandai acara (hanya di filter "Semua"). Hanya kata "Terlewat" yang berwarna.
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
  const event = eventOf(task)
  const eventLabel = showEvent ? EVENT_LABEL[event] : null

  return (
    <m.div
      initial={false}
      exit={{ height: 0, opacity: 0, transition: { duration: 0.22 } }}
      className="overflow-hidden border-b border-border/60"
    >
      <div
        className={cn(
          'flex items-center gap-1 pr-1 transition-colors duration-500',
          highlight ? 'bg-primary-soft/70' : 'bg-transparent hover:bg-surface/70',
        )}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={done}
          aria-label={`${done ? 'Batalkan beres' : 'Tandai beres'}: ${task.title}`}
          className="group/check flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
        >
          <CheckDot done={done} />
        </button>

        <button
          type="button"
          onClick={onOpen}
          className="group/open flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-2 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          <span className="block min-w-0 flex-1">
            <span
              className={cn(
                'line-clamp-2 text-sm leading-snug transition-colors duration-300',
                done ? 'text-ink-subtle line-through decoration-ink-subtle/60' : 'text-ink',
              )}
            >
              {task.title}
            </span>
            {(eventLabel || due) && (
              <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-ink-subtle tabular">
                {eventLabel && (
                  <>
                    <span className={cn('size-1.5 shrink-0 rounded-full', EVENT_DOT[event])} aria-hidden />
                    {eventLabel}
                  </>
                )}
                {eventLabel && due && <span aria-hidden>·</span>}
                {due &&
                  (due.late ? (
                    <span>
                      <span className="font-semibold text-danger">Terlewat</span> · {due.date}
                    </span>
                  ) : (
                    <span>{due.text}</span>
                  ))}
              </span>
            )}
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-ink-subtle opacity-0 transition-[opacity,color] duration-300 group-hover/open:text-primary group-hover/open:opacity-100 group-focus-visible/open:opacity-100 [@media(hover:none)]:opacity-50"
            aria-hidden
          />
        </button>
      </div>
    </m.div>
  )
}
