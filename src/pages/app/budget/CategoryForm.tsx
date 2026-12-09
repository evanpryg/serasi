import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { MoneyField, TextField } from '@/components/ui/Field'
import { ChipGroup, Disclosure } from '@/components/ui/PageKit'
import type { BudgetCategory, BudgetEvent } from '@/lib/database.types'
import type { CategoryInput } from '@/hooks/usePlanningData'

type CategoryFormProps = {
  initial?: BudgetCategory
  /** Acara yang tersedia; kosong = fitur acara belum aktif (pilihan disembunyikan). */
  events?: BudgetEvent[]
  /** Acara terpilih untuk kebutuhan baru. */
  defaultEventId?: string | null
  /** Nama kebutuhan yang sudah ada per acara (untuk mencegah nama kembar). */
  existingNames?: (eventId: string | null) => string[]
  onSubmit: (input: CategoryInput) => Promise<void>
  onCancel: () => void
}

/** Form kebutuhan: nama, anggaran, acara, dan "Lainnya" (catatan, dana darurat). */
export function CategoryForm({ initial, events = [], defaultEventId = null, existingNames, onSubmit, onCancel }: CategoryFormProps) {
  const isEdit = Boolean(initial)
  const [name, setName] = useState(initial?.name ?? '')
  const [amount, setAmount] = useState<number | null>(initial?.planned_amount ?? null)
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [isReserve, setIsReserve] = useState(initial?.is_reserve ?? false)
  const [eventId, setEventId] = useState<string | null>(initial ? (initial.event_id ?? null) : defaultEventId)
  const [errors, setErrors] = useState<{ name?: string; amount?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const clean = name.trim()
    const next: typeof errors = {}
    if (!clean) next.name = 'Beri nama kebutuhan, misalnya Make up.'
    if (amount == null) next.amount = 'Isi anggarannya. Boleh perkiraan dulu.'
    const taken = (existingNames?.(eventId) ?? []).filter((n) => n.toLowerCase() !== initial?.name.toLowerCase())
    if (clean && taken.some((n) => n.toLowerCase() === clean.toLowerCase())) next.name = `${clean} sudah ada di acara ini.`
    setErrors(next)
    if (next.name || next.amount) return

    setBusy(true)
    try {
      await onSubmit({
        name: clean,
        planned_amount: amount ?? 0,
        notes: notes.trim() || null,
        is_reserve: isReserve,
        ...(events.length > 0 && { event_id: eventId }),
      })
    } catch {
      setErrors({ form: 'Gagal menyimpan kebutuhan. Periksa koneksi lalu coba lagi.' })
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-label={isEdit ? `Ubah kebutuhan ${initial?.name}` : 'Kebutuhan baru'} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <TextField
          label="Untuk apa?"
          placeholder="Contoh: Make up"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          autoFocus
          maxLength={80}
        />
        <MoneyField label="Anggaran" value={amount} onChange={setAmount} error={errors.amount} />
      </div>

      {events.length > 0 && (
        <fieldset>
          <legend className="mb-1.5 text-meta font-semibold text-ink">Acara</legend>
          <ChipGroup
            label="Acara"
            options={events.map((ev) => ({ value: ev.id, label: ev.name }))}
            value={eventId ?? ''}
            onChange={setEventId}
          />
        </fieldset>
      )}

      <Disclosure
        summary="Lainnya"
        defaultOpen={Boolean(initial?.notes || initial?.is_reserve)}
        className="overflow-hidden rounded-xl border border-border"
      >
        <div className="space-y-2 border-t border-border px-4 pb-3 pt-3">
          <TextField
            label="Catatan"
            optional
            placeholder="Contoh: 7 nampan, warna sage dan emas"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={2000}
          />
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-body text-ink">
            <input type="checkbox" checked={isReserve} onChange={(e) => setIsReserve(e.target.checked)} className="size-4 accent-primary" />
            Jadikan dana darurat
          </label>
        </div>
      </Disclosure>

      {errors.form && (
        <p role="alert" className="text-meta text-danger">
          {errors.form}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
          Batal
        </Button>
        <Button type="submit" loading={busy}>
          Simpan
        </Button>
      </div>
    </form>
  )
}
