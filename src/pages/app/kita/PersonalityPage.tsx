import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  Clock,
  Crown,
  Flame,
  HeartHandshake,
  Lock,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  TriangleAlert,
  Users,
  Wallet,
} from 'lucide-react'

import { AnimatePresence, EASE_OUT, SPRING, Stagger, StaggerItem, m } from '@/components/motion'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Card'
import { Alert, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Segmented } from '@/components/ui/PageKit'
import { PageHero, Section, StatPill } from '@/components/ui/Dream'
import { Sera } from '@/components/brand/Sera'
import { MemberAvatar } from '@/components/couple/Cover'
import { PartnerInvite } from '@/components/couple/PartnerInvite'
import { PremiumBadge, premiumHref } from '@/components/premium/Premium'
import { usePremium } from '@/hooks/usePremium'
import { firstName, useWedding, useWorkspace, type Member } from '@/auth/WorkspaceProvider'
import { usePersonality } from '@/hooks/useCoupleData'
import { db } from '@/lib/supabase'
import { getCurrentDemoAccount } from '@/lib/demoData'
import { saveDemoPersonalityResult } from '@/lib/demoStore'
import { cn } from '@/lib/cn'
import {
  DIMENSIONS,
  LETTER_INFO,
  LIKERT,
  QUESTIONS,
  TYPE_PROFILES,
  isComplete,
  isTypeCode,
  pairInsights,
  scoreAnswers,
  type Answers,
  type Dimension,
  type Letter,
  type Scores,
  type TypeCode,
} from '@/lib/personality'
import type { PersonalityResult } from '@/lib/database.types'
import { DIM_LABEL, DIM_TONE } from './parts'

const draftKey = (weddingId: string, userId: string) => `serasi:personality-draft:${weddingId}:${userId}`

/** Ukuran lingkaran tiap pilihan skala 1–5: besar di kedua ujung, kecil di tengah (netral). */
const LIKERT_DOT = ['size-7', 'size-6', 'size-5', 'size-6', 'size-7']

