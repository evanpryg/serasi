import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { firstName, useWedding, useWorkspace, type Member } from '@/auth/WorkspaceProvider'
import { useSavingsData, type SavingsInput } from '@/hooks/useSavingsData'
import { MemberAvatar } from '@/components/couple/Cover'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { MoneyField, TextField } from '@/components/ui/Field'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Sheet } from '@/components/ui/Sheet'
import {
  ConfirmDialog,
  InlineSuccess,
  ListRow,
  PageHeader,
  ScrollChips,
  SectionLabel,
  SummaryCard,
  useConfirm,
  type StackSegment,
} from '@/components/ui/PageKit'
import { resolveSide } from '@/lib/side'
import { formatDate, formatDateShort, formatRupiah, formatRupiahShort, parseDateOnly, toDateOnly } from '@/lib/format'
import { groupSavingsByMonth, summarizeSavings, type SavingsSummary } from '@/lib/savings'
import type { SavingsEntry } from '@/lib/database.types'

// Beranda memakai /app/tabungan#catat: id ini harus tetap sama.
const AMOUNT_FIELD_ID = 'tabungan-jumlah'
const QUICK_AMOUNTS = [100_000, 500_000, 1_000_000, 5_000_000]
const NOTE_MAX = 200
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** "2026-11-14" → "14 Nov" (tahun ditulis hanya bila bukan tahun ini). */
function dayMonth(value: string, withYearIfOther = true): string {
  const d = parseDateOnly(value)
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
  return withYearIfOther && d.getFullYear() !== new Date().getFullYear() ? `${base} ${d.getFullYear()}` : base
}

export function SavingsPage() {
  const wedding = useWedding()
  const { me, members } = useWorkspace()
  const { state, reload, addEntry, updateEntry, deleteEntry } = useSavingsData(wedding.id)
  const location = useLocation()

  // Tautan langsung /app/tabungan#catat → kursor siap di kolom jumlah.
  useEffect(() => {
    if (location.hash === '#catat' && state.status === 'ready') focusAmountField()
  }, [location.hash, state.status])

  if (state.status === 'loading') {
    return (
      <div className="space-y-5 lg:space-y-8">
        <Skeleton className="h-8 w-40" />
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_23rem] xl:gap-8">
          <div className="space-y-5">
            <Skeleton className="h-36 rounded-card" />
            <Skeleton className="hidden h-64 rounded-card xl:block" />
          </div>
          <Skeleton className="h-56 rounded-card" />
          <Skeleton className="h-64 rounded-card xl:hidden" />
        </div>
      </div>
    )
  }
  if (state.status === 'error') {
    return <ErrorState message="Catatan tabungan gagal dimuat." onRetry={() => void reload()} />
  }
  if (!me) return null

  const entries = state.data
  const summary = summarizeSavings(entries, wedding)
  const lastMine = entries
    .filter((e) => e.user_id === me.userId)
    .sort((a, b) => b.saved_on.localeCompare(a.saved_on) || b.created_at.localeCompare(a.created_at))[0]

  return (
    <div className="space-y-5 lg:space-y-8">
      <PageHeader
        title="Tabungan"
        description="Setiap setoran menambah uang terkumpul di Anggaran dan Beranda."
        help={[
          'Isi berapa yang ditabung, atau ketuk salah satu nominal cepat, lalu Simpan.',
          'Tanggal otomatis hari ini. Ketuk Ubah tanggal/catatan untuk menggantinya.',
          'Pasanganmu mencatat tabungannya sendiri dari akunnya.',
          'Ketuk setoranmu di Riwayat untuk mengubah atau menghapusnya.',
        ]}
      />

      {/* Urutan DOM (ringkasan → form → riwayat) = urutan di HP; layar lebar memindahkan form ke kolom kanan yang menempel. */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_23rem] xl:gap-8">
        <div className="min-w-0 xl:col-start-1 xl:row-start-1">
          <SavingsSummaryCard summary={summary} members={members} weddingDate={wedding.wedding_date} />
        </div>
        <div className="min-w-0 xl:sticky xl:top-6 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:self-start">
          <QuickAddCard me={me} lastMine={lastMine} onAdd={addEntry} />
        </div>
        <div className="min-w-0 xl:col-start-1 xl:row-start-2">
          <History entries={entries} members={members} me={me} summary={summary} onUpdate={updateEntry} onDelete={deleteEntry} />
        </div>
      </div>
    </div>
  )
}

