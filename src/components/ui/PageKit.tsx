/**
 * Pola bersama halaman perencanaan (Anggaran, Vendor, Checklist, Tamu, Rundown, Tabungan).
 * Struktur tetap: PageHeader (judul + aksi + tombol ? bantuan), satu SummaryCard dengan angka jawaban,
 * filter ScrollChips, lalu daftar ListCard berisi ListRow. Detail dan ubah dibuka di Sheet.
 * Lihat design-system/wedding-planner-indonesia/MASTER.md, "Pola halaman perencanaan".
 */
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { Link, type LinkProps } from 'react-router'
import { AlertTriangle, Check, ChevronDown, ChevronRight, CircleHelp, Plus, Search, X } from 'lucide-react'
import { AnimatePresence, EASE_OUT, SPRING, m } from '@/components/motion'
import { cn } from '@/lib/cn'
import { Card } from './Card'
import { Button } from './Button'
import { Sheet } from './Sheet'
import { TextReveal } from './Dream'

// ---------------------------------------------------------------------------
// Kepala halaman + bantuan
// ---------------------------------------------------------------------------

export function PageHeader({
  title,
  description,
  meta,
  actions,
  help,
}: {
  title: ReactNode
  /** Hanya tampil di desktop (>=1024px), satu baris. Di HP layar menjelaskan dirinya sendiri. */
  description?: ReactNode
  /** Baris kecil di bawah judul di semua lebar, mis. "12 dari 40 tugas beres". */
  meta?: ReactNode
  actions?: ReactNode
  /** Langkah "Cara pakai"; tampil sebagai tombol ? yang membuka lembar bantuan. */
  help?: ReactNode[]
}) {
  return (
    <header className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        {typeof title === 'string' ? (
          <TextReveal text={title} className="font-display text-[2rem] font-normal leading-[1.05] tracking-tight text-ink lg:text-[3.25rem]" />
        ) : (
          <h1 className="font-display text-[2rem] font-normal leading-[1.05] tracking-tight text-ink lg:text-[3.25rem]">{title}</h1>
        )}
        {meta && <div className="mt-1 text-meta text-ink-muted tabular">{meta}</div>}
        {description && <p className="mt-1 max-w-2xl text-meta text-ink-muted lg:text-body">{description}</p>}
      </div>
      {(help?.length || actions) && (
        <div className="flex shrink-0 items-center gap-2">
          {help && help.length > 0 && <HelpButton steps={help} />}
          {actions}
        </div>
      )}
    </header>
  )
}

/** Tombol ? 44px yang membuka lembar berisi langkah bernomor. */
export function HelpButton({ steps, title = 'Cara pakai' }: { steps: ReactNode[]; title?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={title}
        aria-haspopup="dialog"
        title={title}
        className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-subtle shadow-[inset_0_0_0_1px_var(--color-border-strong)] transition-[color,background-color] duration-300 hover:bg-surface hover:text-primary lg:size-10"
      >
        <CircleHelp className="size-5" aria-hidden />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <ol className="list-decimal space-y-2 pl-5 text-body text-ink">
          {steps.map((step, i) => (
            <li key={i} className="pl-1 marker:text-ink-subtle">
              {step}
            </li>
          ))}
        </ol>
      </Sheet>
    </>
  )
}

/**
 * @deprecated Panduan tidak lagi tampil sebagai kotak di halaman. Berikan langkahnya ke
 * `PageHeader help={steps}` (tombol ? membuka lembar bantuan). Komponen ini sengaja tidak merender apa pun.
 */
export function HowTo(_props: { id: string; steps: ReactNode[] }): null {
  return null
}

// ---------------------------------------------------------------------------
// Ringkasan angka
// ---------------------------------------------------------------------------

export type BarTone = 'primary' | 'gold' | 'cpp' | 'cpw' | 'success' | 'danger' | 'muted'

const barToneClass: Record<BarTone, string> = {
  primary: 'bg-primary',
  gold: 'bg-gold',
  cpp: 'bg-cpp',
  cpw: 'bg-cpw',
  success: 'bg-success',
  danger: 'bg-danger',
  muted: 'bg-border-strong',
}

export type StackSegment = { value: number; tone: BarTone; label: string }

