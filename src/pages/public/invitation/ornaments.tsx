/**
 * Ornamen undangan: karangan bunga Rive, gapura gebyok, dan bingkai foto.
 * Semua gambar dibuat sendiri oleh scripts/build-undangan.mjs (npm run build:undangan); warnanya mengikuti theme.ts.
 */
import type { ReactNode, Ref } from 'react'
import { RiveArt, type RiveArtHandle } from '@/components/brand/RiveArt'
import { cn } from '@/lib/cn'
import { isSamplePhoto } from '@/lib/invitationSamples'
import { useAssets } from './theme'

/** Buket mendatar untuk judul bagian. */
export function Bouquet({ className, ref }: { className?: string; ref?: Ref<RiveArtHandle> }) {
  const { riv, buket } = useAssets()
  return <RiveArt ref={ref} file={riv} artboard="buket" src={buket} w={240} h={136} className={cn('w-44', className)} />
}

/** Karangan sudut kiri bawah (balik dengan -scale-x-100 untuk sudut kanan). */
export function CornerFlowers({ className, ref }: { className?: string; ref?: Ref<RiveArtHandle> }) {
  const { riv, sudut } = useAssets()
  return <RiveArt ref={ref} file={riv} artboard="sudut" src={sudut} w={270} h={280} className={className} />
}

/** Separuh kiri gapura: lengkung berukir di atas, tiang menerus ke bawah. Separuh kanan = cermin. */
export function GapuraHalf({ className }: { className?: string }) {
  const { gapura } = useAssets()
  return (
    <div className={cn('pointer-events-none flex h-full flex-col', className)} aria-hidden>
      <img src={gapura} alt="" className="block w-full shrink-0" />
      <div className="inv-tiang -mt-px flex-1" />
    </div>
  )
}

/** Foto berbentuk kapsul dengan garis marun ganda. Tanpa foto: inisial berhias. */
export function Capsule({ src, alt, initials, className }: { src: string | null; alt: string; initials: string; className?: string }) {
  return (
    <div className={cn('inv-capsule relative', className)}>
      {src ? (
        <>
          <img src={src} alt={alt} className="size-full object-cover" />
          <SampleTag src={src} />
        </>
      ) : (
        <div className="flex size-full items-center justify-center" aria-hidden>
          <span className="inv-script text-[2.6em] leading-none text-[var(--inv-maroon)]">{initials}</span>
        </div>
      )}
    </div>
  )
}

/** Tanda kecil di atas foto contoh. Induknya harus `relative`. */
export function SampleTag({ src, bottom }: { src: string | null; bottom?: string }) {
  return isSamplePhoto(src) ? <span className="inv-contoh" style={{ bottom }}>Contoh</span> : null
}

/** Bingkai garis marun ganda dengan sudut bertakik. */
export function NotchFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="inv-notch inv-notch-line">
      <div className="inv-notch inv-notch-paper p-[5px]">
        <div className="inv-notch inv-notch-line">
          <div className={cn('inv-notch inv-notch-paper', className)}>{children}</div>
        </div>
      </div>
    </div>
  )
}

const PETALS = Array.from({ length: 14 }, (_, i) => ({ left: `${(i * 37 + 6) % 100}%`, delay: `${(i % 7) * 0.45}s`, time: `${7 + ((i * 5) % 6)}s`, size: 9 + ((i * 3) % 8), tone: `var(--inv-petal-${(i % 4) + 1}, ${['#e89d78', '#97303c', '#f1e3c4', '#cf8786'][i % 4]})` }))

/** Kelopak berguguran sekali setelah undangan dibuka. */
export function FallingPetals() {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden" aria-hidden>
      {PETALS.map((p, i) => (
        <span key={i} className="inv-petal" style={{ left: p.left, width: p.size, height: p.size * 1.3, background: p.tone, animationDelay: p.delay, animationDuration: p.time }} />
      ))}
    </div>
  )
}
