import { useEffect, useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  ArrowRight,
  ArrowUpRight,
  Brain,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  Hourglass,
  Info,
  ImagePlus,
  MessageCircle,
  MessageCircleHeart,
  Minus,
  Plus,
  QrCode as QrIcon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { EASE_OUT, Stagger, StaggerItem, m } from '@/components/motion'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Alert, Skeleton } from '@/components/ui/Feedback'
import { inputClass } from '@/components/ui/Field'
import { PageHero, Section } from '@/components/ui/Dream'
import { PremiumBadge } from '@/components/premium/Premium'
import { QrCode, qrPngBlob } from '@/components/premium/QrCode'
import { firstName, useWorkspace } from '@/auth/WorkspaceProvider'
import { isOrderPayable, usePremium } from '@/hooks/usePremium'
import { PAYMENT_WHATSAPP, QRIS_PAYLOAD } from '@/lib/config'
import { cn } from '@/lib/cn'
import { formatDate, formatRupiah } from '@/lib/format'
import { PLAN_ROWS, PREMIUM_HIGHLIGHTS, UPGRADE_REASON, isUpgradeSource, type PlanRow } from '@/lib/plans'
import { merchantName, withAmount } from '@/lib/qris'
import type { PaymentOrder } from '@/lib/database.types'

const timeFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const MERCHANT = merchantName(QRIS_PAYLOAD) ?? 'merchant QRIS'

/** Centang emas tipis dalam lingkaran garis rambut (penanda "termasuk"). */
function GoldCheck({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('flex size-6 shrink-0 items-center justify-center rounded-full border border-gold/55 text-gold-text', className)}>
      <Check className="size-3.5" strokeWidth={2} />
    </span>
  )
}

