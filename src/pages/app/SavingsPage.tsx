import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { CalendarHeart, Coins, Pencil, PiggyBank, RotateCcw, Sparkles, Target } from 'lucide-react'
import { firstName, useWedding, useWorkspace, type Member } from '@/auth/WorkspaceProvider'
import { useSavingsData, type SavingsInput } from '@/hooks/useSavingsData'
import { MemberAvatar } from '@/components/couple/Cover'
import { EASE_OUT, m } from '@/components/motion'
import { Button } from '@/components/ui/Button'
import { PageHero, Section, StarterTemplate, StatPill } from '@/components/ui/Dream'
import { MoneyField, TextField } from '@/components/ui/Field'
import { ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Sheet } from '@/components/ui/Sheet'
import { ConfirmDialog, HelpButton, InlineSuccess, ScrollChips, useConfirm } from '@/components/ui/PageKit'
import { SIDE_TONE, resolveSide } from '@/lib/side'
import { cn } from '@/lib/cn'
import { formatDate, formatDateShort, formatRupiah, formatRupiahShort, parseDateOnly, toDateOnly } from '@/lib/format'
import { groupSavingsByMonth, summarizeSavings, type SavingsSummary } from '@/lib/savings'
import type { SavingsEntry } from '@/lib/database.types'
import { PLAN_NOTE, buildSavingsPlan } from './savings/template'

// Beranda memakai /app/tabungan#catat: id ini harus tetap sama.
const AMOUNT_FIELD_ID = 'tabungan-jumlah'
const QUICK_AMOUNTS = [100_000, 500_000, 1_000_000, 5_000_000]
const NOTE_MAX = 200
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const MILESTONES = [0.25, 0.5, 0.75, 1] as const

const HELP_STEPS = [
  'Isi berapa yang ditabung, atau ketuk salah satu nominal cepat, lalu Simpan.',
  'Tanggal otomatis hari ini. Ketuk Ubah tanggal/catatan untuk menggantinya.',
  'Pasanganmu mencatat tabungannya sendiri dari akunnya.',
  'Ketuk setoranmu di Riwayat untuk mengubah atau menghapusnya.',
]

/** "2026-11-14" → "14 Nov" (tahun ditulis hanya bila bukan tahun ini). */
function dayMonth(value: string, withYearIfOther = true): string {
  const d = parseDateOnly(value)
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
  return withYearIfOther && d.getFullYear() !== new Date().getFullYear() ? `${base} ${d.getFullYear()}` : base
}

type Prefill = { amount: number; note: string; key: number }

