import { Link } from 'react-router'
import { Check, ChevronRight, Heart, ListChecks, Store, Users, Wallet, type LucideIcon } from 'lucide-react'
import { Section, type Tone } from '@/components/ui/Dream'
import { cn } from '@/lib/cn'

export type JourneyStop = { title: string; text: string; to: string; icon: LucideIcon; tone: Tone; done: boolean }

/** Langkah awal akun baru. Urutan = posisi di daftar. */
export function journeyStops({ hasBudget, hasDoneTask, hasGuests }: { hasBudget: boolean; hasDoneTask: boolean; hasGuests: boolean }): JourneyStop[] {
  return [
    { title: 'Atur anggaran', text: 'Isi kebutuhan tiap acara, misalnya make up Rp 8 jt.', to: '/app/budget', icon: Wallet, tone: 'butter', done: hasBudget },
    { title: 'Catat vendor incaran', text: 'Simpan vendor yang dilirik beserta harganya.', to: '/app/vendors', icon: Store, tone: 'peach', done: false },
    { title: 'Centang checklist', text: 'Daftar tugas sudah disiapkan, centang yang beres.', to: '/app/checklist', icon: ListChecks, tone: 'mint', done: hasDoneTask },
    { title: 'Susun daftar tamu', text: 'Mulai dari keluarga inti, sisanya menyusul.', to: '/app/guests', icon: Users, tone: 'blush', done: hasGuests },
    { title: 'Kenali satu sama lain', text: 'Tes kepribadian dan deep talk berdua.', to: '/app/kita', icon: Heart, tone: 'lilac', done: false },
  ]
}

/**
 * Langkah awal akun baru, pengganti "Yang perlu diurus" selama rencana masih kosong.
 * Tiap baris membuka halamannya; lingkaran centang menandai yang sudah beres.
 */
export function Journey({ stops, className }: { stops: JourneyStop[]; className?: string }) {
  const done = stops.filter((s) => s.done).length
  return (
    <Section title="Langkah awal" description={<span className="tabular">{done} dari {stops.length} sudah beres</span>} flush className={className}>
      <ol className="divide-y divide-border">
        {stops.map((s) => {
          const Icon = s.icon
          return (
            <li key={s.to}>
              <Link
                to={s.to}
                className="group flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-active/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary lg:px-5"
              >
                <span
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-full border',
                    s.done ? 'border-success bg-success text-on-fill' : 'border-border-strong text-ink-muted',
                  )}
                >
                  {s.done ? <Check className="size-4" aria-hidden /> : <Icon className="size-4 stroke-[1.75]" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className={cn('text-sm font-semibold leading-snug lg:text-body', s.done ? 'text-ink-muted' : 'text-ink')}>{s.title}</span>
                    {s.done && <span className="text-xs font-semibold text-success">Beres</span>}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-ink-muted lg:text-meta">{s.text}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-ink-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
              </Link>
            </li>
          )
        })}
      </ol>
    </Section>
  )
}
