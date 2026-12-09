import type { ReactNode } from 'react'
import { EASE_OUT, m } from '@/components/motion'
import { cn } from '@/lib/cn'

export type RingSegment = {
  /** Porsi lingkaran 0..1. */
  value: number
  /** Warna lewat text-* (stroke memakai currentColor). */
  className: string
}

/**
 * Cincin progres garis tipis (digambar dari 0 saat tampil). Beberapa segmen disambung berurutan,
 * misalnya "sudah dibayar" lalu "belum dibayar". Isi tengah lewat children.
 */
export function Ring({
  segments,
  size = 96,
  stroke = 5,
  label,
  children,
  className,
  trackClassName = 'text-border',
}: {
  segments: RingSegment[]
  size?: number
  stroke?: number
  label: string
  children?: ReactNode
  className?: string
  trackClassName?: string
}) {
  const r = (100 - stroke) / 2
  const safe = segments.map((s) => ({ ...s, value: Math.max(0, Math.min(1, s.value)) }))
  const starts = safe.map((_, i) => safe.slice(0, i).reduce((sum, s) => sum + s.value, 0))
  const single = safe.filter((s) => s.value > 0).length <= 1
  return (
    <div role="img" aria-label={label} className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90 overflow-visible" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth={stroke} className={cn('stroke-current', trackClassName)} />
        {safe.map((s, i) =>
          s.value > 0 ? (
            <g key={i} transform={`rotate(${starts[i]! * 360} 50 50)`}>
              <m.circle
                cx="50"
                cy="50"
                r={r}
                fill="none"
                strokeWidth={stroke}
                strokeLinecap={single ? 'round' : 'butt'}
                className={cn('stroke-current', s.className)}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: s.value }}
                transition={{ duration: 1.1, ease: EASE_OUT, delay: 0.25 + i * 0.35 }}
              />
            </g>
          ) : null,
        )}
      </svg>
      {children && <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>}
    </div>
  )
}
