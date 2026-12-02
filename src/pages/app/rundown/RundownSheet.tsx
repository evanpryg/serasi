/**
 * Lembar sesi rundown (tambah + ubah). Menggantikan RundownModal lama.
 * Waktu disimpan sebagai `${tanggal}T${jam}:00+07:00` (WIB), sama seperti sebelumnya, dan dibaca kembali dalam WIB.
 */
import { useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { FieldShell, TextField, inputClass } from '@/components/ui/Field'
import { ConfirmDialog, Disclosure, InlineSuccess } from '@/components/ui/PageKit'
import { Sheet } from '@/components/ui/Sheet'
import type { useRundownData } from '@/hooks/usePlanningData'
import type { RundownItem } from '@/lib/database.types'
import { toDateOnly } from '@/lib/format'

// ---------------------------------------------------------------------------
// Waktu (WIB)
// ---------------------------------------------------------------------------

const WIB = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** ISO → { date: 'YYYY-MM-DD', time: 'HH:MM' } dalam WIB, atau null. */
export function wibParts(iso: string | null | undefined): { date: string; time: string } | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const p: Record<string, string> = {}
  for (const part of WIB.formatToParts(d)) p[part.type] = part.value
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }
}

/** "08:00" → "08.00" (format jam Indonesia). */
export function displayTime(hhmm: string | null | undefined): string {
  return hhmm ? hhmm.replace(':', '.') : '--.--'
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

/** Tambah menit ke "HH:MM", maksimal 23:59 (sesi tidak melewati tengah malam). */
export function addMinutes(hhmm: string, minutes: number): string {
  const total = Math.min(toMinutes(hhmm) + minutes, 23 * 60 + 59)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

const textareaClass = inputClass.replace('h-11', 'min-h-[5.5rem] py-2.5 leading-normal')

type RundownApi = Pick<ReturnType<typeof useRundownData>, 'createRundownItem' | 'updateRundownItem' | 'deleteRundownItem'>

export type RundownSheetProps = {
  open: boolean
  onClose: () => void
  /** null = tambah sesi. */
  item: RundownItem | null
  /** Jam mulai bawaan untuk mode tambah (jam selesai sesi terakhir). */
  defaultStart: string
  weddingDateStr: string | null
  api: RundownApi
}

export function RundownSheet({ open, onClose, item, defaultStart, weddingDateStr, api }: RundownSheetProps) {
  const isEdit = item != null
  const startParts = wibParts(item?.starts_at)
  const endParts = wibParts(item?.ends_at)
  const titleRef = useRef<HTMLInputElement>(null)

  const [title, setTitle] = useState(item?.title ?? '')
  const [start, setStart] = useState(isEdit ? (startParts?.time ?? '') : defaultStart)
  const [end, setEnd] = useState(isEdit ? (endParts?.time ?? '') : addMinutes(defaultStart, 60))
  const [location, setLocation] = useState(item?.location ?? '')
  const [pic, setPic] = useState(item?.person_in_charge ?? '')
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [detailOpen, setDetailOpen] = useState(Boolean(item?.location || item?.person_in_charge || item?.notes))
  const [busy, setBusy] = useState(false)
  const [titleError, setTitleError] = useState<string | undefined>()
  const [endError, setEndError] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const formId = `rundown-form-${item?.id ?? 'baru'}`
  // Tanggal sesi: tanggal lama sesi itu (mode ubah), selain itu tanggal acara, selain itu hari ini.
  const baseDate = startParts?.date ?? endParts?.date ?? weddingDateStr ?? toDateOnly(new Date())

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const cleanTitle = title.trim()
    const titleOk = cleanTitle.length > 0
    const timeOk = !start || !end || toMinutes(end) > toMinutes(start)
    setTitleError(titleOk ? undefined : 'Isi nama sesinya dulu.')
    setEndError(timeOk ? undefined : 'Jam selesai harus setelah jam mulai')
    if (!titleOk) {
      titleRef.current?.focus()
      return
    }
    if (!timeOk) return

    const fields = {
      title: cleanTitle,
      starts_at: start ? `${baseDate}T${start}:00+07:00` : null,
      ends_at: end ? `${baseDate}T${end}:00+07:00` : null,
      location: location.trim() || null,
      person_in_charge: pic.trim() || null,
      notes: notes.trim() || null,
    }

    setBusy(true)
    try {
      if (item) {
        await api.updateRundownItem(item.id, fields)
        onClose()
        return
      }
      await api.createRundownItem(fields)
      // Tetap terbuka: jam bergulir ke sesi berikutnya.
      const nextStart = end || (start ? addMinutes(start, 60) : defaultStart)
      setSuccess(`${cleanTitle} tersimpan.`)
      setTitle('')
      setStart(nextStart)
      setEnd(addMinutes(nextStart, 60))
      setLocation('')
      setPic('')
      setNotes('')
      titleRef.current?.focus()
    } catch {
      setError('Sesi gagal disimpan. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={isEdit ? 'Ubah sesi' : 'Tambah sesi'}
        footer={
          <div className="flex items-center gap-2">
            {isEdit ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                disabled={busy}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center rounded-xl px-4 text-sm font-semibold text-danger transition-colors hover:bg-danger-soft disabled:opacity-55"
              >
                Hapus sesi
              </button>
            ) : (
              <Button variant="secondary" onClick={onClose}>
                Selesai
              </Button>
            )}
            <Button type="submit" form={formId} loading={busy} className="flex-1">
              {isEdit ? 'Simpan perubahan' : 'Simpan sesi'}
            </Button>
          </div>
        }
      >
        <form id={formId} onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <TextField
            ref={titleRef}
            label="Nama sesi"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Akad nikah"
            autoFocus={!isEdit}
            error={titleError}
            maxLength={200}
          />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Mulai" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
            <TextField
              label="Selesai"
              type="time"
              value={end}
              onChange={(e) => {
                setEnd(e.target.value)
                setEndError(undefined)
              }}
              error={endError}
            />
          </div>

          <Disclosure summary="Tambah detail" open={detailOpen} onOpenChange={setDetailOpen} className="overflow-hidden rounded-xl border border-border">
            <div className="space-y-4 px-4 pb-4 pt-1">
              <TextField label="Tempat" optional value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Contoh: Ballroom" />
              <TextField label="Penanggung jawab" optional value={pic} onChange={(e) => setPic(e.target.value)} placeholder="Contoh: MC dan tim WO" />
              <FieldShell id={`${formId}-notes`} label="Catatan" optional>
                <textarea
                  id={`${formId}-notes`}
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={2000}
                  className={textareaClass}
                />
              </FieldShell>
            </div>
          </Disclosure>

          {error && (
            <p role="alert" className="text-meta text-danger">
              {error}
            </p>
          )}
          {success && <InlineSuccess message={success} onDone={() => setSuccess(null)} />}
        </form>
      </Sheet>

      <ConfirmDialog
        open={confirmDelete}
        title="Hapus sesi ini?"
        message={
          <>
            Sesi <strong className="text-ink">{item?.title}</strong> akan dihapus dari rundown.
          </>
        }
        onConfirm={async () => {
          if (!item) return
          await api.deleteRundownItem(item.id)
          onClose()
        }}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  )
}