function focusAmountField() {
  const field = document.getElementById(AMOUNT_FIELD_ID)
  if (!field) return
  field.scrollIntoView({ behavior: 'smooth', block: 'center' })
  field.focus({ preventScroll: true })
}

function memberLabel(member: Member) {
  return member.isMe ? 'Punyaku' : firstName(member.name)
}

// ---------------------------------------------------------------------------
// Ringkasan: satu angka (uang terkumpul) + bar per sumber.
// ---------------------------------------------------------------------------
function SavingsSummaryCard({ summary, members, weddingDate }: { summary: SavingsSummary; members: Member[]; weddingDate: string | null }) {
  // members sudah berurutan CPP lalu CPW (sortCouple); warna segmen mengikuti peran masing-masing.
  const segments: StackSegment[] = [
    { value: summary.initialFunds, tone: 'gold' as const, label: 'Dana awal' },
    ...members.map((mb) => ({ value: summary.byMember[mb.userId]?.total ?? 0, tone: resolveSide(mb), label: memberLabel(mb) })),
  ].filter((s) => s.value > 0)

  const sub =
    summary.target <= 0 ? (
      <Link to="/app/settings" className="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline">
        Atur target tabungan
      </Link>
    ) : summary.reached ? (
      <>Target tabungan {formatRupiahShort(summary.target)} tercapai.</>
    ) : (
      <>
        {Math.round(summary.progress * 100)}% dari target tabungan {formatRupiahShort(summary.target)}
      </>
    )

  const note =
    summary.target > 0 && !summary.reached ? (
      summary.monthlyNeeded != null && weddingDate ? (
        <>
          Sisihkan ± <strong className="font-semibold tabular">{formatRupiahShort(summary.monthlyNeeded)}/bulan</strong> berdua sampai {dayMonth(weddingDate)}.
        </>
      ) : (
        <>
          Kurang <strong className="font-semibold tabular">{formatRupiahShort(summary.remaining)}</strong> lagi menuju target tabungan.
        </>
      )
    ) : undefined

  return (
    <SummaryCard
      label="Uang terkumpul"
      value={<span className="tabular">{formatRupiah(summary.collected)}</span>}
      sub={sub}
      bar={
        segments.length > 0
          ? { segments, total: Math.max(summary.target, summary.collected, 1), label: 'Uang terkumpul menuju target tabungan' }
          : undefined
      }
      note={note}
    />
  )
}

// ---------------------------------------------------------------------------
// Catat cepat: nominal → Simpan. Tanggal default hari ini, catatan opsional.
// ---------------------------------------------------------------------------
const chipPill =
  'flex h-8 items-center gap-1 whitespace-nowrap rounded-full bg-surface-muted px-3.5 text-meta font-semibold text-ink-muted tabular transition-colors ' +
  'group-hover:text-ink group-active:scale-[0.97] group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary'

