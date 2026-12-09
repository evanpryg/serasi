import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Camera } from 'lucide-react'
import { firstName, useWorkspace } from '@/auth/WorkspaceProvider'
import { CoverImage, CoverPhotoControls } from '@/components/couple/Cover'
import { Sheet } from '@/components/ui/Sheet'
import { AnimatePresence, EASE_OUT, m } from '@/components/motion'
import { daysBetween, formatDateShort, parseDateOnly } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { Wedding } from '@/lib/database.types'

const WEEKDAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

/** "Sabtu, 28 Nov 2026" */
function weddingDateLabel(value: string): string {
  return `${WEEKDAYS[parseDateOnly(value).getDay()]}, ${formatDateShort(value)}`
}

/** Kalimat sapaan menurut jarak ke hari H. */
function greetingLine(daysLeft: number | null): string {
  if (daysLeft == null) return 'Yuk tentukan tanggalnya.'
  if (daysLeft < 0) return 'Selamat menempuh hidup baru.'
  if (daysLeft === 0) return 'Hari ini harinya!'
  if (daysLeft <= 30) return 'Tinggal sebentar lagi, semangat!'
  if (daysLeft <= 180) return 'Makin dekat, pelan tapi pasti.'
  return 'Masih ada waktu, santai tapi rapi.'
}

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, ease: EASE_OUT, delay },
})

/**
 * Sampul Beranda bergaya sampul majalah: di HP foto di atas lalu teks di atas kertas; di desktop
 * teks (nama serif besar, tanggal, hitung mundur berdetak) di kiri dan foto lebar berbingkai di kanan.
 * Tombol kamera membuka Sheet ganti foto sampul.
 */
export function CoverHero({ wedding, className }: { wedding: Wedding; className?: string }) {
  const { me, partner, couple } = useWorkspace()
  const [coverOpen, setCoverOpen] = useState(false)
  const pair = me && partner ? couple.map((mb) => firstName(mb.name)) : null
  const names = pair ? pair.join(' & ') : wedding.title
  const daysLeft = wedding.wedding_date ? daysBetween(new Date(), parseDateOnly(wedding.wedding_date)) : null
  const city = wedding.city?.trim() || null

  return (
    <header className={cn('grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 xl:gap-16', className)}>
      {/* Foto: pertama di HP, kanan di desktop. */}
      <m.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, ease: EASE_OUT }}
        className="relative lg:order-2 lg:m-2"
      >
        <span aria-hidden className="pointer-events-none absolute -inset-2 hidden rounded-[1.625rem] border border-gold/40 lg:block" />
        <div className="ring-dream relative h-[13.5rem] overflow-hidden rounded-card sm:h-[19rem] lg:h-full lg:min-h-[26rem] xl:min-h-[30rem]">
          <CoverImage path={wedding.cover_photo_path} alt={`Foto ${names}`} className="absolute inset-0" imgClassName="object-[center_45%]" />
          <button
            type="button"
            onClick={() => setCoverOpen(true)}
            aria-label="Ganti foto sampul"
            aria-haspopup="dialog"
            className="absolute right-2 top-2 z-[2] flex size-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
          >
            <span className="glass flex size-9 items-center justify-center rounded-full text-ink transition-colors duration-200 hover:bg-surface">
              <Camera className="size-4" aria-hidden />
            </span>
          </button>
        </div>
      </m.div>

      {/* Teks sampul */}
      <div className="flex min-w-0 flex-col lg:order-1 lg:justify-center lg:py-4">
        <m.p {...rise(0.05)} className="text-meta text-ink-muted">
          <span className="font-semibold text-ink">{me ? `Halo, ${firstName(me.name)}.` : 'Halo.'}</span> {greetingLine(daysLeft)}
        </m.p>

        <div className="mt-4 lg:mt-6">
          <m.p {...rise(0.1)} className="eyebrow !text-gold-text">
            Menuju hari bahagia
          </m.p>
          <m.h1
            {...rise(0.15)}
            aria-label={names}
            className="mt-2 break-words font-display text-[2.5rem] font-normal leading-[1] tracking-tight text-ink sm:text-[3rem] lg:mt-3 lg:text-[4.25rem] xl:text-[5.25rem]"
          >
            {pair ? (
              <span aria-hidden>
                {pair[0]} <span className="italic text-gold">&amp;</span> {pair[1]}
              </span>
            ) : (
              names
            )}
          </m.h1>
          <m.p {...rise(0.22)} className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-meta text-ink-muted lg:mt-5 lg:text-body">
            <span className="tabular">{wedding.wedding_date ? weddingDateLabel(wedding.wedding_date) : 'Tanggal belum ditentukan'}</span>
            {city && (
              <>
                <span aria-hidden className="size-1 rounded-full bg-gold" />
                <span className="min-w-0 truncate">{city}</span>
              </>
            )}
          </m.p>
        </div>

        <m.div {...rise(0.3)} className="mt-5 border-t border-border pt-4 lg:mt-8 lg:pt-6">
          {wedding.wedding_date ? (
            <Countdown date={wedding.wedding_date} daysLeft={daysLeft!} />
          ) : (
            <Link
              to="/app/settings"
              className="inline-flex min-h-11 items-center border-b border-gold/60 text-sm font-semibold text-ink transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Atur tanggal pernikahan
            </Link>
          )}
        </m.div>
      </div>

      <Sheet open={coverOpen} onClose={() => setCoverOpen(false)} title="Foto sampul" description="Tampil di atas Beranda. Pakai foto prewedding kalian.">
        <CoverImage path={wedding.cover_photo_path} alt={`Foto ${names}`} className="h-40 rounded-card" imgClassName="object-[center_45%]" />
        <CoverPhotoControls tone="dark" />
      </Sheet>
    </header>
  )
}

