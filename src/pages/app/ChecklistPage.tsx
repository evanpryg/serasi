import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CalendarDays, CalendarRange, CheckCheck, CircleDashed, Ellipsis, Plus, RotateCcw } from 'lucide-react'
import { useLocation, useSearchParams } from 'react-router'
import { useWedding } from '@/auth/WorkspaceProvider'
import { useChecklistData } from '@/hooks/usePlanningData'
import { useDocuments } from '@/hooks/useDocuments'
import { BerkasPage } from './BerkasPage'
import { Button } from '@/components/ui/Button'
import { ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Sheet } from '@/components/ui/Sheet'
import { ConfirmDialog, HelpButton, InlineSuccess, ScrollChips, Snackbar, useConfirm, useSnackbar, type ChipOption } from '@/components/ui/PageKit'
import { PageHero, Section, StarterTemplate, StatPill, type Tone } from '@/components/ui/Dream'
import { Sera } from '@/components/brand/Sera'
import { AnimatePresence, EASE_OUT, m } from '@/components/motion'
import { cn } from '@/lib/cn'
import { daysBetween, parseDateOnly } from '@/lib/format'
import type { ChecklistEventKey, ChecklistItem } from '@/lib/checklistTypes'
import { buildInitialTasks, calculateOverallSummary } from '@/lib/checklistTemplates'
import { CUSTOM_CATEGORY, EVENT_LABEL, buildChecklistSections, eventOf, groupByCategory, nextAfterThisWeek, shortDate } from '@/lib/checklistView'
import { ChoicePill, DUE_PRESETS, TaskSheet, presetDue, type DuePresetKey } from './checklist/TaskSheet'
import { TaskRow } from './checklist/TaskRow'
import { UrgentCard } from './checklist/UrgentCard'
import { BoardColumn, type BoardGroup } from './checklist/BoardColumn'
import { ProgressRing } from './checklist/ProgressRing'
import { starterTasks, toCreateInput } from './checklist/template'
import { toneAt } from './checklist/tones'

type Filter = 'all' | Exclude<ChecklistEventKey, 'legalitas'>
type Segment = 'tugas' | 'berkas'
type View = 'prioritas' | 'kategori'

const FILTERS: Exclude<Filter, 'all'>[] = ['lamaran', 'pernikahan', 'adat', 'hari_h_pasca']
const FILTER_OPTIONS: ChipOption<Filter>[] = [{ value: 'all', label: 'Semua' }, ...FILTERS.map((f) => ({ value: f, label: EVENT_LABEL[f] }))]
/** Preset di kolom tambah cepat (bagian dari DUE_PRESETS di lembar tugas). */
const QUICK_PRESETS = DUE_PRESETS.filter((p) => p.key === 'none' || p.key === 'week' || p.key === 'month')

const VIEW_KEY = 'serasi:checklist-view'
const SHOW_DONE_KEY = 'serasi:checklist-show-done'
/** Kolom papan yang diingat terbuka penuh ("Lihat semua") per browser. */
const OPEN_KEYS: Record<string, string> = { later: 'serasi:checklist-open-nanti', noDate: 'serasi:checklist-open-tanpa-target', done: 'serasi:checklist-open-beres' }
const PERSON_HASH = /^#(cpp|cpw|joint)$/
/** Lama baris tercoret sebelum pindah ke "Sudah beres". */
const LEAVE_MS = 600
const HIGHLIGHT_MS = 1200
/** Statistik kecil di hero: angka didorong ke bawah agar sebaris walau labelnya terlipat dua. */
const STAT_ALIGN = 'flex flex-col [&>p:last-child]:mt-auto [&>p:last-child]:pt-1'

const HELP = [
  'Ketik tugas di kolom tambah lalu tekan Enter. Pilih target kalau perlu.',
  'Ketuk lingkaran untuk menandai beres, ketuk judul untuk mengubah detail.',
  'Pakai chip acara untuk menyaring. Papan bisa dikelompokkan per waktu atau per kategori.',
]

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

type Column = { id: string; title: string; icon: ReactNode; tone: Tone; groups: BoardGroup[] }

