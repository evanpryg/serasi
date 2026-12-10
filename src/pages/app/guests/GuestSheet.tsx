import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Check, Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { Sheet } from '@/components/ui/Sheet'
import { Disclosure, InlineSuccess, Segmented } from '@/components/ui/PageKit'
import { cn } from '@/lib/cn'
import type { Guest, MemberSide } from '@/lib/database.types'
import { GUEST_CATEGORIES, GUEST_SIDE_LABEL } from '@/lib/guests'
import { SIDE_TONE } from '@/lib/side'
import type { GuestDraft } from '@/hooks/usePlanningData'

type Rsvp = Guest['rsvp_status']

/** Kata baku jawaban tamu (glosarium): Belum jawab / Hadir / Tidak datang. `text` = warna teks status di baris. */
export const RSVP_META: Record<Rsvp, { label: string; short: string; text: string }> = {
  menunggu: { label: 'Belum jawab', short: 'Belum', text: 'text-ink-subtle' },
  hadir: { label: 'Hadir', short: 'Hadir', text: 'text-success' },
  tidak_hadir: { label: 'Tidak datang', short: 'Tidak', text: 'text-ink-muted' },
}
export const RSVP_ORDER: Rsvp[] = ['menunggu', 'hadir', 'tidak_hadir']
const SIDES: MemberSide[] = ['cpp', 'cpw']

/** Baris sakelar (role="switch") setinggi 48px. */
export function SwitchRow({ label, hint, checked, onChange }: { label: ReactNode; hint?: ReactNode; checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="min-w-0">
        <span className="block text-body font-medium text-ink">{label}</span>
        {hint && <span className="block text-meta text-ink-muted">{hint}</span>}
      </span>
      <span
        aria-hidden
        className={cn('relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors', checked ? 'bg-primary' : 'bg-border-strong')}
      >
        <span className={cn('size-5 rounded-full bg-surface shadow-sm transition-transform', checked ? 'translate-x-[1.125rem]' : 'translate-x-0.5')} />
      </span>
    </button>
  )
}

type Props = {
  guest?: Guest
  defaults: { side: MemberSide; category: string }
  categories: string[]
  onClose: () => void
  onCreate: (draft: GuestDraft) => Promise<void>
  onUpdate: (id: string, draft: GuestDraft) => Promise<void>
  onRsvp: (id: string, rsvp: Rsvp) => void
  onInvite: (id: string, status: Guest['invitation_status']) => void
  onDelete: (guest: Guest) => void
}

/**
 * Lembar tamu (Sheet bersama). Tanpa `guest` = tambah: tetap terbuka setelah simpan untuk tamu berikutnya,
 * pihak & kategori diingat. Dengan `guest` = jawaban dan status undangan langsung tersimpan,
 * data tamu diubah di bagian "Ubah data tamu". Lembar terbuka selama komponen terpasang.
 */
export function GuestSheet(props: Props) {
  const { guest, onClose } = props
  const formId = useId()
  const [busy, setBusy] = useState(false)

  if (guest) {
    const desc = [`Pihak ${GUEST_SIDE_LABEL[guest.side].toLowerCase()}`, guest.group_name || 'Lainnya', `${guest.guest_count} orang`].join(' · ')
    return (
      <Sheet open onClose={onClose} title={guest.name} description={desc}>
        <EditBody {...props} guest={guest} formId={formId} busy={busy} setBusy={setBusy} />
      </Sheet>
    )
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Tambah tamu"
      footer={
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onClose} className="mr-auto">
            Selesai
          </Button>
          <Button type="submit" form={formId} loading={busy}>
            Simpan tamu
          </Button>
        </div>
      }
    >
      <GuestForm {...props} formId={formId} busy={busy} setBusy={setBusy} />
    </Sheet>
  )
}

/** Mode ubah: jawaban + undangan (simpan langsung), lalu data tamu di Disclosure, lalu hapus. */
function EditBody(props: Props & { guest: Guest; formId: string; busy: boolean; setBusy: (v: boolean) => void }) {
  const { guest, onRsvp, onInvite, onDelete } = props
  const [tick, setTick] = useState<number | null>(null)
  const savedNow = () => setTick(Date.now())

  return (
    <>
      <div className="space-y-2">
        <div className="flex min-h-6 items-center justify-between gap-3">
          <p className="text-meta font-semibold text-ink">Jawaban</p>
          {tick != null && <InlineSuccess key={tick} message="Tersimpan" onDone={() => setTick(null)} />}
        </div>
        <Segmented
          label="Jawaban tamu"
          options={RSVP_ORDER.map((value) => ({ value, label: RSVP_META[value].label }))}
          value={guest.rsvp_status}
          onChange={(value) => {
            if (value === guest.rsvp_status) return
            onRsvp(guest.id, value)
            savedNow()
          }}
        />
        <SwitchRow
          label="Undangan terkirim"
          checked={guest.invitation_status === 'terkirim'}
          onChange={(on) => {
            onInvite(guest.id, on ? 'terkirim' : 'belum')
            savedNow()
          }}
        />
      </div>

      <Disclosure summary="Ubah data tamu" className="-mx-5 border-y border-border" buttonClassName="px-5">
        <div className="space-y-4 px-5 pb-5 pt-1">
          <GuestForm {...props} />
          <Button type="submit" form={props.formId} loading={props.busy} className="w-full">
            Simpan perubahan
          </Button>
        </div>
      </Disclosure>

      <button
        type="button"
        onClick={() => onDelete(guest)}
        className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-danger underline-offset-2 hover:underline"
      >
        Hapus tamu
      </button>
    </>
  )
}

