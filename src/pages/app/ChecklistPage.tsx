import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Ellipsis, RotateCcw } from 'lucide-react'
import { useLocation, useSearchParams } from 'react-router'
import { useWedding } from '@/auth/WorkspaceProvider'
import { useChecklistData } from '@/hooks/usePlanningData'
import { useDocuments } from '@/hooks/useDocuments'
import { docProgress, toStatusMap } from '@/lib/kuaDocuments'
import { BerkasPage } from './BerkasPage'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Sheet } from '@/components/ui/Sheet'
import {
  ConfirmDialog,
  Disclosure,
  IconButton,
  InlineSuccess,
  ListCard,
  PageHeader,
  ScrollChips,
  SectionLabel,
  Segmented,
  Snackbar,
  StackBar,
  useConfirm,
  useSnackbar,
  type ChipOption,
} from '@/components/ui/PageKit'
import { AnimatePresence } from '@/components/motion'
import { cn } from '@/lib/cn'
import { daysBetween, parseDateOnly } from '@/lib/format'
import type { ChecklistEventKey, ChecklistItem } from '@/lib/checklistTypes'
import { buildInitialTasks, calculateOverallSummary } from '@/lib/checklistTemplates'
import { CUSTOM_CATEGORY, EVENT_LABEL, buildChecklistSections, eventOf, groupByCategory, nextAfterThisWeek, shortDate } from '@/lib/checklistView'
import { ChoicePill, DUE_PRESETS, TaskSheet, presetDue, type DuePresetKey } from './checklist/TaskSheet'
import { TaskRow } from './checklist/TaskRow'

type Filter = 'all' | Exclude<ChecklistEventKey, 'legalitas'>
type Segment = 'tugas' | 'berkas'
type View = 'prioritas' | 'kategori'

const FILTERS: Exclude<Filter, 'all'>[] = ['lamaran', 'pernikahan', 'adat', 'hari_h_pasca']
const FILTER_OPTIONS: ChipOption<Filter>[] = [{ value: 'all', label: 'Semua' }, ...FILTERS.map((f) => ({ value: f, label: EVENT_LABEL[f] }))]
/** Preset di kolom tambah cepat (bagian dari DUE_PRESETS di lembar tugas). */
const QUICK_PRESETS = DUE_PRESETS.filter((p) => p.key === 'none' || p.key === 'week' || p.key === 'month')

const VIEW_KEY = 'serasi:checklist-view'
const SHOW_DONE_KEY = 'serasi:checklist-show-done'
const OPEN_KEYS = { later: 'serasi:checklist-open-nanti', noDate: 'serasi:checklist-open-tanpa-target', done: 'serasi:checklist-open-beres' } as const
const PERSON_HASH = /^#(cpp|cpw|joint)$/
/** Lama baris tercoret sebelum pindah ke "Sudah beres". */
const LEAVE_MS = 600
const HIGHLIGHT_MS = 1200

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* preferensi tampilan saja */
  }
}