export function SavingsPage() {
  const wedding = useWedding()
  const { me, members } = useWorkspace()
  const { state, reload, addEntry, updateEntry, deleteEntry } = useSavingsData(wedding.id)
  const location = useLocation()
  const [prefill, setPrefill] = useState<Prefill | null>(null)

  // Tautan langsung /app/tabungan#catat → kursor siap di kolom jumlah.
  useEffect(() => {
    if (location.hash === '#catat' && state.status === 'ready') focusAmountField()
  }, [location.hash, state.status])

  if (state.status === 'loading') {
    return (
      <div className="space-y-8 lg:space-y-10" aria-busy="true">
        <Skeleton className="h-56 rounded-card lg:h-72" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
          <Skeleton className="h-72 rounded-card lg:col-start-2 lg:row-start-1" />
          <Skeleton className="h-96 rounded-card lg:col-start-1 lg:row-start-1" />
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

  function applyPlan(amount: number) {
    setPrefill((p) => ({ amount, note: PLAN_NOTE, key: (p?.key ?? 0) + 1 }))
    // Tunggu form dipasang ulang dengan nominal saran, lalu arahkan kursor ke sana.
    window.setTimeout(focusAmountField, 60)
  }

  return (
    <div className="space-y-6 lg:space-y-10">
      <PageHero
        eyebrow="Keuangan pernikahan"
        title="Tabungan"
        accent="berdua"
        tone="peach"
        mood="love"
        description="Setiap setoran menambah uang terkumpul di Anggaran dan Beranda."
        aside={summary.target > 0 ? <SavingsRing summary={summary} /> : undefined}
        slot={summary.target > 0 ? undefined : 'tabungan-hero'}
        actions={
          <>
            <Button size="lg" onClick={focusAmountField} icon={<PiggyBank className="size-4" aria-hidden />}>
              Isi celengan
            </Button>
            <HelpButton steps={HELP_STEPS} />
          </>
        }
      >
        <HeroNumbers summary={summary} weddingDate={wedding.wedding_date} entriesCount={entries.length} />
      </PageHero>

      {/* Urutan DOM (celengan → porsi → riwayat) = urutan di HP; layar lebar memindahkan celengan & porsi ke kolom kanan.
          Di xl porsi naik ke atas dan hanya celengan yang menempel, supaya kolom yang menempel tidak lebih tinggi dari layar. */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-x-10 xl:grid-cols-[minmax(0,1fr)_26rem] xl:gap-x-14">
        <div className="flex min-w-0 flex-col gap-10 lg:col-start-2 lg:row-start-1 lg:self-start xl:self-stretch">
          <div className="min-w-0 xl:sticky xl:top-[5.5rem]">
            <CelenganCard
              key={prefill?.key ?? 0}
              me={me}
              lastMine={lastMine}
              onAdd={addEntry}
              initialAmount={prefill?.amount ?? null}
              initialNote={prefill?.note ?? ''}
            />
          </div>
          <div className="min-w-0 xl:order-first">
            <SplitCard summary={summary} members={members} />
          </div>
        </div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <History
            entries={entries}
            members={members}
            me={me}
            summary={summary}
            onUpdate={updateEntry}
            onDelete={deleteEntry}
            onUsePlan={applyPlan}
          />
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
// Hero: angka besar, kalimat rencana per bulan, angka kecil bergaris rambut.
// ---------------------------------------------------------------------------
const heroLine = 'inline-flex max-w-full items-center gap-2 text-meta text-ink'

function HeroNumbers({ summary, weddingDate, entriesCount }: { summary: SavingsSummary; weddingDate: string | null; entriesCount: number }) {
  let line
  if (summary.target <= 0) {
    line = (
      <Link
        to="/app/settings"
        className={cn(heroLine, 'min-h-11 font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary')}
      >
        <Target className="size-4 shrink-0" aria-hidden />
        Atur target tabungan
      </Link>
    )
  } else if (summary.reached) {
    line = (
      <p className={heroLine}>
        <Sparkles className="size-4 shrink-0 text-gold-text" aria-hidden />
        <span>
          Target tabungan <strong className="font-semibold tabular">{formatRupiahShort(summary.target)}</strong> tercapai.
        </span>
      </p>
    )
  } else if (summary.monthlyNeeded != null && weddingDate) {
    line = (
      <p className={heroLine}>
        <CalendarHeart className="size-4 shrink-0 text-gold-text" aria-hidden />
        <span className="min-w-0">
          Sisihkan ± <strong className="font-semibold tabular">{formatRupiahShort(summary.monthlyNeeded)}/bulan</strong> berdua sampai {dayMonth(weddingDate)}
        </span>
      </p>
    )
  } else {
    line = (
      <p className={heroLine}>
        <CalendarHeart className="size-4 shrink-0 text-gold-text" aria-hidden />
        <span className="min-w-0">
          Kurang <strong className="font-semibold tabular">{formatRupiahShort(summary.remaining)}</strong> lagi menuju target
        </span>
      </p>
    )
  }

  return (
    <div>
      <p className="eyebrow">Uang terkumpul</p>
      <m.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: EASE_OUT, delay: 0.2 }}
        className="mt-2 font-num text-[2.125rem] font-medium leading-none tracking-tight text-ink sm:text-[2.5rem] lg:text-[3.25rem]"
      >
        {formatRupiah(summary.collected)}
      </m.p>
      <div className="mt-3">{line}</div>
      <div className="mt-4 grid max-w-xl grid-cols-3 gap-x-4">
        <StatPill size="sm" label="Bulan ini" value={formatRupiahShort(summary.thisMonth)} />
        <StatPill size="sm" label="Target" value={summary.target > 0 ? formatRupiahShort(summary.target) : 'Belum'} />
        {summary.target > 0 && !summary.reached ? (
          <StatPill size="sm" label="Kurang" value={formatRupiahShort(summary.remaining)} />
        ) : (
          <StatPill size="sm" label="Setoran" value={`${entriesCount}x`} />
        )}
      </div>
    </div>
  )
}

/** Cincin progres tipis menuju target, dengan tanda 25/50/75/100% di kelilingnya (layar lebar). */
function SavingsRing({ summary }: { summary: SavingsSummary }) {
  const pct = Math.round(summary.progress * 100)
  return (
    <div className="flex h-full items-center justify-center">
      <div
        role="img"
        aria-label={`${pct}% dari target tabungan ${formatRupiah(summary.target)}`}
        className="relative aspect-square w-[5.25rem] lg:w-full lg:max-w-[15rem]"
      >
        <svg viewBox="0 0 200 200" className="size-full -rotate-90" aria-hidden>
          <circle cx="100" cy="100" r="92" fill="none" stroke="var(--color-gold)" strokeOpacity="0.35" strokeWidth="0.75" />
          <circle cx="100" cy="100" r="80" fill="none" stroke="var(--color-border)" strokeWidth="6" />
          {summary.progress > 0 && (
            <m.circle
              cx="100"
              cy="100"
              r="80"
              fill="none"
              stroke="var(--color-primary)"
              strokeWidth="6"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: summary.progress }}
              transition={{ duration: 1.2, ease: EASE_OUT, delay: 0.35 }}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-lg leading-none text-ink lg:text-[2.75rem]">
            {pct}
            <span className="text-[0.6em] italic text-gold-text">%</span>
          </span>
          <span className="eyebrow mt-2 hidden lg:block">dari {formatRupiahShort(summary.target)}</span>
        </div>
        {MILESTONES.map((ms, i) => {
          const reached = summary.progress >= ms
          const angle = (ms * 360 - 90) * (Math.PI / 180)
          const left = 50 + 46 * Math.cos(angle)
          const top = 50 + 46 * Math.sin(angle)
          return (
            <m.span
              key={ms}
              aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, ease: EASE_OUT, delay: 0.9 + i * 0.12 }}
              style={{ left: `${left}%`, top: `${top}%` }}
              className={cn(
                'absolute hidden h-6 min-w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border px-1.5 text-xs font-semibold tabular lg:flex',
                reached ? 'border-gold bg-gold-soft text-gold-text' : 'border-border bg-canvas text-ink-subtle',
              )}
            >
              {ms * 100}%
            </m.span>
          )
        })}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Celengan: nominal → Simpan. Tanggal default hari ini, catatan opsional.
// ---------------------------------------------------------------------------
const chipPill =
  'flex h-9 items-center gap-1 whitespace-nowrap rounded-full border border-border bg-surface px-3.5 text-meta font-semibold text-ink-muted tabular ' +
  'transition-colors duration-200 group-hover:border-gold/60 group-hover:text-ink ' +
  'group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary'

function CelenganCard({
  me,
  lastMine,
  onAdd,
  initialAmount,
  initialNote,
}: {
  me: Member
  lastMine?: SavingsEntry
  onAdd: (input: SavingsInput) => Promise<SavingsEntry>
  initialAmount: number | null
  initialNote: string
}) {
  const today = toDateOnly(new Date())
  const [amount, setAmount] = useState<number | null>(initialAmount)
  const [date, setDate] = useState(today)
  const [note, setNote] = useState(initialNote)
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
    <m.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.1 }}
      aria-labelledby={formLabelId}
      className="relative rounded-card border border-border/80 bg-surface/60"
    >
      <div className="flex items-start gap-3 border-b border-border/80 px-4 pb-4 pt-5 lg:px-5">
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Setoran baru</p>
          <h2 id={formLabelId} className="mt-1 font-display text-[1.375rem] leading-tight text-ink lg:text-[1.625rem]">
            Isi <span className="text-dream">celengan</span>
          </h2>
          <p className="mt-1 text-meta text-ink-muted">Sedikit demi sedikit, lama-lama jadi pelaminan.</p>
        </div>
        <PiggyBank className="mt-1 size-5 shrink-0 text-gold-text" strokeWidth={1.5} aria-hidden />
      </div>

      <form onSubmit={(e) => void submit(e)} aria-labelledby={formLabelId} noValidate className="space-y-3 p-4 lg:p-5">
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

        {/* HP: satu baris nominal cepat yang bisa digeser, ujung kanan memudar sebagai tanda geser.
            Layar lebar: membungkus di dalam kartu (tidak ada chip terpotong tepi kartu). */}
        <div
          role="group"
          aria-label="Nominal cepat"
          className="-mx-4 -mt-1 flex items-center gap-1.5 overflow-x-auto px-4 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:[mask-image:none] [&::-webkit-scrollbar]:hidden"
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
              <span className={chipPill}>
                <RotateCcw className="size-3.5" aria-hidden />
                Ulangi {formatRupiahShort(lastMine.amount)}
              </span>
            </button>
          )}
          <span className="w-6 shrink-0 lg:hidden" aria-hidden />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 border-y border-border/70 text-meta text-ink-muted">
          <span className="min-w-0 py-2">
            {dateText}, atas nama <strong className="font-semibold text-ink">{firstName(me.name)}</strong>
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

        <div id={moreId} hidden={!moreOpen} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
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

        <Button type="submit" size="lg" loading={saving} className="w-full" icon={<Coins className="size-4" aria-hidden />}>
          {amount ? `Simpan ${formatRupiah(amount)}` : 'Simpan tabungan'}
        </Button>

        {saved && <InlineSuccess key={saved.key} message={`${formatRupiah(saved.amount)} tersimpan.`} onDone={() => setSaved(null)} />}
      </form>
    </m.section>
  )
}

