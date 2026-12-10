/**
 * Sera — maskot & "brand ambassador" Serasi, versi Atelier: sebutir mutiara berkilau dengan
 * cincin emas tipis yang berputar pelan (cincin kawin), wajah garis halus yang tenang, dan
 * kerlip emas. Dewasa dan mewah, bukan kartun. Animasi lewat CSS (.sera-* di index.css)
 * sehingga otomatis mati saat reduced motion.
 */
import { useId } from 'react'
import { cn } from '@/lib/cn'

export type SeraMood = 'happy' | 'love' | 'think' | 'wink' | 'sleepy'

export function Sera({
  mood = 'happy',
  size = 96,
  bob = true,
  waving = false,
  sparkles = true,
  face = true,
  className,
  title,
}: {
  mood?: SeraMood
  size?: number
  bob?: boolean
  /** Cincin berputar lebih cepat (sapaan). */
  waving?: boolean
  sparkles?: boolean
  /** Wajah garis halus. Matikan untuk versi lambang murni. */
  face?: boolean
  className?: string
  /** Bila diisi, SVG diberi label; tanpa ini maskot dekoratif (aria-hidden). */
  title?: string
}) {
  const id = useId().replace(/:/g, '')
  const pearl = `sera-pearl-${id}`
  const sheen = `sera-sheen-${id}`
  const iris = `sera-iris-${id}`
  const gold = `sera-gold-${id}`
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={cn('shrink-0 overflow-visible', waving && 'sera-waving', className)}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <radialGradient id={pearl} cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#fffdf8" />
          <stop offset="0.45" stopColor="#f6eee4" />
          <stop offset="0.8" stopColor="#e9dccd" />
          <stop offset="1" stopColor="#d9c6b3" />
        </radialGradient>
        <linearGradient id={iris} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4dfe4" stopOpacity="0" />
          <stop offset="0.5" stopColor="#e7d9ef" stopOpacity="0.55" />
          <stop offset="1" stopColor="#dbe6ee" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={sheen} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--color-gold-on-dark)' }} />
          <stop offset="0.5" style={{ stopColor: 'var(--color-gold)' }} />
          <stop offset="1" style={{ stopColor: 'var(--color-gold-text)' }} />
        </linearGradient>
      </defs>

      {/* bayangan lantai */}
      <ellipse cx="60" cy="110" rx="24" ry="3.5" fill="#1f1a17" opacity="0.08" />

      {/* cincin emas miring yang berputar pelan di belakang/depan mutiara */}
      <g className="sera-ring">
        <ellipse cx="60" cy="60" rx="50" ry="17" fill="none" stroke={`url(#${gold})`} strokeWidth="1.6" transform="rotate(-18 60 60)" opacity="0.9" />
        <circle cx="108" cy="46" r="2.4" fill="#fffaf0" style={{ stroke: 'var(--color-gold)' }} strokeWidth="0.8" />
      </g>

      <g className={bob ? 'sera-bob' : undefined}>
        {/* mutiara */}
        <circle cx="60" cy="60" r="38" fill={`url(#${pearl})`} />
        <circle cx="60" cy="60" r="38" fill={`url(#${iris})`} />
        <circle cx="60" cy="60" r="37.4" fill="none" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1.2" />
        <ellipse cx="46" cy="42" rx="13" ry="9" fill={`url(#${sheen})`} />
        <circle cx="74" cy="80" r="5" fill={`url(#${sheen})`} opacity="0.5" />

        {face && <Face mood={mood} />}
      </g>

      {sparkles && (
        <>
          <Sparkle x={100} y={20} size={6} />
          <Sparkle x={16} y={30} size={4.5} delay="1.1s" />
          <Sparkle x={104} y={96} size={4} delay="2s" />
        </>
      )}
    </svg>
  )
}

/** Wajah garis halus (stroke tipis, warna espresso lembut). */
function Face({ mood }: { mood: SeraMood }) {
  const ink = '#4a3b33'
  const sw = 1.9
  const cheek = <><ellipse cx="44" cy="70" rx="5" ry="2.6" fill="#e8b9bf" opacity="0.45" /><ellipse cx="76" cy="70" rx="5" ry="2.6" fill="#e8b9bf" opacity="0.45" /></>
  if (mood === 'sleepy') {
    return (
      <g stroke={ink} strokeWidth={sw} strokeLinecap="round" fill="none">
        <path d="M46 61 Q 50 64 54 61" />
        <path d="M66 61 Q 70 64 74 61" />
        <path d="M57 73 Q 60 74.5 63 73" />
        {cheek}
      </g>
    )
  }
  if (mood === 'love') {
    return (
      <g>
        <g stroke={ink} strokeWidth={sw} strokeLinecap="round" fill="none">
          <path d="M45 62 Q 50 57 55 62" />
          <path d="M65 62 Q 70 57 75 62" />
          <path d="M55 71 Q 60 76 65 71" />
        </g>
        {cheek}
        <path d="M60 86 c -4 -3.5 -6 -1 -4 1.5 l 4 3.5 l 4 -3.5 c 2 -2.5 0 -5 -4 -1.5 z" style={{ fill: 'var(--color-gold)' }} opacity="0.85" />
      </g>
    )
  }
  const wink = mood === 'wink'
  return (
    <g>
      <g fill={ink}>
        <ellipse className="sera-eye" cx="50" cy="60" rx="2.3" ry="3.1" />
        {wink ? (
          <path d="M66 61 Q 70 57 74 61" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" />
        ) : (
          <ellipse className="sera-eye" cx="70" cy="60" rx="2.3" ry="3.1" />
        )}
      </g>
      {mood === 'think' ? (
        <path d="M56 72 Q 60 71 65 73" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" />
      ) : (
        <path d="M55 70 Q 60 75 65 70" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" />
      )}
      {cheek}
    </g>
  )
}

/** Kerlip bintang empat sudut berwarna emas. */
function Sparkle({ x, y, size, delay }: { x: number; y: number; size: number; delay?: string }) {
  const s = size
  return (
    <path
      className="sera-sparkle"
      style={{ fill: 'var(--color-gold)', ...(delay ? { animationDelay: delay } : {}) }}
      d={`M${x} ${y - s} Q ${x + s * 0.14} ${y - s * 0.14} ${x + s} ${y} Q ${x + s * 0.14} ${y + s * 0.14} ${x} ${y + s} Q ${x - s * 0.14} ${y + s * 0.14} ${x - s} ${y} Q ${x - s * 0.14} ${y - s * 0.14} ${x} ${y - s} Z`}
    />
  )
}
