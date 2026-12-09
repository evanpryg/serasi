import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, Heart, Link2, MessageCircle, RefreshCw } from 'lucide-react'
import { AnimatePresence, m } from '@/components/motion'
import { Button } from '@/components/ui/Button'
import { Alert, Skeleton } from '@/components/ui/Feedback'
import { firstName, useWorkspace } from '@/auth/WorkspaceProvider'
import { db } from '@/lib/supabase'
import { formatDate } from '@/lib/format'
import { formatInviteCode, inviteLink, whatsappShareUrl } from '@/lib/invite'
import { MemberAvatar } from './Cover'
import { cn } from '@/lib/cn'

type ActiveInvite = { code: string; expires_at: string }

/**
 * Status pasangan: terhubung, atau undang pasangan dengan kode/link. Panel tenang bergaris rambut.
 * `wide` (Beranda): tanpa panel, catatan bergaris tegak; desktop mendatar (teks kiri, kode & tombol kanan).
 */
export function PartnerInvite({ className, wide = false }: { className?: string; wide?: boolean }) {
  const { wedding, me, partner, couple } = useWorkspace()
  const [invite, setInvite] = useState<ActiveInvite | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadInvite = useCallback(async () => {
    if (!wedding || partner) return setLoading(false)
    const { data } = await db()
      .from('wedding_invites')
      .select('code, expires_at')
      .eq('wedding_id', wedding.id)
      .is('accepted_at', null)
      .is('revoked_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    setInvite(data)
    setLoading(false)
  }, [wedding, partner])

  useEffect(() => {
    void loadInvite()
  }, [loadInvite])

  async function createInvite() {
    setBusy(true)
    setError(null)
    const { error: err } = await db().rpc('create_wedding_invite')
    if (err) setError('Kode undangan gagal dibuat. Coba lagi.')
    await loadInvite()
    setBusy(false)
  }

  async function copyLink() {
    if (!invite) return
    try {
      await navigator.clipboard.writeText(inviteLink(invite.code))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Tidak bisa menyalin otomatis. Salin link secara manual.')
    }
  }

  if (!wedding || !me) return null

  if (partner) {
    return (
      <div className={cn('flex items-center gap-4 rounded-card border border-border/80 bg-surface/60 p-4 lg:p-5', className)}>
        <div className="flex -space-x-3">
          {couple.map((mb) => (
            <MemberAvatar key={mb.userId} member={mb} />
          ))}
        </div>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-semibold text-ink">
            <Heart className="size-4 fill-partner text-partner" aria-hidden /> Terhubung dengan {firstName(partner.name)}
          </p>
          <p className="text-sm text-ink-muted">Kalian berdua bisa melihat dan mengubah rencana yang sama.</p>
        </div>
      </div>
    )
  }

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
      className={cn(
        // wide (Beranda): catatan bergaris tegak warna pasangan, langsung di atas kertas. Lainnya: panel tenang.
        wide
          ? 'border-l-2 border-partner/45 py-1 pl-4 sm:pl-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center lg:gap-12 lg:pl-8'
          : 'rounded-card border border-border/80 bg-surface/60 p-4 lg:p-6',
        className,
      )}
    >
      <div className="flex items-start gap-4">
        <div className="flex shrink-0 -space-x-3">
          <MemberAvatar member={me} />
          <span className="flex size-11 items-center justify-center rounded-full border border-dashed border-partner/50 bg-surface font-display italic text-partner ring-2 ring-surface" aria-hidden>
            ?
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="eyebrow !text-gold-text">Berdua lebih ringan</p>
          <h2 className="mt-1 font-display text-[1.25rem] font-normal leading-snug text-ink lg:text-[1.625rem]">
            Ajak <span className="text-dream">pasanganmu</span> bergabung
          </h2>
          <p className="mt-1 text-meta text-ink-muted">
            Satu workspace untuk berdua: anggaran, checklist, tes kepribadian, dan deep talk bisa diisi bersama.
          </p>
        </div>
      </div>

      <div className={cn('mt-5', wide && 'lg:mt-0')}>
        {loading ? (
          <Skeleton className="h-24 rounded-xl" />
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            {invite ? (
              <m.div key="code" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }} className="space-y-2">
                <div className="flex flex-col gap-3 border-y border-border/70 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="eyebrow">Kode undangan</p>
                    <p className="mt-1 font-display text-[1.75rem] leading-none tracking-[0.1em] text-ink tabular lg:text-[2.125rem]">{formatInviteCode(invite.code)}</p>
                    <p className="mt-1.5 text-xs text-ink-muted">Berlaku sampai {formatDate(invite.expires_at.slice(0, 10))}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="md" onClick={() => void copyLink()} icon={copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}>
                      {copied ? 'Tersalin' : 'Salin link'}
                    </Button>
                    <a
                      href={whatsappShareUrl(invite.code, firstName(me.name))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-dream inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <MessageCircle className="size-4" aria-hidden /> Kirim via WhatsApp
                    </a>
                  </div>
                </div>
                <button type="button" onClick={() => void createInvite()} disabled={busy} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink disabled:opacity-60">
                  <RefreshCw className={cn('size-4', busy && 'animate-spin')} aria-hidden /> Buat kode baru (kode lama tidak berlaku)
                </button>
              </m.div>
            ) : (
              <m.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
                <Button onClick={() => void createInvite()} loading={busy} icon={<Link2 className="size-4" aria-hidden />}>
                  Buat link undangan
                </Button>
              </m.div>
            )}
          </AnimatePresence>
        )}
        {error && (
          <Alert tone="danger" className="mt-3">
            {error}
          </Alert>
        )}
      </div>
    </m.div>
  )
}
