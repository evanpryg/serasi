import { useEffect, useId, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { m } from '@/components/motion'
import { Button } from '@/components/ui/Button'
import { useWorkspace } from '@/auth/WorkspaceProvider'
import { cn } from '@/lib/cn'
import { SIDE_LABEL, applySideTheme, otherSide, type MemberSide } from '@/lib/side'

const OPTIONS: { side: MemberSide; theme: string; swatch: string; ring: string }[] = [
  { side: 'cpp', theme: 'Tema Midnight Sapphire', swatch: 'bg-cpp', ring: 'peer-checked:border-cpp peer-checked:bg-cpp-soft/50' },
  { side: 'cpw', theme: 'Tema Rosé Champagne', swatch: 'bg-cpw', ring: 'peer-checked:border-cpw peer-checked:bg-cpw-soft/50' },
]

/**
 * Pilihan peran: calon pengantin pria (CPP) atau wanita (CPW).
 * Radio asli (tersembunyi) menjaga navigasi keyboard & pembaca layar; tema langsung
 * dipratinjau saat dipilih agar user melihat warnanya sebelum menyimpan.
 * Tampilan: panel garis rambut tenang dengan contoh warna bulat (seperti swatch kain), bukan blok warna besar.
 */
export function SidePicker({
  value,
  onChange,
  disabledSide,
  previewTheme = true,
  className,
}: {
  value: MemberSide | null
  onChange: (side: MemberSide) => void
  /** Peran yang sudah dipakai pasangan (tetap bisa dipilih: peran akan bertukar). */
  disabledSide?: MemberSide | null
  previewTheme?: boolean
  className?: string
}) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label="Peranmu di pernikahan" className={cn('grid grid-cols-1 gap-2.5 min-[400px]:grid-cols-2 sm:gap-3', className)}>
      {OPTIONS.map((opt) => {
        const label = SIDE_LABEL[opt.side]
        const selected = value === opt.side
        return (
          <label key={opt.side} className="relative block cursor-pointer">
            <input
              type="radio"
              name={name}
              value={opt.side}
              checked={selected}
              onChange={() => {
                onChange(opt.side)
                if (previewTheme) applySideTheme(opt.side)
              }}
              className="peer sr-only"
            />
            <span
              className={cn(
                'flex h-full min-h-16 items-center gap-3 rounded-xl border border-border/80 bg-surface/60 px-3.5 py-3 transition-[border-color,background-color] duration-200 hover:border-border-strong peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary sm:px-4',
                opt.ring,
              )}
            >
              {/* Contoh warna tema: bulatan warna peran dengan cincin emas tipis (motif logo). */}
              <span aria-hidden className="relative flex size-10 shrink-0 items-center justify-center rounded-full ring-1 ring-gold/50 ring-offset-2 ring-offset-surface">
                <span className={cn('flex size-full items-center justify-center rounded-full font-display text-[0.8125rem] italic text-white', opt.swatch)}>
                  {label.short}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-snug text-ink">{label.long}</span>
                <span className="mt-0.5 block truncate text-xs text-ink-subtle">
                  {disabledSide === opt.side ? 'Dipakai pasanganmu' : opt.theme}
                </span>
              </span>
              <span
                aria-hidden
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                  selected ? cn('border-transparent text-white', opt.swatch) : 'border-border-strong',
                )}
              >
                {selected && (
                  <m.span initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <Check className="size-3" strokeWidth={3} />
                  </m.span>
                )}
              </span>
            </span>
          </label>
        )
      })}
    </div>
  )
}

/**
 * Akun lama (sebelum ada peran CPP/CPW) diminta memilih sekali.
 * Tidak bisa ditutup tanpa memilih karena tema & label berkas bergantung padanya.
 */
export function SideGate() {
  const { me, partner, sidesSupported, setMySide } = useWorkspace()
  const needed = Boolean(me && !me.side && sidesSupported)
  const suggested = partner?.side ? otherSide(partner.side) : null
  const [side, setSide] = useState<MemberSide | null>(suggested)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (needed && !dialog.open) dialog.showModal()
    if (!needed && dialog.open) dialog.close()
  }, [needed])

  if (!needed) return null

  async function save() {
    if (!side) return setError('Pilih salah satu dulu, ya.')
    setSaving(true)
    setError(null)
    try {
      await setMySide(side)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Peran gagal disimpan.')
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="side-gate-title"
      onCancel={(e) => e.preventDefault()}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-card border border-gold/30 bg-surface p-0 shadow-pop backdrop:bg-ink/50 backdrop:backdrop-blur-sm"
    >
      <div className="p-6 sm:p-7">
        <p className="eyebrow !text-gold-text">Satu akun untuk berdua</p>
        <h2 id="side-gate-title" className="mt-2 font-display text-[1.75rem] font-normal leading-tight text-ink">
          Kamu calon <span className="italic text-primary">pengantin…</span>
        </h2>
        <p className="mt-1.5 text-sm text-ink-muted">
          Warna aplikasi mengikuti peranmu, dan berkas KUA dipisah untuk masing-masing.
          {partner ? ' Pasanganmu otomatis mendapat peran yang satunya.' : ''}
        </p>
        <SidePicker value={side} onChange={setSide} disabledSide={partner?.side} className="mt-5" />
        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
        <Button className="mt-6 w-full" size="lg" loading={saving} disabled={!side} onClick={() => void save()}>
          {side ? `Simpan sebagai ${SIDE_LABEL[side].short}` : 'Pilih peranmu'}
        </Button>
      </div>
    </dialog>
  )
}