export function PersonalityPage() {
  const wedding = useWedding()
  const { me, partner } = useWorkspace()
  const { state, reload } = usePersonality(wedding.id)
  const [mode, setMode] = useState<'view' | 'quiz'>('view')
  // Status Premium dari server (lihat hooks/usePremium); tidak bisa dibuka dari browser.
  const { isPremium } = usePremium()
  const navigate = useNavigate()
  const unlock = () => navigate(premiumHref('kepribadian'))

  if (!me) return null
  if (state.status === 'loading') return <PageSkeleton />
  if (state.status === 'error') return <ErrorState onRetry={() => void reload()} />

  const mine = state.data.results.find((r) => r.user_id === me.userId) ?? null
  const partnerResult = partner ? state.data.results.find((r) => r.user_id === partner.userId) ?? null : null
  const partnerDone = partner ? state.data.completedBy.includes(partner.userId) : false
  const quiz = mode === 'quiz'

  return (
    <div className="space-y-6 lg:space-y-10">
      {!quiz && (
        <PageHero
          tone="lilac"
          eyebrow="Kita berdua"
          title="Tes"
          accent="kepribadian"
          slot="kepribadian-hero"
          mood={mine ? 'love' : 'think'}
          description="Kenali karakter masing-masing, antisipasi konflik, dan cara terbaik menghadapi pasangan saat beda pendapat."
          actions={
            !mine ? (
              <Button size="lg" onClick={() => setMode('quiz')} icon={<Sparkles className="size-4" aria-hidden />}>
                Mulai tes sekarang
              </Button>
            ) : isPremium ? (
              <PremiumBadge label="Analisis lengkap" />
            ) : undefined
          }
        >
          <div className="grid max-w-md grid-cols-3 gap-4">
            <StatPill label="Tipemu" className="lg:border-l-0 lg:pl-0" value={mine && isTypeCode(mine.type_code) ? mine.type_code : 'Belum'} />
            <StatPill
              label={partner ? firstName(partner.name) : 'Pasangan'}
              value={partnerResult && isTypeCode(partnerResult.type_code) ? partnerResult.type_code : partnerDone ? 'Selesai' : 'Belum'}
            />
            <StatPill label="Pernyataan" value={QUESTIONS.length} />
          </div>
        </PageHero>
      )}

      <AnimatePresence mode="wait">
        {quiz || !mine ? (
          quiz ? (
            <m.div key="quiz" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
              <Quiz
                weddingId={wedding.id}
                me={me}
                initial={mine?.answers ?? null}
                onCancel={() => setMode('view')}
                onDone={async () => {
                  await reload()
                  setMode('view')
                }}
              />
            </m.div>
          ) : (
            <m.div key="intro" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
              <Intro partner={partner} partnerDone={partnerDone} onStart={() => setMode('quiz')} />
            </m.div>
          )
        ) : (
          <m.div key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} className="space-y-10 lg:space-y-14">
            {!isPremium && (
              <div className="flex flex-col items-start justify-between gap-3 border-y border-gold/40 py-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <Crown className="mt-0.5 size-5 shrink-0 text-gold-text" strokeWidth={1.5} aria-hidden />
                  <div>
                    <p className="text-sm font-semibold text-ink">Kamu melihat ringkasan versi Gratis</p>
                    <p className="text-meta text-ink-muted">Perkiraan konflik rumah tangga, panduan saat marah, dan strategi menghadapi mertua ada di Premium.</p>
                  </div>
                </div>
                <Button variant="gold" className="w-full shrink-0 sm:w-auto" onClick={unlock} icon={<Crown className="size-4" aria-hidden />}>
                  Lihat Premium
                </Button>
              </div>
            )}

            {/* Profil berdua: dua kolom editorial dipisah garis rambut di desktop */}
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-0 lg:divide-x lg:divide-border">
              <div className="min-w-0 lg:pr-10 xl:pr-14">
                <ProfileColumn result={mine} member={me} title="Hasilmu" isPremium={isPremium} onRetake={() => setMode('quiz')} />
              </div>
              <div className="min-w-0 lg:pl-10 xl:pl-14">
                <PartnerSlot partner={partner} partnerResult={partnerResult} partnerDone={partnerDone} isPremium={isPremium} />
              </div>
            </div>

            <DeepAnalysis
              people={[{ member: me, result: mine, label: 'Kamu' }, ...(partner && partnerResult ? [{ member: partner, result: partnerResult, label: firstName(partner.name) }] : [])]}
              isPremium={isPremium}
              onUnlock={unlock}
            />

            {partner && partnerResult && <PairSection partner={partner} partnerResult={partnerResult} mine={mine} isPremium={isPremium} onUnlock={unlock} />}
          </m.div>
        )}
      </AnimatePresence>

      <p className="max-w-3xl border-t border-border/70 pt-4 text-xs text-ink-subtle">
        Tes ini terinspirasi kerangka 16 tipe kepribadian (16Personalities / MBTI®) dan bukan instrumen resmi maupun alat diagnosis. Gunakan sebagai bahan
        obrolan mendalam untuk saling memahami, mengantisipasi konflik, dan memperkuat ikatan pernikahan.
      </p>
    </div>
  )
}

const DIM_PAIRS: Record<Dimension, [Letter, Letter, keyof Scores]> = {
  EI: ['E', 'I', 'E'],
  SN: ['S', 'N', 'S'],
  TF: ['T', 'F', 'T'],
  JP: ['J', 'P', 'J'],
}

const letterName = (l: Letter) => LETTER_INFO[l].name.split(' (')[0] ?? l

function Intro({ partner, partnerDone, onStart }: { partner: Member | null; partnerDone: boolean; onStart: () => void }) {
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
      <div className="min-w-0">
        <p className="eyebrow">Sebelum mulai</p>
        <h2 className="mt-2 font-display text-[1.625rem] leading-tight text-ink lg:text-[2.25rem]">
          {QUESTIONS.length} pernyataan seputar pernikahan, <span className="text-dream">sekitar 6 sampai 8 menit.</span>
        </h2>
        <p className="mt-3 max-w-xl text-body text-ink-muted">
          Jawab sesuai kecenderunganmu sehari-hari secara jujur, bukan yang ideal. Hasilnya membantu kalian memahami potensi masalah rumah tangga kelak dan
          cara menyelesaikannya dengan elegan.
        </p>
        {partner && (
          <p className="mt-5 inline-flex items-center gap-2 border-l-2 border-gold/60 pl-3 text-meta font-medium text-ink">
            {partnerDone ? <Check className="size-4 text-success" aria-hidden /> : <Clock className="size-4 text-gold-text" aria-hidden />}
            {partnerDone ? `${firstName(partner.name)} sudah menyelesaikan tesnya` : `${firstName(partner.name)} belum mengerjakan`}
          </p>
        )}
        <div className="mt-7">
          <Button size="lg" onClick={onStart} icon={<Sparkles className="size-4" aria-hidden />}>
            Mulai tes sekarang
          </Button>
        </div>
      </div>

      <section aria-labelledby="dims-title" className="min-w-0">
        <p id="dims-title" className="eyebrow border-b border-border pb-3">
          Empat dimensi yang diukur
        </p>
        <Stagger as="ol" inView={false} delay={0.1} className="divide-y divide-border/70 border-b border-border/70">
          {DIMENSIONS.map((d, i) => {
            const [a, b] = DIM_PAIRS[d]
            return (
              <StaggerItem as="li" key={d} className={cn('grid grid-cols-[2rem_4.5rem_minmax(0,1fr)] items-center gap-3 py-4', `tone-${DIM_TONE[d]}`)}>
                <span className="font-display text-lg italic text-gold-text tabular" aria-hidden>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="font-display text-2xl text-ink" aria-hidden>
                  {a}
                  <span className="mx-1 text-base text-ink-subtle">/</span>
                  <span className="text-[color:var(--tone-ink)]">{b}</span>
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink">{DIM_LABEL[d]}</span>
                  <span className="block text-meta text-ink-muted">
                    {letterName(a)} atau {letterName(b).toLowerCase()}
                  </span>
                </span>
              </StaggerItem>
            )
          })}
        </Stagger>
      </section>
    </div>
  )
}

