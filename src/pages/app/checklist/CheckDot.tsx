import { AnimatePresence, EASE_OUT, m } from '@/components/motion'
import { cn } from '@/lib/cn'

/**
 * Lingkaran centang bergaris rambut: saat beres lingkaran terisi dan centang "tergambar" halus,
 * dengan riak tipis sekali. Hanya visual; tombol pembungkus mengurus klik dan label.
 * Induk tombol sebaiknya memakai kelas `group/check` agar tepi menyala saat hover.
 */
export function CheckDot({ done, muted = false, fill = 'border-primary bg-primary', className }: { done: boolean; muted?: boolean; fill?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative flex size-5 items-center justify-center rounded-full border transition-[background-color,border-color] duration-200',
        done ? cn(fill, 'text-white') : muted ? 'border-border bg-surface-muted' : 'border-border-strong bg-surface/80 group-hover/check:border-primary',
        className,
      )}
    >
      <AnimatePresence initial={false}>
        {done && (
          <m.span
            key="ripple"
            className={cn('pointer-events-none absolute -inset-px rounded-full border', fill.split(' ')[0])}
            initial={{ scale: 1, opacity: 0.4 }}
            animate={{ scale: 1.6, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {done && (
          <m.svg
            key="check"
            viewBox="0 0 24 24"
            className="size-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.15 }}
          >
            <m.path
              d="M5 12.5l4.5 4.5L19 7.5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.3, ease: EASE_OUT, delay: 0.04 }}
            />
          </m.svg>
        )}
      </AnimatePresence>
    </span>
  )
}
