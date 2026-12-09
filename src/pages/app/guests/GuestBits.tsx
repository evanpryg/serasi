/** Potongan kecil tampilan tamu yang dipakai di halaman Tamu dan Undangan. */
import { Check, Clock, Mail, MailCheck, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Guest, MemberSide } from '@/lib/database.types'
import { GUEST_SIDE_LABEL } from '@/lib/guests'
import { categoryStyle } from './categoryStyle'
import { RSVP_META } from './GuestSheet'

type Rsvp = Guest['rsvp_status']

const RSVP_ICON: Record<Rsvp, typeof Check> = { hadir: Check, menunggu: Clock, tidak_hadir: X }
/** Jawaban: ikon + teks berwarna, tanpa latar (tenang di tabel panjang). */
const RSVP_CHIP: Record<Rsvp, string> = {
  hadir: 'text-success',
  menunggu: 'text-ink-muted',
  tidak_hadir: 'text-ink-subtle',
}

const SIDE_AVATAR: Record<MemberSide, string> = {
  cpp: 'bg-cpp-soft text-cpp ring-cpp/20',
  cpw: 'bg-cpw-soft text-cpw ring-cpw/20',
}

/** Inisial nama tamu dalam lingkaran warna pihak (biru / rosé). Dekoratif. */
export function GuestAvatar({ guest, size = 'md' }: { guest: Pick<Guest, 'name' | 'side'>; size?: 'sm' | 'md' }) {
  const initial = guest.name.replace(/^(bpk|bapak|ibu|bu|pak|sdr|sdri)\.?\s+/i, '').trim().charAt(0).toUpperCase() || '?'
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-display font-normal ring-1',
        size === 'sm' ? 'size-8 text-sm' : 'size-10 text-base',
        SIDE_AVATAR[guest.side],
      )}
    >
      {initial}
    </span>
  )
}

export function SideChip({ side }: { side: MemberSide }) {
  return (
    <span className={cn('inline-flex h-7 items-center gap-1.5 text-xs font-semibold', side === 'cpw' ? 'text-cpw' : 'text-cpp')}>
      <span aria-hidden className={cn('size-1.5 rounded-full', side === 'cpw' ? 'bg-cpw' : 'bg-cpp')} />
      {GUEST_SIDE_LABEL[side]}
    </span>
  )
}

export function CategoryChip({ category, className }: { category: string; className?: string }) {
  const { tone, icon: Icon } = categoryStyle(category)
  return (
    <span
      className={cn(
        `tone-${tone}`,
        'inline-flex h-7 max-w-full items-center gap-1.5 text-xs font-medium text-ink-muted',
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0 text-[color:var(--tone-ink)]" aria-hidden />
      <span className="truncate">{category}</span>
    </span>
  )
}

export function RsvpChip({ rsvp, compact }: { rsvp: Rsvp; compact?: boolean }) {
  const meta = RSVP_META[rsvp]
  const Icon = RSVP_ICON[rsvp]
  return (
    <span className={cn('inline-flex h-7 shrink-0 items-center gap-1 text-xs font-semibold', RSVP_CHIP[rsvp])}>
      <Icon className="size-3.5" aria-hidden />
      {compact ? (
        <>
          <span aria-hidden>{meta.short}</span>
          <span className="sr-only">{meta.label}</span>
        </>
      ) : (
        meta.label
      )}
    </span>
  )
}

/** Tombol amplop: tandai undangan terkirim / batalkan. */
export function InviteToggle({ guest, onToggle, variant = 'pill', className }: { guest: Guest; onToggle: () => void; variant?: 'pill' | 'tile'; className?: string }) {
  const isSent = guest.invitation_status === 'terkirim'
  const label = isSent ? `Undangan ${guest.name} sudah terkirim, ketuk untuk batalkan` : `Tandai undangan ${guest.name} terkirim`
  if (variant === 'tile') {
    return (
      <button
        type="button"
        aria-pressed={isSent}
        aria-label={label}
        onClick={onToggle}
        className={cn(
          'flex w-16 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 transition-colors',
          'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
          isSent ? 'text-primary hover:bg-primary-soft' : 'text-ink-subtle hover:bg-surface-muted hover:text-ink',
          className,
        )}
      >
        {isSent ? <MailCheck className="size-5" aria-hidden /> : <Mail className="size-5" aria-hidden />}
        <span aria-hidden className={cn('text-xs font-semibold', isSent ? 'text-primary' : 'text-ink-muted')}>
          {isSent ? 'Terkirim' : 'Kirim'}
        </span>
      </button>
    )
  }
  return (
    <button
      type="button"
      aria-pressed={isSent}
      aria-label={label}
      onClick={onToggle}
      className={cn(
        'inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors duration-200',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        isSent ? 'text-primary hover:bg-primary-soft/60' : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
        className,
      )}
    >
      {isSent ? <MailCheck className="size-4" aria-hidden /> : <Mail className="size-4" aria-hidden />}
      <span aria-hidden>{isSent ? 'Terkirim' : 'Kirim'}</span>
    </button>
  )
}
