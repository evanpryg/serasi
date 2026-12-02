import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router'
import { Check, ChevronDown, ExternalLink } from 'lucide-react'
import { AnimatePresence } from '@/components/motion'
import { Card } from '@/components/ui/Card'
import { Alert, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Disclosure, ListCard, PageHeader, SectionLabel, Segmented, type SegmentOption } from '@/components/ui/PageKit'
import { firstName, useWedding, useWorkspace, type Member } from '@/auth/WorkspaceProvider'
import { useDocuments } from '@/hooks/useDocuments'
import { cn } from '@/lib/cn'
import type { DocumentSide, DocumentStatus, Task } from '@/lib/database.types'
import { daysBetween, formatDateShort, parseDateOnly, toDateOnly } from '@/lib/format'
import { KUA_SOURCE, docProgress, docState, docsFor, registrationDeadline, statusKey, toStatusMap, type DocStatusMap, type KuaDoc } from '@/lib/kuaDocuments'
import { SIDE_LABEL, resolveSide, type MemberSide } from '@/lib/side'
import { TaskRow } from './checklist/TaskRow'

/** Warna centang per kolom: CPP/CPW menandai orangnya, Bersama memakai warna tema. */
const CHECK_TONE: Record<DocumentSide, string> = {
  cpp: 'border-cpp bg-cpp',
  cpw: 'border-cpw bg-cpw',
  joint: 'border-primary bg-primary',
}
const SWITCH_TONE: Record<DocumentSide, string> = { cpp: 'bg-cpp', cpw: 'bg-cpw', joint: 'bg-primary' }

const COLUMNS: DocumentSide[] = ['cpp', 'cpw', 'joint']
const TAB_HASH = /^#(cpp|cpw|joint)$/

export type DocumentsApi = ReturnType<typeof useDocuments>

