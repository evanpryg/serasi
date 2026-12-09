import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Layers, Lock, Save, Shuffle, X } from 'lucide-react'
import { AnimatePresence, EASE_OUT, SPRING, m } from '@/components/motion'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Card'
import { Alert, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Ornament, PageHero, StatPill, type Tone } from '@/components/ui/Dream'
import { MemberAvatar } from '@/components/couple/Cover'
import { PartnerInvite } from '@/components/couple/PartnerInvite'
import { LockedPanel } from '@/components/premium/Premium'
import { usePremium } from '@/hooks/usePremium'
import { DEEPTALK_TOTAL_COUNT, isFreeDeepTalkTopic } from '@/lib/plans'
import { firstName, useWedding, useWorkspace, type Member } from '@/auth/WorkspaceProvider'
import { useDeepTalk, type DeepTalkData } from '@/hooks/useCoupleData'
import { db } from '@/lib/supabase'
import { getCurrentDemoAccount } from '@/lib/demoData'
import { saveDemoDeepTalkAnswer } from '@/lib/demoStore'
import { cn } from '@/lib/cn'
import {
  ALIGNMENT_OPTIONS,
  ALL_QUESTIONS,
  STATUS_LABEL,
  TOPICS,
  questionStatus,
  type Alignment,
  type DeepTalkQuestion,
  type QuestionStatus,
} from '@/lib/deeptalk'
import { toneAt, useIsDesktop } from './parts'

const topicTone = (topicId: string): Tone => toneAt(Math.max(0, TOPICS.findIndex((t) => t.id === topicId)))

const statusTone: Record<QuestionStatus, 'neutral' | 'primary' | 'gold' | 'success' | 'warning' | 'danger'> = {
  belum_dijawab: 'neutral',
  pasangan_menunggu: 'gold',
  menunggu_pasangan: 'neutral',
  perlu_dinilai: 'gold',
  sejalan: 'success',
  perlu_dibahas: 'warning',
  berbeda: 'danger',
}

type Ctx = { data: DeepTalkData; me: Member; partner: Member | null }

function statusFor(qid: string, { data, me, partner }: Ctx) {
  const mineRow = data.answers.find((a) => a.user_id === me.userId && a.question_id === qid)
  const partnerRow = partner ? data.answers.find((a) => a.user_id === partner.userId && a.question_id === qid) : undefined
  const partnerAnswered = partner ? data.answered.has(`${partner.userId}:${qid}`) : false
  return {
    mineRow,
    partnerRow,
    status: questionStatus({
      mineAnswered: Boolean(mineRow),
      partnerAnswered,
      mineAlignment: mineRow?.alignment ?? null,
      partnerAlignment: partnerRow?.alignment ?? null,
    }),
  }
}

