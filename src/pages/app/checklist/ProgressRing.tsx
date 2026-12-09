import { useId, type ReactNode } from 'react'
import { EASE_OUT, m } from '@/components/motion'
import { cn } from '@/lib/cn'

/**
 * Cincin progres tipis bergaya jam saku (garis tergambar dari 0 ke nilai). Warna gradien dari dua warna CSS.
 * `label` wajib: dibacakan pembaca layar sebagai gambar.
 */
export function ProgressRing({
  value,
  total,
  size = 88,
  stroke = 3,
  from = 'var(--color-primary)',
  to = 'var(--color-gold)',
  track = 'var(--color-border)',
  label,
  children,
  className,
}: {
  value: number
  total: number
  size?: number
  stroke?: number
  from?: string
  to?: string
  track?: string
  label: string
  children?: ReactNode
  className?: string
}) {
  const id = useId().replace(/:/g, '')
  const pct = total > 0 ? Math.min(Math.max(value / total, 0), 1) : 0
  const r = (size - stroke) / 2
  const c = size / 2
  return (
    <div role="img" aria-label={label} className={cn('relative inline-flex shrink-0 items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <defs>
          <linearGradient id={`ring-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: from }} />
            <stop offset="1" style={{ stopColor: to }} />
          </linearGradient>
        </defs>
        <circle cx={c} cy={c} r={r} fill="none" stroke={track} strokeWidth={Math.max(1, stroke - 1)} />
        {pct > 0 && (
          <m.circle
            cx={c}
            cy={c}
            r={r}
            fill="none"
            stroke={`url(#ring-${id})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: pct }}
            transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.15 }}
          />
        )}
      </svg>
      {children && <div className="absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden>{children}</div>}
    </div>
  )
}