type BerkasProps = {
  showHeader?: boolean
  /** Data berkas dari induk (Checklist) agar hitungan "Berkas KUA n/m" di segmen ikut berubah. */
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

  return (
    <div className="space-y-5">
      {showHeader && <PageHeader title="Berkas KUA" description="Syarat daftar nikah di KUA. Pasanganmu melihat centang yang sama." />}

      <Deadline weddingDate={wedding.wedding_date} />

      {state.status === 'loading' && (
        <div className="space-y-5" aria-hidden>
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-72 rounded-card" />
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

      {state.status === 'ready' && (
        <BerkasContent map={toStatusMap(state.data)} tab={tab} onTab={setTab} mySide={mySide} memberBySide={memberBySide} onUpdate={update} />
      )}

      {saveError && (
        <Alert tone="danger" className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom)+0.75rem)] z-20 lg:bottom-6">
          {saveError}
        </Alert>
      )}

      {extraTasks && extraTasks.length > 0 && onToggleTask && onOpenTask && (
        <section aria-labelledby="berkas-tugas">
          <SectionLabel id="berkas-tugas">Tugas lain soal berkas</SectionLabel>
          <ListCard>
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
          </ListCard>
        </section>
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
  const docs = docsFor(tab)
  const conditional = docs.filter((d) => d.kind === 'kondisional')
  const isOn = (d: KuaDoc) => {
    const st = docState(d, map.get(statusKey(d.key, tab)))
    return st !== 'off' && st !== 'na'
  }
  // Dokumen kondisional yang dinyalakan ikut tampil di daftar utama (dengan centang).
  const mainList = docs.filter((d) => d.kind !== 'kondisional' || isOn(d))
  const anyConditionalSet = conditional.some((d) => map.has(statusKey(d.key, tab)))
  const tabMember = tab === 'joint' ? undefined : memberBySide(tab)

  const options: SegmentOption<DocumentSide>[] = COLUMNS.map((col) => {
    const p = docProgress(col, map)
    const name = col === 'joint' ? 'Bersama' : firstName(memberBySide(col)?.name ?? SIDE_LABEL[col].short)
    return {
      value: col,
      label: (
        <>
          {name}
          {col === mySide && <span className="font-normal text-ink-muted"> (kamu)</span>}
        </>
      ),
      sub: p.total > 0 && p.done === p.total ? 'Lengkap' : `${p.done}/${p.total}`,
    }
  })

  return (
    <>
      <Segmented label="Berkas milik" options={options} value={tab} onChange={onTab} asTabs={{ idPrefix: 'tab', panelId: 'berkas-panel' }} />

      <section id="berkas-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="space-y-5">
        {tab !== 'joint' && tab !== mySide && tabMember && (
          <p className="text-meta text-ink-muted">Ini berkas {firstName(tabMember.name)}. Kamu boleh ikut mencentang kalau sudah membantu menyiapkannya.</p>
        )}

        <div>
          <SectionLabel>{tab === 'joint' ? 'Langkah bersama di KUA' : 'Wajib'}</SectionLabel>
          <ListCard>
            {mainList.map((doc) => (
              <DocRow key={doc.key} doc={doc} side={tab} status={map.get(statusKey(doc.key, tab))} onUpdate={onUpdate} />
            ))}
          </ListCard>
        </div>

        {conditional.length > 0 && (
          <Card className="overflow-hidden">
            <Disclosure
              key={tab}
              defaultOpen={anyConditionalSet}
              buttonClassName="py-2.5"
              summary={
                <>
                  <span className="block">Ada kondisi khusus?</span>
                  <span className="block whitespace-normal text-meta font-normal text-ink-muted">Beda kecamatan, wali tidak hadir, duda/janda, WNA, dan lainnya</span>
                </>
              }
              meta={conditional.filter(isOn).length > 0 ? `${conditional.filter(isOn).length} perlu` : undefined}
            >
              <div className="divide-y divide-border border-t border-border">
                {conditional.map((doc) => (
                  <ConditionRow key={doc.key} doc={doc} side={tab} on={isOn(doc)} onUpdate={onUpdate} />
                ))}
              </div>
            </Disclosure>
          </Card>
        )}
      </section>
    </>
  )
}

function Deadline({ weddingDate }: { weddingDate: string | null }) {
  if (!weddingDate) {
    return (
      <Card className="p-4">
        <p className="text-body text-ink-muted">
          Isi tanggal akad di{' '}
          <Link to="/app/settings" className="-my-3 inline-flex min-h-11 items-center font-semibold text-primary hover:underline">
            Pengaturan
          </Link>{' '}
          untuk melihat batas daftar ke KUA.
        </p>
      </Card>
    )
  }
  const deadline = registrationDeadline(parseDateOnly(weddingDate))
  const left = daysBetween(new Date(), deadline)
  const urgent = left <= 14
  return (
    <Card className={cn('flex items-start gap-3 p-4', urgent && 'border-warning/30 bg-warning-soft')}>
      <div className="min-w-0 flex-1">
        <p className="text-body text-ink">
          Daftar ke KUA paling lambat <strong className="font-semibold">{formatDateShort(toDateOnly(deadline))}</strong>{' '}
          {left >= 0 ? (
            <span className="text-ink-muted tabular">({left === 0 ? 'hari ini' : `${left} hari lagi`})</span>
          ) : (
            <span className="font-medium text-warning">(sudah lewat, perlu dispensasi camat)</span>
          )}
        </p>
        <p className="mt-0.5 text-meta text-ink-muted">10 hari kerja sebelum akad, di luar libur nasional</p>
      </div>
      <a
        href={KUA_SOURCE.simkahUrl}
        target="_blank"
        rel="noreferrer"
        className="-my-2 -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-primary hover:underline"
      >
        SIMKAH
        <ExternalLink className="size-3.5" aria-hidden />
        <span className="sr-only">(buka situs daftar nikah online)</span>
      </a>
    </Card>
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
    <div>
      <div className="flex items-center gap-1 pl-1.5 pr-3">
        <button
          type="button"
          onClick={toggleDone}
          aria-pressed={done}
          aria-label={done ? `Batalkan centang ${doc.title}` : `Tandai ${doc.title} sudah siap`}
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span
            className={cn(
              'flex size-5 items-center justify-center rounded-full border-[1.5px] transition-colors duration-200',
              done ? cn(CHECK_TONE[side], 'text-white') : na ? 'border-border bg-surface-muted' : 'border-border-strong bg-surface hover:border-primary',
            )}
          >
            {done && <Check className="size-3" strokeWidth={3.5} aria-hidden />}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={detailId}
          className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-2 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          <span className="block min-w-0 flex-1">
            <span
              className={cn(
                'line-clamp-2 text-body font-medium',
                done ? 'text-ink-subtle line-through decoration-ink-subtle/60' : na ? 'text-ink-muted' : 'text-ink',
              )}
            >
              {doc.title}
            </span>
            {meta && <span className="mt-0.5 block truncate text-xs text-ink-subtle">{meta}</span>}
          </span>
          <ChevronDown className={cn('size-4 shrink-0 text-ink-subtle transition-transform duration-200', open && 'rotate-180')} aria-hidden />
        </button>
      </div>
      <div id={detailId} hidden={!open} className="space-y-1.5 pb-3 pl-[3.25rem] pr-4 text-meta text-ink-muted">
        {conditional && doc.condition && <p>Jika: {doc.condition}</p>}
        <p>{doc.detail}</p>
        {doc.where && <p>Urus di: {doc.where}</p>}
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
      className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
    >
      <span className="block min-w-0 flex-1">
        <span className="line-clamp-2 text-body font-medium text-ink">{doc.title}</span>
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
    <div className="text-meta text-ink-muted">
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
      <div id={id} hidden={!open} className="mt-1 space-y-1.5">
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