export function ChecklistPage() {
  const wedding = useWedding()
  const { state, reload, toggleTask, createTask, updateTask, deleteTask, resetToTemplates } = useChecklistData(wedding.id, wedding.wedding_date)
  const documents = useDocuments(wedding.id)
  const location = useLocation()

  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const segment: Segment = tabParam === 'legalitas' ? 'berkas' : 'tugas'
  const filter: Filter = FILTERS.includes(tabParam as Exclude<Filter, 'all'>) ? (tabParam as Filter) : 'all'
  const lastFilter = useRef<Filter>(filter)
  if (segment === 'tugas') lastFilter.current = filter

  const docStats = useMemo(() => {
    if (documents.state.status !== 'ready') return null
    const map = toStatusMap(documents.state.data)
    const progress = (['cpp', 'cpw', 'joint'] as const).map((c) => docProgress(c, map))
    return { done: progress.reduce((a, p) => a + p.done, 0), total: progress.reduce((a, p) => a + p.total, 0) }
  }, [documents.state])

  const [view, setView] = useState<View>(() => (readStorage(VIEW_KEY) === 'kategori' ? 'kategori' : 'prioritas'))
  const [showDone, setShowDone] = useState(() => readStorage(SHOW_DONE_KEY) !== '0')
  const [openSec, setOpenSec] = useState(() => ({
    later: readStorage(OPEN_KEYS.later) === '1',
    noDate: readStorage(OPEN_KEYS.noDate) === '1',
    done: readStorage(OPEN_KEYS.done) === '1',
  }))
  const [showAllNow, setShowAllNow] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const confirmDelete = useConfirm<ChecklistItem>()
  const [editing, setEditing] = useState<ChecklistItem | null>(null)

  const [newTitle, setNewTitle] = useState('')
  const [preset, setPreset] = useState<DuePresetKey>('none')
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const [addedMsg, setAddedMsg] = useState<string | null>(null)
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const addRef = useRef<HTMLInputElement>(null)

  // Baris yang baru dicentang tetap tampil tercoret sebentar sebelum pindah ke "Sudah beres".
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(() => new Set())
  const timers = useRef(new Map<string, number>())
  const snack = useSnackbar()
  // toggleTask terbaru (bergantung pada state) agar "Urungkan" tidak memakai data lama.
  const toggleRef = useRef(toggleTask)
  toggleRef.current = toggleTask

  useEffect(() => {
    const map = timers.current
    return () => map.forEach((t) => window.clearTimeout(t))
  }, [])

  // /app/checklist#tambah memfokuskan kolom tambah cepat.
  useEffect(() => {
    if (state.status !== 'ready' || segment !== 'tugas' || location.hash !== '#tambah') return
    const input = addRef.current
    if (!input) return
    input.focus({ preventScroll: true })
    input.scrollIntoView({ block: 'center' })
  }, [state.status, segment, location.hash, location.key])

  // Hash orang (#cpp/#cpw/#joint) milik Berkas; dibersihkan saat kembali ke Tugas.
  useEffect(() => {
    if (segment !== 'tugas' || !PERSON_HASH.test(window.location.hash)) return
    const { pathname, search } = window.location
    window.history.replaceState(window.history.state, '', `${pathname}${search}`)
  }, [segment, location.key])

  if (state.status === 'loading') {
    return (
      <div className="space-y-5" aria-busy>
        <div className="space-y-3">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-1.5 w-full rounded-full" />
        </div>
        <Skeleton className="h-11 rounded-xl" />
        <Skeleton className="h-8 w-72 rounded-full" />
        <Skeleton className="h-14 rounded-card" />
        <Skeleton className="h-72 rounded-card" />
      </div>
    )
  }

  if (state.status === 'error') {
    return <ErrorState message="Gagal memuat checklist." onRetry={() => void reload()} />
  }

  const today = new Date()
  const tasks = state.data.filter((t) => !t.is_archived)
  const overall = calculateOverallSummary(tasks.filter((t) => eventOf(t) !== 'legalitas'))
  // Tampilan: tugas yang sedang "pergi" masih dihitung belum beres agar tetap di tempatnya.
  const display = tasks.map((t) => (leaving.has(t.id) && t.status === 'done' ? { ...t, status: 'todo' as const } : t))
  const scoped = display.filter((t) => eventOf(t) !== 'legalitas' && (filter === 'all' || eventOf(t) === filter))
  const sections = buildChecklistSections(scoped, today)
  const openCount = sections.now.length + sections.nowOverflow.length + sections.month.length + sections.noDate.length + sections.later.reduce((a, g) => a + g.tasks.length, 0)
  const laterCount = sections.later.reduce((a, g) => a + g.tasks.length, 0)
  const legalTasks = display
    .filter((t) => eventOf(t) === 'legalitas')
    .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || a.sort_order - b.sort_order)
  const showEvent = filter === 'all'

  function setSection(key: keyof typeof OPEN_KEYS, open: boolean) {
    setOpenSec((s) => ({ ...s, [key]: open }))
  }

  function changeSegment(next: Segment) {
    const params: Record<string, string> = next === 'berkas' ? { tab: 'legalitas' } : lastFilter.current === 'all' ? {} : { tab: lastFilter.current }
    setSearchParams(params, { replace: true, preventScrollReset: true })
  }

  function changeFilter(next: Filter) {
    lastFilter.current = next
    setShowAllNow(false)
    setSearchParams(next === 'all' ? {} : { tab: next }, { replace: true, preventScrollReset: true })
  }

  function changeView(next: View) {
    setView(next)
    writeStorage(VIEW_KEY, next)
  }

  function changeShowDone(next: boolean) {
    setShowDone(next)
    writeStorage(SHOW_DONE_KEY, next ? '1' : '0')
  }

  function stopLeaving(id: string) {
    const t = timers.current.get(id)
    if (t) window.clearTimeout(t)
    timers.current.delete(id)
    setLeaving((s) => {
      if (!s.has(id)) return s
      const next = new Set(s)
      next.delete(id)
      return next
    })
  }

  function handleToggle(id: string) {
    const real = tasks.find((t) => t.id === id)
    if (!real) return
    void toggleRef.current(id)
    if (real.status === 'done') {
      // Membatalkan beres (termasuk mengetuk lagi baris yang baru dicentang).
      stopLeaving(id)
      return
    }
    setLeaving((s) => new Set(s).add(id))
    const prev = timers.current.get(id)
    if (prev) window.clearTimeout(prev)
    timers.current.set(id, window.setTimeout(() => stopLeaving(id), LEAVE_MS))
    snack.show('Ditandai beres', {
      label: 'Urungkan',
      onAction: () => {
        stopLeaving(id)
        void toggleRef.current(id)
      },
    })
  }

  /** Nama bagian tempat tugas baru muncul, dan buka bagian itu bila tertutup. */
  function revealNewTask(created: ChecklistItem): string {
    if (view === 'kategori') return CUSTOM_CATEGORY
    if (!created.due_date) {
      setSection('noDate', true)
      return 'Tanpa target'
    }
    const days = daysBetween(today, parseDateOnly(created.due_date))
    if (days <= 7) {
      const after = buildChecklistSections([...scoped, created], today)
      if (after.nowOverflow.some((t) => t.id === created.id)) setShowAllNow(true)
      return 'Kerjakan dulu'
    }
    if (days <= 30) return 'Bulan ini'
    setSection('later', true)
    return 'Nanti'
  }

  async function quickAdd(e: React.FormEvent) {
    e.preventDefault()
    const title = newTitle.trim()
    if (!title) {
      addRef.current?.focus()
      return
    }
    setAdding(true)
    setAddError(null)
    try {
      const event: ChecklistEventKey = filter === 'all' ? 'pernikahan' : filter
      const created = await createTask({ title, event, category: CUSTOM_CATEGORY, due_date: presetDue(preset) })
      setNewTitle('')
      setPreset('none')
      setHighlightId(created.id)
      window.setTimeout(() => setHighlightId((h) => (h === created.id ? null : h)), HIGHLIGHT_MS)
      setAddedMsg(`Ditambahkan ke ${revealNewTask(created)}.`)
      addRef.current?.focus()
    } catch {
      setAddError('Tugas gagal ditambahkan. Periksa koneksi lalu coba lagi.')
    } finally {
      setAdding(false)
    }
  }

  const row = (t: ChecklistItem) => (
    <TaskRow
      key={t.id}
      task={t}
      showEvent={showEvent}
      highlight={highlightId === t.id}
      leaving={leaving.has(t.id)}
      onToggle={() => handleToggle(t.id)}
      onOpen={() => setEditing(tasks.find((x) => x.id === t.id) ?? t)}
    />
  )

  const typing = newTitle.trim().length > 0
  const next = nextAfterThisWeek(sections)
  const nowRows = showAllNow ? [...sections.now, ...sections.nowOverflow] : sections.now

  const doneDisclosure =
    showDone && sections.done.length > 0 ? (
      <Disclosure
        summary="Sudah beres"
        meta={`${sections.done.length} tugas`}
        storageKey={OPEN_KEYS.done}
        open={openSec.done}
        onOpenChange={(v) => setSection('done', v)}
      >
        <div className="divide-y divide-border border-t border-border">
          <AnimatePresence initial={false}>{sections.done.map(row)}</AnimatePresence>
        </div>
      </Disclosure>
    ) : null

  return (
    <div className="space-y-5 lg:space-y-6">
      <div className="space-y-3">
        <PageHeader
          title="Checklist"
          meta={`${overall.doneCount} dari ${overall.totalCount} tugas beres`}
          actions={
            <IconButton label="Pilihan lain" aria-haspopup="dialog" onClick={() => setMenuOpen(true)}>
              <Ellipsis className="size-5" aria-hidden />
            </IconButton>
          }
        />
        <StackBar segments={[{ value: overall.doneCount, tone: 'primary', label: 'Beres' }]} total={overall.totalCount} label="Progres checklist" />
      </div>

      <Segmented
        label="Bagian checklist"
        options={[
          { value: 'tugas', label: 'Tugas' },
          { value: 'berkas', label: docStats ? `Berkas KUA ${docStats.done}/${docStats.total}` : 'Berkas KUA' },
        ]}
        value={segment}
        onChange={changeSegment}
        asTabs={{ idPrefix: 'checklist-seg', panelId: 'checklist-panel' }}
      />

      <div id="checklist-panel" role="tabpanel" aria-labelledby={`checklist-seg-${segment}`} className="space-y-5">
        {segment === 'berkas' ? (
          <BerkasPage
            showHeader={false}
            documents={documents}
            extraTasks={legalTasks}
            leavingIds={leaving}
            onToggleTask={(t) => handleToggle(t.id)}
            onOpenTask={(t) => setEditing(tasks.find((x) => x.id === t.id) ?? t)}
          />
        ) : (
          <>
            <div className="space-y-2">
              <ScrollChips label="Saring per acara" options={FILTER_OPTIONS} value={filter} onChange={changeFilter} />

              <form onSubmit={quickAdd} noValidate>
                <Card className="overflow-hidden transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15">
                  <div className="flex items-center gap-1 pl-1.5 pr-2">
                    <span className="flex size-11 shrink-0 items-center justify-center" aria-hidden>
                      <span className="size-5 rounded-full border-[1.5px] border-dashed border-border-strong" />
                    </span>
                    <label htmlFor="quick-task" className="sr-only">
                      Tambah tugas{filter === 'all' ? '' : ` di ${EVENT_LABEL[filter]}`}
                    </label>
                    <input
                      id="quick-task"
                      ref={addRef}
                      value={newTitle}
                      onChange={(e) => {
                        setNewTitle(e.target.value)
                        if (addError) setAddError(null)
                      }}
                      placeholder="Tambah tugas…"
                      maxLength={160}
                      autoComplete="off"
                      enterKeyHint="done"
                      className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-subtle focus:outline-none"
                    />
                    {typing && (
                      <Button type="submit" variant="link" loading={adding} className="shrink-0 px-2">
                        Tambah
                      </Button>
                    )}
                  </div>
                  {typing && (
                    <div role="radiogroup" aria-label="Target selesai" className="flex flex-wrap gap-x-1.5 border-t border-border px-3">
                      {QUICK_PRESETS.map((p) => (
                        <ChoicePill key={p.key} role="radio" aria-checked={preset === p.key} active={preset === p.key} onClick={() => setPreset(p.key)}>
                          {p.label}
                        </ChoicePill>
                      ))}
                    </div>
                  )}
                </Card>
              </form>
              {addError && (
                <p role="alert" className="text-meta text-danger">
                  {addError}
                </p>
              )}
              {addedMsg && !addError && <InlineSuccess message={addedMsg} onDone={() => setAddedMsg(null)} />}
            </div>

            {openCount === 0 ? (
              <EmptyState
                title={scoped.length > 0 ? 'Semua beres di sini.' : 'Belum ada tugas di sini'}
                description={scoped.length > 0 ? (showDone ? 'Yang sudah beres ada di bawah.' : 'Tidak ada tugas yang tersisa.') : 'Ketik tugas di kolom atas lalu tekan Enter.'}
              />
            ) : view === 'kategori' ? (
              groupByCategory(scoped.filter((t) => t.status !== 'done')).map(([name, items]) => (
                <section key={name} aria-label={name}>
                  <SectionLabel>
                    {name}
                    <Count n={items.length} />
                  </SectionLabel>
                  <ListCard>
                    <AnimatePresence initial={false}>{items.map(row)}</AnimatePresence>
                  </ListCard>
                </section>
              ))
            ) : (
              <>
                <section aria-labelledby="sec-now">
                  <SectionLabel id="sec-now">
                    Kerjakan dulu
                    {sections.now.length > 0 && <Count n={sections.now.length + sections.nowOverflow.length} />}
                  </SectionLabel>
                  {sections.now.length === 0 ? (
                    <Card className="p-4 text-body text-ink-muted">
                      Minggu ini aman.
                      {next?.due_date && (
                        <>
                          {' '}
                          Berikutnya: <span className="text-ink">{next.title}</span> ({shortDate(next.due_date, today)}).
                        </>
                      )}
                    </Card>
                  ) : (
                    <ListCard>
                      <AnimatePresence initial={false}>{nowRows.map(row)}</AnimatePresence>
                      {sections.nowOverflow.length > 0 && (
                        <button
                          type="button"
                          aria-expanded={showAllNow}
                          onClick={() => setShowAllNow((v) => !v)}
                          className="flex min-h-12 w-full cursor-pointer items-center px-4 text-left text-sm font-semibold text-primary transition-colors hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                        >
                          {showAllNow ? 'Tampilkan lebih sedikit' : `Lihat ${sections.nowOverflow.length} lainnya`}
                        </button>
                      )}
                    </ListCard>
                  )}
                </section>

                {sections.month.length > 0 && (
                  <section aria-labelledby="sec-month">
                    <SectionLabel id="sec-month">
                      Bulan ini
                      <Count n={sections.month.length} />
                    </SectionLabel>
                    <ListCard>
                      <AnimatePresence initial={false}>{sections.month.map(row)}</AnimatePresence>
                    </ListCard>
                  </section>
                )}
              </>
            )}

            {(view === 'prioritas' && openCount > 0 && (laterCount > 0 || sections.noDate.length > 0)) || doneDisclosure ? (
              <ListCard>
                {view === 'prioritas' && openCount > 0 && laterCount > 0 && (
                  <Disclosure
                    summary="Nanti"
                    meta={`${laterCount} tugas`}
                    storageKey={OPEN_KEYS.later}
                    open={openSec.later}
                    onOpenChange={(v) => setSection('later', v)}
                  >
                    {sections.later.map((g) => (
                      <div key={g.monthKey} className="border-t border-border">
                        <p className="px-4 pb-1 pt-3 text-xs font-semibold text-ink-muted">{g.label}</p>
                        <div className="divide-y divide-border">
                          <AnimatePresence initial={false}>{g.tasks.map(row)}</AnimatePresence>
                        </div>
                      </div>
                    ))}
                  </Disclosure>
                )}
                {view === 'prioritas' && openCount > 0 && sections.noDate.length > 0 && (
                  <Disclosure
                    summary="Tanpa target"
                    meta={`${sections.noDate.length} tugas`}
                    storageKey={OPEN_KEYS.noDate}
                    open={openSec.noDate}
                    onOpenChange={(v) => setSection('noDate', v)}
                  >
                    <div className="divide-y divide-border border-t border-border">
                      <AnimatePresence initial={false}>{sections.noDate.map(row)}</AnimatePresence>
                    </div>
                  </Disclosure>
                )}
                {doneDisclosure}
              </ListCard>
            ) : null}
          </>
        )}
      </div>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Pilihan lain">
        <div className="-mx-2">
          <SwitchRow label="Kelompokkan per kategori" checked={view === 'kategori'} onChange={(on) => changeView(on ? 'kategori' : 'prioritas')} />
          <SwitchRow label="Tampilkan yang sudah beres" checked={showDone} onChange={changeShowDone} />
        </div>
        <div className="-mx-2 border-t border-border pt-2">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false)
              setConfirmReset(true)
            }}
            className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-2 text-left text-body font-medium text-danger transition-colors hover:bg-danger-soft"
          >
            <RotateCcw className="size-5 shrink-0" aria-hidden />
            Mulai ulang checklist
          </button>
        </div>
      </Sheet>

      {editing && (
        <TaskSheet
          key={editing.id}
          task={editing}
          onClose={() => setEditing(null)}
          onSave={(draft) => updateTask(editing.id, draft)}
          onToggleDone={() => {
            const id = editing.id
            setEditing(null)
            handleToggle(id)
          }}
          onDelete={() => {
            confirmDelete.ask(editing)
            setEditing(null)
          }}
        />
      )}

      <Snackbar {...snack.props} />

      <ConfirmDialog
        open={confirmDelete.target != null}
        title="Hapus tugas ini?"
        message={
          <>
            <strong className="text-ink">{confirmDelete.target?.title}</strong> akan dihapus dari checklist.
          </>
        }
        onConfirm={() => (confirmDelete.target ? deleteTask(confirmDelete.target.id) : undefined)}
        onClose={confirmDelete.close}
      />
      <ConfirmDialog
        open={confirmReset}
        title="Mulai ulang checklist?"
        message="Semua tugas, centang, dan perubahan akan diganti dengan daftar awal (belum ada yang dicentang). Ini tidak bisa dibatalkan."
        confirmLabel="Ya, mulai ulang"
        onConfirm={() => resetToTemplates(buildInitialTasks(wedding.id, wedding.wedding_date, { fresh: true }))}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  )
}

function Count({ n }: { n: number }) {
  return <span className="ml-1.5 font-normal text-ink-muted tabular">{n}</span>
}

function SwitchRow({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-2 text-left text-body font-medium text-ink transition-colors hover:bg-surface-muted"
    >
      <span className="flex-1">{label}</span>
      <span aria-hidden className={cn('relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors', checked ? 'bg-primary' : 'bg-border-strong')}>
        <span className={cn('size-5 rounded-full bg-white shadow-sm transition-transform duration-200', checked ? 'translate-x-[1.125rem]' : 'translate-x-0.5')} />
      </span>
    </button>
  )
}
