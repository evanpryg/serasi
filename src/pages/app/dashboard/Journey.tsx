import { Link } from 'react-router'
import { ArrowRight, Check, Heart, ListChecks, Store, Users, Wallet, type LucideIcon } from 'lucide-react'
import { Stagger, StaggerItem } from '@/components/motion'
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
 * Perjalanan awal untuk akun baru: daftar bernomor bergaris seperti susunan acara di undangan.
 * Pengganti keadaan kosong "Yang perlu diurus" di Beranda.
 */
export function Journey({ stops, className }: { stops: JourneyStop[]; className?: string }) {
  const done = stops.filter((s) => s.done).length
  return (
    <Section
      eyebrow="Langkah awal"
      title={
        <>
          Perjalanan kalian <span className="text-dream">dimulai</span>
        </>
      }
      description={
        <span className="tabular">
          {done} dari {stops.length} sudah beres
        </span>
      }
      className={className}
    >
      <Stagger as="ol" inView={false} stagger={0.06} delay={0.2} className="-mt-1 divide-y divide-border/70 border-b border-border/70 lg:-mt-2">
        {stops.map((s, i) => {
          const Icon = s.icon
          return (
            <StaggerItem as="li" key={s.to}>
              <Link
                to={s.to}
                className="group flex min-h-16 items-center gap-3 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:gap-4 lg:gap-6 lg:py-4"
              >
                <span
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-full border font-display text-base italic tabular lg:size-10',
                    s.done ? 'border-success/40 bg-success-soft text-success' : 'border-gold/45 text-gold-text',
                  )}
                >
                  {s.done ? <Check className="size-4" aria-hidden /> : String(i + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-sm font-semibold leading-snug text-ink transition-colors group-hover:text-primary lg:text-body">{s.title}</span>
                    {s.done && <span className="text-xs font-semibold text-success">Beres</span>}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-ink-muted lg:text-meta">{s.text}</span>
                </span>
                <Icon className={cn('hidden size-4 shrink-0 stroke-[1.75] text-[color:var(--tone-ink)] sm:block', `tone-${s.tone}`)} aria-hidden />
                <ArrowRight
                  className="size-4 shrink-0 text-ink-subtle transition-transform duration-300 ease-out-soft group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden
                />
              </Link>
            </StaggerItem>
          )
        })}
      </Stagger>
    </Section>
  )
}
