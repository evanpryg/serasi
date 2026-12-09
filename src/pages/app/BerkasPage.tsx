import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import { CalendarClock, ChevronDown, ExternalLink, Handshake } from 'lucide-react'
import { AnimatePresence, EASE_OUT, m } from '@/components/motion'
import { buttonClass } from '@/components/ui/Button'
import { Alert, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Disclosure, HelpButton, Segmented, type SegmentOption } from '@/components/ui/PageKit'
import { PageHero, Section, StatPill, type Tone } from '@/components/ui/Dream'
import { firstName, useWedding, useWorkspace, type Member } from '@/auth/WorkspaceProvider'
import { useDocuments } from '@/hooks/useDocuments'
import { cn } from '@/lib/cn'
import type { DocumentSide, DocumentStatus, Task } from '@/lib/database.types'
import { daysBetween, formatDateShort, parseDateOnly, toDateOnly } from '@/lib/format'
import { KUA_SOURCE, docProgress, docState, docsFor, registrationDeadline, statusKey, toStatusMap, type DocStatusMap, type KuaDoc } from '@/lib/kuaDocuments'
import { SIDE_LABEL, resolveSide, type MemberSide } from '@/lib/side'
import { TaskRow } from './checklist/TaskRow'
import { CheckDot } from './checklist/CheckDot'
import { ProgressRing } from './checklist/ProgressRing'

/** Warna centang per kolom: CPP/CPW menandai orangnya, Bersama memakai warna tema. */
const CHECK_TONE: Record<DocumentSide, string> = {
  cpp: 'border-cpp bg-cpp',
  cpw: 'border-cpw bg-cpw',
  joint: 'border-primary bg-primary',
}
const SWITCH_TONE: Record<DocumentSide, string> = { cpp: 'bg-cpp', cpw: 'bg-cpw', joint: 'bg-primary' }
/** Nada kolom: hanya aksen kecil (label "Wajib", garis detail). */
const COLUMN_TONE: Record<DocumentSide, Tone> = { cpp: 'sky', cpw: 'blush', joint: 'mint' }
/** Warna cincin progres per kolom. */
const RING: Record<DocumentSide, { from: string; to: string }> = {
  cpp: { from: 'var(--color-cpp)', to: 'var(--color-gold)' },
  cpw: { from: 'var(--color-cpw)', to: 'var(--color-gold)' },
  joint: { from: 'var(--color-primary)', to: 'var(--color-gold)' },
}

const COLUMNS: DocumentSide[] = ['cpp', 'cpw', 'joint']
const TAB_HASH = /^#(cpp|cpw|joint)$/

const HELP = [
  'Centang berkas yang sudah siap. Pasanganmu melihat centang yang sama.',
  'Ketuk nama berkas untuk melihat detail, tempat mengurus, dan dasar aturannya.',
  'Buka "Ada kondisi khusus?" bila ada syarat tambahan, misalnya beda kecamatan atau wali tidak hadir.',
]

const WIDE_QUERY = '(min-width: 1024px)'
function subscribeWide(cb: () => void) {
  const mq = window.matchMedia(WIDE_QUERY)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}
/** Desktop (>=1024px): tiga kolom berdampingan; di bawahnya pakai pengalih orang. */
function useWide(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE_QUERY).matches,
    () => false,
  )
}

export type DocumentsApi = ReturnType<typeof useDocuments>

type BerkasProps = {
  showHeader?: boolean
  /** Data berkas dari induk (Checklist). */
  documents?: DocumentsApi
  /** Tugas checklist ber-acara Berkas KUA, tampil sebagai "Tugas lain soal berkas". */
  extraTasks?: Task[]
  onToggleTask?: (task: Task) => void
  onOpenTask?: (task: Task) => void
  /** Tugas yang baru dicentang (tampil tercoret sebentar). */
  leavingIds?: ReadonlySet<string>
}

export function BerkasPage(props: BerkasProps = {}) {
  return props.documents ? <BerkasView {...props} documents={props.documents} /> : <BerkasStandalone {...props} />
}