// ---------------------------------------------------------------------------
// Porsi berdua: garis tarik-menarik CPP (biru) dan CPW (rosé), di atas kertas.
// ---------------------------------------------------------------------------
/** Bulatkan persen dengan metode sisa terbesar agar totalnya tetap 100. */
function roundedShares(values: number[]): number[] {
  if (values.length === 0) return []
  const floors = values.map((v) => Math.floor(v))
  let rest = Math.round(values.reduce((a, v) => a + v, 0)) - floors.reduce((a, v) => a + v, 0)
  const order = values.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac)
  for (const { i } of order) {
    if (rest <= 0) break
    floors[i] = (floors[i] ?? 0) + 1
    rest--
  }
  return floors
}

function SplitCard({ summary, members }: { summary: SavingsSummary; members: Member[] }) {
  // members sudah berurutan CPP lalu CPW (sortCouple).
  const rows = members.map((mb) => {
    const s = summary.byMember[mb.userId]
    return { member: mb, side: resolveSide(mb), total: s?.total ?? 0, count: s?.count ?? 0 }
  })
  const sum = rows.reduce((acc, r) => acc + r.total, 0)
  const pctOf = (v: number) => (sum > 0 ? (v / sum) * 100 : 100 / Math.max(rows.length, 1))
  // Persen bulat yang selalu berjumlah 100 (sisa pembulatan ke pecahan terbesar), mis. 38% + 62%, bukan 38% + 63%.
  const shares = roundedShares(rows.map((r) => pctOf(r.total)))
  const first = rows[0]
  const junction = rows.length > 1 && first ? pctOf(first.total) : null

  return (
    <Section eyebrow={sum > 0 ? `Total setoran ${formatRupiahShort(sum)}` : 'Siapa yang mulai duluan?'} title="Porsi berdua">
      {rows.length > 0 && (
        <div
          className="relative"
          role="img"
          aria-label={rows.map((r, i) => `${r.member.isMe ? 'Kamu' : firstName(r.member.name)} ${shares[i]}%`).join(', ')}
        >
          <div className="flex h-1.5 gap-px overflow-hidden rounded-full bg-border/70" aria-hidden>
            {rows.map((r, i) => (
              <m.div
                key={r.member.userId}
                initial={{ width: 0 }}
                animate={{ width: `${pctOf(r.total)}%` }}
                transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.25 + i * 0.1 }}
                className={cn('h-full', SIDE_TONE[r.side].bg, sum === 0 && 'opacity-20')}
              />
            ))}
          </div>
          {junction != null && sum > 0 && (
            <m.span
              aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, ease: EASE_OUT, delay: 1 }}
              style={{ left: `${junction}%` }}
              className="absolute top-1/2 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-gold"
            />
          )}
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-x-4">
        {rows.map((r, i) => (
          <div key={r.member.userId} className="min-w-0 border-l border-border pl-3">
            <div className="flex items-center gap-2">
              <span className={cn('size-1.5 shrink-0 rounded-full', SIDE_TONE[r.side].bg)} aria-hidden />
              <MemberAvatar member={r.member} size="sm" className="size-6!" />
              <span className="truncate text-meta font-semibold text-ink">{r.member.isMe ? 'Kamu' : firstName(r.member.name)}</span>
            </div>
            <p className="mt-1.5 truncate font-num text-lg font-semibold text-ink">{formatRupiahShort(r.total)}</p>
            <p className="truncate text-xs text-ink-muted tabular">
              {shares[i]}% · {r.count} setoran
            </p>
          </div>
        ))}
        {rows.length < 2 && (
          <div className="flex min-w-0 items-center border-l border-dashed border-border-strong pl-3 text-xs text-ink-muted">Pasangan belum bergabung</div>
        )}
      </div>

      {summary.initialFunds > 0 && (
        <p className="mt-4 flex min-h-11 items-center justify-between gap-3 border-t border-border/70 text-meta">
          <span className="flex items-center gap-2 text-ink-muted">
            <span className="size-1.5 rounded-full bg-gold" aria-hidden />
            Dana awal
          </span>
          <span className="font-semibold text-ink tabular">{formatRupiahShort(summary.initialFunds)}</span>
        </p>
      )}
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Riwayat per bulan (garis waktu, isi bulan berupa grid kecil)
// ---------------------------------------------------------------------------
/** Kolom buku tabungan di layar lebar: tanggal · oleh · catatan · jumlah · ubah. */
const ledgerGrid = 'lg:grid-cols-[5.5rem_minmax(0,11rem)_minmax(0,1fr)_9rem_1.25rem] lg:gap-6'

