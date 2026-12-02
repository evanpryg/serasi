import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconButton, ListCard } from '@/components/ui/PageKit'
import { Sheet } from '@/components/ui/Sheet'
import { formatDateShort } from '@/lib/format'
import { eventIcon } from '@/lib/budgetIcons'
import type { BudgetEvent } from '@/lib/database.types'
import type { EventInput } from '@/hooks/usePlanningData'
import { EventForm } from './EventForm'

type EventManagerProps = {
  open: boolean
  events: BudgetEvent[]
  posCount: (eventId: string) => number
  onClose: () => void
  onCreate: (input: EventInput) => Promise<string>
  onUpdate: (id: string, input: EventInput) => Promise<void>
  /** Konfirmasi hapus tampil di atas lembar ini (dialog modal), jadi lembar tetap terbuka. */
  onAskDelete: (ev: BudgetEvent) => void
}

/** Lembar "Atur acara": tambah, ubah nama/ikon/tanggal, dan hapus acara. */
export function EventManager({ open, events, posCount, onClose, onCreate, onUpdate, onAskDelete }: EventManagerProps) {
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const names = events.map((e) => e.name)

  function close() {
    setEditing(null)
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Atur acara"
      description="Tiap acara punya kebutuhan sendiri, misalnya Make up lamaran dan Make up wedding."
      footer={
        editing === 'new' ? undefined : (
          <Button variant="secondary" className="w-full" icon={<Plus className="size-4" aria-hidden />} onClick={() => setEditing('new')}>
            Tambah acara
          </Button>
        )
      }
    >
      {events.length > 0 && (
        <ListCard>
          {events.map((ev) => {
            const Icon = eventIcon(ev.icon)
            const n = posCount(ev.id)
            if (editing === ev.id) {
              return (
                <div key={ev.id} className="p-4">
                  <EventForm
                    initial={ev}
                    existingNames={names.filter((x) => x !== ev.name)}
                    onSubmit={async (input) => {
                      await onUpdate(ev.id, input)
                      setEditing(null)
                    }}
                    onCancel={() => setEditing(null)}
                  />
                </div>
              )
            }
            return (
              <div key={ev.id} className="flex min-h-14 items-center gap-3 py-1.5 pl-4 pr-2">
                <Icon className="size-5 shrink-0 text-ink-subtle" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body font-medium text-ink">{ev.name}</p>
                  <p className="text-meta text-ink-muted">
                    {ev.event_date && `${formatDateShort(ev.event_date)} · `}
                    {n === 0 ? 'Belum ada kebutuhan' : `${n} kebutuhan`}
                  </p>
                </div>
                <IconButton label={`Ubah acara ${ev.name}`} onClick={() => setEditing(ev.id)}>
                  <Pencil className="size-4" aria-hidden />
                </IconButton>
                <IconButton label={`Hapus acara ${ev.name}`} tone="danger" onClick={() => onAskDelete(ev)}>
                  <Trash2 className="size-4" aria-hidden />
                </IconButton>
              </div>
            )
          })}
        </ListCard>
      )}

      {events.length === 0 && editing !== 'new' && (
        <p className="text-body text-ink-muted">Belum ada acara. Mulai dari acara terdekat, misalnya Lamaran atau Wedding.</p>
      )}

      {editing === 'new' && (
        <div className="rounded-xl bg-surface-muted/70 p-4">
          <EventForm
            existingNames={names}
            onSubmit={async (input) => {
              await onCreate(input)
              setEditing(null)
            }}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}
    </Sheet>
  )
}
