/**
 * Bagian isi lembar Kebutuhan (CategorySheet): baris rincian dengan chip Bayar/Lunas,
 * panel bayar inline, tampilan detail rincian, dan daftar kontrak vendor (hanya baca).
 */
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, Check, ExternalLink, ImagePlus, Loader2, Pencil, ShoppingBag, Trash2 } from 'lucide-react'
import { Button, buttonClass } from '@/components/ui/Button'
import { ListCard, SectionLabel } from '@/components/ui/PageKit'
import { PremiumBadge, premiumHref } from '@/components/premium/Premium'
import { usePremium } from '@/hooks/usePremium'
import { cn } from '@/lib/cn'
import { formatRupiah, formatRupiahShort } from '@/lib/format'
import { expenseValue } from '@/lib/finance'
import type { Expense } from '@/lib/database.types'
import { linkPreview } from './links'
import { PhotoImg, PhotoLightbox, usePhotoUrl } from './ItemPhoto'
import { PayForm, shortDate } from './PaySheet'

export type VendorLine = { id: string; name: string; contract: number; paid: number; outstanding: number }

/** Panel inline yang sedang terbuka di bawah satu rincian. */
export type RowPanel = { id: string; kind: 'pay' | 'unpay' } | null

/** "Lunas 12 Okt · hemat Rp 150 rb" / "lebih Rp 100 rb dari rencana" / "Belum dibayar". */
export function rincianMeta(item: Expense): { text: string; tone?: 'danger' } {
  if (item.status === 'cancelled') return { text: 'Dibatalkan' }
  if (item.status !== 'paid') return { text: 'Belum dibayar' }
  const diff = item.amount - expenseValue(item)
  const base = `Lunas${item.expense_date ? ` ${shortDate(item.expense_date)}` : ''}`
  if (diff > 0) return { text: `${base} · hemat ${formatRupiahShort(diff)}` }
  if (diff < 0) return { text: `${base} · lebih ${formatRupiahShort(-diff)} dari rencana`, tone: 'danger' }
  return { text: base }
}

type RincianRowProps = {
  item: Expense
  panel: RowPanel
  onPanel: (panel: RowPanel) => void
  onOpenDetail: () => void
  onMarkPaid: (actual: number, date: string) => Promise<void>
  onMarkUnpaid: () => Promise<void>
}