function BerkasStandalone(props: BerkasProps) {
  const wedding = useWedding()
  const documents = useDocuments(wedding.id)
  return <BerkasView {...props} documents={documents} />
}

function BerkasView({ showHeader = true, documents, extraTasks, onToggleTask, onOpenTask, leavingIds }: BerkasProps & { documents: DocumentsApi }) {
  const wedding = useWedding()
  const { me, couple } = useWorkspace()
  const { state, reload, setStatus } = documents
  const mySide: MemberSide = me ? resolveSide(me) : 'cpp'
  const [tab, setTab] = useState<DocumentSide>(() => {
    const hash = window.location.hash.match(TAB_HASH)?.[1]
    return (hash as DocumentSide | undefined) ?? mySide
  })
  const [saveError, setSaveError] = useState<string | null>(null)

  // Hash orang (#cpp/#cpw/#joint) hanya ditulis selama Berkas tampil; state router dipertahankan.
  useEffect(() => {
    const { pathname, search } = window.location
    window.history.replaceState(window.history.state, '', `${pathname}${search}#${tab}`)
  }, [tab])

  const memberBySide = (side: MemberSide): Member | undefined => couple.find((mb) => resolveSide(mb) === side)

  const update = (docKey: string, side: DocumentSide, status: DocumentStatus | null) => {
    setSaveError(null)
    setStatus(docKey, side, status).catch((e: unknown) => setSaveError(e instanceof Error ? e.message : 'Gagal menyimpan.'))
  }

  const map = state.status === 'ready' ? toStatusMap(state.data) : null
  const totals = map
    ? COLUMNS.map((c) => docProgress(c, map)).reduce((a, p) => ({ done: a.done + p.done, total: a.total + p.total }), { done: 0, total: 0 })
    : null

  const deadline = <DeadlineInfo weddingDate={wedding.wedding_date} totals={totals} />

  return (
    <div className="space-y-5 lg:space-y-7">
      {showHeader ? (
        <PageHero
          tone="sky"
          title="Berkas"
          accent="KUA"
          eyebrow="Syarat nikah · PMA 30/2024"
          slot="berkas-hero"
          mood="think"
          description="Syarat daftar nikah di KUA. Pasanganmu melihat centang yang sama."
          actions={
            <>
              <a href={KUA_SOURCE.simkahUrl} target="_blank" rel="noreferrer" className={buttonClass('secondary', 'md')}>
                Daftar di SIMKAH
                <ExternalLink className="size-4" aria-hidden />
                <span className="sr-only">(buka situs daftar nikah online)</span>
              </a>
              <HelpButton steps={HELP} />
            </>
          }
        >
          {deadline}
        </PageHero>
      ) : (
        <div className="border-b border-border pb-5 lg:pb-7">{deadline}</div>
      )}

      {state.status === 'loading' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-12" aria-hidden>
          <Skeleton className="h-14 rounded-full lg:hidden" />
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="hidden h-96 rounded-xl lg:block" />
          <Skeleton className="hidden h-96 rounded-xl lg:block" />
        </div>
      )}
      {state.status === 'error' &&
        (state.missingTable ? (
          <Alert tone="warning" title="Fitur berkas belum aktif">
            Database perlu diperbarui (migration <code>20261013000008_bride_groom_documents.sql</code>). Setelah dijalankan di Supabase, muat ulang halaman ini.
          </Alert>
        ) : (
          <ErrorState message="Berkas gagal dimuat. Periksa koneksi lalu coba lagi." onRetry={() => void reload()} />
        ))}

      {map && <BerkasContent map={map} tab={tab} onTab={setTab} mySide={mySide} memberBySide={memberBySide} onUpdate={update} />}

      {saveError && (
        <Alert tone="danger" className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 lg:bottom-6">
          {saveError}
        </Alert>
      )}

      {extraTasks && extraTasks.length > 0 && onToggleTask && onOpenTask && (
        <Section
          eyebrow="Di luar daftar berkas"
          title={
            <>
              Tugas lain soal <span className="text-dream">berkas</span>
              <span className="ml-2 align-middle font-num text-base text-ink-subtle">{extraTasks.length}</span>
            </>
          }
        >
          <div className="-mt-1 grid grid-cols-1 gap-x-12 lg:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence initial={false}>
              {extraTasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  showEvent={false}
                  leaving={leavingIds?.has(t.id)}
                  onToggle={() => onToggleTask(t)}
                  onOpen={() => onOpenTask(t)}
                />
              ))}
            </AnimatePresence>
          </div>
        </Section>
      )}

      <SourceNote />
    </div>
  )
}