/** Detik berjalan (hanya komponen hitung mundur yang dirender ulang). */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [active])
  return now
}

/** Hitung mundur sebagai angka serif berjajar, dipisah garis rambut (bukan kotak). */
function Countdown({ date, daysLeft }: { date: string; daysLeft: number }) {
  const ticking = daysLeft > 0
  const now = useNow(ticking)

  if (!ticking) {
    return <p className="font-display text-[1.5rem] italic text-primary lg:text-[2rem]">{daysLeft === 0 ? 'Hari ini hari H' : 'Hari H sudah lewat'}</p>
  }

  const diff = Math.max(0, parseDateOnly(date).getTime() - now)
  const parts = [
    { label: 'Hari', value: Math.floor(diff / 86_400_000), pad: false },
    { label: 'Jam', value: Math.floor(diff / 3_600_000) % 24, pad: true },
    { label: 'Menit', value: Math.floor(diff / 60_000) % 60, pad: true },
    { label: 'Detik', value: Math.floor(diff / 1000) % 60, pad: true },
  ]

  return (
    <div>
      <p className="sr-only">{`${daysLeft} hari lagi`}</p>
      <ol className="grid grid-cols-4" aria-hidden>
        {parts.map((p, i) => (
          <li key={p.label} className={cn('min-w-0', i > 0 && 'border-l border-border pl-3 sm:pl-5 lg:pl-6')}>
            <span
              className={cn(
                'relative block h-[1.1em] overflow-hidden font-display text-[2rem] font-normal leading-[1.1em] tabular sm:text-[2.5rem] lg:text-[3rem] xl:text-[3.5rem]',
                i === 0 ? 'text-primary' : 'text-ink',
              )}
            >
              {/* mode="wait": angka lama keluar dulu, baru angka baru masuk; tidak pernah dua angka sekaligus. */}
              <AnimatePresence mode="wait" initial={false}>
                <m.span
                  key={p.value}
                  className="block"
                  initial={{ y: '-25%', opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: '25%', opacity: 0 }}
                  transition={{ duration: 0.16, ease: EASE_OUT }}
                >
                  {p.pad ? String(p.value).padStart(2, '0') : p.value}
                </m.span>
              </AnimatePresence>
            </span>
            <span className="eyebrow mt-1.5 block">{p.label}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