/** Isian data tamu (dipakai mode tambah dan ubah). Tombol kirimnya di luar form lewat atribut `form`. */
function GuestForm({
  guest,
  defaults,
  categories,
  onClose,
  onCreate,
  onUpdate,
  formId,
  busy,
  setBusy,
}: Props & { formId: string; busy: boolean; setBusy: (v: boolean) => void }) {
  const editing = guest != null
  const [name, setName] = useState(guest?.name ?? '')
  const [side, setSide] = useState<MemberSide>(guest?.side ?? defaults.side)
  const [category, setCategory] = useState(guest?.group_name || defaults.category)
  const [custom, setCustom] = useState<string | null>(null)
  const [count, setCount] = useState(guest?.guest_count ?? 2)
  const [notes, setNotes] = useState(guest?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<{ name: string; key: number } | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const countLabelId = useId()

  const allCategories = Array.from(new Set([...GUEST_CATEGORIES, ...categories, category].filter(Boolean)))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    const cleanName = name.trim()
    const finalCategory = (custom ?? category).trim()
    if (!cleanName) {
      setError('Nama tamu wajib diisi.')
      nameRef.current?.focus()
      return
    }
    setError(null)
    setBusy(true)
    const draft: GuestDraft = { name: cleanName, side, group_name: finalCategory || 'Lainnya', guest_count: Math.max(1, count), notes: notes.trim() || null }
    try {
      if (guest) {
        await onUpdate(guest.id, draft)
        setBusy(false)
        onClose()
        return
      }
      await onCreate(draft)
      setSaved({ name: cleanName, key: Date.now() })
      setName('')
      setNotes('')
      if (custom != null) {
        setCategory(draft.group_name ?? 'Lainnya')
        setCustom(null)
      }
      nameRef.current?.focus()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tamu.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form id={formId} onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
      {saved && <InlineSuccess key={saved.key} message={`${saved.name} tersimpan. Lanjut tamu berikutnya.`} onDone={() => setSaved(null)} />}

      <TextField
        ref={nameRef}
        label="Nama tamu"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Contoh: Bpk. Bambang & keluarga"
        error={error ?? undefined}
        maxLength={160}
        autoComplete="off"
        autoFocus={!editing}
      />

      <fieldset>
        <legend className="text-meta font-semibold text-ink">Tamu dari pihak</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {SIDES.map((s) => {
            const active = side === s
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => setSide(s)}
                className={cn(
                  'flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors',
                  active ? cn(SIDE_TONE[s].bg, 'border-transparent text-on-fill') : 'border-border text-ink-muted hover:border-border-strong hover:text-ink',
                )}
              >
                {active && <Check className="size-4" aria-hidden />}
                {GUEST_SIDE_LABEL[s]}
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-meta font-semibold text-ink">Kategori</legend>
        <div className="mt-1.5 flex flex-wrap gap-x-1.5">
          {allCategories.map((c) => {
            const active = custom == null && category === c
            return (
              <button
                key={c}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setCategory(c)
                  setCustom(null)
                }}
                className="group flex min-h-11 cursor-pointer items-center focus-visible:outline-none"
              >
                <span
                  className={cn(
                    'flex h-8 items-center rounded-full border px-3 text-meta font-medium transition-colors',
                    'group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary',
                    active ? 'border-primary bg-primary-soft text-primary' : 'border-border text-ink-muted group-hover:border-border-strong group-hover:text-ink',
                  )}
                >
                  {c}
                </span>
              </button>
            )
          })}
          {custom == null && (
            <button type="button" onClick={() => setCustom('')} className="group flex min-h-11 cursor-pointer items-center focus-visible:outline-none">
              <span className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-border-strong px-3 text-meta font-medium text-ink-muted group-hover:text-ink group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary">
                <Plus className="size-3.5" aria-hidden />
                Kategori lain
              </span>
            </button>
          )}
        </div>
        {custom != null && (
          <TextField
            label="Nama kategori baru"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Contoh: Jamaah masjid"
            maxLength={80}
            autoFocus
            wrapperClassName="mt-2"
          />
        )}
      </fieldset>

      <div className="flex items-center justify-between gap-3">
        <span id={countLabelId} className="text-meta font-semibold text-ink">
          Jumlah orang yang datang
        </span>
        <div role="group" aria-labelledby={countLabelId} className="flex items-center rounded-xl border border-border">
          <button
            type="button"
            aria-label="Kurangi"
            onClick={() => setCount((n) => Math.max(1, n - 1))}
            className="flex size-11 cursor-pointer items-center justify-center text-ink-muted hover:text-ink"
          >
            <Minus className="size-4" aria-hidden />
          </button>
          <span aria-live="polite" className="w-8 text-center font-num text-base font-semibold text-ink tabular">
            {count}
          </span>
          <button
            type="button"
            aria-label="Tambah"
            onClick={() => setCount((n) => Math.min(50, n + 1))}
            className="flex size-11 cursor-pointer items-center justify-center text-ink-muted hover:text-ink"
          >
            <Plus className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <TextField label="Catatan" optional value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contoh: no. WA, meja VIP" maxLength={1000} />
    </form>
  )
}
