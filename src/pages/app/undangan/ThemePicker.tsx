/** Pilihan warna undangan: paduan siap pakai, lalu warna per bagian. Sekali klik langsung tampil di pratinjau. */
import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { InvitationTheme } from '@/lib/database.types'
import { THEME_PARTS, THEME_PRESETS, resolveTheme, sameTheme } from '@/lib/invitationTheme'

/** scroll-margin: pilihan yang difokus lewat keyboard tidak bersembunyi di balik pratinjau atau bilah simpan (HP). */
const RADIO = 'peer sr-only max-lg:scroll-mt-80 max-lg:scroll-mb-44'

export function ThemePicker({ value, onChange }: { value: InvitationTheme; onChange: (theme: InvitationTheme) => void }) {
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="text-sm font-semibold text-ink">Paduan warna</legend>
        <div className="mt-2 grid grid-cols-4 gap-x-3 gap-y-3">
          {THEME_PRESETS.map((p) => (
            <label key={p.id} className="group min-w-0 cursor-pointer text-center">
              <input type="radio" name="undangan-paduan" checked={sameTheme(p.theme, value)} onChange={() => onChange({ ...p.theme })} className={RADIO} />
              <PresetCard theme={p.theme} />
              <span className="mt-1.5 block text-xs leading-tight text-ink-muted peer-checked:font-semibold peer-checked:text-primary">{p.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {THEME_PARTS.map(({ key, label, options }) => (
        <fieldset key={key}>
          <legend className="flex w-full items-baseline gap-2 text-sm font-semibold text-ink">
            {label}
            <span className="text-xs font-normal text-ink-muted">{options.find((o) => o.id === value[key])?.label}</span>
          </legend>
          <div className="mt-1 grid max-w-md grid-cols-8">
            {options.map((o) => (
              <label key={o.id} title={o.label} className="flex aspect-square min-h-10 w-full cursor-pointer items-center">
                <input
                  type="radio"
                  name={`undangan-${key}`}
                  aria-label={o.label}
                  checked={value[key] === o.id}
                  onChange={() => onChange({ ...value, [key]: o.id })}
                  className={RADIO}
                />
                <span
                  className="size-8 rounded-full border border-ink/20 transition-transform hover:scale-110 peer-checked:ring-2 peer-checked:ring-primary peer-checked:ring-offset-2 peer-checked:ring-offset-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-primary"
                  style={{ background: slices(o.swatch) }}
                />
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  )
}

/** Lingkaran terbagi rata sejumlah warnanya. */
function slices(colors: string[]): string {
  const step = 360 / colors.length
  return `conic-gradient(from 45deg, ${colors.map((c, i) => `${c} ${i * step}deg ${(i + 1) * step}deg`).join(', ')})`
}

/** Undangan mini: gapura di tepi, judul di tengah, bunga di bawah. */
function PresetCard({ theme }: { theme: InvitationTheme }) {
  const t = resolveTheme(theme)
  const [flower, flowerDeep, flowerPale] = t.flower.swatch
  const [bg, panel] = t.paper.swatch
  const [woodBase, carve] = t.wood.swatch
  return (
    <span
      aria-hidden
      className={cn(
        'relative block h-20 w-full overflow-hidden rounded-xl border border-ink/15 transition-transform group-hover:-translate-y-0.5',
        'group-has-checked:ring-2 group-has-checked:ring-primary group-has-checked:ring-offset-2 group-has-checked:ring-offset-surface',
        'group-has-focus-visible:outline-2 group-has-focus-visible:outline-offset-4 group-has-focus-visible:outline-primary',
      )}
      style={{ background: bg }}
    >
      <span className="absolute inset-x-0 top-0 h-3" style={{ background: woodBase, borderBottom: `2px solid ${carve}` }} />
      <span className="absolute inset-y-0 left-0 w-2" style={{ background: woodBase, borderRight: `1.5px solid ${carve}` }} />
      <span className="absolute inset-y-0 right-0 w-2" style={{ background: woodBase, borderLeft: `1.5px solid ${carve}` }} />
      <span className="absolute left-1/2 top-6 h-1.5 w-9 -translate-x-1/2 rounded-full" style={{ background: t.accent.swatch[0] }} />
      <span className="absolute left-1/2 top-9 h-1 w-6 -translate-x-1/2 rounded-full opacity-60" style={{ background: panel }} />
      <span className="absolute -bottom-1 left-1/2 flex -translate-x-1/2 items-end -space-x-1.5">
        {[flowerPale, flower, flowerDeep, flower, flowerPale].map((c, i) => (
          <span key={i} className={cn('rounded-full border border-ink/10', i === 2 ? 'size-6' : i % 2 ? 'size-5' : 'size-4')} style={{ background: c }} />
        ))}
      </span>
      <span className="absolute right-0.5 top-0.5 hidden size-4 items-center justify-center rounded-full bg-primary text-on-fill group-has-checked:flex">
        <Check className="size-2.5" strokeWidth={3} />
      </span>
    </span>
  )
}
