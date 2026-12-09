import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { Clock3, MapPin, Plus, UserRound } from 'lucide-react'
import { useWedding } from '@/auth/WorkspaceProvider'
import { useRundownData } from '@/hooks/usePlanningData'
import { Button } from '@/components/ui/Button'
import { ErrorState, Skeleton } from '@/components/ui/Feedback'
import { AddRow, HelpButton } from '@/components/ui/PageKit'
import { PageHero, Section, StarterTemplate, StatPill } from '@/components/ui/Dream'
import { EASE_OUT, m } from '@/components/motion'
import { cn } from '@/lib/cn'
import { formatDateShort, parseDateOnly, toDateOnly } from '@/lib/format'
import type { RundownItem } from '@/lib/database.types'
import { RundownSheet, displayTime, wibParts } from './rundown/RundownSheet'
import { PHASES, durationLabel, phasesFor, type PhaseKey } from './rundown/phase'
import { RUNDOWN_TEMPLATE, templateInputs } from './rundown/template'

type SheetState = { kind: 'add' } | { kind: 'edit'; id: string } | null

const HELP = [
  'Tambah sesi dengan jam mulai dan selesai. Sesi berikutnya otomatis mulai saat sesi sebelumnya selesai.',
  'Isi tempat dan penanggung jawab di Tambah detail.',
  'Ketuk sesi untuk mengubah jam atau menghapusnya.',
]

/** Kolom baris garis waktu: jam · tulang punggung (garis rambut + titik) · isi. */
const ROW_GRID = 'grid-cols-[3.5rem_1.5rem_minmax(0,1fr)] lg:grid-cols-[4.5rem_2.5rem_minmax(0,1fr)]'
/** Isi baris di desktop menjadi kolom tabel: sesi · tempat · penanggung jawab · durasi. */
const CONTENT_GRID = 'lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_4.5rem] lg:gap-x-6'

const ms = (iso: string | null) => {
  if (!iso) return null
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? null : t
}

const minutesBetween = (a: string | null, b: string | null) => {
  const s = ms(a)
  const e = ms(b)
  return s != null && e != null && e > s ? Math.round((e - s) / 60000) : 0
}

/** "Sabtu, 14 Nov 2026" */
function dayLabel(date: string): string {
  const weekday = parseDateOnly(date).toLocaleDateString('id-ID', { weekday: 'long' })
  return `${weekday}, ${formatDateShort(date)}`
}

type Block = { phase: PhaseKey; items: RundownItem[] }