/** Bar bertumpuk tipis. Lebar tiap segmen = nilai / total; total segmen tidak pernah lebih dari 100%. */
export function StackBar({ segments, total, label, className }: { segments: StackSegment[]; total: number; label: string; className?: string }) {
  let used = 0
  const widths = segments.map((s) => {
    const raw = total > 0 ? (Math.max(s.value, 0) / total) * 100 : 0
    const w = Math.min(raw, Math.max(100 - used, 0))
    used += w
    return w
  })
  const description = `${label}: ${segments
    .map((s, i) => `${s.label} ${Math.round(widths[i] ?? 0)}%`)
    .join(', ')}`
  return (
    <m.div
      role="img"
      aria-label={description}
      className={cn('flex h-1.5 w-full origin-left gap-px overflow-hidden rounded-full bg-surface-muted', className)}
      initial={{ scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ duration: 0.6, ease: EASE_OUT }}
    >
      {segments.map((s, i) => (
        <div key={i} className={cn('h-full rounded-full', barToneClass[s.tone])} style={{ width: `${widths[i] ?? 0}%` }} />
      ))}
    </m.div>
  )
}

export type SummaryRow = { label: ReactNode; value: ReactNode; dot?: BarTone; tone?: 'ink' | 'danger' | 'muted' }