/** Satu baris rincian: chip Bayar/Lunas (44px) · judul + status · harga. */
export function RincianRow({ item, panel, onPanel, onOpenDetail, onMarkPaid, onMarkUnpaid }: RincianRowProps) {
  const isPaid = item.status === 'paid'
  const cancelled = item.status === 'cancelled'
  const open = panel?.id === item.id ? panel.kind : null
  const meta = rincianMeta(item)
  const value = expenseValue(item)
  const panelId = `rincian-panel-${item.id}`

  return (
    <div>
      <div className="flex min-h-14 items-center gap-1 pl-1.5 pr-4">
        {cancelled ? (
          <span className="flex min-h-11 w-[4.5rem] shrink-0 items-center justify-center">
            <span className="flex h-8 items-center rounded-full bg-surface-muted px-3 text-xs font-semibold text-ink-subtle">Batal</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onPanel(open ? null : { id: item.id, kind: isPaid ? 'unpay' : 'pay' })}
            aria-expanded={open != null}
            aria-controls={panelId}
            aria-label={isPaid ? `${item.title} sudah lunas. Batalkan lunas` : `Bayar ${item.title}`}
            className="group flex min-h-11 w-[4.5rem] shrink-0 cursor-pointer items-center justify-center focus-visible:outline-none"
          >
            {isPaid ? (
              <span className="flex h-8 items-center gap-1 rounded-full bg-success-soft px-2 text-xs font-semibold text-success group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary">
                <Check className="size-3.5" strokeWidth={3} aria-hidden />
                Lunas
              </span>
            ) : (
              <span className="flex h-8 items-center rounded-full border border-primary/40 px-3 text-xs font-semibold text-primary transition-colors group-hover:bg-primary-soft group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary">
                Bayar
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenDetail}
          className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2.5 pl-1 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
        >
          <span className="block min-w-0 flex-1">
            <span className={cn('line-clamp-2 text-body font-medium', cancelled ? 'text-ink-muted line-through' : 'text-ink')}>{item.title}</span>
            <span className={cn('mt-0.5 block text-meta', meta.tone === 'danger' ? 'text-danger' : isPaid ? 'text-success' : 'text-ink-muted')}>
              {meta.text}
            </span>
          </span>
          <span className="shrink-0 text-right text-sm font-semibold text-ink tabular">
            {value > 0 ? formatRupiah(value) : <span className="font-normal text-ink-subtle">Harga?</span>}
          </span>
        </button>
      </div>

      {open && (
        <div id={panelId} className="animate-fade-up border-t border-border bg-surface-muted/40 px-4 py-3">
          {open === 'pay' ? (
            <PayInline item={item} onCancel={() => onPanel(null)} onConfirm={onMarkPaid} />
          ) : (
            <UnpayInline onCancel={() => onPanel(null)} onConfirm={onMarkUnpaid} />
          )}
        </div>
      )}
    </div>
  )
}

function PayInline({ item, onCancel, onConfirm }: { item: Expense; onCancel: () => void; onConfirm: (actual: number, date: string) => Promise<void> }) {
  const submitRef = useRef<HTMLButtonElement>(null)
  // Fokus ke tombol simpan (bukan input) agar keyboard HP tidak muncul: harga sama = cukup satu ketukan lagi.
  useEffect(() => submitRef.current?.focus(), [])
  return <PayForm initialAmount={item.actual_amount ?? item.amount} submitRef={submitRef} onCancel={onCancel} onSubmit={onConfirm} />
}

function UnpayInline({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const noRef = useRef<HTMLButtonElement>(null)
  useEffect(() => noRef.current?.focus(), [])
  return (
    <div>
      <p className="text-body font-medium text-ink">Batalkan lunas?</p>
      <p className="text-meta text-ink-muted">Rincian ini kembali ke belum dibayar.</p>
      {error && (
        <p role="alert" className="mt-1 text-meta text-danger">
          {error}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <Button ref={noRef} variant="secondary" onClick={onCancel} disabled={busy}>
          Tidak
        </Button>
        <Button
          variant="ghost"
          loading={busy}
          className="text-danger hover:bg-danger-soft hover:text-danger"
          onClick={async () => {
            setBusy(true)
            setError(null)
            try {
              await onConfirm()
            } catch {
              setError('Gagal menyimpan. Periksa koneksi lalu coba lagi.')
              setBusy(false)
            }
          }}
        >
          Ya, batalkan
        </Button>
      </div>
    </div>
  )
}

type RincianDetailProps = {
  item: Expense
  onBack: () => void
  onEdit: () => void
  onDelete: () => void
  onAddPhoto: (file: File) => Promise<void>
}

/** Detail satu rincian di dalam lembar: foto, link toko, catatan, Tambah foto / Ubah / Hapus. */
export function RincianDetail({ item, onBack, onEdit, onDelete, onAddPhoto }: RincianDetailProps) {
  const photoUrl = usePhotoUrl(item.proof_path)
  const [lightbox, setLightbox] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const { isPremium } = usePremium()
  const preview = item.link_url ? linkPreview(item.link_url) : null
  const meta = rincianMeta(item)
  const value = expenseValue(item)
  const backRef = useRef<HTMLButtonElement>(null)
  useEffect(() => backRef.current?.focus(), [])

  return (
    <div className="space-y-3">
      <button
        ref={backRef}
        type="button"
        onClick={onBack}
        className="-ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Kembali ke rincian
      </button>

      <div>
        <h3 className="text-body font-semibold text-ink">{item.title}</h3>
        <p className="mt-0.5 text-meta text-ink-muted tabular">
          {value > 0 ? formatRupiah(value) : 'Belum ada harga'} ·{' '}
          <span className={cn(meta.tone === 'danger' ? 'text-danger' : item.status === 'paid' && 'text-success')}>{meta.text}</span>
          {item.status === 'paid' && item.actual_amount != null && item.actual_amount !== item.amount && ` · rencana ${formatRupiah(item.amount)}`}
        </p>
      </div>

      {item.proof_path && (
        <button
          type="button"
          onClick={() => photoUrl && setLightbox(true)}
          className="block w-full cursor-zoom-in overflow-hidden rounded-xl"
          aria-label={`Perbesar foto ${item.title}`}
        >
          <PhotoImg src={photoUrl} alt={`Foto ${item.title}`} className="aspect-[16/10] w-full rounded-xl" />
        </button>
      )}

      {preview && item.link_url && (
        <a
          href={item.link_url}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex min-h-14 items-center gap-3 rounded-xl border border-border bg-surface p-2.5 pr-3 transition-colors hover:border-primary/40"
        >
          <ShoppingBag className="ml-1 size-5 shrink-0 text-ink-subtle" aria-hidden />
          <span className="block min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-ink">
              {preview.title ? (preview.isSearch ? `Cari "${preview.title}"` : preview.title) : `Lihat produk di ${preview.store}`}
            </span>
            <span className="block truncate text-meta text-ink-muted">
              {preview.store}
              {preview.shop && ` · ${preview.shop}`}
            </span>
          </span>
          <ExternalLink className="size-4 shrink-0 text-ink-subtle group-hover:text-primary" aria-hidden />
          <span className="sr-only">(buka di tab baru)</span>
        </a>
      )}

      {item.notes && <p className="whitespace-pre-line text-body text-ink-muted">{item.notes}</p>}

      {photoError && (
        <p role="alert" className="text-meta text-danger">
          {photoError}
        </p>
      )}

      <div className="-ml-2 flex flex-wrap items-center gap-1">
        {!item.proof_path && !isPremium && (
          <Link
            to={premiumHref('foto')}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-ink-muted transition-colors hover:bg-gold-soft/50"
          >
            <ImagePlus className="size-4" aria-hidden />
            Tambah foto
            <PremiumBadge />
          </Link>
        )}
        {!item.proof_path && isPremium && (
          <label
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft focus-within:ring-2 focus-within:ring-primary/30',
              uploading && 'pointer-events-none opacity-60',
            )}
          >
            {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}
            {uploading ? 'Mengunggah…' : 'Tambah foto'}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={uploading}
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                setUploading(true)
                setPhotoError(null)
                try {
                  await onAddPhoto(file)
                } catch (err) {
                  setPhotoError(err instanceof Error && err.message.startsWith('Ukuran') ? err.message : 'Foto gagal diunggah. Coba lagi.')
                } finally {
                  setUploading(false)
                }
              }}
            />
          </label>
        )}
        <Button variant="ghost" onClick={onEdit} icon={<Pencil className="size-4" aria-hidden />} className="px-2.5">
          Ubah
        </Button>
        <Button variant="ghost" onClick={onDelete} icon={<Trash2 className="size-4" aria-hidden />} className="px-2.5 hover:bg-danger-soft hover:text-danger">
          Hapus
        </Button>
      </div>

      {lightbox && photoUrl && <PhotoLightbox src={photoUrl} alt={`Foto ${item.title}`} inline onClose={() => setLightbox(false)} />}
    </div>
  )
}

/** Kontrak vendor yang terhubung ke kebutuhan ini (hanya baca; pembayarannya di jadwal bayar vendor). */
export function VendorContracts({ vendors }: { vendors: VendorLine[] }) {
  if (vendors.length === 0) return null
  const who = vendors.length === 1 ? vendors[0]?.name : 'vendor-vendor ini'
  return (
    <section aria-labelledby="kontrak-vendor">
      <SectionLabel id="kontrak-vendor">Kontrak vendor</SectionLabel>
      <ListCard>
        {vendors.map((v) => (
          <div key={v.id} className="flex min-h-14 items-center gap-3 py-2 pl-4 pr-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-body font-medium text-ink">{v.name}</p>
              <p className="text-meta text-ink-muted tabular">
                {v.outstanding > 0 ? `belum dibayar ${formatRupiahShort(v.outstanding)}` : <span className="text-success">lunas</span>}
              </p>
            </div>
            <Link to={`/app/vendors#vendor-${v.id}`} className={buttonClass('link', 'sm', 'shrink-0 px-2')}>
              Buka vendor
            </Link>
          </div>
        ))}
      </ListCard>
      <p className="mt-2 text-meta text-ink-muted">Pembayaran ke {who} dicatat di jadwal bayar vendor.</p>
    </section>
  )
}