function Quiz({ weddingId, me, initial, onCancel, onDone }: { weddingId: string; me: Member; initial: Answers | null; onCancel: () => void; onDone: () => Promise<void> }) {
  const key = draftKey(weddingId, me.userId)
  const [answers, setAnswers] = useState<Answers>(() => {
    try {
      const draft = localStorage.getItem(key)
      if (draft) return JSON.parse(draft) as Answers
    } catch {
      /* abaikan */
    }
    return initial ?? {}
  })
  const firstUnanswered = QUESTIONS.findIndex((q) => answers[q.id] == null)
  const [index, setIndex] = useState(firstUnanswered === -1 ? 0 : firstUnanswered)
  const [direction, setDirection] = useState(1)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const advanceTimer = useRef<number | undefined>(undefined)

  const q = QUESTIONS[index]!
  const done = isComplete(answers)
  const answeredCount = QUESTIONS.filter((x) => answers[x.id] != null).length

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(answers))
    } catch {
      /* abaikan */
    }
  }, [answers, key])

  useEffect(() => () => window.clearTimeout(advanceTimer.current), [])

  const go = useCallback((next: number) => {
    setDirection(next > index ? 1 : -1)
    setIndex(Math.max(0, Math.min(QUESTIONS.length - 1, next)))
  }, [index])

  const choose = useCallback(
    (value: number) => {
      setAnswers((a) => ({ ...a, [q.id]: value }))
      window.clearTimeout(advanceTimer.current)
      if (index < QUESTIONS.length - 1) advanceTimer.current = window.setTimeout(() => go(index + 1), 260)
    },
    [q.id, index, go],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return
      if (/^[1-5]$/.test(e.key)) choose(Number(e.key))
      else if (e.key === 'ArrowLeft') go(index - 1)
      else if (e.key === 'ArrowRight' && answers[q.id] != null) go(index + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choose, go, index, answers, q.id])

  async function submit() {
    setSaving(true)
    setError(null)
    const { type, scores } = scoreAnswers(answers)
    const demo = getCurrentDemoAccount()
    if (demo) {
      saveDemoPersonalityResult(demo.id, weddingId, me.userId, type, scores, answers)
      try {
        localStorage.removeItem(key)
      } catch {
        /* abaikan */
      }
      await onDone()
      return
    }

    const { error: err } = await db()
      .from('personality_results')
      .upsert({ wedding_id: weddingId, user_id: me.userId, type_code: type, scores, answers, completed_at: new Date().toISOString() })
    if (err) {
      setSaving(false)
      return setError('Hasil gagal disimpan. Periksa koneksi lalu coba lagi.')
    }
    try {
      localStorage.removeItem(key)
    } catch {
      /* abaikan */
    }
    await onDone()
  }

  const pct = Math.round((answeredCount / QUESTIONS.length) * 100)
  const tone = DIM_TONE[q.dimension]

  return (
    <section aria-labelledby="quiz-question" className="mx-auto max-w-3xl">
      <div className={cn('rounded-card border border-border/80 bg-surface/60 p-4 sm:p-6 lg:p-10', `tone-${tone}`)}>
        <div className="flex items-center justify-between gap-4">
          <button type="button" onClick={onCancel} className="-ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-2 text-sm font-medium text-ink-muted hover:text-ink">
            <ArrowLeft className="size-4" aria-hidden /> Simpan & keluar
          </button>
          <p className="font-num text-meta text-ink-muted tabular" aria-live="polite">
            <span className="font-display text-xl text-ink">{String(index + 1).padStart(2, '0')}</span> / {QUESTIONS.length}
          </p>
        </div>

        {/* Progres: garis rambut tipis */}
        <div className="mt-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" role="progressbar" aria-label="Progres tes" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <m.div className="h-[2px] -translate-y-[0.5px] origin-left bg-primary" initial={false} animate={{ scaleX: pct / 100 }} transition={{ duration: 0.5, ease: EASE_OUT }} />
          </div>
          <span className="font-num text-xs font-semibold text-ink-subtle tabular">{pct}%</span>
        </div>

        <div className="relative mt-8 min-h-[22rem] sm:min-h-[16rem]">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <m.div
              key={q.id}
              custom={direction}
              initial={{ opacity: 0, x: direction * 24 }}
              animate={{ opacity: 1, x: 0, transition: { duration: 0.4, ease: EASE_OUT } }}
              exit={{ opacity: 0, x: direction * -16, transition: { duration: 0.18 } }}
            >
              <p className="eyebrow !text-[color:var(--tone-ink)]">
                Pertanyaan {index + 1} · {DIM_LABEL[q.dimension]}
              </p>
              <h2 id="quiz-question" ref={headingRef} className="mt-3 text-balance font-display text-[1.5rem] leading-snug text-ink lg:text-[2rem]">
                {q.text}
              </h2>
              <fieldset className="mt-7">
                <legend className="sr-only">Seberapa sesuai pernyataan ini denganmu?</legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                  {LIKERT.map((opt) => {
                    const selected = answers[q.id] === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => choose(opt.value)}
                        aria-pressed={selected}
                        className={cn(
                          'relative flex min-h-13 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors sm:min-h-28 sm:flex-col sm:justify-center sm:gap-2.5 sm:px-2 sm:py-4 sm:text-center',
                          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                          selected ? 'border-transparent text-on-primary' : 'border-border/80 bg-surface text-ink hover:border-ink/30',
                        )}
                      >
                        {selected && <m.span layoutId={`likert-${q.id}`} transition={SPRING} className="btn-dream absolute inset-0 rounded-xl" aria-hidden />}
                        <span
                          aria-hidden
                          className={cn(
                            'relative flex shrink-0 items-center justify-center rounded-full border transition-colors',
                            LIKERT_DOT[opt.value - 1],
                            selected ? 'border-white/70 bg-white/15 text-white' : 'border-ink/25 text-transparent',
                          )}
                        >
                          {selected && <Check className="size-3.5" strokeWidth={2.5} />}
                        </span>
                        <span className="relative">{opt.label}</span>
                        <span className="sr-only"> (tombol {opt.value})</span>
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            </m.div>
          </AnimatePresence>
        </div>

        {error && <Alert tone="danger" className="mb-4">{error}</Alert>}

        <div className="flex items-center justify-between gap-3 border-t border-border/80 pt-5">
          <Button variant="ghost" onClick={() => go(index - 1)} disabled={index === 0} icon={<ArrowLeft className="size-4" aria-hidden />}>
            Sebelumnya
          </Button>
          {done ? (
            <Button size="lg" loading={saving} onClick={() => void submit()} icon={<Sparkles className="size-4" aria-hidden />}>
              Lihat hasil lengkap
            </Button>
          ) : (
            <p className="text-sm text-ink-muted">
              <span className="hidden sm:inline">Tekan 1–5 di keyboard · </span>
              {QUESTIONS.length - answeredCount} lagi
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

/** Empat huruf tipe dalam serif besar, tiap huruf dengan label dimensinya; dipisah garis rambut. */
function TypeLetters({ code }: { code: TypeCode }) {
  return (
    <Stagger inView={false} stagger={0.08} delay={0.1} className="grid grid-cols-4 divide-x divide-border border-y border-border" as="div">
      {code.split('').map((l, i) => {
        const d = DIMENSIONS[i]!
        return (
          <StaggerItem key={i} className={cn('min-w-0 px-1 py-3 text-center sm:px-3', `tone-${DIM_TONE[d]}`)}>
            <span title={LETTER_INFO[l as Letter].name} className="block font-display text-[2.25rem] leading-none text-ink lg:text-[2.75rem]">
              {l}
            </span>
            <span className="mt-1.5 block break-words text-xs font-semibold leading-tight text-[color:var(--tone-ink)] sm:truncate sm:text-[0.6875rem] sm:uppercase sm:tracking-[0.1em]">
              {letterName(l as Letter)}
            </span>
          </StaggerItem>
        )
      })}
    </Stagger>
  )
}

function DimensionBars({ scores }: { scores: Scores }) {
  return (
    <dl className="divide-y divide-border/70 border-b border-border/70">
      {DIMENSIONS.map((d, i) => {
        const [a, b, k] = DIM_PAIRS[d]
        const left = scores[k]
        const leaning = left >= 50 ? a : b
        const strength = left >= 50 ? left : 100 - left
        return (
          <div key={d} className={cn('py-3', `tone-${DIM_TONE[d]}`)}>
            <dt className="flex justify-between gap-2 text-xs font-medium text-ink-subtle">
              <span className={cn('truncate', leaning === a && 'font-semibold text-ink')}>{letterName(a)}</span>
              <span className={cn('truncate text-right', leaning === b && 'font-semibold text-ink')}>{letterName(b)}</span>
            </dt>
            <dd className="mt-2 flex items-center gap-3">
              <div className="relative h-[3px] flex-1 bg-border/80">
                <m.div
                  className={cn('absolute inset-y-0 bg-[color:var(--tone-ink)]', left >= 50 ? 'left-0 origin-left' : 'right-0 origin-right')}
                  style={{ width: `${strength}%` }}
                  initial={false}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.9, ease: EASE_OUT, delay: i * 0.08 }}
                />
                <span className="absolute -inset-y-1 left-1/2 w-px bg-ink/20" aria-hidden />
              </div>
              <span className="sr-only">
                {strength}% {LETTER_INFO[leaning].name}
              </span>
              <span className="w-10 shrink-0 text-right font-num text-xs font-semibold text-[color:var(--tone-ink)] tabular" aria-hidden>
                {strength}%
              </span>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

/** Daftar bergaris dengan judul eyebrow; dipakai untuk kekuatan & titik buta. */
function RuledList({ title, icon, items, more, accent }: { title: string; icon: ReactNode; items: string[]; more?: string; accent: string }) {
  return (
    <div className="min-w-0">
      <p className={cn('eyebrow flex items-center gap-1.5 border-b border-border pb-2', accent)}>
        {icon}
        {title}
      </p>
      <ul className="divide-y divide-border/60">
        {items.map((s) => (
          <li key={s} className="py-2.5 text-meta text-ink-muted">
            {s}
          </li>
        ))}
      </ul>
      {more && (
        <p className="mt-1 flex items-center gap-1.5 border-t border-border/60 pt-2.5 text-xs font-medium text-gold-text">
          <Lock className="size-3" aria-hidden /> {more}
        </p>
      )}
    </div>
  )
}

/** Profil editorial satu orang: huruf tipe, julukan, dimensi, kekuatan, titik buta, bahasa cinta. */
function ProfileColumn({ result, member, title, isPremium, onRetake }: { result: PersonalityResult; member: Member; title: string; isPremium: boolean; onRetake?: () => void }) {
  const code = isTypeCode(result.type_code) ? result.type_code : null
  if (!code) return null
  const profile = TYPE_PROFILES[code]

  return (
    <section aria-label={title} className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2.5 text-meta font-semibold text-ink">
          <MemberAvatar member={member} size="sm" />
          <span className="eyebrow !text-ink">{title}</span>
        </p>
        {onRetake && (
          <button type="button" onClick={onRetake} className="-mr-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-2 text-meta font-medium text-ink-muted hover:text-ink">
            <RotateCcw className="size-4" aria-hidden /> Ulangi tes
          </button>
        )}
      </div>

      <p className="eyebrow mt-5 !text-gold-text">
        {profile.roleName} · {profile.roleGroup}
      </p>
      <m.h2 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.5, ease: EASE_OUT }} className="mt-1.5 font-display text-[1.875rem] leading-[1.08] text-ink lg:text-[2.5rem]">
        {profile.nickname}
      </m.h2>
      <p className="mt-2 max-w-xl text-body text-ink-muted">{profile.summary}</p>

      <div className="mt-6">
        <TypeLetters code={code} />
      </div>

      <div className="mt-6">
        <p className="eyebrow">Kecenderungan</p>
        <DimensionBars scores={result.scores} />
      </div>

      <div className="mt-7 grid grid-cols-1 gap-7 sm:grid-cols-2 sm:gap-6">
        <RuledList
          title="Kekuatan dalam hubungan"
          accent="!text-mint-ink"
          icon={<ThumbsUp className="size-3.5" aria-hidden />}
          items={isPremium ? profile.strengths : profile.strengths.slice(0, 2)}
          more={!isPremium && profile.strengths.length > 2 ? `+${profile.strengths.length - 2} poin lainnya di Premium` : undefined}
        />
        <RuledList
          title="Perlu diperhatikan"
          accent="!text-peach-ink"
          icon={<TriangleAlert className="size-3.5" aria-hidden />}
          items={isPremium ? profile.watchouts : profile.watchouts.slice(0, 1)}
          more={!isPremium && profile.watchouts.length > 1 ? `+${profile.watchouts.length - 1} titik buta lainnya di Premium` : undefined}
        />
      </div>

      <figure className="mt-7 border-l-2 border-gold/60 pl-4">
        <figcaption className="eyebrow !text-blush-ink">Bahasa cinta utama</figcaption>
        <blockquote className="mt-1.5 font-display text-lg italic leading-snug text-ink lg:text-xl">{profile.feelsLoved}</blockquote>
      </figure>
    </section>
  )
}

/** Kolom kanan: hasil pasangan, keadaan menunggu, atau ajakan bergabung. */
function PartnerSlot({ partner, partnerResult, partnerDone, isPremium }: { partner: Member | null; partnerResult: PersonalityResult | null; partnerDone: boolean; isPremium: boolean }) {
  if (!partner) return <PartnerInvite />
  const name = firstName(partner.name)
  if (!partnerDone || !partnerResult) {
    return (
      <div className="flex h-full min-h-64 flex-col items-start justify-center gap-3 border-y border-dashed border-border-strong py-10 lg:border-y-0 lg:py-0">
        <Sera mood="sleepy" size={56} sparkles={false} />
        <p className="eyebrow">Hasil {name}</p>
        <h2 className="font-display text-[1.625rem] leading-tight text-ink lg:text-[2rem]">
          Menunggu <span className="text-dream">{name}</span>
        </h2>
        <p className="max-w-md text-meta text-ink-muted">
          Setelah {name} menyelesaikan tesnya, kamu akan melihat tipenya, cara terbaik menghadapinya, dan dinamika kalian berdua.
        </p>
      </div>
    )
  }
  return <ProfileColumn result={partnerResult} member={partner} title={`Hasil ${name}`} isPremium={isPremium} />
}

/** Analisis rumah tangga mendalam (Premium), bisa dipilih per orang. Versi gratis: satu bagian terkunci. */
function DeepAnalysis({ people, isPremium, onUnlock }: { people: { member: Member; result: PersonalityResult; label: string }[]; isPremium: boolean; onUnlock: () => void }) {
  const [who, setWho] = useState(people[0]!.member.userId)
  const current = people.find((p) => p.member.userId === who) ?? people[0]!
  const code = isTypeCode(current.result.type_code) ? current.result.type_code : null

  if (!isPremium) {
    return (
      <Section eyebrow={<span className="inline-flex items-center gap-1.5 !text-gold-text"><Lock className="size-3" aria-hidden /> Premium</span>} title="Analisis lengkap rumah tangga">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
          <div>
            <p className="max-w-lg text-body text-ink-muted">
              Dapatkan perkiraan 3 potensi konflik rumah tangga, panduan respon saat pasangan marah (Do&apos;s &amp; Don&apos;ts), cara menghadapi mertua, serta
              kebiasaan finansial &amp; domestik.
            </p>
            <Button size="lg" className="mt-5" onClick={onUnlock} icon={<Crown className="size-4" aria-hidden />}>
              Buka analisis lengkap
            </Button>
          </div>
          {/* Pratinjau samar */}
          <ol aria-hidden className="pointer-events-none select-none divide-y divide-border/70 border-y border-border/70 opacity-50 blur-[2px]">
            {[
              ['Isu #1: Komunikasi & Emosi', 'Penyebab dan solusi konkret rumah tangga...'],
              ['Saat Pasangan Marah', 'Langkah menenangkan dan pantangan...'],
              ['Menghadapi Keluarga Mertua', 'Strategi menjaga keharmonisan keluarga...'],
            ].map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 py-3.5">
                <span className="font-display text-lg italic text-gold-text">{String(i + 1).padStart(2, '0')}</span>
                <span>
                  <span className="block font-semibold text-ink">{t}</span>
                  <span className="block text-xs text-ink-muted">{d}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </Section>
    )
  }

  if (!code) return null
  const profile = TYPE_PROFILES[code]

  return (
    <section aria-labelledby="deep-analysis-title" className="min-w-0">
      <div className="mb-5 flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="eyebrow mb-1 inline-flex items-center gap-1.5">
            <ShieldAlert className="size-3.5 text-partner" aria-hidden /> Analisis karakter
          </p>
          <h2 id="deep-analysis-title" className="font-display text-[1.375rem] leading-tight text-ink lg:text-[1.75rem]">
            Perkiraan masalah rumah tangga
          </h2>
          <p className="mt-1 text-meta text-ink-muted">Berdasarkan tipe {code}: potensi gesekan setelah menikah dan cara menyelesaikannya.</p>
        </div>
        {people.length > 1 ? (
          <Segmented
            label="Analisis milik"
            className="sm:w-72"
            options={people.map((p) => ({ value: p.member.userId, label: `${p.label} · ${p.result.type_code}` }))}
            value={who}
            onChange={setWho}
          />
        ) : (
          <Badge tone="gold">Analisis karakter</Badge>
        )}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <m.div key={who} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }} transition={{ duration: 0.35, ease: EASE_OUT }} className="space-y-10">
          {/* 1. Perkiraan permasalahan & solusi: tiga kolom bernomor */}
          <ol className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-border/80">
            {profile.maritalFrictions.map((f, i) => (
              <li key={i} className={cn('min-w-0 md:px-6 md:first:pl-0 md:last:pr-0', `tone-${(['blush', 'lilac', 'sky'] as const)[i % 3]}`)}>
                <p className="font-display text-3xl italic text-gold-text tabular">{String(i + 1).padStart(2, '0')}</p>
                <h3 className="mt-2 font-display text-lg leading-snug text-ink lg:text-xl">{f.issue}</h3>
                <p className="mt-2 text-meta text-ink-muted">
                  <span className="font-semibold text-ink">Penyebab:</span> {f.cause}
                </p>
                <p className="mt-3 border-t border-border/70 pt-3 text-meta text-ink-muted">
                  <span className="eyebrow mb-1 block !text-success">Solusi konkret</span>
                  {f.solution}
                </p>
              </li>
            ))}
          </ol>

          {/* 2. Panduan saat marah */}
          <div>
            <h3 className="flex items-center gap-2 border-b border-border pb-2 text-sm font-semibold text-ink lg:text-base">
              <Flame className="size-4 text-warning" aria-hidden /> Panduan saat sedang marah atau berkonflik
            </h3>
            <dl className="grid grid-cols-1 divide-y divide-border/70 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="py-4 sm:pr-6">
                <dt className="eyebrow">Respons khas saat tertekan</dt>
                <dd className="mt-2 text-sm text-ink-muted">{profile.whenAngry.behavior}</dd>
              </div>
              <div className="py-4 sm:px-6">
                <dt className="eyebrow flex items-center gap-1.5 !text-mint-ink">
                  <Check className="size-3.5" aria-hidden /> Yang harus dilakukan pasangan
                </dt>
                <dd className="mt-2 text-sm text-ink">{profile.whenAngry.doThis}</dd>
              </div>
              <div className="py-4 sm:pl-6">
                <dt className="eyebrow flex items-center gap-1.5 !text-blush-ink">
                  <Ban className="size-3.5" aria-hidden /> Pantangan, jangan dilakukan
                </dt>
                <dd className="mt-2 text-sm text-ink">{profile.whenAngry.dontDoThis}</dd>
              </div>
            </dl>
          </div>

          {/* 3. Mertua, keuangan & domestik */}
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-12">
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 border-b border-border pb-2 text-sm font-semibold text-ink">
                <Users className="size-4 text-sky-ink" aria-hidden /> Menghadapi orang lain dan keluarga mertua
              </h3>
              <dl className="divide-y divide-border/60">
                <AnalysisRow label="Karakter sosial" text={profile.socialAndInLaws.style} />
                <AnalysisRow label="Strategi bersama" text={profile.socialAndInLaws.advice} />
              </dl>
            </div>
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 border-b border-border pb-2 text-sm font-semibold text-ink">
                <Wallet className="size-4 text-butter-ink" aria-hidden /> Keuangan dan gaya hidup di rumah
              </h3>
              <dl className="divide-y divide-border/60">
                <AnalysisRow label="Komunikasi harian" text={profile.domesticLifestyle.commStyle} />
                <AnalysisRow label="Pola keuangan" text={profile.domesticLifestyle.financialTendency} />
                <AnalysisRow label="Ruang dan rumah" text={profile.domesticLifestyle.spaceAndHabit} />
              </dl>
            </div>
          </div>
        </m.div>
      </AnimatePresence>
    </section>
  )
}

function AnalysisRow({ label, text }: { label: string; text: string }) {
  return (
    <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-xs font-semibold text-ink">{label}</dt>
      <dd className="text-meta text-ink-muted">{text}</dd>
    </div>
  )
}

/** Cara menghadapi pasangan + dinamika kalian berdua. */
function PairSection({ partner, partnerResult, mine, isPremium, onUnlock }: { partner: Member; partnerResult: PersonalityResult; mine: PersonalityResult; isPremium: boolean; onUnlock: () => void }) {
  const name = firstName(partner.name)
  if (!isTypeCode(mine.type_code) || !isTypeCode(partnerResult.type_code)) return null
  const a = mine.type_code
  const b = partnerResult.type_code
  const profile = TYPE_PROFILES[b]
  const insights = pairInsights(a, b)
  const same = insights.filter((i) => i.same).length

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
      {/* Cara menghadapi pasangan: satu panel gelap sebagai sorotan */}
      <div className="lg:col-span-5">
        <section className="h-full rounded-card bg-primary-deep p-5 text-white lg:p-8">
          <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-gold-on-dark">
            <HeartHandshake className="size-4" aria-hidden /> Cara terbaik menghadapi {name}
          </p>
          <h2 className="mt-3 font-display text-xl italic leading-snug lg:text-[1.625rem]">{profile.feelsLoved}</h2>

          <Stagger as="ol" inView={false} className="mt-6 divide-y divide-white/15 border-y border-white/15">
            {(isPremium ? profile.approach : profile.approach.slice(0, 1)).map((t, i) => (
              <StaggerItem as="li" key={t} className="flex gap-4 py-3.5">
                <span className="font-display text-lg italic text-gold-on-dark tabular">0{i + 1}</span>
                <p className="text-sm text-white/90">{t}</p>
              </StaggerItem>
            ))}
          </Stagger>
          {!isPremium && (
            <div className="mt-4 flex flex-col items-start gap-1">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <Lock className="size-4 text-gold-on-dark" aria-hidden /> 2 panduan pendekatan lainnya ada di Premium
              </p>
              <p className="text-xs text-white/75">Tersedia pada paket analisis lengkap (Premium).</p>
              <button
                type="button"
                onClick={onUnlock}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-meta font-semibold text-gold-on-dark underline underline-offset-4 hover:text-white"
              >
                Buka panduan lengkap
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Dinamika kalian */}
      <section className="min-w-0 lg:col-span-7">
        <div>
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="eyebrow">Dinamika kalian</p>
              <h2 className="mt-1 font-display text-[2rem] leading-none text-ink lg:text-[2.5rem]">
                {a} <span className="text-dream">&amp;</span> {b}
              </h2>
            </div>
            <Badge tone="gold">Sama di {same} dari 4 dimensi</Badge>
          </div>
          <p className="mt-3 max-w-2xl text-meta text-ink-muted">
            Ini bukan sekadar ramalan kecocokan. Kesamaan mempermudah koordinasi, perbedaan karakter memperkaya jika dipahami cara berkomunikasinya.
          </p>
        </div>

        <Stagger inView={false} className="mt-2 grid grid-cols-1 sm:grid-cols-2 sm:gap-x-8">
          {(isPremium ? insights : insights.slice(0, 2)).map((ins) => (
            <StaggerItem key={ins.dimension} className={cn('min-w-0 border-b border-border/70 py-5', `tone-${DIM_TONE[ins.dimension]}`)}>
              <div className="flex items-center justify-between gap-2">
                <span className="eyebrow !text-[color:var(--tone-ink)]">{DIM_LABEL[ins.dimension]}</span>
                <span className={cn('text-xs font-semibold', ins.same ? 'text-success' : 'text-gold-text')}>{ins.same ? 'Sama' : 'Berbeda'}</span>
              </div>
              <h3 className="mt-2 font-display text-lg leading-snug text-ink">{ins.title}</h3>
              <p className="mt-1 text-meta text-ink-muted">{ins.text}</p>
              <p className="mt-3 border-l-2 border-[color:var(--tone)] pl-3 text-sm italic text-ink">{ins.tip}</p>
            </StaggerItem>
          ))}
        </Stagger>

        {!isPremium && (
          <div className="flex flex-col items-start justify-between gap-3 border-b border-dashed border-border-strong py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-ink">2 dimensi lainnya ada di Premium</p>
              <p className="text-xs text-ink-muted">Pelajari dinamika cara kalian berdua mengambil keputusan &amp; gaya hidup bersama.</p>
            </div>
            <Button variant="gold" onClick={onUnlock} icon={<Crown className="size-4" aria-hidden />}>
              Buka semua dimensi
            </Button>
          </div>
        )}

        <div className="mt-4">
          <Link to="/app/kita/deeptalk" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">
            Lanjutkan dengan deep talk <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </div>
  )
}

function PageSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true">
      <Skeleton className="h-56 rounded-card" />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-card" />
        <Skeleton className="h-80 rounded-card" />
      </div>
    </div>
  )
}