export function ChecklistPage() {
  const wedding = useWedding()
  const { state, reload, toggleTask, createTask, updateTask, deleteTask, resetToTemplates } = useChecklistData(wedding.id, wedding.wedding_date)
  const documents = useDocuments(wedding.id)
  const location = useLocation()

  // Tugas / Berkas KUA dipilih lewat URL (?tab=legalitas) — tautan sub-menu di atas halaman.
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const segment: Segment = tabParam === 'legalitas' ? 'berkas' : 'tugas'
  const filter: Filter = FILTERS.includes(tabParam as Exclude<Filter, 'all'>) ? (tabParam as Filter) : 'all'

  const [view, setView] = useState<View>(() => (readStorage(VIEW_KEY) === 'kategori' ? 'kategori' : 'prioritas'))
  const [showDone, setShowDone] = useState(() => readStorage(SHOW_DONE_KEY) !== '0')
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(Object.entries(OPEN_KEYS).map(([id, key]) => [id, readStorage(key) === '1'])),
  )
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
  const [applying, setApplying] = useState(false)
  const [templateError, setTemplateError] = useState<string | null>(null)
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
      <div className="space-y-6" aria-busy>
        <Skeleton className="h-48 rounded-card lg:h-64" />
        <div className="flex flex-col gap-3 lg:flex-row">
          <Skeleton className="h-11 flex-1 rounded-full" />
          <Skeleton className="h-12 rounded-xl lg:w-[26rem]" />
        </div>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
            <Skeleton className="h-80 rounded-xl" />
            <Skeleton className="hidden h-80 rounded-xl lg:block" />
            <Skeleton className="hidden h-80 rounded-xl xl:block" />
          </div>
          <Skeleton className="h-72 rounded-xl lg:col-start-2 lg:row-start-1" />
        </div>
      </div>
    )
  }

  if (state.status === 'error') {
    return <ErrorState message="Gagal memuat checklist." onRetry={() => void reload()} />
  }

  const today = new Date()
  const tasks = state.data.filter((t) => !t.is_archived)
  const nonLegal = tasks.filter((t) => eventOf(t) !== 'legalitas')
  const overall = calculateOverallSummary(nonLegal)
  // Angka banner: semua acara, langsung dari data (tanpa jeda "tercoret").
  const all = buildChecklistSections(nonLegal, today, { limitNow: Number.POSITIVE_INFINITY })
  const lateCount = all.now.filter((t) => t.due_date && daysBetween(today, parseDateOnly(t.due_date)) < 0).length
  const weekCount = all.now.length - lateCount
  const pct = overall.totalCount > 0 ? Math.round((overall.doneCount / overall.totalCount) * 100) : 0

  // Tampilan: tugas yang sedang "pergi" masih dihitung belum beres agar tetap di tempatnya.
  const display = tasks.map((t) => (leaving.has(t.id) && t.status === 'done' ? { ...t, status: 'todo' as const } : t))
  const scoped = display.filter((t) => eventOf(t) !== 'legalitas' && (filter === 'all' || eventOf(t) === filter))
  const sections = buildChecklistSections(scoped, today)
  const laterCount = sections.later.reduce((a, g) => a + g.tasks.length, 0)
  const openCount = sections.now.length + sections.nowOverflow.length + sections.month.length + sections.noDate.length + laterCount
  const legalTasks = display
    .filter((t) => eventOf(t) === 'legalitas')
    .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || a.sort_order - b.sort_order)
  const showEvent = filter === 'all'

  function setColumnExpanded(id: string, open: boolean) {
    setExpanded((s) => ({ ...s, [id]: open }))
    const key = OPEN_KEYS[id]
    if (key) writeStorage(key, open ? '1' : '0')
  }

  function changeFilter(next: Filter) {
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

  function focusAdd() {
    const input = addRef.current
    if (!input) return
    input.focus({ preventScroll: true })
    input.scrollIntoView({ block: 'center', behavior: 'smooth' })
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

  /** Nama bagian tempat tugas baru muncul, dan buka kolom itu bila terpotong. */
  function revealNewTask(created: ChecklistItem): string {
    if (view === 'kategori') {
      setColumnExpanded(`cat-${CUSTOM_CATEGORY}`, true)
      return CUSTOM_CATEGORY
    }
    if (!created.due_date) {
      setColumnExpanded('noDate', true)
      return 'Tanpa target'
    }
    const days = daysBetween(today, parseDateOnly(created.due_date))
    if (days <= 7) {
      const after = buildChecklistSections([...scoped, created], today)
      if (after.nowOverflow.some((t) => t.id === created.id)) setShowAllNow(true)
      return 'Kerjakan dulu'
    }
    if (days <= 30) {
      setColumnExpanded('month', true)
      return 'Bulan ini'
    }
    setColumnExpanded('later', true)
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

  /**
   * Template awal: belum ada tugas sama sekali → daftar bawaan lengkap (sekali simpan);
   * masih ada tugas lain (mis. tugas Berkas KUA atau yang diarsipkan) → tugas bawaan ditambahkan
   * satu per satu agar tidak ada yang terhapus; satu acara kosong → tugas bawaan acara itu.
   */
  async function applyTemplate() {
    if (state.status !== 'ready') return
    setApplying(true)
    setTemplateError(null)
    try {
      if (state.data.length === 0) {
        await resetToTemplates(buildInitialTasks(wedding.id, wedding.wedding_date, { fresh: true }))
      } else {
        const list = nonLegal.length === 0 ? starterTasks(wedding.id, wedding.wedding_date) : filter !== 'all' ? starterTasks(wedding.id, wedding.wedding_date, filter) : []
        for (const t of list) {
          await createTask(toCreateInput(t))
        }
      }
    } catch {
      setTemplateError('Template gagal dipasang. Periksa koneksi lalu coba lagi.')
      void reload()
    } finally {
      setApplying(false)
    }
  }

  const openTask = (t: ChecklistItem) => setEditing(tasks.find((x) => x.id === t.id) ?? t)

  const row = (t: ChecklistItem) => (
    <TaskRow
      key={t.id}
      task={t}
      showEvent={showEvent}
      highlight={highlightId === t.id}
      leaving={leaving.has(t.id)}
      onToggle={() => handleToggle(t.id)}
      onOpen={() => openTask(t)}
    />
  )

  const typing = newTitle.trim().length > 0
  const next = nextAfterThisWeek(sections)
  const nowRows = showAllNow ? [...sections.now, ...sections.nowOverflow] : sections.now

  // ---------------------------------------------------------------- papan
  const doneColumn: Column[] =
    showDone && sections.done.length > 0
      ? [{ id: 'done', title: 'Sudah beres', icon: <CheckCheck aria-hidden />, tone: 'lilac', groups: [{ key: 'done', tasks: sections.done }] }]
      : []
  const columns: Column[] =
    view === 'kategori'
      ? [
          ...groupByCategory(scoped.filter((t) => t.status !== 'done')).map(([name, items], i) => ({
            id: `cat-${name}`,
            title: name,
            icon: undefined,
            tone: toneAt(i + 1),
            groups: [{ key: name, tasks: items }],
          })),
          ...doneColumn,
        ]
      : [
          ...(sections.month.length > 0
            ? [{ id: 'month', title: 'Bulan ini', icon: <CalendarDays aria-hidden />, tone: 'mint' as Tone, groups: [{ key: 'month', tasks: sections.month }] }]
            : []),
          ...(laterCount > 0
            ? [{ id: 'later', title: 'Nanti', icon: <CalendarRange aria-hidden />, tone: 'sky' as Tone, groups: sections.later.map((g) => ({ key: g.monthKey, label: g.label, tasks: g.tasks })) }]
            : []),
          ...(sections.noDate.length > 0
            ? [{ id: 'noDate', title: 'Tanpa target', icon: <CircleDashed aria-hidden />, tone: 'butter' as Tone, groups: [{ key: 'noDate', tasks: sections.noDate }] }]
            : []),
          ...doneColumn,
        ]
  // Rel kanan "Kerjakan dulu" hanya di tampilan per waktu; papan mengisi sisa lebar.
  const hasRail = view === 'prioritas' && openCount > 0
  const nowTotal = sections.now.length + sections.nowOverflow.length
  const n = columns.length
  const gridCols = hasRail
    ? n >= 4
      ? 'lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'
      : n === 3
        ? 'lg:grid-cols-2 xl:grid-cols-3'
        : n === 2
          ? 'lg:grid-cols-2'
          : 'lg:grid-cols-1'
    : view === 'kategori' || n >= 4
      ? 'lg:grid-cols-3 xl:grid-cols-4'
      : n === 3
        ? 'lg:grid-cols-3'
        : 'lg:grid-cols-2'

  const needsTemplate = nonLegal.length === 0 || scoped.length === 0
  const templateTasks = !needsTemplate
    ? []
    : nonLegal.length === 0
      ? starterTasks(wedding.id, wedding.wedding_date)
      : filter !== 'all'
        ? starterTasks(wedding.id, wedding.wedding_date, filter)
        : []
  const step = Math.max(1, Math.ceil(templateTasks.length / 9))

  return (
    <div className="space-y-5 lg:space-y-7">
      {segment === 'berkas' ? (
        <BerkasPage
          documents={documents}
          extraTasks={legalTasks}
          leavingIds={leaving}
          onToggleTask={(t) => handleToggle(t.id)}
          onOpenTask={openTask}
        />
      ) : (
        <>
          <PageHero
            tone="mint"
            title="Checklist"
            accent="nikah"
            slot="checklist-hero"
            mood="happy"
            description="Dari lamaran sampai hari H, dicentang berdua."
            actions={
              <>
                <Button onClick={focusAdd} icon={<Plus className="size-4" aria-hidden />}>
                  Tambah tugas
                </Button>
                <HelpButton steps={HELP} />
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Pilihan lain"
                  aria-haspopup="dialog"
                  title="Pilihan lain"
                  className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-subtle shadow-[inset_0_0_0_1px_var(--color-border-strong)] transition-[color,background-color] duration-300 hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:size-10"
                >
                  <Ellipsis className="size-5" aria-hidden />
                </button>
              </>
            }
          >
            <div className="flex items-center gap-4 lg:gap-5">
              <ProgressRing
                value={overall.doneCount}
                total={overall.totalCount}
                size={76}
                stroke={3}
                label={`Progres checklist ${pct} persen`}
              >
                <span className="font-display text-xl leading-none text-ink tabular lg:text-2xl">
                  {pct}
                  <span className="text-sm text-ink-muted">%</span>
                </span>
              </ProgressRing>
              <div className="min-w-0">
                <p className="eyebrow">Sudah beres</p>
                <p className="mt-1 font-display text-[2.25rem] leading-none tracking-tight text-ink tabular lg:text-[2.75rem]">
                  {overall.doneCount}
                  <span className="ml-1.5 font-sans text-base tracking-normal text-ink-muted lg:text-lg">dari {overall.totalCount} tugas</span>
                </p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 lg:mt-6 lg:gap-5">
              <StatPill size="sm" className={STAT_ALIGN} label="Minggu ini" value={weekCount} />
              <StatPill size="sm" className={STAT_ALIGN} label="Terlambat" value={<span className={lateCount > 0 ? 'text-danger' : undefined}>{lateCount}</span>} />
              <StatPill size="sm" className={STAT_ALIGN} label="Tanpa target" value={all.noDate.length} />
            </div>
          </PageHero>

          {/* Saring + tambah cepat */}
          <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:gap-6">
            <ScrollChips label="Saring per acara" options={FILTER_OPTIONS} value={filter} onChange={changeFilter} className="lg:min-w-0 lg:flex-1 lg:pt-0.5" />
            <div className="lg:w-[26rem] lg:shrink-0 xl:w-[30rem]">
              <form onSubmit={quickAdd} noValidate>
                <div className="overflow-hidden rounded-xl border border-border/80 bg-surface/60 transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10">
                  <div className="flex items-center gap-1.5 pl-3.5 pr-1.5">
                    <Plus className="size-4 shrink-0 text-ink-subtle" aria-hidden />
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
                      placeholder={filter === 'all' ? 'Tambah tugas, mis. booking MUA' : `Tambah tugas ${EVENT_LABEL[filter]}…`}
                      maxLength={160}
                      autoComplete="off"
                      enterKeyHint="done"
                      className="h-12 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-subtle focus:outline-none lg:text-sm"
                    />
                    <AnimatePresence initial={false}>
                      {typing && (
                        <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: EASE_OUT }}>
                          <Button type="submit" loading={adding} className="shrink-0 px-4">
                            Tambah
                          </Button>
                        </m.div>
                      )}
                    </AnimatePresence>
                  </div>
                  <AnimatePresence initial={false}>
                    {typing && (
                      <m.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: EASE_OUT }}
                        className="overflow-hidden"
                      >
                        <div role="radiogroup" aria-label="Target selesai" className="flex flex-wrap items-center gap-x-1.5 border-t border-border/70 px-3">
                          <span className="eyebrow mr-1">Target</span>
                          {QUICK_PRESETS.map((p) => (
                            <ChoicePill key={p.key} role="radio" aria-checked={preset === p.key} active={preset === p.key} onClick={() => setPreset(p.key)}>
                              {p.label}
                            </ChoicePill>
                          ))}
                        </div>
                      </m.div>
                    )}
                  </AnimatePresence>
                </div>
              </form>
              {addError && (
                <p role="alert" className="mt-1.5 px-1 text-meta text-danger">
                  {addError}
                </p>
              )}
              {addedMsg && !addError && <InlineSuccess message={addedMsg} onDone={() => setAddedMsg(null)} className="mt-1.5 px-1" />}
            </div>
          </div>

          {/* Di luar cabang template: begitu tugas pertama masuk, template hilang tapi galat tetap terlihat. */}
          {templateError && (
            <p role="alert" className="px-2 text-meta text-danger">
              {templateError}
            </p>
          )}
          {applying && !needsTemplate && (
            <p role="status" className="px-2 text-meta text-ink-muted">
              Menyiapkan template…
            </p>
          )}

          {needsTemplate && templateTasks.length > 0 ? (
            <div className="space-y-2">
              <StarterTemplate
                tone="mint"
                mood="love"
                title={nonLegal.length === 0 ? 'Checklist lengkap dari lamaran sampai hari H' : `Tugas ${EVENT_LABEL[filter === 'all' ? 'pernikahan' : filter]} yang biasa disiapkan`}
                description={`${templateTasks.length} tugas siap pakai${wedding.wedding_date ? ', target tanggal sudah menyesuaikan hari akad.' : '. Target tanggal terisi setelah tanggal akad diisi.'}`}
                items={templateTasks
                  .filter((_, i) => i % step === 0)
                  .slice(0, 9)
                  .map((t) => ({
                    title: t.title,
                    meta: [EVENT_LABEL[eventOf(t)], t.due_date ? shortDate(t.due_date, today) : null].filter(Boolean).join(' · '),
                    icon: <CheckCheck aria-hidden />,
                  }))}
                onApply={applyTemplate}
                applying={applying}
                secondary={
                  <Button variant="ghost" onClick={focusAdd}>
                    Isi sendiri
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              {openCount === 0 && (
                <m.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: EASE_OUT }}
                  className="flex items-center gap-4 border-y border-border/70 py-5"
                >
                  <Sera mood="love" size={52} sparkles={false} />
                  <div className="min-w-0">
                    <p className="font-display text-[1.375rem] leading-tight text-ink lg:text-[1.75rem]">
                      Semua <span className="text-dream">beres</span> di sini.
                    </p>
                    <p className="mt-0.5 text-meta text-ink-muted">{showDone && sections.done.length > 0 ? 'Yang sudah beres ada di papan bawah.' : 'Tidak ada tugas yang tersisa.'}</p>
                  </div>
                </m.div>
              )}

              {(hasRail || columns.length > 0) && (
                <div
                  className={cn(
                    'grid grid-cols-1 gap-y-10 lg:items-start',
                    hasRail && columns.length > 0 && 'lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-x-10 xl:grid-cols-[minmax(0,1fr)_26rem] xl:gap-x-14',
                  )}
                >
                  {hasRail && (
                    <Section
                      eyebrow="Tujuh hari ke depan"
                      title={
                        <>
                          Kerjakan <span className="text-dream">dulu</span>
                          {nowTotal > 0 && <span className="ml-2 align-middle font-num text-base text-ink-subtle">{nowTotal}</span>}
                        </>
                      }
                      action={
                        sections.nowOverflow.length > 0 ? (
                          <button
                            type="button"
                            aria-expanded={showAllNow}
                            onClick={() => setShowAllNow((v) => !v)}
                            className="inline-flex min-h-11 cursor-pointer items-center text-meta font-semibold text-primary hover:underline"
                          >
                            {showAllNow ? 'Lebih sedikit' : `Lihat ${sections.nowOverflow.length} lainnya`}
                          </button>
                        ) : undefined
                      }
                      className={cn(columns.length > 0 && 'lg:col-start-2 lg:row-start-1')}
                    >
                      {sections.now.length === 0 ? (
                        <div className="-mt-1 flex items-center gap-3 border-b border-border/70 pb-4">
                          <Sera mood="wink" size={40} sparkles={false} />
                          <p className="text-sm text-ink-muted">
                            <span className="font-semibold text-ink">Minggu ini aman.</span>
                            {next?.due_date && (
                              <>
                                {' '}
                                Berikutnya: <span className="text-ink">{next.title}</span> ({shortDate(next.due_date, today)}).
                              </>
                            )}
                          </p>
                        </div>
                      ) : (
                        <ol className={cn('-mt-1', columns.length === 0 && 'lg:grid lg:grid-cols-2 lg:gap-x-10 xl:grid-cols-3')}>
                          <AnimatePresence initial={false}>
                            {nowRows.map((t, i) => (
                              <UrgentCard
                                key={t.id}
                                task={t}
                                index={i}
                                highlight={highlightId === t.id}
                                leaving={leaving.has(t.id)}
                                onToggle={() => handleToggle(t.id)}
                                onOpen={() => openTask(t)}
                              />
                            ))}
                          </AnimatePresence>
                        </ol>
                      )}
                    </Section>
                  )}

                  {columns.length > 0 && (
                    <Section
                      eyebrow={view === 'kategori' ? 'Per kategori' : 'Per waktu'}
                      title="Papan tugas"
                      action={<ViewToggle value={view} onChange={changeView} />}
                      className={cn(hasRail && 'lg:col-start-1 lg:row-start-1')}
                    >
                      <div className={cn('grid grid-cols-1 gap-y-9 lg:gap-x-12 lg:gap-y-10 lg:overflow-x-clip', gridCols)}>
                        {columns.map((col, i) => (
                          <BoardColumn
                            key={col.id}
                            id={col.id}
                            index={i}
                            title={col.title}
                            icon={col.icon}
                            tone={col.tone}
                            groups={col.groups}
                            renderRow={row}
                            expanded={Boolean(expanded[col.id])}
                            onExpandedChange={(v) => setColumnExpanded(col.id, v)}
                          />
                        ))}
                      </div>
                    </Section>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}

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

/** Pengelompokan papan: per waktu (prioritas) atau per kategori. */
function ViewToggle({ value, onChange }: { value: View; onChange: (v: View) => void }) {
  const options: { value: View; label: string }[] = [
    { value: 'prioritas', label: 'Per waktu' },
    { value: 'kategori', label: 'Per kategori' },
  ]
  return (
    <div role="radiogroup" aria-label="Kelompokkan papan" className="flex rounded-full border border-border/80 p-0.5">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative flex min-h-9 cursor-pointer items-center rounded-full px-3.5 text-meta font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
              'before:absolute before:-inset-y-1 before:inset-x-0 before:content-[""]',
              active ? 'text-surface' : 'text-ink-muted hover:text-ink',
            )}
          >
            {active && <m.span layoutId="checklist-view-toggle" transition={{ duration: 0.3, ease: EASE_OUT }} className="absolute inset-0 rounded-full bg-ink" aria-hidden />}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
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