export function DeepTalkPage() {
  const wedding = useWedding()
  const { me, partner } = useWorkspace()
  const { state, reload } = useDeepTalk(wedding.id)
  const [topicId, setTopicId] = useState(TOPICS[0]!.id)
  const [openId, setOpenId] = useState<string | null>(null)
  const [deckOpen, setDeckOpen] = useState(false)
  const { isPremium } = usePremium()
  const canUse = (topic: string) => isPremium || isFreeDeepTalkTopic(topic)
  const usable = useMemo(() => ALL_QUESTIONS.filter((q) => isPremium || isFreeDeepTalkTopic(q.topicId)), [isPremium])

  if (!me) return null
  if (state.status === 'loading')
    return (
      <div className="space-y-5" aria-busy="true">
        <Skeleton className="h-56 rounded-card" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-card" />
      </div>
    )
  if (state.status === 'error') return <ErrorState onRetry={() => void reload()} />

  const ctx: Ctx = { data: state.data, me, partner }
  const statuses = ALL_QUESTIONS.map((q) => statusFor(q.id, ctx).status)
  const count = (s: QuestionStatus) => statuses.filter((x) => x === s).length
  const myAnswered = state.data.answers.filter((a) => a.user_id === me.userId).length
  const topic = TOPICS.find((t) => t.id === topicId)!
  const tone = topicTone(topic.id)

  function openQuestion(qid: string) {
    const q = ALL_QUESTIONS.find((x) => x.id === qid)!
    setTopicId(q.topicId)
    setOpenId(qid)
    requestAnimationFrame(() => document.getElementById(`q-${qid}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }

  // Pertanyaan pembuka yang ringan untuk yang belum pernah menjawab
  const starters =
    myAnswered === 0
      ? TOPICS.filter((t) => canUse(t.id) && t.questions.length > 0)
          .slice(0, 3)
          .map((t) => ({ ...t.questions[0]!, topicId: t.id }))
      : []

  return (
    <div className="space-y-6 lg:space-y-10">
      <PageHero
        tone="blush"
        eyebrow="Kita berdua"
        title="Deep"
        accent="talk"
        slot="deeptalk-hero"
        mood="love"
        description="Pertanyaan tentang visi, misi, dan nilai kalian. Jawaban pasangan terbuka setelah kamu menjawab."
        actions={
          <Button variant="gold" onClick={() => setDeckOpen(true)} icon={<Layers className="size-4" aria-hidden />}>
            Mode kartu
          </Button>
        }
      >
        <section aria-label="Ringkasan deep talk" className="grid max-w-xl grid-cols-2 gap-4 sm:grid-cols-4">
          {/* flex-col + justify-between: angka sebaris walau ada label dua baris. */}
          <StatPill size="sm" label="Dijawab" className="flex flex-col justify-between lg:border-l-0 lg:pl-0" value={`${myAnswered}/${usable.length}`} />
          <StatPill size="sm" label="Sejalan" className="flex flex-col justify-between" value={<span className="text-success">{count('sejalan')}</span>} />
          <StatPill size="sm" label="Perlu dibahas" className="flex flex-col justify-between" value={<span className="text-warning">{count('perlu_dibahas') + count('perlu_dinilai')}</span>} />
          <StatPill size="sm" label="Berbeda" className="flex flex-col justify-between" value={<span className="text-danger">{count('berbeda')}</span>} />
        </section>
      </PageHero>

      {!partner && <PartnerInvite />}

      {starters.length > 0 && (
        <section aria-labelledby="starter-title">
          <div className="flex items-baseline justify-between gap-4 border-b border-border pb-2">
            <h2 id="starter-title" className="font-display text-lg text-ink lg:text-xl">
              Mulai dari yang <span className="text-dream">ringan</span>
            </h2>
            <p className="text-xs text-ink-muted">Pilih satu, jawab santai.</p>
          </div>
          <ul className="grid grid-cols-1 divide-y divide-border/70 border-b border-border/70 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {starters.map((q, i) => (
              <li key={q.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => openQuestion(q.id)}
                  className="group flex h-full min-h-14 w-full cursor-pointer items-start gap-3 py-3.5 text-left transition-colors hover:bg-surface/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-4 sm:first:pl-0"
                >
                  <span className="font-display text-base italic text-gold-text tabular" aria-hidden>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="line-clamp-2 font-display text-[1.0625rem] leading-snug text-ink group-hover:text-primary">{q.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[15rem_minmax(0,1fr)] xl:gap-12">
        {/* Topik: strip geser di HP, 4 kolom di laptop, indeks vertikal di layar lebar */}
        <nav aria-label="Topik deep talk" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:overflow-visible lg:px-0 xl:sticky xl:top-[5.5rem] xl:self-start [&::-webkit-scrollbar]:hidden">
          <p className="eyebrow mb-2 hidden xl:block">Topik</p>
          <ul className="flex w-max snap-x gap-x-5 lg:grid lg:w-auto lg:grid-cols-4 lg:gap-x-8 xl:grid-cols-1 xl:gap-x-0">
            {TOPICS.map((t, i) => {
              const active = t.id === topicId
              const locked = !canUse(t.id)
              const done = t.questions.filter((q) => state.data.answers.some((a) => a.user_id === me.userId && a.question_id === q.id)).length
              const pct = Math.round((done / t.questions.length) * 100)
              return (
                <li key={t.id} className={cn('w-40 shrink-0 snap-start lg:w-auto', `tone-${toneAt(i)}`)}>
                  <button
                    type="button"
                    onClick={() => {
                      setTopicId(t.id)
                      setOpenId(null)
                    }}
                    aria-pressed={active}
                    className={cn(
                      'relative flex h-full min-h-[4.5rem] w-full cursor-pointer flex-col justify-between border-t py-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
                      active ? 'border-transparent text-ink' : 'border-border text-ink-muted hover:text-ink',
                    )}
                  >
                    {active && <m.span layoutId="topic-bar" className="absolute inset-x-0 -top-px h-[2px] bg-primary" transition={SPRING} aria-hidden />}
                    <span className="flex items-start justify-between gap-2">
                      <span className="flex min-w-0 items-baseline gap-2">
                        <span className="font-display text-sm italic text-gold-text tabular" aria-hidden>
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span className={cn('text-sm leading-snug', active ? 'font-semibold' : 'font-medium')}>{t.title}</span>
                      </span>
                      {locked ? <Lock className="mt-0.5 size-3.5 shrink-0 text-ink-subtle" aria-label="Premium" /> : null}
                    </span>
                    <span className="mt-2.5 flex items-center gap-2">
                      <span className="relative block h-px flex-1 bg-border" aria-hidden>
                        <m.span
                          className="absolute inset-y-0 left-0 block h-[2px] -translate-y-[0.5px] origin-left bg-[color:var(--tone-ink)]"
                          style={{ width: '100%' }}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: pct / 100 }}
                          transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.1 + i * 0.04 }}
                        />
                      </span>
                      <span className="text-xs font-semibold text-ink-subtle tabular">
                        {locked ? 'Premium' : pct === 100 ? <span className="text-success">Selesai</span> : `${done}/${t.questions.length}`}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        <AnimatePresence mode="wait">
          <m.section
            key={topic.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
            aria-labelledby="topic-title"
            className={cn('min-w-0', `tone-${tone}`)}
          >
            <div className="border-b border-border pb-3">
              <p className="eyebrow mb-1 !text-[color:var(--tone-ink)]">Topik {TOPICS.indexOf(topic) + 1} dari {TOPICS.length}</p>
              <h2 id="topic-title" className="font-display text-[1.5rem] leading-tight text-ink lg:text-[2rem]">
                {topic.title}
              </h2>
              <p className="mt-1 text-meta text-ink-muted">{topic.description}</p>
            </div>
            {!canUse(topic.id) ? (
              <LockedPanel
                className="mt-5"
                source="deeptalk"
                title={`Topik "${topic.title}" ada di Premium`}
                description={`${topic.questions.length} pertanyaan untuk dijawab berdua, bagian dari ${DEEPTALK_TOTAL_COUNT} pertanyaan lengkap deep talk.`}
              >
                <ul className="mt-4 divide-y divide-border/70 border-y border-border/70" aria-label="Contoh pertanyaan">
                  {topic.questions.slice(0, 2).map((q) => (
                    <li key={q.id} className="flex gap-2.5 py-2.5 text-sm text-ink-muted">
                      <Lock className="mt-0.5 size-3.5 shrink-0 text-ink-subtle" aria-hidden />
                      {q.text}
                    </li>
                  ))}
                </ul>
              </LockedPanel>
            ) : (
              <QuestionList
                questions={topic.questions}
                ctx={ctx}
                weddingId={wedding.id}
                openId={openId}
                setOpenId={setOpenId}
                onSaved={reload}
              />
            )}
          </m.section>
        </AnimatePresence>
      </div>

      <CardDeck
        questions={usable}
        open={deckOpen}
        onClose={() => setDeckOpen(false)}
        onAnswer={(qid) => {
          setDeckOpen(false)
          openQuestion(qid)
        }}
      />
    </div>
  )
}

type QProps = { question: DeepTalkQuestion; number: number; ctx: Ctx; weddingId: string; onSaved: () => Promise<void> }

/**
 * Daftar pertanyaan satu topik. HP: akordeon (kartu membuka ke bawah).
 * Desktop: daftar di kiri, jawaban pertanyaan terpilih di panel kanan yang menempel.
 */
function QuestionList({
  questions,
  ctx,
  weddingId,
  openId,
  setOpenId,
  onSaved,
}: {
  questions: DeepTalkQuestion[]
  ctx: Ctx
  weddingId: string
  openId: string | null
  setOpenId: (id: string | null) => void
  onSaved: () => Promise<void>
}) {
  const isDesktop = useIsDesktop()

  // Desktop: selalu ada satu pertanyaan terbuka (yang dipilih, atau yang belum kamu jawab pertama kali)
  const firstOpen = questions.find((q) => statusFor(q.id, ctx).status === 'belum_dijawab' || statusFor(q.id, ctx).status === 'pasangan_menunggu') ?? questions[0]
  const activeId = openId && questions.some((q) => q.id === openId) ? openId : firstOpen?.id

  // Kunci pilihan default ke state: tanpa ini, setelah jawaban disimpan status berubah dan
  // panel kanan langsung melompat ke pertanyaan berikutnya sebelum jawaban pasangan sempat terlihat.
  useEffect(() => {
    if (isDesktop && activeId && activeId !== openId) setOpenId(activeId)
  }, [isDesktop, activeId, openId, setOpenId])

  if (!isDesktop) {
    return (
      <ul className="divide-y divide-border/70 border-b border-border/70">
        {questions.map((q, i) => (
          <m.li
            key={q.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04, duration: 0.35, ease: EASE_OUT }}
          >
            <QuestionCard question={q} number={i + 1} ctx={ctx} weddingId={weddingId} open={openId === q.id} onToggle={() => setOpenId(openId === q.id ? null : q.id)} onSaved={onSaved} />
          </m.li>
        ))}
      </ul>
    )
  }

  const active = questions.find((q) => q.id === activeId)
  const activeIndex = active ? questions.indexOf(active) : -1

  return (
    <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-start gap-8 xl:gap-10">
      <ul className="divide-y divide-border/70 border-b border-border/70">
        {questions.map((q, i) => {
          const open = q.id === activeId
          return (
            <m.li key={q.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03, duration: 0.3, ease: EASE_OUT }}>
              <article
                id={`q-${q.id}`}
                className={cn('relative transition-colors duration-200', open ? 'bg-surface/70' : 'hover:bg-surface/50')}
              >
                {open && <m.span layoutId="dt-active" transition={SPRING} className="absolute inset-y-0 left-0 w-[2px] bg-[color:var(--tone-ink)]" aria-hidden />}
                <QuestionHeader question={q} number={i + 1} status={statusFor(q.id, ctx).status} open={open} onToggle={() => setOpenId(q.id)} compact />
              </article>
            </m.li>
          )
        })}
      </ul>
      <div className="sticky top-[5.5rem] pt-4">
        <AnimatePresence mode="wait" initial={false}>
          {active && (
            <m.article
              key={active.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="rounded-card border border-border/80 bg-surface/60"
              aria-labelledby={`q-title-${active.id}`}
            >
              <div className="border-b border-border/80 px-6 pb-5 pt-6 xl:px-8">
                <div className="flex items-center justify-between gap-3">
                  <p className="eyebrow !text-[color:var(--tone-ink)]">Pertanyaan {String(activeIndex + 1).padStart(2, '0')}</p>
                  <Badge tone={statusTone[statusFor(active.id, ctx).status]}>{STATUS_LABEL[statusFor(active.id, ctx).status]}</Badge>
                </div>
                <h3 id={`q-title-${active.id}`} className="mt-2 font-display text-[1.5rem] leading-snug text-ink">
                  {active.text}
                </h3>
              </div>
              <QuestionPanel question={active} number={activeIndex + 1} ctx={ctx} weddingId={weddingId} onSaved={onSaved} className="px-6 pb-6 pt-5 xl:px-8" />
            </m.article>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function QuestionHeader({
  question,
  number,
  status,
  open,
  onToggle,
  compact,
}: {
  question: DeepTalkQuestion
  number: number
  status: QuestionStatus
  open: boolean
  onToggle: () => void
  compact?: boolean
}) {
  return (
    <h3>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`q-panel-${question.id}`}
        className={cn(
          'flex w-full cursor-pointer items-start gap-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
          compact ? 'py-4 pl-4 pr-3' : 'py-4',
        )}
      >
        <span className="w-7 shrink-0 pt-0.5 font-display text-base italic text-gold-text tabular" aria-hidden>
          {String(number).padStart(2, '0')}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block leading-snug text-ink', compact ? 'text-sm font-medium' : 'font-display text-[1.0625rem]')}>{question.text}</span>
          <span className="mt-1.5 inline-block">
            <Badge tone={statusTone[status]}>{STATUS_LABEL[status]}</Badge>
          </span>
        </span>
        {!compact && (
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-border/80 text-ink-muted">
            <ChevronDown className={cn('size-4 transition-transform duration-200', open && 'rotate-180')} aria-hidden />
          </span>
        )}
      </button>
    </h3>
  )
}

/** Kartu akordeon (HP & tablet). */
function QuestionCard({ question, number, ctx, weddingId, open, onToggle, onSaved }: QProps & { open: boolean; onToggle: () => void }) {
  const { status } = statusFor(question.id, ctx)
  return (
    <article id={`q-${question.id}`} className="group">
      <QuestionHeader question={question} number={number} status={status} open={open} onToggle={onToggle} />
      <AnimatePresence initial={false}>
        {open && (
          <m.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1, transition: { height: { duration: 0.35, ease: EASE_OUT }, opacity: { duration: 0.25, delay: 0.05 } } }}
            exit={{ height: 0, opacity: 0, transition: { duration: 0.2 } }}
            className="overflow-hidden"
          >
            <QuestionPanel question={question} number={number} ctx={ctx} weddingId={weddingId} onSaved={onSaved} className="pb-6 pl-10 pt-1" />
          </m.div>
        )}
      </AnimatePresence>
    </article>
  )
}

/** Isi pertanyaan: jawabanmu, jawaban pasangan, dan penilaian keselarasan. */
function QuestionPanel({ question, ctx, weddingId, onSaved, className }: QProps & { className?: string }) {
  const { me, partner } = ctx
  const { mineRow, partnerRow, status } = statusFor(question.id, ctx)
  const [draft, setDraft] = useState(mineRow?.answer ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => setDraft(mineRow?.answer ?? ''), [mineRow?.answer])

  async function save() {
    const answer = draft.trim()
    if (!answer) return setError('Tulis jawabanmu terlebih dahulu.')
    setSaving(true)
    setError(null)
    const demo = getCurrentDemoAccount()
    if (demo) {
      saveDemoDeepTalkAnswer(demo.id, weddingId, me.userId, question.id, answer, mineRow?.alignment ?? null)
      await onSaved()
      setSaving(false)
      return
    }

    const { error: err } = await db()
      .from('deeptalk_answers')
      .upsert({ wedding_id: weddingId, user_id: me.userId, question_id: question.id, answer, alignment: mineRow?.alignment ?? null })
    if (err) setError('Jawaban gagal disimpan. Coba lagi.')
    else await onSaved()
    setSaving(false)
  }

  async function rate(alignment: Alignment) {
    setError(null)
    const demo = getCurrentDemoAccount()
    if (demo) {
      saveDemoDeepTalkAnswer(demo.id, weddingId, me.userId, question.id, draft.trim() || (mineRow?.answer ?? ''), alignment)
      await onSaved()
      return
    }

    const { error: err } = await db()
      .from('deeptalk_answers')
      .update({ alignment })
      .eq('wedding_id', weddingId)
      .eq('user_id', me.userId)
      .eq('question_id', question.id)
    if (err) setError('Penilaian gagal disimpan. Coba lagi.')
    else await onSaved()
  }

  const dirty = draft.trim() !== (mineRow?.answer ?? '')

  return (
    <div id={`q-panel-${question.id}`} className={cn('space-y-5', className)}>
      {question.hint && (
        <p className="border-l-2 border-gold/50 pl-3 text-meta italic text-ink-muted">
          <span className="not-italic font-semibold text-ink">Petunjuk:</span> {question.hint}
        </p>
      )}

      <div>
        <label htmlFor={`ans-${question.id}`} className="flex items-center gap-2 text-meta font-semibold text-ink">
          <MemberAvatar member={me} size="sm" /> Jawabanmu
        </label>
        <textarea
          id={`ans-${question.id}`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={4}
          maxLength={2000}
          placeholder="Tulis dengan jujur, ini ruang aman kalian berdua."
          className="mt-2 block w-full resize-y rounded-xl border border-border bg-surface px-3.5 py-3 text-base text-ink placeholder:text-ink-subtle lg:text-[0.9375rem] focus:border-primary focus:outline-none focus:ring-3 focus:ring-primary/15"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="tabular text-xs text-ink-subtle">{draft.length}/2000</span>
          <Button onClick={() => void save()} loading={saving} disabled={!dirty} icon={<Save className="size-4" aria-hidden />}>
            {mineRow ? 'Perbarui' : 'Simpan & buka jawaban'}
          </Button>
        </div>
      </div>

      {partner && (
        <div>
          <p className="flex items-center gap-2 text-meta font-semibold text-ink">
            <MemberAvatar member={partner} size="sm" /> Jawaban {firstName(partner.name)}
          </p>
          <AnimatePresence mode="wait" initial={false}>
            {partnerRow ? (
              <m.blockquote
                key="answer"
                initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.6, ease: EASE_OUT }}
                className="mt-2 whitespace-pre-line border-l-2 border-partner/50 py-1 pl-4 font-display text-[1.0625rem] italic leading-relaxed text-ink"
              >
                {partnerRow.answer}
              </m.blockquote>
            ) : (
              <m.p key="locked" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-2 flex items-center gap-2 border-l-2 border-dashed border-border-strong py-1 pl-4 text-meta text-ink-muted">
                <Lock className="size-4 shrink-0" aria-hidden />
                {status === 'pasangan_menunggu'
                  ? `${firstName(partner.name)} sudah menjawab. Simpan jawabanmu untuk membukanya.`
                  : `${firstName(partner.name)} belum menjawab pertanyaan ini.`}
              </m.p>
            )}
          </AnimatePresence>
        </div>
      )}

      {mineRow && partnerRow && (
        <m.fieldset initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <legend className="text-meta font-semibold text-ink">Menurutmu, pandangan kalian…</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {ALIGNMENT_OPTIONS.map((opt) => {
              const selected = mineRow.alignment === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => void rate(opt.value)}
                  className={cn(
                    'relative min-h-11 cursor-pointer rounded-full border px-2 py-2 text-sm font-semibold transition-colors',
                    selected ? 'border-transparent text-white' : 'border-border bg-surface text-ink hover:bg-surface-muted',
                  )}
                >
                  {selected && (
                    <m.span
                      layoutId={`align-${question.id}`}
                      transition={SPRING}
                      className={cn('absolute inset-0 rounded-full', opt.value === 'sejalan' ? 'bg-success' : opt.value === 'berbeda' ? 'bg-danger' : 'bg-warning')}
                    />
                  )}
                  <span className="relative">{opt.label}</span>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-xs text-ink-muted">
            {partnerRow.alignment
              ? `${firstName(partner!.name)} menilai: ${ALIGNMENT_OPTIONS.find((o) => o.value === partnerRow.alignment)!.label.toLowerCase()}.`
              : `${firstName(partner!.name)} belum memberi penilaian.`}{' '}
            Status akhir “sejalan” hanya jika kalian berdua sepakat.
          </p>
        </m.fieldset>
      )}

      {error && <Alert tone="danger">{error}</Alert>}
    </div>
  )
}

/** Mode kartu: kartu pertanyaan acak untuk diobrolkan langsung, dengan animasi balik kartu. */
function CardDeck({ questions, open, onClose, onAnswer }: { questions: typeof ALL_QUESTIONS; open: boolean; onClose: () => void; onAnswer: (qid: string) => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  // Urutan diacak ulang setiap kali mode kartu dibuka
  const order = useMemo(() => [...questions].sort(() => Math.random() - 0.5), [open, questions])
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)

  useEffect(() => {
    const d = dialogRef.current
    if (!d) return
    if (open && !d.open) {
      setI(0)
      setFlipped(false)
      d.showModal()
    }
    if (!open && d.open) d.close()
  }, [open])

  const q = order[i % order.length]!
  const topic = TOPICS.find((t) => t.id === q.topicId)!

  function next() {
    setFlipped(false)
    setTimeout(() => setI((x) => x + 1), 180)
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label="Mode kartu deep talk"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto w-[min(92vw,26rem)] max-w-none overflow-visible bg-transparent p-0 backdrop:bg-ink/60 backdrop:backdrop-blur-sm"
    >
      <div className="flex justify-end pb-3">
        <button type="button" onClick={onClose} className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-surface text-ink hover:bg-surface-muted" aria-label="Tutup mode kartu">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div style={{ perspective: 1200 }}>
        <m.button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          aria-label={flipped ? 'Kartu terbuka' : 'Buka kartu'}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 140, damping: 18 }}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative block aspect-[3/4] w-full cursor-pointer rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
        >
          {/* Depan: kartu gelap bergaris emas, seperti kartu undangan */}
          <span
            className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-2xl bg-primary-deep p-8 text-center shadow-pop"
            style={{ backfaceVisibility: 'hidden' }}
          >
            <span aria-hidden className="absolute inset-3 rounded-xl border border-gold-on-dark/40" />
            <Ornament className="relative h-28 text-gold-on-dark/80" />
            <span className="relative mt-4 text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-gold-on-dark">Kartu obrolan</span>
            <span className="relative mt-2 font-display text-[2rem] text-white">
              Deep <span className="italic text-gold-on-dark">talk</span>
            </span>
            <span className="relative mt-2 text-sm text-white/70">Ketuk untuk membuka kartu</span>
          </span>
          {/* Belakang */}
          <span
            className={cn('absolute inset-0 flex flex-col justify-between rounded-2xl bg-surface p-8 shadow-pop', `tone-${topicTone(q.topicId)}`)}
            style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
            aria-live="polite"
          >
            <span aria-hidden className="pointer-events-none absolute inset-3 rounded-xl border border-gold/40" />
            <span className="eyebrow relative !text-[color:var(--tone-ink)]">{topic.title}</span>
            <span className="relative font-display text-[1.625rem] leading-snug text-ink">{q.text}</span>
            <span className="relative text-meta text-ink-muted">Bergantian menjawab. Dengarkan sampai selesai sebelum menanggapi.</span>
          </span>
        </m.button>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={next} className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/40 bg-surface font-semibold text-ink hover:bg-surface-muted">
          <Shuffle className="size-4" aria-hidden /> Kartu lain
        </button>
        <button type="button" onClick={() => onAnswer(q.id)} className="btn-dream flex h-12 cursor-pointer items-center justify-center rounded-full font-semibold text-on-primary">
          Tulis jawaban
        </button>
      </div>
    </dialog>
  )
}
