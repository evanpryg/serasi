import { useState } from 'react'
import { Link } from 'react-router'
import { Camera } from 'lucide-react'
import { firstName, useWorkspace } from '@/auth/WorkspaceProvider'
import { CoverImage, CoverPhotoControls } from '@/components/couple/Cover'
import { Sheet } from '@/components/ui/Sheet'
import { daysBetween, formatDateShort, parseDateOnly } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { Wedding } from '@/lib/database.types'

const WEEKDAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

/** "Sabtu, 28 Nov 2026" */
function weddingDateLabel(value: string): string {
  return `${WEEKDAYS[parseDateOnly(value).getDay()]}, ${formatDateShort(value)}`
}

/** "352 hari lagi", "Hari ini", "Sudah lewat". */
function countdownLabel(daysLeft: number): string {
  if (daysLeft > 0) return `${daysLeft} hari lagi`
  return daysLeft === 0 ? 'Hari ini hari H' : 'Hari H sudah lewat'
}

/**
 * Kepala Beranda bergaya workspace: foto sampul kecil (klik untuk ganti), sapaan sebagai judul,
 * lalu tanggal, kota, dan sisa hari dalam satu baris. Tanpa angka raksasa: angka kerja ada di panel di bawahnya.
 */
export function HomeHeader({ wedding, className }: { wedding: Wedding; className?: string }) {
  const { me, partner, couple } = useWorkspace()
  const [coverOpen, setCoverOpen] = useState(false)
  const pair = me && partner ? couple.map((mb) => firstName(mb.name)) : null
  const names = pair ? pair.join(' & ') : wedding.title
  const daysLeft = wedding.wedding_date ? daysBetween(new Date(), parseDateOnly(wedding.wedding_date)) : null
  const city = wedding.city?.trim() || null

  return (
    <header className={cn('flex min-w-0 items-center gap-3 lg:gap-4', className)}>
      <button
        type="button"
        onClick={() => setCoverOpen(true)}
        aria-label="Ganti foto sampul"
        aria-haspopup="dialog"
        className="group relative size-14 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:size-16"
      >
        <CoverImage path={wedding.cover_photo_path} alt="" className="absolute inset-0" imgClassName="object-[center_45%]" />
        <span className="absolute inset-0 flex items-center justify-center bg-scrim/0 text-white opacity-0 transition duration-200 group-hover:bg-scrim/35 group-hover:opacity-100 group-focus-visible:bg-ink/35 group-focus-visible:opacity-100">
          <Camera className="size-4" aria-hidden />
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-page text-ink lg:text-page-lg">{me ? `Halo, ${firstName(me.name)}` : names}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-ink-muted">
          {wedding.wedding_date ? (
            <>
              <span className="tabular">{weddingDateLabel(wedding.wedding_date)}</span>
              {city && (
                <>
                  <span aria-hidden>·</span>
                  <span className="min-w-0 truncate">{city}</span>
                </>
              )}
              <span className="inline-flex h-6 items-center rounded-full bg-primary-soft px-2.5 text-xs font-semibold text-primary tabular">
                {countdownLabel(daysLeft!)}
              </span>
            </>
          ) : (
            <Link to="/app/settings" className="inline-flex min-h-8 items-center font-semibold text-primary underline-offset-4 hover:underline">
              Atur tanggal pernikahan
            </Link>
          )}
        </p>
      </div>

      <Sheet open={coverOpen} onClose={() => setCoverOpen(false)} title="Foto sampul" description="Tampil di Beranda. Pakai foto prewedding kalian.">
        <CoverImage path={wedding.cover_photo_path} alt={`Foto ${names}`} className="h-40 rounded-card" imgClassName="object-[center_45%]" />
        <CoverPhotoControls tone="dark" />
      </Sheet>
    </header>
  )
}
