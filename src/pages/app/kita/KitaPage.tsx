import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Check, Clock, Lock } from 'lucide-react'
import { Stagger, StaggerItem } from '@/components/motion'
import { CoverImage, CoverPhotoControls } from '@/components/couple/Cover'
import { PartnerInvite } from '@/components/couple/PartnerInvite'
import { ImageSlot, PageHero, Section, StatPill } from '@/components/ui/Dream'
import { Skeleton } from '@/components/ui/Feedback'
import { firstName, useWedding, useWorkspace } from '@/auth/WorkspaceProvider'
import { useDeepTalk, usePersonality } from '@/hooks/useCoupleData'
import { ALL_QUESTIONS, questionStatus } from '@/lib/deeptalk'
import { DIMENSIONS, QUESTIONS, TYPE_PROFILES, isTypeCode, pairInsights, type TypeCode } from '@/lib/personality'
import { daysBetween, formatDate, parseDateOnly } from '@/lib/format'
import { cn } from '@/lib/cn'
import { CoupleLink, DIM_LABEL, DIM_TONE, ProgressRing, useIsDesktop } from './parts'

export function KitaPage() {
  const wedding = useWedding()
  const { me, partner, couple } = useWorkspace()
  const personality = usePersonality(wedding.id)
  const deeptalk = useDeepTalk(wedding.id)
  const isDesktop = useIsDesktop()
  if (!me) return null

  const daysLeft = wedding.wedding_date ? daysBetween(new Date(), parseDateOnly(wedding.wedding_date)) : null
  const names = partner ? `${couple.map((mb) => firstName(mb.name)).join(' & ')}` : wedding.title

  // Status tes kepribadian
  let personalityStatus: { label: string; done: boolean; detail: string } = { label: 'Belum dimulai', done: false, detail: `${QUESTIONS.length} pernyataan · ±7 menit` }
  let pair: { a: TypeCode; b: TypeCode } | null = null
  if (personality.state.status === 'ready') {
    const { results, completedBy } = personality.state.data
    const mine = results.find((r) => r.user_id === me.userId)
    const theirs = partner ? results.find((r) => r.user_id === partner.userId) : undefined
    const partnerDone = partner ? completedBy.includes(partner.userId) : false
    if (mine && isTypeCode(mine.type_code)) {
      personalityStatus = {
        label: `${mine.type_code} · ${TYPE_PROFILES[mine.type_code].nickname}`,
        done: true,
        detail: partner ? (partnerDone ? `Hasil ${firstName(partner.name)} sudah bisa dilihat` : `Menunggu ${firstName(partner.name)}`) : 'Undang pasangan untuk membandingkan',
      }
      if (theirs && isTypeCode(theirs.type_code)) pair = { a: mine.type_code, b: theirs.type_code }
    } else if (partnerDone && partner) {
      personalityStatus = { label: 'Giliranmu', done: false, detail: `${firstName(partner.name)} sudah selesai, hasilnya terbuka setelah kamu mengerjakan` }
    }
  }

  // Status deep talk
  const deeptalkStats = { mine: 0, aligned: 0, waitingForMe: 0 }
  if (deeptalk.state.status === 'ready') {
    const { answers, answered } = deeptalk.state.data
    for (const q of ALL_QUESTIONS) {
      const mineRow = answers.find((a) => a.user_id === me.userId && a.question_id === q.id)
      const partnerRow = partner ? answers.find((a) => a.user_id === partner.userId && a.question_id === q.id) : undefined
      const s = questionStatus({
        mineAnswered: Boolean(mineRow),
        partnerAnswered: partner ? answered.has(`${partner.userId}:${q.id}`) : false,
        mineAlignment: mineRow?.alignment ?? null,
        partnerAlignment: partnerRow?.alignment ?? null,
      })
      if (mineRow) deeptalkStats.mine++
      if (s === 'sejalan') deeptalkStats.aligned++
      if (s === 'pasangan_menunggu') deeptalkStats.waitingForMe++
    }
  }
  const deeptalkPct = Math.round((deeptalkStats.mine / ALL_QUESTIONS.length) * 100)
  const partnerName = partner ? firstName(partner.name) : null
  const dateText = wedding.wedding_date ? formatDate(wedding.wedding_date) : 'Tanggal belum ditentukan'

  // Foto sampul berdua dalam bingkai gapura (pengganti maskot di kepala halaman).
  const coverArch = (
    <div className={cn('relative', isDesktop ? 'h-[17rem] w-[13.5rem] xl:h-[19rem] xl:w-[15rem]' : 'h-24 w-[4.5rem]')}>
      <div aria-hidden className="absolute -inset-2 rounded-t-full rounded-b-[1.25rem] border border-gold/45" />
      <CoverImage path={wedding.cover_photo_path} alt={`Foto ${names}`} className="absolute inset-0 rounded-t-full rounded-b-2xl" />
    </div>
  )

  return (
    <div className="space-y-6 lg:space-y-10">
      <PageHero
        tone="lilac"
        eyebrow="Kita berdua"
        title="Ruang"
        accent="kita"
        mood="love"
        aside={coverArch}
        description={
          <>
            <span className="font-semibold text-ink">{names}</span>
            {' · '}
            {dateText}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
          <CoupleLink me={me} partner={partner} size="lg" />
          <div className="grid w-full min-w-0 grid-cols-2 gap-4 sm:w-auto sm:min-w-[16rem]">
            <StatPill label="Menuju hari H" value={daysLeft != null && daysLeft > 0 ? `${daysLeft} hari` : daysLeft === 0 ? 'Hari ini' : '—'} />
            <StatPill label="Status" value={partnerName ? 'Terhubung' : 'Sendiri dulu'} />
          </div>
        </div>
        <p className="sr-only">{partnerName ? `Terhubung dengan ${partnerName}` : 'Pasangan belum bergabung'}</p>
      </PageHero>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_26rem] xl:gap-16">
        <div className="min-w-0 space-y-10 lg:space-y-12">
          {!partner && <PartnerInvite />}

          <Section eyebrow="Untuk berdua" title="Ruang kalian" description="Tiga cara saling mengenal lebih dalam sebelum hari H.">
            <Stagger as="ol" inView={false} className="border-b border-border/70">
              <FeatureRow
                n={1}
                to="/app/kita/kepribadian"
                title="Tes kepribadian"
                description="Cara kalian mengisi energi, memutuskan, dan menghadapi rencana."
                loading={personality.state.status === 'loading'}
                status={personalityStatus.label}
                statusDone={personalityStatus.done}
                detail={personalityStatus.detail}
              />
              <FeatureRow
                n={2}
                to="/app/kita/deeptalk"
                title="Deep talk"
                description="Visi, uang, keluarga, dan anak."
                loading={deeptalk.state.status === 'loading'}
                status={`${deeptalkStats.mine}/${ALL_QUESTIONS.length} dijawab`}
                statusDone={deeptalkStats.mine === ALL_QUESTIONS.length}
                detail={
                  deeptalkStats.waitingForMe > 0 && partnerName
                    ? `${deeptalkStats.waitingForMe} jawaban ${partnerName} menunggumu`
                    : `${deeptalkStats.aligned} sejalan`
                }
                ring={deeptalkPct}
              />
              <FeatureRow
                n={3}
                to="/app/kita/curhat"
                title="Curhat ke Sera"
                description={`Lagi ada yang ganjel${partnerName ? ` soal ${partnerName}` : ''}? Cerita santai. ${partnerName ?? 'Pasanganmu'} tidak bisa membaca obrolan ini.`}
                loading={false}
                status="Privat · cuma kamu"
                statusIcon={<Lock className="size-4 shrink-0 text-success" aria-hidden />}
                detail="Tanpa menghakimi, kapan saja"
                ariaLabel="Curhat ke Sera, privat hanya kamu"
              />
            </Stagger>
          </Section>

          <Section eyebrow="Dari tes kepribadian" title="Kecocokan kalian">
            <MatchBlock pair={pair} loading={personality.state.status === 'loading'} partnerName={partnerName} />
          </Section>
        </div>

        {/* Kolom kanan: moodboard & foto sampul */}
        <aside className="min-w-0 space-y-10 lg:sticky lg:top-[5.5rem] lg:self-start" aria-label="Moodboard dan foto sampul">
          <figure>
            <div className="relative aspect-[16/10] overflow-hidden rounded-card border border-border/80">
              <ImageSlot name="kita-moodboard" alt="Moodboard pernikahan kami" tone="blush" mood="wink" className="absolute inset-0" />
            </div>
            <figcaption className="mt-3 flex items-baseline justify-between gap-3 border-b border-border/70 pb-3">
              <span className="font-display text-lg italic text-ink">Moodboard kita</span>
              <span className="eyebrow">Inspirasi</span>
            </figcaption>
          </figure>

          <div>
            <p className="eyebrow">Foto sampul</p>
            <p className="mt-1 font-display text-[1.375rem] leading-tight text-ink">{names}</p>
            <p className="mt-0.5 text-meta text-ink-muted">
              {dateText}
              {daysLeft != null && daysLeft > 0 && ` · ${daysLeft} hari lagi`}
            </p>
            <p className="mt-3 text-meta text-ink-muted">Foto ini tampil di bingkai atas halaman dan di beranda kalian.</p>
            <div className="mt-3 inline-block">
              <CoverPhotoControls tone="dark" />
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

/** Ringkasan kecocokan dari hasil tes kepribadian berdua (bila sudah ada). */
function MatchBlock({ pair, loading, partnerName }: { pair: { a: TypeCode; b: TypeCode } | null; loading: boolean; partnerName: string | null }) {
  if (loading) return <Skeleton className="h-40 rounded-card" />
  if (!pair) {
    return (
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0">
          <p className="font-display text-xl leading-snug text-ink lg:text-2xl">Muncul setelah kalian berdua ikut tes.</p>
          <p className="mt-1.5 max-w-xl text-meta text-ink-muted">
            Lihat di dimensi mana kalian sama, di mana berbeda, dan cara saling menyesuaikan{partnerName ? ` dengan ${partnerName}` : ''}.
          </p>
          <Link to="/app/kita/kepribadian" className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline">
            Mulai tes <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <ul className="grid grid-cols-4 divide-x divide-border/80 border-y border-border/80" aria-label="Empat dimensi">
          {DIMENSIONS.map((d) => (
            <li key={d} className={cn('px-4 py-3 text-center', `tone-${DIM_TONE[d]}`)}>
              <span className="block font-display text-xl text-[color:var(--tone-ink)]">{d}</span>
              <span className="mt-0.5 block text-xs text-ink-subtle">{DIM_LABEL[d]}</span>
            </li>
          ))}
        </ul>
      </div>
    )
  }
  const insights = pairInsights(pair.a, pair.b)
  const same = insights.filter((i) => i.same).length
  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="flex items-end gap-5">
        <div className="min-w-0">
          <p className="whitespace-nowrap font-display text-[2.25rem] leading-none tracking-tight text-ink sm:text-[2.5rem] lg:text-[3rem]">
            {pair.a} <span className="text-dream">&amp;</span> {pair.b}
          </p>
          <p className="mt-3 max-w-xs text-meta text-ink-muted">
            Sama di <strong className="font-semibold text-ink">{same} dari 4</strong> dimensi. Beda itu bukan masalah, asal saling paham caranya.
          </p>
        </div>
        <span className="relative hidden shrink-0 text-gold sm:block">
          <ProgressRing value={(same / 4) * 100} size={64} stroke={2} />
          <span className="absolute inset-0 flex items-center justify-center font-num text-sm font-semibold text-ink">{same}/4</span>
        </span>
      </div>
      <div>
        <dl className="grid grid-cols-2 border-y border-border/80 sm:grid-cols-4">
          {insights.map((ins, i) => (
            <div key={ins.dimension} className={cn('min-w-0 px-3 py-3 sm:border-l sm:border-border/80 sm:first:border-l-0', i % 2 === 1 && 'border-l border-border/80', i >= 2 && 'border-t border-border/80 sm:border-t-0', `tone-${DIM_TONE[ins.dimension]}`)}>
              <dt className="text-xs leading-tight text-ink-subtle">{DIM_LABEL[ins.dimension]}</dt>
              <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-ink">
                <span className="size-1.5 rounded-full bg-[color:var(--tone-ink)]" aria-hidden />
                {ins.same ? 'Sama' : 'Berbeda'}
              </dd>
            </div>
          ))}
        </dl>
        <Link
          to="/app/kita/kepribadian"
          aria-label={`Lihat dinamika lengkap ${pair.a} dan ${pair.b}`}
          className="group mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          Lihat dinamika lengkap <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>
    </div>
  )
}

/** Satu baris daftar isi bergaris: nomor serif, judul, status, panah. */
function FeatureRow(props: {
  n: number
  to: string
  title: string
  description: string
  loading: boolean
  status: string
  statusDone?: boolean
  statusIcon?: ReactNode
  detail: string
  ring?: number
  ariaLabel?: string
}) {
  const { n, to, title, description, loading, status, statusDone, statusIcon, detail, ring, ariaLabel } = props
  return (
    <StaggerItem as="li" className="border-t border-border/70 first:border-t-0">
      <Link
        to={to}
        aria-label={ariaLabel}
        className="group grid min-h-20 grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-5 transition-colors hover:bg-surface/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary md:grid-cols-[3rem_minmax(0,1.2fr)_minmax(0,1fr)_auto] md:px-2 lg:py-6"
      >
        <span className="self-start pt-1 font-display text-xl italic text-gold-text tabular lg:text-2xl" aria-hidden>
          {String(n).padStart(2, '0')}
        </span>
        <span className="min-w-0">
          <span className="block font-display text-[1.375rem] leading-tight text-ink lg:text-[1.625rem]">{title}</span>
          <span className="mt-1 block text-meta text-ink-muted">{description}</span>
        </span>
        <span className="col-start-2 row-start-2 min-w-0 md:col-start-3 md:row-start-1">
          {loading ? (
            <Skeleton className="h-10 w-full max-w-56 rounded-lg" />
          ) : (
            <span className="flex items-center gap-3 md:border-l md:border-border/80 md:pl-5">
              {ring != null && (
                <span className="relative shrink-0 text-gold">
                  <ProgressRing value={ring} size={40} stroke={2} />
                  <span className="absolute inset-0 flex items-center justify-center font-num text-[0.6875rem] font-semibold text-ink">{ring}%</span>
                </span>
              )}
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  {statusIcon ?? (statusDone ? <Check className="size-4 shrink-0 text-success" aria-hidden /> : <Clock className="size-4 shrink-0 text-gold-text" aria-hidden />)}
                  <span className="truncate">{status}</span>
                </span>
                <span className="mt-0.5 block truncate text-xs text-ink-muted">{detail}</span>
              </span>
            </span>
          )}
        </span>
        <span className="row-span-1 flex size-11 items-center justify-center rounded-full border border-border/80 text-ink-muted transition-colors group-hover:border-primary/40 group-hover:text-primary md:col-start-4" aria-hidden>
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </Link>
    </StaggerItem>
  )
}
