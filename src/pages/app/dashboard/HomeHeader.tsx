import { useMemo } from 'react'
import { Link } from 'react-router'
import { Check, Heart, Search } from 'lucide-react'
import { firstName, useWorkspace } from '@/auth/WorkspaceProvider'
import { Maskot, maskotFor } from '@/components/brand/Maskot'
import { EASE_OUT, m } from '@/components/motion'
import { daysBetween, formatDateShort, formatNumber, parseDateOnly } from '@/lib/format'
import { weekStrip } from '@/lib/week'
import { cn } from '@/lib/cn'
import type { DashboardTask } from '@/hooks/useDashboardData'
import type { Wedding } from '@/lib/database.types'

const WEEKDAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

/** "Sabtu, 28 Nov 2026" */
function weddingDateLabel(value: string): string {
  return `${WEEKDAYS[parseDateOnly(value).getDay()]}, ${formatDateShort(value)}`
}

function greeting(hour: number): string {
  if (hour < 11) return 'Selamat pagi, siap lanjut hari ini?'
  if (hour < 15) return 'Selamat siang, jangan lupa makan ya.'
  if (hour < 19) return 'Selamat sore, sedikit lagi beres.'
  return 'Selamat malam, istirahat yang cukup ya.'
}

/** Puncak Beranda di atas gradasi warna peran: sapaan, maskot milik peran, dan kolom cari. */
export function HomeHeader({ wedding, onSearch }: { wedding: Wedding; onSearch: () => void }) {
  const { me, partner } = useWorkspace()
  return (
    <header className="relative">
      <div className="flex items-end justify-between gap-2 lg:px-2">
        <div className="min-w-0 flex-1 self-center pb-4 text-white">
          <h1 className="break-words font-display text-[2rem] leading-[1.1] lg:text-[2.75rem]">{me ? `Hai, ${firstName(me.name)}` : wedding.title}</h1>
          <p className="mt-2 max-w-[15rem] text-[1.0625rem] font-bold leading-snug sm:max-w-none lg:text-xl">{greeting(new Date().getHours())}</p>
        </div>
        <div className="relative shrink-0">
          {partner && (
            <m.p
              initial={{ opacity: 0, y: 6, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.45, ease: EASE_OUT, delay: 0.4 }}
              className="absolute right-full top-3 hidden items-center gap-1.5 whitespace-nowrap rounded-full rounded-br-md bg-surface px-3.5 py-2 text-meta font-bold text-partner sm:flex"
            >
              <Heart className="size-3.5 fill-current" aria-hidden />
              Berdua {firstName(partner.name)}
            </m.p>
          )}
          <Maskot scene={maskotFor(me?.side ?? 'cpp')} className="relative z-10 -mb-2.5 w-36 lg:w-44" />
        </div>
      </div>
      <button
        type="button"
        onClick={onSearch}
        aria-haspopup="dialog"
        className="flex h-14 w-full cursor-pointer items-center gap-3 rounded-full border border-border bg-surface px-5 text-left text-body text-ink-subtle shadow-card transition-shadow hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Search className="size-5 shrink-0 text-primary" aria-hidden />
        Cari tugas, vendor, tamu, menu
      </button>
    </header>
  )
}

/** Hitung mundur ke hari H dan strip minggu ini: hari bercentang = ada tugas yang beres. */
export function CountdownCard({ wedding, tasks }: { wedding: Wedding; tasks: DashboardTask[] }) {
  const { days, doneCount } = useMemo(() => weekStrip(tasks), [tasks])
  const daysLeft = wedding.wedding_date ? daysBetween(new Date(), parseDateOnly(wedding.wedding_date)) : null
  const city = wedding.city?.trim()

  return (
    <section aria-label="Hitung mundur" className="min-w-0 rounded-card border border-border bg-surface p-5 lg:p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-meta font-bold text-primary">
            <Heart className="size-3.5 fill-current" aria-hidden />
            Menuju hari H
          </p>
          {daysLeft == null ? (
            <>
              <p className="mt-2.5 font-display text-page text-ink">Kapan harinya?</p>
              <Link to="/app/settings" className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-primary underline-offset-4 hover:underline">
                Atur tanggal pernikahan
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2.5 font-display text-[1.75rem] leading-none text-ink lg:text-[2.125rem]">
                {daysLeft > 0 ? `${formatNumber(daysLeft)} hari` : daysLeft === 0 ? 'Hari ini!' : 'Sudah sah'}
              </p>
              <p className="mt-2 text-meta text-ink-muted">
                {weddingDateLabel(wedding.wedding_date!)}
                {city && <span className="block truncate">{city}</span>}
              </p>
            </>
          )}
        </div>
      </div>

      <ol className="mt-4 grid grid-cols-7 border-t border-border pt-4" aria-label={`Minggu ini ${doneCount} tugas beres`}>
        {days.map((d, i) => {
          const linkPrev = d.done && days[i - 1]?.done
          const linkNext = d.done && days[i + 1]?.done
          return (
            <li key={d.key} className="flex flex-col items-center gap-2" aria-current={d.isToday ? 'date' : undefined}>
              <span className={cn('text-meta', d.isToday ? 'font-bold text-primary' : 'font-medium text-ink-muted')}>{d.label}</span>
              <span className={cn('flex h-11 w-full items-center justify-center', d.done && 'bg-primary-soft', !linkPrev && 'rounded-l-full', !linkNext && 'rounded-r-full')}>
                <span
                  className={cn(
                    'relative flex size-9 items-center justify-center rounded-full text-body font-semibold tabular',
                    d.done ? 'bg-primary text-on-primary' : d.isToday ? 'text-primary ring-[3px] ring-inset ring-primary-light' : 'text-ink-subtle',
                  )}
                >
                  {d.done ? <Check className="size-4 stroke-[3]" role="img" aria-label={`${d.date}, ada tugas beres`} /> : d.date}
                  {!d.done && d.due && <span className="absolute -bottom-0.5 size-1.5 rounded-full bg-gold" role="img" aria-label="ada tugas jatuh tempo" />}
                </span>
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
