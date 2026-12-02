import { useId, useState } from 'react'
import { Check, RotateCcw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { FieldShell, TextField, inputClass } from '@/components/ui/Field'
import { Sheet } from '@/components/ui/Sheet'
import { cn } from '@/lib/cn'
import { formatDateShort, toDateOnly } from '@/lib/format'
import { CHECKLIST_EVENTS, type ChecklistEventKey, type ChecklistItem } from '@/lib/checklistTypes'
import { EVENT_LABEL, eventOf } from '@/lib/checklistView'

const EVENT_KEYS = Object.keys(CHECKLIST_EVENTS) as ChecklistEventKey[]

/** Pilihan cepat target selesai, dihitung dari hari ini. `days: null` = tanpa target. */
export const DUE_PRESETS = [
  { key: 'none', label: 'Tanpa target', days: null },
  { key: 'week', label: 'Minggu ini', days: 7 },
  { key: 'month', label: 'Bulan ini', days: 30 },
  { key: 'quarter', label: '3 bulan lagi', days: 90 },
] as const satisfies readonly { key: string; label: string; days: number | null }[]

export type DuePresetKey = (typeof DUE_PRESETS)[number]['key']

/** Tanggal "YYYY-MM-DD" sekian hari dari hari ini. */
export function inDays(days: number, from: Date = new Date()) {
  const d = new Date(from)
  d.setDate(d.getDate() + days)
  return toDateOnly(d)
}

/** Nilai due_date untuk satu preset. */
export function presetDue(key: DuePresetKey): string | null {
  const preset = DUE_PRESETS.find((p) => p.key === key)
  return preset?.days == null ? null : inDays(preset.days)
}

export type TaskDraft = { title: string; due_date: string | null; notes: string | null; event: ChecklistEventKey }

/** Pil 32px di dalam area sentuh 44px (pola sama dengan ScrollChips). */
export function ChoicePill({ active, onClick, children, ...rest }: { active: boolean; onClick: () => void; children: React.ReactNode } & Omit<React.ComponentProps<'button'>, 'onClick' | 'children'>) {
  return (
    <button type="button" onClick={onClick} className="group flex min-h-11 shrink-0 cursor-pointer items-center focus-visible:outline-none" {...rest}>
      <span
        className={cn(
          'flex h-8 items-center whitespace-nowrap rounded-full px-3.5 text-meta font-semibold transition-colors',
          'group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary',
          active ? 'bg-primary text-on-primary' : 'bg-surface-muted text-ink-muted group-hover:text-ink',
        )}
      >
        {children}
      </span>
    </button>
  )
}

/**
 * Lembar satu tugas: tandai beres, nama, target selesai, catatan, dan acara.
 * Rincian administratif (biaya, jumlah, toko) sengaja tidak ditampilkan; belanja dicatat di Anggaran.
 */
export function TaskSheet({
  task,
  onClose,
  onSave,
  onDelete,
  onToggleDone,
}: {
  task: ChecklistItem
  onClose: () => void
  onSave: (draft: TaskDraft) => Promise<void>
  onDelete: () => void
  /** Centang atau batalkan beres, lalu lembar ditutup oleh pemanggil. */
  onToggleDone: () => void
}) {
  const [title, setTitle] = useState(task.title)
  const [due, setDue] = useState(task.due_date ?? '')
  const [notes, setNotes] = useState(task.notes ?? '')
  const [event, setEvent] = useState<ChecklistEventKey>(eventOf(task))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const presetValues = DUE_PRESETS.map((p) => (p.days == null ? '' : inDays(p.days)))
  const isCustomDate = due !== '' && !presetValues.includes(due)
  const [pickDate, setPickDate] = useState(isCustomDate)
  const formId = useId()
  const notesId = useId()
  const dateId = useId()
  const done = task.status === 'done'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) {
      setError('Nama tugas tidak boleh kosong.')
      return
    }
    setBusy(true)
    try {
      await onSave({ title: title.trim(), due_date: due || null, notes: notes.trim() || null, event })
      onClose()
    } catch {
      setError('Gagal menyimpan. Periksa koneksi lalu coba lagi.')
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Ubah tugas"
      footer={
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onDelete} icon={<Trash2 className="size-4" aria-hidden />} className="mr-auto px-3 hover:bg-danger-soft hover:text-danger">
            Hapus
          </Button>
          <Button type="submit" form={formId} loading={busy}>
            Simpan
          </Button>
        </div>
      }
    >
      <Button
        variant="secondary"
        onClick={onToggleDone}
        icon={done ? <RotateCcw className="size-4" aria-hidden /> : <Check className="size-4" aria-hidden />}
        className="w-full"
      >
        {done ? 'Batalkan beres' : 'Tandai beres'}
      </Button>

      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField label="Tugas" value={title} onChange={(e) => setTitle(e.target.value)} error={error ?? undefined} maxLength={160} />

        <fieldset>
          <legend className="text-meta font-semibold text-ink">Target selesai</legend>
          <div className="mt-0.5 flex flex-wrap gap-x-1.5" role="group" aria-label="Pilihan target selesai">
            {DUE_PRESETS.map((p, i) => {
              const value = presetValues[i]!
              return (
                <ChoicePill
                  key={p.key}
                  active={!isCustomDate && due === value}
                  aria-pressed={!isCustomDate && due === value}
                  onClick={() => {
                    setPickDate(false)
                    setDue(value)
                  }}
                >
                  {p.label}
                </ChoicePill>
              )
            })}
            <ChoicePill active={isCustomDate} aria-expanded={pickDate} aria-controls={dateId} onClick={() => setPickDate((v) => !v)}>
              {isCustomDate ? formatDateShort(due) : 'Pilih tanggal…'}
            </ChoicePill>
          </div>
          {pickDate && (
            <div className="mt-1">
              <label htmlFor={dateId} className="sr-only">
                Tanggal target selesai
              </label>
              <input id={dateId} type="date" value={due} onChange={(e) => setDue(e.target.value)} className={inputClass} />
            </div>
          )}
        </fieldset>

        <FieldShell id={notesId} label="Catatan" optional>
          <textarea
            id={notesId}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Contoh: tanya Bu RT soal surat pengantar"
            className={cn(inputClass, 'h-auto py-2.5')}
          />
        </FieldShell>

        <fieldset>
          <legend className="text-meta font-semibold text-ink">Acara</legend>
          <div className="mt-0.5 flex flex-wrap gap-x-1.5" role="radiogroup" aria-label="Acara">
            {EVENT_KEYS.map((key) => (
              <ChoicePill key={key} active={event === key} role="radio" aria-checked={event === key} onClick={() => setEvent(key)}>
                {EVENT_LABEL[key]}
              </ChoicePill>
            ))}
          </div>
          {event === 'legalitas' && <p className="mt-1 text-meta text-ink-muted">Tugas ini tampil di segmen Berkas KUA.</p>}
        </fieldset>
      </form>
    </Sheet>
  )
}