function History({
  entries,
  members,
  me,
  summary,
  onUpdate,
  onDelete,
  onUsePlan,
}: {
  entries: SavingsEntry[]
  members: Member[]
  me: Member
  summary: SavingsSummary
  onUpdate: (id: string, input: SavingsInput) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onUsePlan: (amount: number) => void
}) {
  const [who, setWho] = useState<string>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const confirm = useConfirm<SavingsEntry>()

  const filtered = useMemo(() => (who === 'all' ? entries : entries.filter((e) => e.user_id === who)), [entries, who])
  const months = useMemo(() => groupSavingsByMonth(filtered), [filtered])
  const memberOf = (userId: string) => members.find((mb) => mb.userId === userId)
  const editing = editingId ? entries.find((e) => e.id === editingId) : undefined

  if (entries.length === 0) {
    const plan = buildSavingsPlan(summary, members.length)
    const people = Math.max(members.length, 1)
    return (
      <section aria-labelledby="riwayat-tabungan">
        <h2 id="riwayat-tabungan" className="sr-only">
          Riwayat
        </h2>
        <StarterTemplate
          tone="peach"
          mood="love"
          title="Rencana nabung bulanan"
          description={
            plan.fromTarget
              ? `Biar target ${formatRupiahShort(summary.target)} tercapai sebelum hari H.`
              : 'Contoh setoran rutin. Atur target di Pengaturan biar hitungannya pas.'
          }
          items={plan.months.map((mo) => ({
            icon: <CalendarHeart aria-hidden />,
            title: mo.label,
            meta: people > 1 ? `± ${formatRupiahShort(mo.perPerson)} per orang` : 'Setoranmu',
            trailing: formatRupiahShort(mo.total),
          }))}
          applyLabel={`Isi celengan ${formatRupiahShort(plan.myShare)}`}
          onApply={() => onUsePlan(plan.myShare)}
        />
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
    <Section
      id="riwayat-tabungan"
      eyebrow={`${entries.length} setoran`}
      title={
        <>
          Buku <span className="text-dream">tabungan</span>
        </>
      }
    >
      {members.length > 1 && <ScrollChips label="Tampilkan tabungan milik" options={options} value={who} onChange={setWho} />}

      {months.length === 0 ? (
        <p className="border-b border-border/70 py-6 text-meta text-ink-muted">Belum ada setoran untuk pilihan ini.</p>
      ) : (
        <m.div key={who} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE_OUT }}>
          {/* Kepala kolom buku (layar lebar) */}
          <div aria-hidden className={cn(ledgerGrid, 'hidden border-b border-border-strong/70 pb-2.5 pt-2 lg:grid')}>
            <span className="eyebrow">Tanggal</span>
            <span className="eyebrow">Oleh</span>
            <span className="eyebrow">Catatan</span>
            <span className="eyebrow text-right">Jumlah</span>
            <span />
          </div>
          <ol>
            {months.map((month, mi) => (
              <m.li
                key={month.key}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EASE_OUT, delay: Math.min(mi, 6) * 0.05 }}
              >
                <section aria-label={month.label}>
                  {/* Layar lebar: subtotal bulan di jalur Jumlah (sejajar angka di bawahnya), jalur pensil dibiarkan kosong. */}
                  <h3
                    className={cn(
                      ledgerGrid,
                      'flex items-baseline justify-between gap-3 border-b border-border pb-2 pt-6 lg:grid',
                    )}
                  >
                    <span className="font-display text-lg text-ink lg:col-span-3 lg:text-xl">{month.label}</span>
                    <span className="whitespace-nowrap text-meta font-semibold text-success tabular lg:text-right">
                      +{formatRupiahShort(month.total)}
                      <span className="ml-1.5 font-normal text-ink-muted">· {month.entries.length}x</span>
                    </span>
                    <span className="hidden lg:block" aria-hidden />
                  </h3>
                  <ul>
                    {month.entries.map((entry) => {
                      const owner = memberOf(entry.user_id)
                      const mine = entry.user_id === me.userId
                      const ownerName = owner ? (owner.isMe ? 'Kamu' : firstName(owner.name)) : 'Mantan anggota'
                      const when = dayMonth(entry.saved_on, false)
                      const content = (
                        <>
                          <span className="hidden text-sm text-ink-muted tabular lg:block">{when}</span>
                          <span className="flex min-w-0 items-center gap-2.5">
                            {owner ? (
                              <MemberAvatar member={owner} size="sm" className="size-8! lg:size-7!" />
                            ) : (
                              <span className="size-8 shrink-0 rounded-full bg-surface-muted lg:size-7" aria-hidden />
                            )}
                            <span className="hidden truncate text-sm text-ink lg:block">{ownerName}</span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-ink tabular lg:hidden">{formatRupiah(entry.amount)}</span>
                            <span className="block truncate text-xs text-ink-muted lg:hidden">
                              <span className="sr-only">{ownerName}, </span>
                              {entry.note ? `${when} · ${entry.note}` : when}
                            </span>
                            <span className="hidden truncate text-sm text-ink-muted lg:block">{entry.note || '–'}</span>
                          </span>
                          <span className="hidden text-right font-semibold text-ink tabular lg:block">{formatRupiah(entry.amount)}</span>
                        </>
                      )
                      const row = cn(ledgerGrid, 'flex min-h-14 w-full items-center gap-3 py-2 text-left lg:grid lg:min-h-12')
                      return (
                        <li key={entry.id} className="border-b border-border/60">
                          {mine ? (
                            <button
                              type="button"
                              onClick={() => setEditingId(entry.id)}
                              aria-label={`Ubah setoran ${formatRupiah(entry.amount)}, ${formatDate(entry.saved_on)}`}
                              className={cn(
                                row,
                                'group cursor-pointer transition-colors hover:bg-surface-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
                              )}
                            >
                              {content}
                              <Pencil className="size-4 shrink-0 justify-self-end text-ink-subtle transition-colors group-hover:text-primary" aria-hidden />
                            </button>
                          ) : (
                            <div className={row}>
                              {content}
                              <span className="size-4 shrink-0" aria-hidden />
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </section>
              </m.li>
            ))}
          </ol>
        </m.div>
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
    </Section>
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