function BerkasContent({
  map,
  tab,
  onTab,
  mySide,
  memberBySide,
  onUpdate,
}: {
  map: DocStatusMap
  tab: DocumentSide
  onTab: (s: DocumentSide) => void
  mySide: MemberSide
  memberBySide: (s: MemberSide) => Member | undefined
  onUpdate: (docKey: string, side: DocumentSide, status: DocumentStatus | null) => void
}) {
  const wide = useWide()
  const nameOf = (col: DocumentSide) => (col === 'joint' ? 'Bersama' : firstName(memberBySide(col)?.name ?? SIDE_LABEL[col].short))

  if (wide) {
    return (
      <div className="grid grid-cols-3 items-start divide-x divide-border/70">
        {COLUMNS.map((col, i) => (
          <PersonColumn
            key={col}
            side={col}
            index={i}
            name={nameOf(col)}
            member={col === 'joint' ? undefined : memberBySide(col)}
            isMe={col === mySide}
            map={map}
            onUpdate={onUpdate}
            className="px-6 first:pl-0 last:pr-0 xl:px-10"
          />
        ))}
      </div>
    )
  }

  const options: SegmentOption<DocumentSide>[] = COLUMNS.map((col) => {
    const p = docProgress(col, map)
    return {
      value: col,
      label: (
        <>
          {nameOf(col)}
          {col === mySide && <span className="font-normal text-ink-muted"> (kamu)</span>}
        </>
      ),
      sub: p.total > 0 && p.done === p.total ? 'Lengkap' : `${p.done}/${p.total}`,
    }
  })
  const tabMember = tab === 'joint' ? undefined : memberBySide(tab)

  return (
    <div className="space-y-3">
      <Segmented label="Berkas milik" options={options} value={tab} onChange={onTab} asTabs={{ idPrefix: 'tab', panelId: 'berkas-panel' }} />
      {tab !== 'joint' && tab !== mySide && tabMember && (
        <p className="px-1 text-meta text-ink-muted">Ini berkas {firstName(tabMember.name)}. Kamu boleh ikut mencentang kalau sudah membantu menyiapkannya.</p>
      )}
      <AnimatePresence mode="wait" initial={false}>
        <PersonColumn
          key={tab}
          side={tab}
          name={nameOf(tab)}
          member={tabMember}
          isMe={tab === mySide}
          map={map}
          onUpdate={onUpdate}
          panel={{ id: 'berkas-panel', labelledBy: `tab-${tab}` }}
        />
      </AnimatePresence>
    </div>
  )
}

