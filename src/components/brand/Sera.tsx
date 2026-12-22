/**
 * Sera: teman curhat Serasi. Mochi putih bergaris cokelat dengan pipi merona, sekeluarga dengan maskot
 * kelinci dan beruang (Maskot.tsx). Animasi lewat CSS (.sera-* di index.css), mati saat reduced motion.
 */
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
  /** Bergoyang lebih cepat (sapaan). */
  waving?: boolean
  sparkles?: boolean
  /** Matikan untuk versi lambang tanpa wajah. */
  face?: boolean
  className?: string
  /** Bila diisi, SVG diberi label; tanpa ini maskot dekoratif (aria-hidden). */
  title?: string
}) {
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
      <ellipse cx="60" cy="108" rx="28" ry="4" fill="#54342b" opacity="0.1" />

      <g className={bob ? 'sera-bob' : undefined}>
        {/* daun hati di puncak kepala; bergoyang saat menyapa */}
        <g className="sera-leaf">
          <path d="M60 28 Q 59 21 60 17" fill="none" stroke="#84523f" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M60 19 C 44 10 46 0 53.5 0 C 57.5 0 60 3 60 5.5 C 60 3 62.5 0 66.5 0 C 74 0 76 10 60 19 Z" fill="#ff7b86" stroke="#84523f" strokeWidth="3.2" strokeLinejoin="round" />
        </g>
        <path d="M60 26 C 88 26 104 44 104 68 C 104 92 86 102 60 102 C 34 102 16 92 16 68 C 16 44 32 26 60 26 Z" fill="#fffaf4" stroke="#84523f" strokeWidth="4" />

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

/** Wajah garis cokelat. */
function Face({ mood }: { mood: SeraMood }) {
  const ink = '#54342b'
  const sw = 3.4
  const cheek = <><ellipse cx="35" cy="74" rx="8" ry="5.4" fill="#ffb0be" stroke="none" /><ellipse cx="85" cy="74" rx="8" ry="5.4" fill="#ffb0be" stroke="none" /></>
  if (mood === 'sleepy') {
    return (
      <g stroke={ink} strokeWidth={sw} strokeLinecap="round" fill="none">
        <path d="M40 62 Q 47 68 54 62" />
        <path d="M66 62 Q 73 68 80 62" />
        <path d="M56 76 Q 60 78.5 64 76" />
        {cheek}
      </g>
    )
  }
  if (mood === 'love') {
    return (
      <g>
        <g stroke={ink} strokeWidth={sw} strokeLinecap="round" fill="none">
          <path d="M40 65 Q 47 57 54 65" />
          <path d="M66 65 Q 73 57 80 65" />
          <path d="M54 75 Q 60 83 66 75" />
        </g>
        {cheek}
      </g>
    )
  }
  const wink = mood === 'wink'
  return (
    <g>
      <g fill={ink}>
        <ellipse className="sera-eye" cx="47" cy="63" rx="4.2" ry="5.4" />
        {wink ? (
          <path d="M66 65 Q 73 57 80 65" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" />
        ) : (
          <ellipse className="sera-eye" cx="73" cy="63" rx="4.2" ry="5.4" />
        )}
      </g>
      {mood === 'think' ? (
        <path d="M55 78 Q 60 75 66 78" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" />
      ) : (
        <path d="M54 75 Q 60 82 66 75" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" />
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