export function PremiumPage() {
  const premium = usePremium()
  const [params] = useSearchParams()
  const source = params.get('dari')
  const reason = isUpgradeSource(source) ? UPGRADE_REASON[source] : null
  const { order } = premium

  // Saat menunggu verifikasi: cek ulang berkala selama tab terlihat.
  const waiting = order?.status === 'awaiting_verification' && !premium.isPremium
  useEffect(() => {
    if (!waiting) return
    const tick = () => document.visibilityState === 'visible' && void premium.refresh()
    const id = window.setInterval(tick, 20_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [waiting, premium])

  if (premium.loading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-72 rounded-card" />
      </div>
    )
  }

  return (
    <div className="space-y-8 lg:space-y-12">
      <PageHero
        tone="butter"
        eyebrow="Satu kali, untuk selamanya"
        title="Serasi"
        accent="Premium"
        slot="premium-hero"
        mood="love"
        description="Semua fitur Serasi terbuka untuk kalian berdua, tanpa langganan."
        actions={premium.isPremium ? <PremiumBadge label="Aktif" /> : undefined}
      />

      {premium.isPremium ? (
        <ActiveState />
      ) : waiting ? (
        <WaitingState order={order} />
      ) : isOrderPayable(order) ? (
        <CheckoutState order={order} />
      ) : (
        <OfferState reason={reason} />
      )}

      {premium.isAdmin && (
        <Link
          to="/app/admin/pembayaran"
          className="group flex min-h-14 items-center justify-between gap-3 border-y border-border/70 text-sm font-semibold text-ink transition-colors hover:text-primary"
        >
          <span className="flex items-center gap-3">
            <ShieldCheck className="size-4 text-gold" strokeWidth={1.75} aria-hidden />
            Verifikasi pembayaran (admin)
          </span>
          <ArrowRight className="size-4 text-ink-subtle transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ Penawaran */

function OfferState({ reason }: { reason: string | null }) {
  const { price, order, startOrder, isDemo, paymentsReady } = usePremium()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function start() {
    setBusy(true)
    setError(null)
    try {
      await startOrder()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kode pembayaran gagal dibuat.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {reason && (
        <p className="flex items-center gap-3 border-l-2 border-gold py-1 pl-4 font-display text-lg italic leading-snug text-ink lg:text-xl">
          <Crown className="size-4 shrink-0 text-gold" aria-hidden /> {reason}
        </p>
      )}
      {order?.status === 'rejected' && (
        <Alert tone="danger" title="Pembayaran sebelumnya belum bisa kami verifikasi">
          {order.admin_note ?? 'Dana dengan nominal tersebut tidak kami temukan.'} Jika kamu sudah membayar, hubungi kami dengan kode {order.code}.
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-12 xl:grid-cols-[minmax(0,1fr)_26rem] xl:gap-16">
        {/* Panel harga: satu-satunya panel di halaman; paling atas di HP, rel kanan di desktop. */}
        <section aria-label="Harga Premium" className="rounded-card border border-gold/40 bg-surface/70 lg:sticky lg:top-24 lg:order-2">
          <div className="border-b border-gold/25 px-5 pb-5 pt-6 text-center lg:px-7 lg:pt-8">
            <p className="eyebrow inline-flex items-center gap-1.5 !text-gold-text">
              <Crown className="size-3" aria-hidden /> Serasi Premium
            </p>
            <p className="mt-3 font-display text-[2.75rem] leading-none text-ink tabular lg:text-[3.25rem]">{formatRupiah(price)}</p>
            <p className="mt-3 text-meta text-ink-muted">Sekali bayar · untuk berdua · aktif selamanya</p>
          </div>
          <div className="space-y-5 px-5 py-5 lg:px-7 lg:py-6">
            <ul className="divide-y divide-border/60">
              {PREMIUM_HIGHLIGHTS.map((h) => (
                <li key={h.title} className="flex items-center gap-3 py-2.5 text-sm font-medium text-ink">
                  <GoldCheck className="size-5" />
                  {h.title}
                </li>
              ))}
            </ul>
            {error && <Alert tone="danger">{error}</Alert>}
            {isDemo ? (
              <div className="space-y-3">
                <ButtonLink to="/register" size="lg" className="w-full">
                  Daftar gratis
                </ButtonLink>
                <p className="flex items-start gap-2 text-xs text-ink-muted">
                  <Info className="mt-0.5 size-3.5 shrink-0 text-gold" aria-hidden />
                  Ini akun demo, jadi pembayaran tidak diproses. Daftar akun untuk upgrade sungguhan.
                </p>
              </div>
            ) : !paymentsReady ? (
              <Alert tone="warning">Pembayaran sedang disiapkan. Coba lagi beberapa saat lagi.</Alert>
            ) : (
              <Button size="lg" className="w-full" loading={busy} onClick={() => void start()} icon={<QrIcon className="size-4" aria-hidden />}>
                Bayar dengan QRIS
              </Button>
            )}
            <p className="flex items-start gap-2 text-xs text-ink-muted">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-gold" aria-hidden />
              Bisa dibayar dari semua e-wallet & m-banking (GoPay, OVO, DANA, ShopeePay, BCA, dll.). Aktif setelah pembayaran kami verifikasi.
            </p>
          </div>
        </section>

        <div className="min-w-0 space-y-10 lg:order-1 lg:space-y-14">
          <FeatureList />
          <ComparisonTable />
          <Faq />
        </div>
      </div>
    </>
  )
}

/** Manfaat utama Premium sebagai baris bergaris rambut dengan centang emas (bukan kartu). */
function FeatureList() {
  return (
    <Section eyebrow="Yang terbuka" title={<>Semua fitur, <span className="italic text-primary">untuk berdua</span></>}>
      <Stagger inView={false} className="grid grid-cols-1 md:grid-cols-2 md:gap-x-10">
        {PREMIUM_HIGHLIGHTS.map((h, i) => (
          <StaggerItem key={h.title} className="flex gap-4 border-b border-border/70 py-4 lg:py-5">
            <span className="w-7 shrink-0 pt-0.5 font-display text-lg italic text-gold-text tabular">{String(i + 1).padStart(2, '0')}</span>
            <div className="min-w-0">
              <h3 className="font-display text-lg leading-snug text-ink lg:text-xl">{h.title}</h3>
              <p className="mt-1 text-meta text-ink-muted">{h.text}</p>
            </div>
          </StaggerItem>
        ))}
      </Stagger>
    </Section>
  )
}

function Cell({ value, premium }: { value: PlanRow['free']; premium?: boolean }) {
  if (value === true)
    return (
      <>
        {premium ? <GoldCheck className="mx-auto" /> : <Check className="mx-auto size-4 text-ink-muted" aria-hidden />}
        <span className="sr-only">Termasuk</span>
      </>
    )
  if (value === false)
    return (
      <>
        <Minus className="mx-auto size-4 text-ink-subtle" aria-hidden />
        <span className="sr-only">Tidak termasuk</span>
      </>
    )
  // Di HP kolom nilai sempit: tampilkan versi pendek, teks lengkap tetap terbaca pembaca layar.
  return (
    <span className={cn('text-xs sm:text-sm', premium ? 'font-semibold text-ink' : 'text-ink-muted')}>
      <span aria-hidden className="whitespace-nowrap sm:hidden">
        {shortValue(value)}
      </span>
      <span className="max-sm:sr-only">{value}</span>
    </span>
  )
}

/** "100 undangan" -> "100", "Tanpa batas" -> "∞", "Analisis lengkap" -> "Lengkap". */
function shortValue(v: string) {
  if (v === 'Tanpa batas') return '∞'
  if (v === 'Analisis lengkap') return 'Lengkap'
  return v.replace(/^(\d+)\s.+$/, '$1')
}

function ComparisonTable() {
  return (
    <Section eyebrow="Perbandingan" title="Gratis dan Premium">
      <table className="w-full table-fixed border-b border-border/70 text-left">
        <caption className="sr-only">Perbandingan paket Gratis dan Premium</caption>
        <thead>
          <tr className="eyebrow">
            <th scope="col" className="py-3 pr-3 font-semibold sm:w-[46%]">
              Fitur
            </th>
            <th scope="col" className="w-[4.75rem] px-1 py-3 text-center font-semibold sm:w-auto sm:px-2">
              Gratis
            </th>
            <th scope="col" className="w-[4.75rem] border-x border-t border-gold/35 bg-gold-soft/35 px-1 py-3 text-center font-semibold !text-gold-text sm:w-auto sm:px-2">
              <span className="inline-flex items-center gap-1">
                <Crown className="size-3" aria-hidden /> Premium
              </span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70 border-t border-border">
          {PLAN_ROWS.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="py-3.5 pr-3 text-sm font-medium text-ink">
                {row.label}
              </th>
              <td className="px-1 py-3.5 text-center sm:px-2">
                <Cell value={row.free} />
              </td>
              <td className="border-x border-gold/35 bg-gold-soft/35 px-1 py-3.5 text-center sm:px-2">
                <Cell value={row.premium} premium />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  )
}

const FAQ = [
  {
    q: 'Kenapa sekali bayar, bukan langganan?',
    a: 'Persiapan pernikahan punya akhir. Kalian cukup bayar sekali, Premium aktif untuk kalian berdua dan tidak pernah ditagih lagi.',
  },
  {
    q: 'Bagaimana kalau sudah bayar tapi belum aktif?',
    a: 'Pembayaran dicocokkan dari nominal unik, biasanya kurang dari 1×24 jam. Premium otomatis aktif di akun kalian berdua. Jika lebih lama, hubungi kami dengan kode pembayaran.',
  },
  {
    q: 'Apakah data saya hilang jika tidak upgrade?',
    a: 'Tidak. Semua fitur perencanaan inti tetap gratis dan datamu selalu bisa diunduh dari Pengaturan.',
  },
]

function Faq() {
  return (
    <Section eyebrow="Tanya jawab" title="Sebelum kalian memutuskan">
      <div className="divide-y divide-border/70 border-b border-border/70">
        {FAQ.map((f) => (
          <details key={f.q} className="group">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-body font-medium text-ink [&::-webkit-details-marker]:hidden">
              {f.q}
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border-strong text-ink-muted transition-transform duration-300 group-open:rotate-45">
                <Plus className="size-4" strokeWidth={1.75} />
              </span>
            </summary>
            <p className="max-w-3xl pb-5 text-sm text-ink-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </Section>
  )
}

/* ------------------------------------------------------------------ Checkout */

function CheckoutState({ order }: { order: PaymentOrder }) {
  const { claimOrder, cancelOrder } = usePremium()
  const payload = withAmount(QRIS_PAYLOAD, order.amount)
  const nameId = useId()
  const [payer, setPayer] = useState('')
  const [busy, setBusy] = useState<'claim' | 'cancel' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  async function copyAmount() {
    try {
      await navigator.clipboard.writeText(String(order.amount))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard tidak tersedia: nominal tetap terlihat */
    }
  }

  async function saveQr() {
    const blob = await qrPngBlob(payload, formatRupiah(order.amount), `Serasi Premium · ${order.code}`)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `serasi-qris-${order.code}.png`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function run(kind: 'claim' | 'cancel') {
    setBusy(kind)
    setError(null)
    try {
      if (kind === 'claim') await claimOrder(payer)
      else await cancelOrder()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan. Coba lagi.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-label="Pembayaran QRIS" className="mx-auto max-w-6xl rounded-card border border-gold/35 bg-surface/70">
      <ol className="grid grid-cols-3 border-b border-gold/25">
        {['Pindai QRIS', 'Bayar', 'Konfirmasi'].map((s, i) => (
          <li key={s} className={cn('flex flex-col items-center gap-0.5 px-2 py-3.5 text-center sm:flex-row sm:justify-center sm:gap-2.5', i > 0 && 'border-l border-border/70')}>
            <span className="font-display text-lg italic leading-none text-gold-text tabular">{String(i + 1).padStart(2, '0')}</span>
            <span className="text-xs font-semibold text-ink">{s}</span>
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-1 lg:grid-cols-2">
        {/* Kiri: nominal + QR */}
        <div className="space-y-5 p-5 lg:border-r lg:border-border/70 lg:p-8">
          <div className="text-center">
            <p className="eyebrow">Total bayar</p>
            <div className="mt-1.5 flex items-center justify-center gap-1">
              <p className="font-display text-[2.25rem] leading-none text-ink tabular lg:text-[2.75rem]">{formatRupiah(order.amount)}</p>
              <button
                type="button"
                onClick={() => void copyAmount()}
                aria-label="Salin nominal"
                title="Salin nominal"
                className="flex size-11 cursor-pointer items-center justify-center rounded-full text-ink-subtle hover:bg-surface-muted hover:text-ink"
              >
                {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-ink-subtle tabular">
              {formatRupiah(order.base_amount)} − kode unik {formatRupiah(order.unique_code)}
            </p>
            <p role="status" className="sr-only">
              {copied ? 'Nominal tersalin' : ''}
            </p>
          </div>

          <m.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="mx-auto w-full max-w-[17rem] rounded-xl border border-gold/40 bg-white p-3"
          >
            <QrCode value={payload} label={`Kode QRIS untuk membayar ${formatRupiah(order.amount)}`} className="aspect-square w-full" />
          </m.div>
          <p className="text-center text-meta text-ink-muted">
            Nominal sudah terisi otomatis. Nama merchant yang muncul: <strong className="text-ink">{MERCHANT}</strong>.
          </p>
        </div>

        {/* Kanan: simpan QR + konfirmasi */}
        <div className="space-y-6 border-t border-border/70 p-5 lg:border-t-0 lg:p-8">
          <div className="flex gap-3 border-b border-border/70 pb-5 text-meta text-ink-muted">
            <Smartphone className="mt-0.5 size-5 shrink-0 text-gold" strokeWidth={1.5} aria-hidden />
            <div className="min-w-0">
              <p>
                <strong className="text-ink">Bayar dari HP ini?</strong> Simpan gambar QR, lalu di aplikasi pembayaran pilih <em>Scan</em> → <em>Galeri</em>.
              </p>
              <Button variant="secondary" className="mt-3" onClick={() => void saveQr()} icon={<Download className="size-4" aria-hidden />}>
                Simpan gambar QR
              </Button>
            </div>
          </div>

          <div>
            <label htmlFor={nameId} className="text-meta font-semibold text-ink">
              Nama di aplikasi pembayaranmu <span className="font-normal text-ink-subtle">(opsional)</span>
            </label>
            <input
              id={nameId}
              value={payer}
              onChange={(e) => setPayer(e.target.value)}
              maxLength={80}
              autoComplete="name"
              placeholder="Contoh: ANDI WIJAYA"
              className={cn(inputClass, 'mt-1.5 h-12')}
            />
            <p className="mt-1 text-xs text-ink-subtle">Membantu kami mencocokkan pembayaran lebih cepat.</p>
          </div>

          {error && <Alert tone="danger">{error}</Alert>}

          <div className="space-y-2">
            <Button size="lg" className="w-full" loading={busy === 'claim'} disabled={busy !== null} onClick={() => void run('claim')} icon={<CheckCircle2 className="size-4" aria-hidden />}>
              Saya sudah bayar
            </Button>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
              <span className="tabular">
                Kode {order.code} · berlaku sampai {timeFmt.format(new Date(order.expires_at))}
              </span>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void run('cancel')}
                className="min-h-11 cursor-pointer rounded-full px-3 font-semibold text-ink-muted hover:bg-surface-muted hover:text-ink disabled:opacity-50"
              >
                Batalkan
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ Menunggu verifikasi */

function WaitingState({ order }: { order: PaymentOrder | null }) {
  const { refresh } = usePremium()
  const [checking, setChecking] = useState(false)
  if (!order) return null

  const wa = PAYMENT_WHATSAPP
    ? `https://wa.me/${PAYMENT_WHATSAPP}?text=${encodeURIComponent(
        `Halo, saya sudah membayar Serasi Premium.\nKode: ${order.code}\nNominal: ${formatRupiah(order.amount)}\n(Bukti transfer saya lampirkan)`,
      )}`
    : null

  return (
    <section className="mx-auto grid max-w-6xl grid-cols-1 gap-6 rounded-card border border-gold/35 bg-surface/70 p-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-10 lg:p-10">
      <div>
        <span className="flex size-11 items-center justify-center rounded-full border border-gold/50 text-gold-text">
          <Hourglass className="size-5" strokeWidth={1.5} aria-hidden />
        </span>
        <div role="status">
          <h2 className="mt-4 font-display text-[1.625rem] leading-tight text-ink lg:text-[2rem]">
            Pembayaran sedang <span className="italic text-primary">diverifikasi</span>
          </h2>
          <p className="mt-2 max-w-xl text-body text-ink-muted">
            Premium otomatis aktif di akun kalian berdua setelah dana kami terima, biasanya kurang dari 1×24 jam. Halaman ini memeriksa sendiri.
          </p>
        </div>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button
            variant="secondary"
            loading={checking}
            onClick={async () => {
              setChecking(true)
              await refresh()
              setChecking(false)
            }}
            icon={<RefreshCw className="size-4" aria-hidden />}
          >
            Cek status
          </Button>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-success px-4 text-sm font-semibold text-white hover:brightness-110">
              <MessageCircle className="size-4" aria-hidden /> Kirim bukti via WhatsApp
            </a>
          )}
        </div>
      </div>
      <dl className="divide-y divide-border/70 self-start border-y border-border/70 text-sm lg:border-l lg:border-y-0 lg:pl-10">
        <div className="flex items-baseline justify-between gap-4 py-3">
          <dt className="eyebrow">Kode</dt>
          <dd className="font-semibold text-ink tabular">{order.code}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-3">
          <dt className="eyebrow">Nominal</dt>
          <dd className="font-display text-xl text-ink tabular">{formatRupiah(order.amount)}</dd>
        </div>
        {order.claimed_at && (
          <div className="flex items-baseline justify-between gap-4 py-3">
            <dt className="eyebrow">Dikonfirmasi</dt>
            <dd className="text-ink">{timeFmt.format(new Date(order.claimed_at))}</dd>
          </div>
        )}
      </dl>
    </section>
  )
}

/* ------------------------------------------------------------------ Aktif */

function ActiveState() {
  const { entitlement, isDemo } = usePremium()
  const { couple } = useWorkspace()
  const names = couple.map((c) => firstName(c.name)).join(' & ')
  const links: { to: string; label: string; icon: LucideIcon }[] = [
    { to: '/app/guests', label: 'Daftar tamu tanpa batas', icon: Users },
    { to: '/app/kita/kepribadian', label: 'Analisis kepribadian lengkap', icon: Brain },
    { to: '/app/kita/deeptalk', label: 'Semua pertanyaan deep talk', icon: MessageCircleHeart },
    { to: '/app/budget', label: 'Foto barang & bukti di anggaran', icon: ImagePlus },
  ]
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-14">
      <m.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE_OUT }} className="border-l-2 border-gold pl-5 lg:pl-8">
        <p className="eyebrow inline-flex items-center gap-1.5 !text-gold-text">
          <Crown className="size-3" aria-hidden /> Paket kalian
        </p>
        <h2 className="mt-2 font-display text-[1.75rem] leading-tight text-ink lg:text-[2.5rem]">
          Premium aktif{names ? <> untuk <span className="italic text-primary">{names}</span></> : ''}
        </h2>
        <p className="mt-2 text-meta text-ink-muted">
          {isDemo ? 'Akun demo Premium: semua fitur terbuka untuk dicoba.' : `Aktif sejak ${formatDate(entitlement?.activated_at?.slice(0, 10))} · berlaku selamanya.`}
        </p>
      </m.div>
      <Section eyebrow="Sudah terbuka" title="Mulai dari sini">
        <Stagger inView={false} className="divide-y divide-border/70 border-b border-border/70">
          {links.map((l) => {
            const Icon = l.icon
            return (
              <StaggerItem key={l.to}>
                <Link to={l.to} className="group flex min-h-14 items-center gap-4 py-3 text-ink transition-colors hover:text-primary">
                  <Icon className="size-5 shrink-0 text-gold" strokeWidth={1.5} aria-hidden />
                  <span className="min-w-0 flex-1 text-body font-medium">{l.label}</span>
                  <ArrowUpRight className="size-4 shrink-0 text-ink-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </StaggerItem>
            )
          })}
        </Stagger>
      </Section>
    </div>
  )
}
