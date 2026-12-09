/**
 * Bahan visual bersama area "Kita berdua": pasangan avatar dengan garis emas penghubung,
 * cincin progres, dan nada pastel per dimensi kepribadian / topik deep talk.
 */
import { useSyncExternalStore } from 'react'
import { Heart } from 'lucide-react'
import { EASE_OUT, m } from '@/components/motion'
import { MemberAvatar } from '@/components/couple/Cover'
import type { Member } from '@/auth/WorkspaceProvider'
import type { Tone } from '@/components/ui/Dream'
import type { Dimension } from '@/lib/personality'
import { cn } from '@/lib/cn'

/** Nada pastel tetap per dimensi kepribadian (dipakai di hasil tes dan ringkasan kecocokan). */
export const DIM_TONE: Record<Dimension, Tone> = { EI: 'lilac', SN: 'mint', TF: 'peach', JP: 'sky' }

/** Nama pendek dimensi untuk kartu ringkas. */
export const DIM_LABEL: Record<Dimension, string> = {
  EI: 'Sumber energi',
  SN: 'Cara melihat',
  TF: 'Ambil keputusan',
  JP: 'Gaya hidup',
}

const TOPIC_TONES: Tone[] = ['lilac', 'butter', 'mint', 'blush', 'sky', 'peach']
/** Nada pastel berulang per topik deep talk (urutan topik tetap, jadi warnanya stabil). */
export const toneAt = (i: number): Tone => TOPIC_TONES[i % TOPIC_TONES.length]!

/**
 * Dua avatar dihubungkan garis rambut emas dengan cincin kecil di tengah (monogram pasangan).
 * Bila pasangan belum bergabung, sisi kanan berupa lingkaran garis putus-putus.
 */
export function CoupleLink({ me, partner, size = 'xl', className }: { me: Member; partner: Member | null; size?: 'lg' | 'xl' | '2xl'; className?: string }) {
  const left = me.side === 'cpw' && partner ? partner : me
  const right = left === me ? partner : me
  const dim = size === '2xl' ? 'size-24' : size === 'xl' ? 'size-20' : 'size-16'
  return (
    <div className={cn('flex items-center', className)} aria-hidden>
      <m.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, ease: EASE_OUT }} className="relative z-10 rounded-full p-1 ring-1 ring-gold/40">
        <MemberAvatar member={left} size={size} />
      </m.span>
      <span className="relative flex h-10 w-14 items-center justify-center sm:w-20">
        <m.span
          className="absolute inset-x-0 top-1/2 h-px origin-center bg-gold/50"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.2 }}
        />
        <span className="relative z-10 flex size-8 items-center justify-center rounded-full border border-gold/50 bg-surface">
          <Heart className="size-3.5 text-gold-text" strokeWidth={1.5} />
        </span>
      </span>
      <m.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.1 }} className="relative z-10 rounded-full p-1 ring-1 ring-gold/40">
        {right ? (
          <MemberAvatar member={right} size={size} />
        ) : (
          <span className={cn('flex items-center justify-center rounded-full border border-dashed border-border-strong bg-surface font-display text-2xl text-ink-subtle', dim)}>?</span>
        )}
      </m.span>
    </div>
  )
}

/** Cincin progres kecil (0–100). Dekoratif; teks angkanya ditulis terpisah oleh pemanggil. */
export function ProgressRing({ value, size = 44, stroke = 5, className }: { value: number; size?: number; stroke?: number; className?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, value))
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={cn('-rotate-90', className)} aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth={stroke} />
      <m.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c - (v / 100) * c }}
        transition={{ duration: 0.9, ease: EASE_OUT }}
      />
    </svg>
  )
}

const DESKTOP_QUERY = '(min-width: 64rem)'
function subscribeDesktop(cb: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

/** true pada layar >=1024px (lg). Dipakai untuk memilih tata letak daftar vs panel. */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  )
}
