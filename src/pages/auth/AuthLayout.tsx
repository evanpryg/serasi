import type { ReactNode } from 'react'
import { Brain, Heart, PiggyBank } from 'lucide-react'
import { EASE_OUT, m } from '@/components/motion'
import { Maskot } from '@/components/brand/Maskot'
import { Logo } from '@/components/ui/Logo'

const points = [
  { icon: Heart, text: 'Satu akun untuk kalian berdua' },
  { icon: PiggyBank, text: 'Anggaran, vendor, dan pembayaran tanpa hitung ganda' },
  { icon: Brain, text: 'Tes kepribadian & deep talk untuk saling mengenal' },
]

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid grid-cols-1 min-h-dvh bg-canvas lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <main className="flex flex-col px-4 py-6 sm:px-8">
        <Logo />
        <div className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-10">
          <Maskot scene="berdua" className="-ml-3 mb-4 w-44 lg:hidden" />
          <h1 className="font-display text-[2rem] leading-tight text-ink lg:text-4xl">{title}</h1>
          {subtitle && <p className="mt-2 text-ink-muted">{subtitle}</p>}
          <m.div className="mt-8" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.1 }}>{children}</m.div>
          {footer && <div className="mt-8 text-center text-sm text-ink-muted">{footer}</div>}
        </div>
      </main>

      <aside className="relative m-3 hidden overflow-hidden rounded-[2rem] bg-gradient-to-b from-hero to-hero-2 lg:block" aria-hidden>
        <m.div
          className="flex h-full flex-col justify-between p-12 xl:p-16"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.15 }}
        >
          <p className="font-display text-[2.6rem] leading-tight text-white">
            Merencanakan berdua,
            <br />
            melangkah serasi.
          </p>
          <Maskot scene="berdua" className="mx-auto w-full max-w-md" />
          <ul className="space-y-3 rounded-card bg-surface p-5">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-body font-semibold text-ink">
                <span className="icon-blob size-9 shrink-0">
                  <Icon className="size-[1.1rem]" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </m.div>
      </aside>
    </div>
  )
}

export function Divider({ label }: { label: string }) {
  return (
    <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-ink-subtle">
      <span className="h-px flex-1 bg-border" />
      {label}
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}