export function RundownPage() {
  const wedding = useWedding()
  const location = useLocation()
  const { state, reload, createRundownItem, updateRundownItem, deleteRundownItem } = useRundownData(wedding.id)
  const [sheet, setSheet] = useState<SheetState>(null)
  const [sheetKey, setSheetKey] = useState(0)
  const [applying, setApplying] = useState(false)
  const [templateError, setTemplateError] = useState<string | null>(null)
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
      <div className="space-y-6 lg:space-y-9" aria-busy="true">
        <Skeleton className="h-48 rounded-card lg:h-64" />
        <div className="grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-2">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
          <Skeleton className="hidden h-64 rounded-xl xl:block" />
        </div>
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
  const span = minutesBetween(firstStart, lastEnd)

  // Fase per sesi → blok berurutan (Persiapan, Akad, Resepsi ...).
  const phases = phasesFor(items.map((i) => i.title))
  const blocks: Block[] = []
  items.forEach((item, i) => {
    const phase = phases[i] ?? 'acara'
    const last = blocks[blocks.length - 1]
    if (last && last.phase === phase) last.items.push(item)
    else blocks.push({ phase, items: [item] })
  })
  const phaseSummary = (Object.keys(PHASES) as PhaseKey[])
    .map((key) => {
      const its = items.filter((_, i) => phases[i] === key)
      return {
        key,
        count: its.length,
        minutes: its.reduce((a, it) => a + minutesBetween(it.starts_at, it.ends_at), 0),
        start: its.find((it) => it.starts_at)?.starts_at ?? null,
        end: its.reduce<string | null>((max, it) => ((ms(it.ends_at) ?? 0) > (ms(max) ?? 0) ? it.ends_at : max), null),
      }
    })
    .filter((p) => p.count > 0)
  const pics = [...items.reduce((acc, it) => {
    const name = it.person_in_charge?.trim()
    if (name) acc.set(name, (acc.get(name) ?? 0) + 1)
    return acc
  }, new Map<string, number>())].sort((a, b) => b[1] - a[1])

  const editing = sheet?.kind === 'edit' ? items.find((i) => i.id === sheet.id) : undefined
  const templateDate = wedding.wedding_date ?? toDateOnly(new Date())

  async function applyTemplate() {
    setApplying(true)
    setTemplateError(null)
    try {
      for (const input of templateInputs(templateDate)) {
        await createRundownItem(input)
        // Mode demo memberi ID dari Date.now(): beri jeda agar tiap sesi mendapat ID berbeda.
        await new Promise((r) => window.setTimeout(r, 4))
      }
    } catch {
      setTemplateError('Template gagal dipasang. Periksa koneksi lalu coba lagi.')
      void reload()
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="space-y-6 lg:space-y-9">
      <PageHero
        tone="sky"
        title="Rundown"
        accent="hari H"
        eyebrow="Susunan acara"
        slot="rundown-hero"
        mood="wink"
        description="Urutan acara di hari H: jam, tempat, dan penanggung jawab."
        actions={
          <>
            <Button onClick={() => openSheet({ kind: 'add' })} aria-label="Tambah sesi" icon={<Plus className="size-4" aria-hidden />}>
              Tambah sesi
            </Button>
            <HelpButton steps={HELP} />
          </>
        }
      >
        {items.length > 0 ? (
          <>
            <p className="eyebrow">{wedding.wedding_date ? dayLabel(wedding.wedding_date) : 'Tanggal akad belum diisi'}</p>
            <p className="mt-1.5 text-ink font-num text-money font-semibold leading-none tabular lg:text-money-lg">
              {firstStart ? displayTime(wibParts(firstStart)?.time) : <span className="font-sans text-2xl text-ink-muted lg:text-3xl">Jam belum diisi</span>}
              {firstStart && lastEndTime && (
                <>
                  <span className="mx-2 text-gold" aria-hidden>
                    –
                  </span>
                  <span className="sr-only"> sampai </span>
                  {displayTime(lastEndTime)}
                </>
              )}
            </p>
            <div className="mt-5 grid grid-cols-3 gap-3 lg:mt-6 lg:gap-5">
              <StatPill size="sm" label="Sesi" value={items.length} />
              <StatPill size="sm" label="Durasi" value={span > 0 ? durationLabel(span) : '-'} />
              <StatPill size="sm" label="Acara" value={phaseSummary.length} />
            </div>
          </>
        ) : (
          wedding.wedding_date && <p className="eyebrow">{dayLabel(wedding.wedding_date)}</p>
        )}
      </PageHero>

      {/* Di luar cabang template: sesi pertama masuk → template hilang, galat tetap terlihat. */}
      {templateError && (
        <p role="alert" className="px-1 text-meta text-danger">
          {templateError}
        </p>
      )}
      {applying && items.length > 0 && (
        <p role="status" className="px-1 text-meta text-ink-muted">
          Menyiapkan template…
        </p>
      )}

      {items.length === 0 ? (
        <StarterTemplate
          tone="sky"
          mood="love"
          title="Susunan acara akad & resepsi"
          description={`${RUNDOWN_TEMPLATE.length} sesi dari rias pagi sampai penutupan${wedding.wedding_date ? `, untuk ${dayLabel(wedding.wedding_date)}` : ''}.`}
          items={RUNDOWN_TEMPLATE.map((it) => ({
            title: it.title,
            meta: it.pic,
            trailing: displayTime(it.start),
            icon: <Clock3 aria-hidden />,
          }))}
          onApply={applyTemplate}
          applying={applying}
          secondary={
            <Button variant="ghost" onClick={() => openSheet({ kind: 'add' })}>
              Isi sendiri
            </Button>
          }
        />
      ) : (
        <div
          className={cn(
            'grid grid-cols-1 gap-5 lg:gap-6 xl:items-start',
            pics.length > 0 && 'xl:grid-cols-[minmax(0,1fr)_20rem] 2xl:grid-cols-[minmax(0,1fr)_24rem]',
          )}
        >
          <section aria-label="Susunan acara" className="min-w-0 space-y-6 rounded-card border border-border bg-surface p-4 lg:space-y-8 lg:p-5">
            {/* Pembagian waktu per acara: satu garis proporsional + angka bergaris rambut */}
            <div>
              <div aria-hidden className="flex h-1 gap-px overflow-hidden rounded-full bg-border/60">
                {phaseSummary.map((p, i) => (
                  <m.span
                    key={p.key}
                    className={cn('h-full basis-0 origin-left', PHASES[p.key].dot)}
                    style={{ flexGrow: p.minutes || 1 }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.15 + i * 0.08 }}
                  />
                ))}
              </div>
              {/* Di sm ke atas tiap ringkasan selebar segmen garisnya, jadi labelnya tepat di bawah segmennya. */}
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 sm:flex sm:gap-x-px">
                {phaseSummary.map((p) => (
                  <li key={p.key} className="min-w-0 sm:min-w-[7.5rem] sm:basis-0" style={{ flexGrow: p.minutes || 1 }}>
                    {/* Garis & jarak di elemen dalam agar lebar li murni mengikuti flexGrow segmen. */}
                    <div className="border-l border-border-strong/70 pl-3">
                      <p className="eyebrow flex items-center gap-1.5">
                        <span className={cn('size-1.5 shrink-0 rounded-full', PHASES[p.key].dot)} aria-hidden />
                        {PHASES[p.key].label}
                      </p>
                      <p className="mt-1 truncate font-num text-base font-semibold text-ink lg:text-lg">
                        {p.start ? (
                          <>
                            {displayTime(wibParts(p.start)?.time)}
                            {p.end ? `–${displayTime(wibParts(p.end)?.time)}` : ''}
                          </>
                        ) : (
                          '-'
                        )}
                      </p>
                      <p className="truncate text-xs text-ink-muted tabular">
                        {p.count} sesi{p.minutes > 0 ? ` · ${durationLabel(p.minutes)}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {firstClash && (
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById(`sesi-${firstClash.id}`)
                  el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  el?.focus({ preventScroll: true })
                }}
                className="flex min-h-11 cursor-pointer items-center border-l-2 border-danger pl-3 text-left text-meta font-semibold text-danger hover:underline"
              >
                Ada {clashes.size} sesi yang jamnya bentrok
              </button>
            )}

            <div>
              {/* Kepala tabel (desktop) */}
              <div aria-hidden className={cn(ROW_GRID, 'hidden lg:grid')}>
                <span className="eyebrow pb-2 text-right">Jam</span>
                <span />
                <span className={cn(CONTENT_GRID, 'eyebrow grid pb-2')}>
                  <span>Sesi</span>
                  <span>Tempat</span>
                  <span>Penanggung jawab</span>
                  <span className="text-right">Durasi</span>
                </span>
              </div>

              {blocks.map((block, bi) => {
                const ph = PHASES[block.phase]
                const bStart = wibParts(block.items[0]?.starts_at)?.time
                const bEnd = wibParts(block.items[block.items.length - 1]?.ends_at)?.time
                const offset = blocks.slice(0, bi).reduce((a, b) => a + b.items.length, 0)
                return (
                  <div key={`${block.phase}-${bi}`} className={cn(`tone-${ph.tone}`, bi > 0 && 'mt-6 lg:mt-8')}>
                    <div className="flex items-baseline gap-3 border-b border-border-strong/80 pb-2">
                      <span className={cn('size-2 shrink-0 -translate-y-0.5 rounded-full', ph.dot)} aria-hidden />
                      <h3 className="text-base font-semibold lg:text-lg leading-tight text-ink">{ph.label}</h3>
                      {bStart && (
                        <span className="ml-auto text-xs text-ink-muted tabular">
                          {displayTime(bStart)}
                          {bEnd ? ` sampai ${displayTime(bEnd)}` : ''}
                        </span>
                      )}
                    </div>
                    <ol>
                      {block.items.map((item, i) => {
                        const start = wibParts(item.starts_at)?.time
                        const end = wibParts(item.ends_at)?.time
                        const clash = clashes.has(item.id)
                        const dur = minutesBetween(item.starts_at, item.ends_at)
                        return (
                          <m.li
                            key={item.id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.4, ease: EASE_OUT, delay: Math.min(offset + i, 10) * 0.035 }}
                          >
                            <button
                              id={`sesi-${item.id}`}
                              type="button"
                              onClick={() => openSheet({ kind: 'edit', id: item.id })}
                              className={cn(
                                ROW_GRID,
                                'group grid w-full cursor-pointer text-left transition-colors hover:bg-active/40',
                                'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
                              )}
                            >
                              <span className="flex flex-col items-end pt-3">
                                <span className="font-num font-semibold text-lg leading-none text-ink tabular">{displayTime(start)}</span>
                                {end && <span className="mt-1 text-xs leading-none text-ink-subtle tabular">{displayTime(end)}</span>}
                              </span>
                              <span aria-hidden className="relative">
                                <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border-strong/80" />
                                <span
                                  className={cn(
                                    'absolute left-1/2 top-[1.1rem] size-2 -translate-x-1/2 rounded-full ring-[3px] ring-canvas transition-transform duration-300',
                                    clash ? 'bg-danger' : ph.dot,
                                  )}
                                />
                              </span>
                              <span className={cn(CONTENT_GRID, 'block min-w-0 border-b border-border/60 py-3 pr-1 lg:grid lg:items-baseline')}>
                                <span className="block min-w-0">
                                  <span className={cn('line-clamp-2 block text-body font-medium leading-snug', clash ? 'text-danger' : 'text-ink')}>{item.title}</span>
                                  {clash && <span className="mt-0.5 block text-xs font-medium text-danger">Mulai sebelum sesi sebelumnya selesai</span>}
                                  {(item.location || item.person_in_charge || dur > 0) && (
                                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-muted lg:hidden">
                                      {dur > 0 && <span className="font-semibold text-[color:var(--tone-ink)] tabular">{durationLabel(dur)}</span>}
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
                                </span>
                                <span className="hidden min-w-0 text-sm leading-snug text-ink-muted lg:line-clamp-2">
                                  {item.location ? (
                                    <>
                                      <span className="sr-only">Tempat: </span>
                                      {item.location}
                                    </>
                                  ) : (
                                    <span className="text-ink-subtle/60" aria-hidden>
                                      —
                                    </span>
                                  )}
                                </span>
                                <span className="hidden min-w-0 text-sm leading-snug text-ink-muted lg:line-clamp-2">
                                  {item.person_in_charge ? (
                                    <>
                                      <span className="sr-only">Penanggung jawab: </span>
                                      {item.person_in_charge}
                                    </>
                                  ) : (
                                    <span className="text-ink-subtle/60" aria-hidden>
                                      —
                                    </span>
                                  )}
                                </span>
                                <span className="hidden text-right text-sm font-medium text-[color:var(--tone-ink)] tabular lg:block">{dur > 0 ? durationLabel(dur) : ''}</span>
                              </span>
                            </button>
                          </m.li>
                        )
                      })}
                    </ol>
                  </div>
                )
              })}

              <div className={cn(ROW_GRID, 'grid')}>
                <span />
                <span />
                <div className="border-b border-border/60">
                  <AddRow label={lastEndTime ? `Tambah sesi mulai ${displayTime(lastEndTime)}` : 'Tambah sesi'} onClick={() => openSheet({ kind: 'add' })} />
                </div>
              </div>
            </div>
          </section>

          {pics.length > 0 && (
            <Section title="Penanggung jawab" description="Siapa memegang apa" className="xl:sticky xl:top-8">
              <ul className="-mt-1 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-1">
                {pics.slice(0, 12).map(([name, count]) => (
                  <li key={name} className="flex min-h-11 items-start gap-2.5 border-b border-border/60 py-3 text-sm leading-5">
                    <UserRound className="mt-0.5 size-4 shrink-0 text-gold-text" aria-hidden />
                    <span className="line-clamp-2 min-w-0 flex-1 text-ink">{name}</span>
                    <span className="shrink-0 text-xs leading-5 text-ink-muted tabular">{count} sesi</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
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