/** Satu angka jawaban per layar: label, nilai besar, bar, rincian baris, satu catatan. */
export function SummaryCard({
  label,
  value,
  tone = 'ink',
  sub,
  bar,
  rows,
  note,
  to,
  className,
}: {
  label: ReactNode
  value: ReactNode
  tone?: 'ink' | 'danger'
  sub?: ReactNode
  bar?: { segments: StackSegment[]; total: number; label: string }
  rows?: SummaryRow[]
  note?: ReactNode
  /** Seluruh kartu menjadi tautan. */
  to?: string
  className?: string
}) {
  const body = (
    <>
      <p className="eyebrow relative">{label}</p>
      <p className={cn('relative mt-1 break-words font-num text-money font-semibold lg:text-money-lg', tone === 'danger' ? 'text-danger' : 'text-ink')}>
        {value}
      </p>
      {sub && <p className="relative mt-1 text-meta text-ink-muted">{sub}</p>}
      {bar && <StackBar className="relative mt-3" segments={bar.segments} total={bar.total} label={bar.label} />}
      {rows && rows.length > 0 && (
        <dl className="relative mt-3 divide-y divide-border/70 text-sm">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <dt className="flex min-w-0 items-center gap-2 text-ink-muted">
                {r.dot && <span className={cn('size-2 shrink-0 rounded-full', barToneClass[r.dot])} aria-hidden />}
                <span className="truncate">{r.label}</span>
              </dt>
              <dd
                className={cn(
                  'shrink-0 text-right font-semibold tabular',
                  r.tone === 'danger' ? 'text-danger' : r.tone === 'muted' ? 'text-ink-muted' : 'text-ink',
                )}
              >
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {note && <div className="relative mt-3 text-meta text-ink">{note}</div>}
    </>
  )

  if (to) {
    return (
      <Link
        to={to}
        className={cn(
          'lift relative block overflow-hidden rounded-card border border-border/80 bg-surface/60 p-5 lg:p-7',
          className,
        )}
      >
        {body}
      </Link>
    )
  }
  return <Card className={cn('relative overflow-hidden p-5 lg:p-7', className)}>{body}</Card>
}

/** Satu angka ringkasan dengan label (pola lama; untuk halaman baru pakai SummaryCard). */
export function Stat({ label, value, hint, tone = 'ink', icon }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'ink' | 'primary' | 'success' | 'warning' | 'danger'; icon?: ReactNode }) {
  const toneClass = { ink: 'text-ink', primary: 'text-primary', success: 'text-success', warning: 'text-warning', danger: 'text-danger' }[tone]
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-meta text-ink-muted">
        {icon}
        {label}
      </p>
      <p className={cn('mt-0.5 font-num text-xl font-semibold tabular lg:text-2xl', toneClass)}>{value}</p>
      {hint && <p className="text-xs text-ink-subtle">{hint}</p>}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Daftar
// ---------------------------------------------------------------------------

/** Label bagian di atas daftar (sans, kalimat biasa, tanpa huruf kapital semua). */
export function SectionLabel({ children, action, id, className }: { children: ReactNode; action?: ReactNode; id?: string; className?: string }) {
  return (
    <div className={cn('mb-2 flex min-h-6 items-center justify-between gap-3', className)}>
      <h2 id={id} className="font-display text-lg leading-tight text-ink lg:text-xl">
        {children}
      </h2>
      {action && (
        <div className="-my-2.5 -mr-1 shrink-0 text-meta font-semibold text-primary [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center [&>a]:px-1 [&>a:hover]:underline [&>button]:inline-flex [&>button]:min-h-11 [&>button]:cursor-pointer [&>button]:items-center [&>button]:px-1 [&>button:hover]:underline">
          {action}
        </div>
      )}
    </div>
  )
}

/** Satu kartu berisi baris-baris bergaris pemisah. */
export function ListCard({ children, className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <Card className={cn('divide-y divide-border/60 overflow-hidden', className)} {...rest}>
      {children}
    </Card>
  )
}

const rowBase =
  'flex w-full min-h-14 items-center gap-3 px-4 py-3 text-left transition-colors ' +
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary focus-visible:rounded-none'

/**
 * Baris daftar penuh lebar (target sentuh >=56px). Menjadi <Link> bila `to`, <button> bila `onClick`,
 * selain itu <div>. Satu nilai di kanan, tanpa badge.
 */
export function ListRow({
  title,
  meta,
  leading,
  trailing,
  onClick,
  to,
  chevron,
  titleLines = 1,
  metaLines = 1,
  className,
  id,
  'aria-label': ariaLabel,
}: {
  title: ReactNode
  meta?: ReactNode
  leading?: ReactNode
  trailing?: ReactNode
  onClick?: () => void
  to?: LinkProps['to']
  chevron?: boolean
  titleLines?: 1 | 2
  metaLines?: 1 | 2
  className?: string
  id?: string
  'aria-label'?: string
}) {
  const interactive = Boolean(onClick || to)
  const content = (
    <>
      {leading && <span className="flex shrink-0 items-center">{leading}</span>}
      <span className="block min-w-0 flex-1">
        <span className={cn('block text-body font-medium text-ink', titleLines === 2 ? 'line-clamp-2' : 'truncate')}>{title}</span>
        {meta && <span className={cn('mt-0.5 block text-meta text-ink-muted', metaLines === 2 ? 'line-clamp-2' : 'truncate')}>{meta}</span>}
      </span>
      {trailing != null && trailing !== false && <span className="shrink-0 text-right text-sm font-semibold text-ink tabular">{trailing}</span>}
      {chevron && <ChevronRight className="size-4 shrink-0 text-ink-subtle transition-transform duration-300 group-hover/row:translate-x-1 group-hover/row:text-primary" aria-hidden />}
    </>
  )
  const cls = cn(rowBase, 'group/row', interactive && 'cursor-pointer hover:bg-surface-muted/70', className)
  if (to != null) {
    return (
      <Link to={to} id={id} aria-label={ariaLabel} className={cls}>
        {content}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button type="button" id={id} aria-label={ariaLabel} onClick={onClick} className={cls}>
        {content}
      </button>
    )
  }
  return (
    <div id={id} aria-label={ariaLabel} className={cls}>
      {content}
    </div>
  )
}

/** Baris tombol "+ Tambah ..." di bawah daftar (bukan kotak putus-putus). */
export function AddRow({ label, onClick, className }: { label: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group/add flex min-h-12 w-full cursor-pointer items-center gap-2 px-4 text-left text-sm font-semibold text-primary transition-colors hover:bg-surface-muted/70',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
        className,
      )}
    >
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-primary/30 transition-transform duration-300 group-hover/add:rotate-90">
        <Plus className="size-3.5" aria-hidden />
      </span>
      {label}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Pilihan
// ---------------------------------------------------------------------------

export type ChipOption<T extends string> = { value: T; label: string; count?: number }

/** Pindah pilihan dengan panah kiri/kanan (pola radiogroup/tablist). */
function useRovingKeys<T extends string>(values: T[], value: T, onChange: (v: T) => void) {
  return (e: KeyboardEvent<HTMLElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End']
    if (!keys.includes(e.key) || values.length === 0) return
    e.preventDefault()
    const idx = Math.max(values.indexOf(value), 0)
    let next = idx
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % values.length
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + values.length) % values.length
    if (e.key === 'Home') next = 0
    if (e.key === 'End') next = values.length - 1
    const nextValue = values[next]
    if (nextValue === undefined) return
    onChange(nextValue)
    const buttons = e.currentTarget.querySelectorAll<HTMLElement>('[data-roving]')
    buttons[next]?.focus()
  }
}

/** Grup pilihan satu yang membungkus ke baris baru (untuk form dan lembar). */
export function ChipGroup<T extends string>({ label, options, value, onChange, className }: { label: string; options: ChipOption<T>[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('flex flex-wrap gap-2', className)}>
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full border px-3.5 text-meta font-semibold transition-colors',
              active ? 'border-primary bg-primary text-on-primary' : 'border-border-strong/70 bg-transparent text-ink-muted hover:border-ink/40 hover:text-ink',
            )}
          >
            {opt.label}
            {opt.count != null && <span className="ml-0.5 tabular opacity-70">{opt.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Deretan chip satu baris yang bisa digeser (filter utama halaman). Tidak membungkus; tepi kanan memudar.
 * Chip = pil 32px di dalam area sentuh 44px.
 */
export function ScrollChips<T extends string>({
  label,
  options,
  value,
  onChange,
  trailing,
  className,
  inSheet = false,
}: {
  label: string
  options: ChipOption<T>[]
  value: T
  onChange: (v: T) => void
  trailing?: ReactNode
  className?: string
  /** Di dalam Sheet: tepi geser mengikuti padding badan Sheet (px-5), bukan padding halaman. */
  inSheet?: boolean
}) {
  const chipId = useId()
  const onKeyDown = useRovingKeys(
    options.map((o) => o.value),
    value,
    onChange,
  )
  return (
    <div
      className={cn(
        'flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        inSheet ? '-mx-5 px-5' : '-mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0',
        '[mask-image:linear-gradient(to_right,black_85%,transparent)]',
        className,
      )}
    >
      <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className="flex shrink-0 items-center gap-1.5">
        {options.map((opt) => {
          const active = opt.value === value
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              data-roving
              onClick={() => onChange(opt.value)}
              className="group flex min-h-11 shrink-0 cursor-pointer items-center focus-visible:outline-none"
            >
              <span
                className={cn(
                  'relative flex h-9 items-center whitespace-nowrap rounded-full px-4 text-meta font-semibold transition-[color,background-color,transform] duration-200',
                  'group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary',
                  active ? 'text-on-primary' : 'text-ink-muted shadow-[inset_0_0_0_1px_var(--color-border-strong)] group-hover:text-ink group-hover:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-ink)_40%,transparent)]',
                )}
              >
                {active && <m.span layoutId={`chip-${chipId}`} transition={SPRING} className="absolute inset-0 rounded-full bg-primary" aria-hidden />}
                <span className="relative">{opt.label}</span>
                {opt.count != null && <span className="relative ml-1 tabular opacity-75">{opt.count}</span>}
              </span>
            </button>
          )
        })}
      </div>
      {trailing && <div className="flex shrink-0 items-center gap-1.5">{trailing}</div>}
      {/* Ruang kosong agar chip terakhir tidak tertutup efek pudar. */}
      <span className="w-8 shrink-0" aria-hidden />
    </div>
  )
}

export type SegmentOption<T extends string> = { value: T; label: ReactNode; sub?: ReactNode }

/** Kontrol segmen penuh lebar. Dengan `asTabs` menjadi tablist (id tab `${idPrefix}-${value}`). */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  asTabs,
  className,
}: {
  label: string
  options: SegmentOption<T>[]
  value: T
  onChange: (v: T) => void
  asTabs?: { idPrefix: string; panelId: string }
  className?: string
}) {
  const layoutId = useId()
  const hasSub = options.some((o) => o.sub != null)
  // 3+ segmen di HP 375px di dalam lembar hanya ~60 sampai 95px per segmen ("Tidak datang", "Dihubungi", "Bayu (kamu)"):
  // huruf dan padding dirapatkan agar label tidak terpotong.
  const dense = options.length >= 3
  const onKeyDown = useRovingKeys(
    options.map((o) => o.value),
    value,
    onChange,
  )
  return (
    <div
      role={asTabs ? 'tablist' : 'radiogroup'}
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn('flex w-full gap-1 rounded-full bg-surface-muted p-1', className)}
    >
      {options.map((opt) => {
        const active = opt.value === value
        const a11y = asTabs
          ? { role: 'tab', id: `${asTabs.idPrefix}-${opt.value}`, 'aria-selected': active, 'aria-controls': asTabs.panelId }
          : { role: 'radio', 'aria-checked': active }
        return (
          <button
            key={opt.value}
            type="button"
            {...a11y}
            tabIndex={active ? 0 : -1}
            data-roving
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center rounded-full text-center transition-colors',
              dense ? 'px-1' : 'px-2',
              'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
              hasSub ? 'min-h-14 py-1.5' : 'min-h-11',
              active ? 'text-ink' : 'text-ink-muted hover:text-ink',
            )}
          >
            {active && (
              <m.span layoutId={`seg-${layoutId}`} transition={SPRING} className="absolute inset-0 rounded-full bg-surface shadow-[0_2px_8px_-4px_rgb(31_26_23/0.25)]" aria-hidden />
            )}
            <span className={cn('relative block max-w-full truncate font-semibold', dense ? 'text-meta lg:text-sm' : 'text-sm')}>{opt.label}</span>
            {opt.sub != null && <span className="relative block max-w-full truncate text-xs tabular text-ink-muted">{opt.sub}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** Bagian yang bisa dibuka-tutup (satu tingkat). `storageKey` mengingat status per browser. */
export function Disclosure({
  summary,
  meta,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  storageKey,
  children,
  className,
  buttonClassName,
}: {
  summary: ReactNode
  meta?: ReactNode
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  storageKey?: string
  children: ReactNode
  className?: string
  buttonClassName?: string
}) {
  const contentId = useId()
  const [inner, setInner] = useState(() => {
    if (storageKey) {
      try {
        const saved = localStorage.getItem(storageKey)
        if (saved === '1') return true
        if (saved === '0') return false
      } catch {
        /* storage tidak tersedia */
      }
    }
    return defaultOpen
  })
  const open = openProp ?? inner

  function toggle() {
    const next = !open
    if (openProp === undefined) setInner(next)
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, next ? '1' : '0')
      } catch {
        /* abaikan */
      }
    }
    onOpenChange?.(next)
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={contentId}
        className={cn(
          'flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 text-left transition-colors hover:bg-surface-muted/60',
          'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
          buttonClassName,
        )}
      >
        <span className="min-w-0 flex-1 truncate text-section font-semibold text-ink">{summary}</span>
        {meta != null && <span className="shrink-0 text-meta text-ink-muted tabular">{meta}</span>}
        <ChevronDown className={cn('size-4 shrink-0 text-ink-subtle transition-transform duration-200', open && 'rotate-180')} aria-hidden />
      </button>
      <div id={contentId} hidden={!open}>
        {children}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Umpan balik
// ---------------------------------------------------------------------------

export type SnackbarProps = {
  open: boolean
  message: ReactNode
  actionLabel?: string
  onAction?: () => void
  onClose: () => void
  duration?: number
  /** Ganti nilainya untuk memulai ulang hitungan waktu saat pesan baru muncul. */
  resetKey?: number | string
}

/** Pesan singkat di bawah layar (di atas bottom nav) dengan aksi opsional, mis. "Urungkan". */
export function Snackbar({ open, message, actionLabel, onAction, onClose, duration = 4000, resetKey }: SnackbarProps) {
  const [paused, setPaused] = useState(false)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open || paused) return
    const t = window.setTimeout(() => onCloseRef.current(), duration)
    return () => window.clearTimeout(t)
  }, [open, paused, duration, resetKey])

  useEffect(() => {
    if (!open) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    if (!open) setPaused(false)
  }, [open])

  return (
    <div
      aria-live="polite"
      role="status"
      className="pointer-events-none fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom)+0.75rem)] left-4 right-4 z-50 lg:bottom-6 lg:left-auto lg:w-96"
    >
      <AnimatePresence>
        {open && (
          <m.div
            key={resetKey ?? 'snackbar'}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className="pointer-events-auto flex min-h-12 items-center gap-3 rounded-xl bg-ink px-4 text-sm text-white shadow-pop"
          >
            <span className="min-w-0 flex-1 py-2">{message}</span>
            {actionLabel && onAction && (
              <button
                type="button"
                onClick={() => {
                  onAction()
                  onCloseRef.current()
                }}
                className="-mr-2 min-h-11 shrink-0 cursor-pointer rounded-lg px-2 font-semibold text-gold-on-dark hover:underline"
              >
                {actionLabel}
              </button>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** const snack = useSnackbar(); snack.show('Ditandai beres', { label: 'Urungkan', onAction }); <Snackbar {...snack.props} /> */
export function useSnackbar() {
  const [state, setState] = useState<{ open: boolean; message: ReactNode; actionLabel?: string; onAction?: () => void; resetKey: number }>({
    open: false,
    message: '',
    resetKey: 0,
  })
  const show = useCallback((message: ReactNode, action?: { label: string; onAction: () => void }) => {
    setState((s) => ({ open: true, message, actionLabel: action?.label, onAction: action?.onAction, resetKey: s.resetKey + 1 }))
  }, [])
  const close = useCallback(() => setState((s) => ({ ...s, open: false })), [])
  const props: SnackbarProps = {
    open: state.open,
    message: state.message,
    actionLabel: state.actionLabel,
    onAction: state.onAction,
    onClose: close,
    resetKey: state.resetKey,
  }
  return { props, show, close }
}

/** Baris "tersimpan" kecil yang hilang sendiri setelah 4 detik. */
export function InlineSuccess({ message, onDone, className }: { message: ReactNode; onDone: () => void; className?: string }) {
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone
  useEffect(() => {
    const t = window.setTimeout(() => onDoneRef.current(), 4000)
    return () => window.clearTimeout(t)
  }, [message])
  return (
    <p role="status" className={cn('flex items-center gap-1.5 text-meta text-success', className)}>
      <Check className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  )
}

// ---------------------------------------------------------------------------
// Input kecil
// ---------------------------------------------------------------------------

export function SearchInput({ value, onChange, placeholder, label, className, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; className?: string; autoFocus?: boolean }) {
  const id = useId()
  return (
    <div className={cn('relative', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
      <input
        id={id}
        type="search"
        value={value}
        autoFocus={autoFocus}
        data-autofocus={autoFocus || undefined}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-border bg-surface pl-10 pr-11 text-base text-ink placeholder:text-ink-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 lg:text-sm"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Hapus pencarian"
          className="absolute right-0 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-ink-subtle hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  )
}

export function SelectFilter({ label, value, onChange, children, className }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode; className?: string }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full cursor-pointer rounded-xl border border-border bg-surface px-3 text-base font-medium text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 lg:text-sm"
      >
        {children}
      </select>
    </div>
  )
}

type IconButtonProps = Omit<ComponentProps<'button'>, 'onClick' | 'children' | 'className' | 'type'> & {
  label: string
  onClick: () => void
  children: ReactNode
  tone?: 'neutral' | 'danger'
  className?: string
}

/** Tombol ikon dengan label aksesibel dan target sentuh 44px (40px di desktop). */
export function IconButton({ label, onClick, children, tone = 'neutral', className, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      {...rest}
      className={cn(
        // cn tidak menggabungkan kelas Tailwind: jangan pasang inline-flex jika pemanggil ingin `hidden`.
        !className?.split(' ').includes('hidden') && 'inline-flex',
        'size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink-subtle transition-colors lg:size-10',
        tone === 'danger' ? 'hover:bg-danger-soft hover:text-danger' : 'hover:bg-surface-muted hover:text-ink',
        className,
      )}
    >
      {children}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Konfirmasi
// ---------------------------------------------------------------------------

/**
 * Dialog konfirmasi untuk aksi yang tidak bisa dibatalkan (pengganti window.confirm).
 * Memakai <dialog>.showModal() agar tetap di atas Sheet yang sedang terbuka.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Ya, hapus',
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel?: string
  onConfirm: () => Promise<void> | void
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const busyRef = useRef(busy)
  busyRef.current = busy
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return
    const opener = document.activeElement
    if (!dialog.open) dialog.showModal()
    cancelRef.current?.focus()
    return () => {
      if (dialog.open) dialog.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [open])

  if (!open) return null

  async function handleConfirm() {
    setBusy(true)
    setFailed(false)
    try {
      await onConfirm()
      onClose()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  const requestClose = () => {
    if (busyRef.current) return
    setFailed(false)
    onCloseRef.current()
  }

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        requestClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose()
      }}
      className="m-0 mt-auto max-h-none w-full max-w-none bg-transparent p-4 backdrop:bg-ink/50 sm:m-auto sm:max-w-md"
    >
      <div className="animate-fade-up w-full rounded-3xl border border-border bg-surface p-5 shadow-pop sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-danger-soft text-danger">
            <AlertTriangle className="size-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <h2 id={titleId} className="font-semibold text-ink">
              {title}
            </h2>
            <div className="mt-1 text-sm text-ink-muted">{message}</div>
            {failed && (
              <p role="alert" className="mt-2 text-meta font-medium text-danger">
                Gagal. Cek internetmu lalu coba lagi.
              </p>
            )}
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button ref={cancelRef} variant="secondary" onClick={requestClose} disabled={busy}>
            Batal
          </Button>
          <Button variant="danger" loading={busy} onClick={() => void handleConfirm()}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  )
}

/** Hook kecil untuk menyimpan item yang akan dihapus. */
export function useConfirm<T>() {
  const [target, setTarget] = useState<T | null>(null)
  return { target, ask: setTarget, close: () => setTarget(null) }
}