/** Satu kolom orang di atas kertas: kepala serif (avatar, nama, cincin x/y), daftar berkas bergaris, lalu kondisi khusus. */
function PersonColumn({
  side,
  name,
  member,
  isMe,
  map,
  onUpdate,
  index = 0,
  panel,
  className,
}: {
  side: DocumentSide
  name: string
  member?: Member
  isMe: boolean
  map: DocStatusMap
  onUpdate: (docKey: string, side: DocumentSide, status: DocumentStatus | null) => void
  index?: number
  /** Di HP kolom ini adalah tabpanel dari pengalih orang. */
  panel?: { id: string; labelledBy: string }
  className?: string
}) {
  const docs = docsFor(side)
  const conditional = docs.filter((d) => d.kind === 'kondisional')
  const isOn = (d: KuaDoc) => {
    const st = docState(d, map.get(statusKey(d.key, side)))
    return st !== 'off' && st !== 'na'
  }
  // Dokumen kondisional yang dinyalakan ikut tampil di daftar utama (dengan centang).
  const mainList = docs.filter((d) => d.kind !== 'kondisional' || isOn(d))
  const anyConditionalSet = conditional.some((d) => map.has(statusKey(d.key, side)))
  const onCount = conditional.filter(isOn).length
  const p = docProgress(side, map)
  const complete = p.total > 0 && p.done === p.total
  const tone = COLUMN_TONE[side]
  const headingId = `berkas-kolom-${side}`
  const subtitle = side === 'joint' ? 'Langkah bersama di KUA' : SIDE_LABEL[side].long

  return (
    <m.section
      id={panel?.id}
      role={panel ? 'tabpanel' : undefined}
      aria-labelledby={panel ? panel.labelledBy : headingId}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
      transition={{ duration: 0.45, ease: EASE_OUT, delay: index * 0.08 }}
      className={cn(`tone-${tone}`, 'min-w-0', className)}
    >
      <header className="flex items-center gap-3 border-b border-border-strong/80 pb-3">
        <Avatar side={side} name={name} member={member} />
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="truncate font-display text-xl leading-tight text-ink lg:text-[1.375rem]">
            {name}
            {isMe && <span className="font-sans text-sm text-ink-muted"> (kamu)</span>}
          </h2>
          <p className={cn('mt-0.5 truncate text-xs', complete ? 'font-semibold text-success' : 'text-ink-muted')}>{complete ? 'Berkas lengkap' : subtitle}</p>
        </div>
        <ProgressRing
          value={p.done}
          total={p.total}
          size={52}
          stroke={2.5}
          from={RING[side].from}
          to={RING[side].to}
          label={`${name}: ${p.done} dari ${p.total} berkas siap`}
        >
          <span className="font-num text-sm font-semibold leading-none text-ink">
            {p.done}
            <span className="font-normal text-ink-subtle">/{p.total}</span>
          </span>
        </ProgressRing>
      </header>

      <p className="eyebrow pb-1 pt-4 !text-[color:var(--tone-ink)]">{side === 'joint' ? 'Langkah' : 'Wajib'}</p>
      <div>
        {mainList.map((doc) => (
          <DocRow key={doc.key} doc={doc} side={side} status={map.get(statusKey(doc.key, side))} onUpdate={onUpdate} />
        ))}
      </div>

      {conditional.length > 0 && (
        <div className="mt-5 border-y border-border/70">
          <Disclosure
            defaultOpen={anyConditionalSet}
            buttonClassName="py-2.5"
            summary="Ada kondisi khusus?"
            meta={onCount > 0 ? `${onCount} perlu` : undefined}
          >
            <p className="px-4 pb-1 text-xs text-ink-muted">Beda kecamatan, wali tidak hadir, duda/janda, WNA, dan lainnya</p>
            <div className="pb-1.5">
              {conditional.map((doc) => (
                <ConditionRow key={doc.key} doc={doc} side={side} on={isOn(doc)} onUpdate={onUpdate} />
              ))}
            </div>
          </Disclosure>
        </div>
      )}
    </m.section>
  )
}

function Avatar({ side, name, member }: { side: DocumentSide; name: string; member?: Member }) {
  const base = 'relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full font-display text-base ring-1 ring-gold/45 ring-offset-2 ring-offset-canvas'
  if (member?.avatarUrl) {
    return <img src={member.avatarUrl} alt="" className={cn(base, 'object-cover')} />
  }
  if (side === 'joint') {
    return (
      <span aria-hidden className={cn(base, 'bg-gold-soft text-gold-text')}>
        <Handshake className="size-[1.125rem] stroke-[1.75]" />
      </span>
    )
  }
  return (
    <span aria-hidden className={cn(base, 'text-white', SWITCH_TONE[side])}>
      {name.charAt(0).toUpperCase()}
    </span>
  )
}