function QuickAddCard({ me, lastMine, onAdd }: { me: Member; lastMine?: SavingsEntry; onAdd: (input: SavingsInput) => Promise<SavingsEntry> }) {
  const today = toDateOnly(new Date())
  const [amount, setAmount] = useState<number | null>(null)
  const [date, setDate] = useState(today)
  const [note, setNote] = useState('')
  const [moreOpen, setMoreOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<{ amount: number; key: number } | null>(null)
  const formLabelId = useId()
  const moreId = useId()

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!amount || amount <= 0) return setError('Isi berapa yang ditabung.')
    if (!date) return setError('Pilih tanggal menabung.')
    setError(null)
    setSaving(true)
    try {
      await onAdd({ amount, saved_on: date, note: note.trim() || null })
      setSaved({ amount, key: Date.now() })
      setAmount(null)
      setNote('')
    } catch {
      setError('Tabungan gagal disimpan. Periksa koneksi lalu coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  const dateText = date === today ? 'Hari ini' : formatDateShort(date)

  return (
    <Card className="overflow-hidden">
      <form onSubmit={(e) => void submit(e)} aria-labelledby={formLabelId} noValidate className="space-y-3 p-4 lg:p-6">
        <h2 id={formLabelId} className="sr-only">
          Catat tabungan
        </h2>
        <MoneyField
          id={AMOUNT_FIELD_ID}
          label="Berapa yang ditabung?"
          value={amount}
          onChange={(v) => {
            setAmount(v)
            setError(null)
          }}
          error={error && !amount ? error : undefined}
        />

        {/* Satu baris nominal cepat, bisa digeser; tidak membungkus. */}
        <div
          role="group"
          aria-label="Nominal cepat"
          className="-mx-4 -mt-1 flex items-center gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] lg:-mx-6 lg:px-6 [&::-webkit-scrollbar]:hidden"
        >
          {QUICK_AMOUNTS.map((q) => (
            <button
              key={q}
              type="button"
              aria-label={`Tambah ${formatRupiahShort(q)}`}
              onClick={() => {
                setAmount((a) => (a ?? 0) + q)
                setError(null)
              }}
              className="group flex min-h-11 shrink-0 cursor-pointer items-center focus-visible:outline-none"
            >
              <span className={chipPill}>+{formatRupiahShort(q).replace('Rp ', '')}</span>
            </button>
          ))}
          {lastMine && (
            <button
              type="button"
              onClick={() => {
                setAmount(lastMine.amount)
                setNote(lastMine.note ?? '')
                setError(null)
              }}
              className="group flex min-h-11 shrink-0 cursor-pointer items-center focus-visible:outline-none"
            >
              <span className={chipPill}>Ulangi {formatRupiahShort(lastMine.amount)}</span>
            </button>
          )}
          <span className="w-1 shrink-0" aria-hidden />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 text-meta text-ink-muted">
          <span className="min-w-0">
            {dateText}, atas nama {firstName(me.name)}
          </span>
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-controls={moreId}
            onClick={() => setMoreOpen((o) => !o)}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center font-semibold text-primary underline-offset-2 hover:underline"
          >
            {moreOpen ? 'Tutup' : 'Ubah tanggal/catatan'}
          </button>
        </div>

        <div id={moreId} hidden={!moreOpen} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
          <TextField label="Tanggal menabung" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          <TextField
            label="Catatan"
            optional
            value={note}
            maxLength={NOTE_MAX}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Gaji Desember"
          />
        </div>

        {error && amount ? (
          <p role="alert" className="text-meta text-danger">
            {error}
          </p>
        ) : null}

        <Button type="submit" size="lg" loading={saving} className="w-full">
          {amount ? `Simpan ${formatRupiah(amount)}` : 'Simpan tabungan'}
        </Button>

        {saved && <InlineSuccess key={saved.key} message={`${formatRupiah(saved.amount)} tersimpan.`} onDone={() => setSaved(null)} />}
      </form>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Riwayat per bulan
// ---------------------------------------------------------------------------
function History({
  entries,
  members,
  me,
  summary,
  onUpdate,
  onDelete,
}: {
  entries: SavingsEntry[]
  members: Member[]
  me: Member
  summary: SavingsSummary
  onUpdate: (id: string, input: SavingsInput) => Promise<void>
  onDelete: (id: string) => Promise<void>
}) {
  const [who, setWho] = useState<string>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const confirm = useConfirm<SavingsEntry>()

  const filtered = useMemo(() => (who === 'all' ? entries : entries.filter((e) => e.user_id === who)), [entries, who])
  const months = useMemo(() => groupSavingsByMonth(filtered), [filtered])
  const memberOf = (userId: string) => members.find((mb) => mb.userId === userId)
  const editing = editingId ? entries.find((e) => e.id === editingId) : undefined

  if (entries.length === 0) {
    return (
      <section aria-labelledby="riwayat-tabungan">
        <SectionLabel id="riwayat-tabungan">Riwayat</SectionLabel>
        <EmptyState title="Belum ada setoran" description="Setoran pertamamu akan muncul di sini. Pasanganmu bisa ikut mencatat dari akunnya." />
      </section>
    )
  }

  const options = [
    { value: 'all', label: 'Semua' },
    ...members.map((mb) => ({
      value: mb.userId,
      label: `${memberLabel(mb)} ${formatRupiahShort(summary.byMember[mb.userId]?.total ?? 0)}`,
    })),
  ]

  return (
    <section aria-labelledby="riwayat-tabungan">
      <SectionLabel id="riwayat-tabungan">Riwayat</SectionLabel>
      {members.length > 1 && <ScrollChips label="Tampilkan tabungan milik" options={options} value={who} onChange={setWho} className="mb-2" />}

      {months.length === 0 ? (
        <p className="rounded-card border border-dashed border-border-strong px-5 py-8 text-center text-meta text-ink-muted">Belum ada setoran untuk pilihan ini.</p>
      ) : (
        <Card className="overflow-hidden">
          {months.map((month) => (
            <section key={month.key} aria-label={month.label} className="border-b border-border last:border-b-0">
              <h3 className="flex h-9 items-center justify-between gap-3 border-b border-border bg-surface-muted/60 px-4 text-meta">
                <span className="font-semibold text-ink">{month.label}</span>
                <span className="font-semibold text-ink-muted tabular">+{formatRupiahShort(month.total)}</span>
              </h3>
              <ul className="divide-y divide-border">
                {month.entries.map((entry) => {
                  const owner = memberOf(entry.user_id)
                  const mine = entry.user_id === me.userId
                  const ownerName = owner ? (owner.isMe ? 'Kamu' : firstName(owner.name)) : 'Mantan anggota'
                  const when = dayMonth(entry.saved_on, false)
                  return (
                    <li key={entry.id}>
                      <ListRow
                        leading={
                          owner ? (
                            <MemberAvatar member={owner} size="sm" className="size-7! ring-0!" />
                          ) : (
                            <span className="size-7 shrink-0 rounded-full bg-surface-muted" aria-hidden />
                          )
                        }
                        title={<span className="font-semibold tabular">{formatRupiah(entry.amount)}</span>}
                        meta={
                          <>
                            <span className="sr-only">{ownerName}, </span>
                            {entry.note ? `${when} · ${entry.note}` : when}
                          </>
                        }
                        onClick={mine ? () => setEditingId(entry.id) : undefined}
                        aria-label={mine ? `Ubah setoran ${formatRupiah(entry.amount)}, ${formatDate(entry.saved_on)}` : undefined}
                      />
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </Card>
      )}

      <EditSheet
        entry={editing}
        onClose={() => setEditingId(null)}
        onSave={async (input) => {
          if (!editing) return
          await onUpdate(editing.id, input)
          setEditingId(null)
        }}
        onDelete={() => editing && confirm.ask(editing)}
      />

      <ConfirmDialog
        open={confirm.target != null}
        title="Hapus setoran ini?"
        message={
          confirm.target && (
            <>
              Setoran <strong className="text-ink">{formatRupiah(confirm.target.amount)}</strong> tanggal {formatDate(confirm.target.saved_on)} akan dihapus,
              dan uang terkumpul ikut berkurang.
            </>
          )
        }
        onConfirm={async () => {
          if (!confirm.target) return
          await onDelete(confirm.target.id)
          setEditingId(null)
        }}
        onClose={confirm.close}
      />
    </section>
  )
}

function EditSheet({
  entry,
  onClose,
  onSave,
  onDelete,
}: {
  entry?: SavingsEntry
  onClose: () => void
  onSave: (input: SavingsInput) => Promise<void>
  onDelete: () => void
}) {
  const formId = useId()
  const [saving, setSaving] = useState(false)
  return (
    <Sheet
      open={entry != null}
      onClose={onClose}
      title="Ubah setoran"
      description={entry ? formatDate(entry.saved_on) : undefined}
      footer={
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onDelete} disabled={saving} className="mr-auto px-3! text-danger! hover:bg-danger-soft">
            Hapus
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            Simpan
          </Button>
        </div>
      }
    >
      {entry && <EditForm key={entry.id} formId={formId} entry={entry} saving={saving} setSaving={setSaving} onSave={onSave} />}
    </Sheet>
  )
}

function EditForm({
  formId,
  entry,
  saving,
  setSaving,
  onSave,
}: {
  formId: string
  entry: SavingsEntry
  saving: boolean
  setSaving: (v: boolean) => void
  onSave: (input: SavingsInput) => Promise<void>
}) {
  const today = toDateOnly(new Date())
  const [amount, setAmount] = useState<number | null>(entry.amount)
  const [date, setDate] = useState(entry.saved_on)
  const [note, setNote] = useState(entry.note ?? '')
  const [error, setError] = useState<string | null>(null)

  // Lembar ditutup (berhasil) atau entri berganti: tombol Simpan kembali normal.
  useEffect(() => () => setSaving(false), [setSaving])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!amount || amount <= 0) return setError('Jumlah harus lebih dari 0.')
    if (!date) return setError('Pilih tanggal.')
    setError(null)
    setSaving(true)
    try {
      await onSave({ amount, saved_on: date, note: note.trim() || null })
    } catch {
      setError('Perubahan gagal disimpan. Coba lagi.')
      setSaving(false)
    }
  }

  return (
    <form id={formId} onSubmit={(e) => void submit(e)} noValidate aria-busy={saving || undefined} className="space-y-4">
      <MoneyField label="Jumlah" value={amount} onChange={setAmount} />
      <TextField label="Tanggal" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
      <TextField label="Catatan" optional value={note} maxLength={NOTE_MAX} onChange={(e) => setNote(e.target.value)} />
      {error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
    </form>
  )
}
