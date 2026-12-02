import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { MapPin, Plus, UserRound } from 'lucide-react'
import { useWedding } from '@/auth/WorkspaceProvider'
import { useRundownData } from '@/hooks/usePlanningData'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { AddRow, ListCard, PageHeader } from '@/components/ui/PageKit'
import { formatDateShort, parseDateOnly } from '@/lib/format'
import type { RundownItem } from '@/lib/database.types'
import { RundownSheet, displayTime, wibParts } from './rundown/RundownSheet'

type SheetState = { kind: 'add' } | { kind: 'edit'; id: string } | null

const ms = (iso: string | null) => {
  if (!iso) return null
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? null : t
}

/** "Sabtu, 14 Nov 2026" */
function dayLabel(date: string): string {
  const weekday = parseDateOnly(date).toLocaleDateString('id-ID', { weekday: 'long' })
  return `${weekday}, ${formatDateShort(date)}`
}

export function RundownPage() {
  const wedding = useWedding()
  const location = useLocation()
  const { state, reload, createRundownItem, updateRundownItem, deleteRundownItem } = useRundownData(wedding.id)
  const [sheet, setSheet] = useState<SheetState>(null)
  const [sheetKey, setSheetKey] = useState(0)
  const handledKey = useRef<string | null>(null)
  const ready = state.status === 'ready'

  function openSheet(next: Exclude<SheetState, null>) {
    setSheetKey((k) => k + 1)
    setSheet(next)
  }
  function closeSheet() {
    setSheet(null)
    if (window.location.hash) window.history.replaceState(window.history.state, '', `${location.pathname}${location.search}`)
  }

  // Tautan dalam: #tambah membuka lembar tambah sesi.
  useEffect(() => {
    if (!ready || handledKey.current === location.key) return
    handledKey.current = location.key
    if (location.hash === '#tambah') {
      setSheetKey((k) => k + 1)
      setSheet({ kind: 'add' })
    }
  }, [ready, location.key, location.hash])

  if (state.status === 'loading') {
    return (
      <div className="space-y-5 lg:space-y-8" aria-busy="true">
        <div className="space-y-2">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-80 rounded-card" />
      </div>
    )
  }

  if (state.status === 'error') {
    return <ErrorState message="Gagal memuat rundown acara." onRetry={() => void reload()} />
  }

  // Urut jam mulai; sesi tanpa jam di akhir sesuai urutan simpan.
  const items = [...state.data].sort((a, b) => {
    const sa = ms(a.starts_at)
    const sb = ms(b.starts_at)
    if (sa != null && sb != null) return sa - sb || a.sort_order - b.sort_order
    if (sa != null) return -1
    if (sb != null) return 1
    return a.sort_order - b.sort_order
  })

  const clashes = new Set<string>()
  items.forEach((item, idx) => {
    const prevEnd = idx > 0 ? ms(items[idx - 1]?.ends_at ?? null) : null
    const start = ms(item.starts_at)
    if (prevEnd != null && start != null && start < prevEnd) clashes.add(item.id)
  })
  const firstClash = items.find((i) => clashes.has(i.id))

  const firstStart = items.find((i) => i.starts_at)?.starts_at ?? null
  const lastEnd = items.reduce<RundownItem | null>((max, i) => {
    const t = ms(i.ends_at)
    return t != null && (max == null || t > (ms(max.ends_at) ?? 0)) ? i : max
  }, null)?.ends_at ?? null
  const lastEndTime = wibParts(lastEnd)?.time ?? null

  const meta = [
    wedding.wedding_date ? dayLabel(wedding.wedding_date) : null,
    firstStart ? `${displayTime(wibParts(firstStart)?.time)}${lastEndTime ? ` sampai ${displayTime(lastEndTime)}` : ''}` : null,
    items.length > 0 ? `${items.length} sesi` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const editing = sheet?.kind === 'edit' ? items.find((i) => i.id === sheet.id) : undefined

  return (
    <div className="space-y-5 lg:space-y-8">
      <PageHeader
        title="Rundown"
        meta={meta || undefined}
        description="Urutan acara di hari H: jam, tempat, dan penanggung jawab."
        help={[
          'Tambah sesi dengan jam mulai dan selesai. Sesi berikutnya otomatis mulai saat sesi sebelumnya selesai.',
          'Isi tempat dan penanggung jawab di Tambah detail.',
          'Ketuk sesi untuk mengubah jam atau menghapusnya.',
        ]}
        actions={
          <Button size="md" onClick={() => openSheet({ kind: 'add' })} aria-label="Tambah sesi" icon={<Plus className="size-4" aria-hidden />}>
            Sesi
          </Button>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          title="Rundown masih kosong"
          description="Mulai dari sesi utama, misalnya akad nikah, lalu resepsi dan foto keluarga."
          action={
            <Button onClick={() => openSheet({ kind: 'add' })} icon={<Plus className="size-4" aria-hidden />}>
              Tambah sesi pertama
            </Button>
          }
        />
      ) : (
        <div className="space-y-2">
          {firstClash && (
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById(`sesi-${firstClash.id}`)
                el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                el?.focus({ preventScroll: true })
              }}
              className="-mt-2 flex min-h-11 cursor-pointer items-center text-left text-meta font-semibold text-danger hover:underline"
            >
              Ada {clashes.size} sesi yang jamnya bentrok
            </button>
          )}

          <ListCard>
            {items.map((item) => {
              const start = wibParts(item.starts_at)?.time
              const end = wibParts(item.ends_at)?.time
              const clash = clashes.has(item.id)
              return (
                <button
                  key={item.id}
                  id={`sesi-${item.id}`}
                  type="button"
                  onClick={() => openSheet({ kind: 'edit', id: item.id })}
                  className="grid min-h-14 w-full cursor-pointer grid-cols-[3.25rem_1fr] gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                >
                  <span className="block">
                    <span className="block text-body font-semibold text-ink tabular">{displayTime(start)}</span>
                    {end && <span className="block text-xs text-ink-subtle tabular">{displayTime(end)}</span>}
                  </span>
                  <span className="block min-w-0">
                    <span className="line-clamp-2 block text-body font-medium text-ink">{item.title}</span>
                    {(item.location || item.person_in_charge) && (
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-meta text-ink-muted">
                        {item.location && (
                          <span className="inline-flex min-w-0 items-center gap-1">
                            <MapPin className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
                            <span className="truncate">{item.location}</span>
                          </span>
                        )}
                        {item.person_in_charge && (
                          <span className="inline-flex min-w-0 items-center gap-1">
                            <UserRound className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
                            <span className="sr-only">Penanggung jawab:</span>
                            <span className="truncate">{item.person_in_charge}</span>
                          </span>
                        )}
                      </span>
                    )}
                    {clash && <span className="mt-0.5 block text-xs font-medium text-danger">Mulai sebelum sesi sebelumnya selesai</span>}
                  </span>
                </button>
              )
            })}
            <AddRow
              label={lastEndTime ? `Tambah sesi mulai ${displayTime(lastEndTime)}` : 'Tambah sesi'}
              onClick={() => openSheet({ kind: 'add' })}
            />
          </ListCard>
        </div>
      )}

      {sheet && (sheet.kind === 'add' || editing) && (
        <RundownSheet
          key={sheetKey}
          open
          onClose={closeSheet}
          item={editing ?? null}
          defaultStart={lastEndTime ?? '08:00'}
          weddingDateStr={wedding.wedding_date}
          api={{ createRundownItem, updateRundownItem, deleteRundownItem }}
        />
      )}
    </div>
  )
}