/** Hitung mundur batas daftar ke KUA (isi banner): angka besar serif + angka pendukung bergaris rambut. */
function DeadlineInfo({ weddingDate, totals }: { weddingDate: string | null; totals: { done: number; total: number } | null }) {
  const ready = totals && totals.total > 0 ? <StatPill size="sm" label="Berkas siap" value={`${totals.done}/${totals.total}`} /> : null

  if (!weddingDate) {
    return (
      <div>
        <p className="eyebrow">Batas daftar ke KUA</p>
        <p className="mt-2 flex items-start gap-2 text-sm text-ink-muted">
          <CalendarClock className="mt-0.5 size-4 shrink-0 text-gold-text" aria-hidden />
          <span>
            Isi tanggal akad di{' '}
            <Link to="/app/settings" className="-my-3 inline-flex min-h-11 items-center font-semibold text-primary hover:underline">
              Pengaturan
            </Link>{' '}
            untuk melihat batas daftar ke KUA.
          </span>
        </p>
        {ready && <div className="mt-4 grid grid-cols-2 gap-3">{ready}</div>}
      </div>
    )
  }

  const deadline = registrationDeadline(parseDateOnly(weddingDate))
  const left = daysBetween(new Date(), deadline)
  const urgent = left >= 0 && left <= 14
  return (
    <div>
      <p className="eyebrow">{left >= 0 ? 'Batas daftar ke KUA' : 'Batas daftar terlewat'}</p>
      {left >= 0 ? (
        <p className={cn('mt-1.5 font-display text-[2.75rem] leading-none tracking-tight tabular lg:text-[3.25rem]', urgent ? 'text-warning' : 'text-ink')}>
          {left === 0 ? 'Hari ini' : left}
          {left > 0 && <span className="ml-2 font-sans text-base tracking-normal text-ink-muted">hari lagi</span>}
        </p>
      ) : (
        <p className="mt-1.5 font-display text-[2rem] leading-none text-warning lg:text-[2.5rem]">
          Sudah lewat
          <span className="ml-2 font-sans text-sm text-ink-muted">perlu dispensasi camat</span>
        </p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:gap-5">
        <StatPill size="sm" label="Paling lambat" value={formatDateShort(toDateOnly(deadline))} />
        {ready}
      </div>
      <p className="mt-3 text-xs text-ink-muted">Daftar paling lambat 10 hari kerja sebelum akad, di luar libur nasional.</p>
    </div>
  )
}

function DocRow({
  doc,
  side,
  status,
  onUpdate,
}: {
  doc: KuaDoc
  side: DocumentSide
  status: DocumentStatus | undefined
  onUpdate: (docKey: string, side: DocumentSide, status: DocumentStatus | null) => void
}) {
  const [open, setOpen] = useState(false)
  const st = docState(doc, status)
  const conditional = doc.kind === 'kondisional'
  const done = st === 'done'
  const na = st === 'na'
  const detailId = useId()

  // Wajib/umum: belum ↔ siap (null ↔ done). Kondisional yang berlaku: todo ↔ done.
  const toggleDone = () => onUpdate(doc.key, side, done ? (conditional ? 'todo' : null) : 'done')
  const meta = na ? 'Tidak diminta KUA-ku' : conditional ? 'Kondisi khusus' : doc.kind === 'umum' ? 'biasanya diminta KUA' : null

  return (
    <div className={cn('border-b border-border/60 transition-colors', open ? 'bg-surface/60' : 'hover:bg-surface/60')}>
      <div className="flex items-center gap-1 pr-1">
        <button
          type="button"
          onClick={toggleDone}
          aria-pressed={done}
          aria-label={done ? `Batalkan centang ${doc.title}` : `Tandai ${doc.title} sudah siap`}
          className="group/check flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
        >
          <CheckDot done={done} muted={na} fill={CHECK_TONE[side]} />
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={detailId}
          className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-2 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          <span className="block min-w-0 flex-1">
            <span
              className={cn(
                'line-clamp-2 text-sm font-medium leading-snug transition-colors duration-300',
                done ? 'text-ink-subtle line-through decoration-ink-subtle/60' : na ? 'text-ink-muted' : 'text-ink',
              )}
            >
              {doc.title}
            </span>
            {meta && <span className="mt-0.5 block truncate text-xs text-ink-subtle">{meta}</span>}
          </span>
          <ChevronDown className={cn('size-4 shrink-0 text-ink-subtle transition-transform duration-300', open && 'rotate-180')} aria-hidden />
        </button>
      </div>
      <div id={detailId} hidden={!open}>
        {open && (
          <m.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="mb-3 ml-11 mr-2 space-y-1.5 border-l border-gold/45 pl-3.5 text-meta text-ink-muted"
          >
            {conditional && doc.condition && <p>Jika: {doc.condition}</p>}
            <p>{doc.detail}</p>
            {doc.where && (
              <p>
                <span className="font-semibold text-ink">Urus di:</span> {doc.where}
              </p>
            )}
            <p className="text-xs text-ink-subtle">Dasar: {doc.basis}</p>
            {doc.kind === 'umum' && (
              <button
                type="button"
                onClick={() => onUpdate(doc.key, side, na ? null : 'na')}
                className="-ml-1 inline-flex min-h-11 cursor-pointer items-center px-1 font-semibold text-primary hover:underline"
              >
                {na ? 'Ternyata diminta KUA-ku' : 'Tidak diminta KUA-ku'}
              </button>
            )}
          </m.div>
        )}
      </div>
    </div>
  )
}

function ConditionRow({
  doc,
  side,
  on,
  onUpdate,
}: {
  doc: KuaDoc
  side: DocumentSide
  on: boolean
  onUpdate: (docKey: string, side: DocumentSide, status: DocumentStatus | null) => void
}) {
  const who = side === 'joint' ? 'kami' : SIDE_LABEL[side].short
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`${doc.title} perlu untuk ${who}`}
      onClick={() => onUpdate(doc.key, side, on ? null : 'todo')}
      className="flex min-h-12 w-full cursor-pointer items-center gap-3 border-b border-border/50 px-4 py-2 text-left transition-colors last:border-b-0 hover:bg-surface/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
    >
      <span className="block min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-medium text-ink">{doc.title}</span>
        {doc.condition && <span className="mt-0.5 block text-xs text-ink-subtle">Jika: {doc.condition}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <span className="text-xs font-semibold text-ink-muted">{on ? 'Perlu' : 'Tidak perlu'}</span>
        <span aria-hidden className={cn('relative inline-flex h-6 w-10 items-center rounded-full transition-colors', on ? SWITCH_TONE[side] : 'bg-border-strong')}>
          <span className={cn('size-5 rounded-full bg-white shadow-sm transition-transform duration-200', on ? 'translate-x-[1.125rem]' : 'translate-x-0.5')} />
        </span>
      </span>
    </button>
  )
}

function SourceNote() {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className="border-t border-border pt-3 text-meta text-ink-muted">
      <p>
        Sumber: PMA No. 30 Tahun 2024. Detail bisa berbeda per KUA.{' '}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={id}
          className="-my-3 inline-flex min-h-11 cursor-pointer items-center font-semibold text-primary hover:underline"
        >
          {open ? 'Tutup' : 'Selengkapnya'}
        </button>
      </p>
      <div id={id} hidden={!open} className="mt-1 space-y-1.5 pb-1">
        <p>
          {KUA_SOURCE.title}, Pasal 3 sampai 7, 11, 12, dan 14. Jumlah fotokopi, ukuran pas foto, dan formulir bisa berbeda per KUA, jadi konfirmasi ke
          KUA kecamatan tempat akad.
        </p>
        <p>Biaya nikah di KUA pada jam kerja Rp 0. Di luar KUA atau di luar jam kerja dikenai PNBP (umumnya Rp 600.000).</p>
        <a
          href={KUA_SOURCE.simkahUrl}
          target="_blank"
          rel="noreferrer"
          className="-my-1 inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline"
        >
          Daftar online di SIMKAH
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
    </div>
  )
}

