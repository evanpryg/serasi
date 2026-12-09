import { EASE_OUT, m } from '@/components/motion'
import { cn } from '@/lib/cn'
import type { ChecklistItem } from '@/lib/checklistTypes'
import { EVENT_LABEL, dueMeta, eventOf } from '@/lib/checklistView'
import { CheckDot } from './CheckDot'
import { EVENT_DOT } from './tones'

/**
 * Satu butir "Kerjakan dulu" bergaya daftar agenda: nomor serif emas · acara (eyebrow) · judul · target ·
 * centang. Baris bergaris rambut di atas kertas, tanpa kartu. Dirender sebagai <li> di dalam <ol>.
 */
export function UrgentCard({
  task,
  index,
  onToggle,
  onOpen,
  highlight = false,
  leaving = false,
}: {
  task: ChecklistItem
  index: number
  onToggle: () => void
  onOpen: () => void
  highlight?: boolean
  leaving?: boolean
}) {
  const done = task.status === 'done' || leaving
  const due = dueMeta(task)
  const event = eventOf(task)
  const late = !done && due?.late

  return (
    <m.li
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      transition={{ duration: 0.4, ease: EASE_OUT, delay: Math.min(index, 6) * 0.04 }}
      className={cn('border-b border-border/70 transition-colors duration-500', highlight ? 'bg-primary-soft/70' : 'hover:bg-surface/70')}
    >
      <div className="flex items-start gap-3">
        <span aria-hidden className="w-7 shrink-0 pt-3 font-display text-lg italic leading-none text-gold-text tabular">
          {String(index + 1).padStart(2, '0')}
        </span>
        <button
          type="button"
          onClick={onOpen}
          className="flex min-h-14 min-w-0 flex-1 cursor-pointer flex-col items-start py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          <span className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-subtle">
            <span className={cn('size-1.5 rounded-full', EVENT_DOT[event])} aria-hidden />
            {EVENT_LABEL[event]}
          </span>
          <span className={cn('mt-1 line-clamp-2 text-body font-medium leading-snug transition-colors', done ? 'text-ink-subtle line-through' : 'text-ink')}>
            {task.title}
          </span>
          <span className={cn('mt-0.5 text-xs tabular', late ? 'font-semibold text-danger' : 'text-ink-muted')}>
            {done ? 'Beres' : late ? `Terlewat · ${due?.date}` : (due?.text ?? 'Tanpa target')}
          </span>
        </button>
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={done}
          aria-label={`${done ? 'Batalkan beres' : 'Tandai beres'}: ${task.title}`}
          className="group/check mt-1 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
        >
          <CheckDot done={done} />
        </button>
      </div>
    </m.li>
  )
}
