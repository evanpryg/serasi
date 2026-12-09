import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowUpRight, Brain, ChevronUp, Eye, EyeOff, Lock, MessageCircleHeart, SendHorizontal, X } from 'lucide-react'
import { AnimatePresence, EASE_OUT, m } from '@/components/motion'
import { ButtonLink } from '@/components/ui/Button'
import { ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Sera, type SeraMood } from '@/components/brand/Sera'
import { firstName, useWedding, useWorkspace } from '@/auth/WorkspaceProvider'
import { useDeepTalk, usePersonality } from '@/hooks/useCoupleData'
import { useCurhat, type ChatMessage } from '@/hooks/useCurhat'
import { buildCurhatNotes } from '@/lib/curhatContext'
import { cn } from '@/lib/cn'

const MAX_INPUT = 4000
const BLUR_KEY = 'serasi:curhat-blur'

/** Gulir ke dasar halaman: kolom ketik ada di paling bawah, jadi pesan terakhir tepat di atasnya. */
const toBottom = (behavior: ScrollBehavior) => window.scrollTo({ top: document.documentElement.scrollHeight, behavior })

export function CurhatPage() {
  const wedding = useWedding()
  const { me, partner } = useWorkspace()
  const chat = useCurhat()
  const personality = usePersonality(wedding.id)
  const deeptalk = useDeepTalk(wedding.id)
  const [draft, setDraft] = useState('')
  const [blurred, setBlurred] = useState(() => {
    try {
      return sessionStorage.getItem(BLUR_KEY) === '1'
    } catch {
      return false
    }
  })
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const firstScroll = useRef(true)
  const olderAnchor = useRef<number | null>(null)

  const myName = me ? firstName(me.name) : 'Kamu'
  const partnerName = partner ? firstName(partner.name) : 'pasanganmu'

  // Catatan referensi untuk AI: hanya data yang memang boleh kamu lihat (sudah disaring RLS).
  const notes = useMemo(() => {
    if (!me) return ''
    return buildCurhatNotes({
      me: { userId: me.userId, name: myName },
      partner: partner ? { userId: partner.userId, name: partnerName } : null,
      personality: personality.state.status === 'ready' ? personality.state.data : null,
      deeptalk: deeptalk.state.status === 'ready' ? deeptalk.state.data : null,
    })
  }, [me, partner, myName, partnerName, personality.state, deeptalk.state])

  const knows = useMemo(() => {
    const list: string[] = []
    if (personality.state.status === 'ready' && me && personality.state.data.results.some((r) => r.user_id === me.userId)) list.push('tes kepribadian')
    if (deeptalk.state.status === 'ready' && me) {
      const n = deeptalk.state.data.answers.filter((a) => a.user_id === me.userId).length
      if (n) list.push(`${n} jawaban deep talk`)
    }
    return list
  }, [personality.state, deeptalk.state, me])

  // Gulir ke pesan terbaru: langsung saat pertama dimuat, halus saat ada balasan baru.
  const last = chat.messages[chat.messages.length - 1]
  useLayoutEffect(() => {
    if (olderAnchor.current != null) {
      window.scrollTo({ top: document.documentElement.scrollHeight - olderAnchor.current })
      olderAnchor.current = null
      return
    }
    if (chat.status !== 'ready' || !chat.messages.length) return
    if (firstScroll.current) {
      firstScroll.current = false
      // Tunda satu frame: ScrollRestoration (layout effect induk) berjalan setelah efek ini.
      const id = requestAnimationFrame(() => toBottom('instant'))
      return () => cancelAnimationFrame(id)
    }
    const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 240
    if (nearBottom) toBottom('smooth')
  }, [chat.status, chat.messages.length, last?.content, chat.messages])

  useEffect(() => {
    try {
      sessionStorage.setItem(BLUR_KEY, blurred ? '1' : '0')
    } catch {
      /* abaikan */
    }
  }, [blurred])

  // Tinggi textarea mengikuti isi (maks. ±6 baris).
  useLayoutEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`
  }, [draft])

  if (!me) return null

  async function submit(text = draft) {
    if (!text.trim() || chat.sending) return
    setDraft('')
    setBlurred(false)
    const ok = await chat.send(text, {
      name: myName,
      partnerName: partner ? partnerName : undefined,
      side: me?.side ?? null,
      weddingDate: wedding.wedding_date,
      notes,
    })
    if (!ok) setDraft((d) => d || text)
    inputRef.current?.focus()
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void submit()
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Desktop: Enter kirim, Shift+Enter baris baru. Layar sentuh: Enter = baris baru.
    const coarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
    if (e.key === 'Enter' && !e.shiftKey && !coarse && !e.nativeEvent.isComposing) {
      e.preventDefault()
      void submit()
    }
  }

  async function loadOlder() {
    olderAnchor.current = document.documentElement.scrollHeight - window.scrollY
    await chat.loadOlder()
  }

  const suggestions = [
    `Aku lagi kesel sama ${partnerName}, boleh cerita?`,
    `Kenapa ya ${partnerName} suka diem kalau lagi marah?`,
    'Kami sering beda pendapat soal uang',
    'Aku deg-degan, takut belum siap nikah',
  ]

  const mood: SeraMood = chat.sending ? 'think' : chat.status === 'error' ? 'sleepy' : 'happy'
  const privacyText = partner ? `${partnerName} tidak bisa melihat obrolan ini, bahkan dari akunnya sendiri.` : 'Pasanganmu nanti tidak bisa melihat obrolan ini.'
  const knowsText = knows.length > 0 ? ` Sera juga memakai ${knows.join(' & ')} kalian sebagai bahan referensi.` : ''

  const blurToggle =
    chat.status === 'ready' ? (
      <button
        type="button"
        onClick={() => setBlurred((b) => !b)}
        aria-pressed={blurred}
        aria-label={blurred ? 'Tampilkan obrolan' : 'Samarkan obrolan'}
        title={blurred ? 'Tampilkan obrolan' : 'Samarkan obrolan (kalau ada yang ikut lihat layar)'}
        className={cn(
          'flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          blurred ? 'btn-dream text-on-primary' : 'border border-border-strong/70 text-ink-muted hover:border-ink/30 hover:text-ink',
        )}
      >
        {blurred ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
        <span className="hidden sm:inline">{blurred ? 'Tampilkan' : 'Samarkan'}</span>
      </button>
    ) : null

  return (
    <div className="w-full lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[20rem_minmax(0,1fr)] xl:gap-14">
      {/* Kolom Sera (desktop): profil singkat & jaminan privasi, tanpa kartu */}
      <aside aria-label="Tentang Sera" className="hidden lg:sticky lg:top-[5.5rem] lg:block lg:self-start">
        <div className="flex items-center gap-4">
          <span className="flex size-[4.5rem] shrink-0 items-center justify-center rounded-full border border-gold/40 bg-surface">
            <Sera mood={mood} size={60} sparkles={false} waving={chat.sending} />
          </span>
          <div className="min-w-0">
            <p className="eyebrow">Teman curhat</p>
            <p className="font-display text-[1.75rem] leading-tight text-ink">Sera</p>
            <p className="text-meta text-ink-muted">{chat.sending ? 'Lagi mikir sebentar…' : 'Siap dengerin, tanpa menghakimi'}</p>
          </div>
        </div>
        <div className="mt-6 border-t border-border pt-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-success">
            <Lock className="size-4 shrink-0" aria-hidden /> Privat, cuma kamu yang bisa baca.
          </p>
          <p className="mt-1.5 text-meta text-ink-muted">
            {privacyText}
            {knowsText}
          </p>
        </div>
        <div className="mt-5">
          <p className="eyebrow border-b border-border pb-2">Bahan referensi Sera</p>
          <ul className="divide-y divide-border/70 text-meta text-ink-muted">
            <li className="flex items-start gap-3 py-3">
              <Brain className="mt-0.5 size-4 shrink-0 text-lilac-ink" strokeWidth={1.75} aria-hidden />
              Hasil tes kepribadian kalian ikut jadi bahan pertimbangan.
            </li>
            <li className="flex items-start gap-3 py-3">
              <MessageCircleHeart className="mt-0.5 size-4 shrink-0 text-blush-ink" strokeWidth={1.75} aria-hidden />
              Begitu juga jawaban deep talk yang sudah terbuka untukmu.
            </li>
          </ul>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* Kepala obrolan */}
        <header className="flex items-center gap-3 border-b border-border pb-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-surface lg:hidden">
            <Sera mood={mood} size={34} sparkles={false} bob={false} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[1.5rem] leading-tight text-ink lg:text-[2rem]">
              Teman <span className="text-dream">curhat</span>
            </h1>
            {/* Desktop: profil Sera sudah ada di kolom kiri, jadi baris ini hanya muncul saat Sera mengetik. */}
            <p className={cn('flex items-center gap-1.5 truncate text-meta text-ink-muted', !chat.sending && 'lg:hidden')} aria-live="polite">
              <span className={cn('size-1.5 shrink-0 rounded-full', chat.sending ? 'animate-pulse bg-gold' : 'bg-success')} aria-hidden />
              {chat.sending ? 'Sera sedang mengetik…' : 'Sera · siap dengerin, tanpa menghakimi'}
            </p>
          </div>
          {blurToggle}
        </header>

        {/* Jaminan privasi (HP; di desktop ada di kolom kiri) */}
        <div className="mt-3 flex items-start gap-2.5 border-l-2 border-success/50 pl-3 text-meta lg:hidden">
          <Lock className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          <p className="text-ink">
            <span className="font-semibold">Privat, cuma kamu yang bisa baca.</span>{' '}
            <span className="text-ink-muted">
              {privacyText}
              {knowsText}
            </span>
          </p>
        </div>

        {/* Isi obrolan */}
        <section aria-label="Obrolan dengan Sera" className="mt-5 flex-1">
          {chat.status === 'loading' && (
            <div className="space-y-4" aria-busy="true">
              <Skeleton className="h-16 w-2/3 rounded-2xl" />
              <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl" />
              <Skeleton className="h-20 w-3/4 rounded-2xl" />
            </div>
          )}

          {chat.status === 'error' && (
            <ErrorState
              title="Obrolan belum bisa dimuat"
              message="Coba lagi sebentar. Kalau masih gagal, fitur ini mungkin belum diaktifkan di server."
              onRetry={() => void chat.reload()}
            />
          )}

          {chat.status === 'demo' && <DemoChat myName={myName} partnerName={partner ? partnerName : null} />}

          {chat.status === 'ready' && (
            <div className={cn('transition-[filter] duration-200', blurred && 'pointer-events-none select-none blur-md')} aria-hidden={blurred || undefined}>
              {chat.hasMore && (
                <div className="mb-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => void loadOlder()}
                    disabled={chat.loadingOlder}
                    className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full border border-border px-4 text-sm font-semibold text-ink-muted transition-colors hover:border-border-strong hover:text-ink disabled:opacity-60"
                  >
                    <ChevronUp className="size-4" aria-hidden />
                    {chat.loadingOlder ? 'Memuat…' : 'Lihat obrolan sebelumnya'}
                  </button>
                </div>
              )}

              {chat.messages.length === 0 ? (
                <EmptyChat name={myName} suggestions={suggestions} onPick={(s) => void submit(s)} disabled={chat.sending} />
              ) : (
                <ol className="space-y-3" aria-live="polite" aria-relevant="additions">
                  {chat.messages.map((msg, i) => (
                    <MessageRow key={msg.id} msg={msg} prev={chat.messages[i - 1]} />
                  ))}
                </ol>
              )}
            </div>
          )}
        </section>

        {/* Penulis pesan: menempel di bawah, di atas bottom nav melayang pada mobile */}
        {chat.status === 'ready' && (
          <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 -mx-4 mt-4 bg-canvas/92 px-4 pb-2 pt-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:bottom-0 lg:mx-0 lg:px-0 lg:pb-6">
            <AnimatePresence>
              {chat.error && (
                <m.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  transition={{ duration: 0.25, ease: EASE_OUT }}
                  role="alert"
                  className="mb-2 flex items-start gap-2 rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-sm text-ink"
                >
                  <p className="flex-1">{chat.error}</p>
                  <button type="button" onClick={() => chat.setError(null)} aria-label="Tutup pesan galat" className="-m-2.5 flex size-11 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:text-ink">
                    <X className="size-4" aria-hidden />
                  </button>
                </m.div>
              )}
            </AnimatePresence>
            <form onSubmit={onSubmit} className="flex items-end gap-2 rounded-2xl border border-border-strong/70 bg-surface p-1.5 transition-colors focus-within:border-primary/50">
              <label htmlFor="curhat-input" className="sr-only">
                Tulis ceritamu untuk Sera
              </label>
              <textarea
                id="curhat-input"
                ref={inputRef}
                rows={1}
                value={draft}
                maxLength={MAX_INPUT}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Ceritain aja, aku dengerin…"
                className="max-h-42 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-base leading-snug text-ink outline-none placeholder:text-ink-subtle"
              />
              <button
                type="submit"
                disabled={!draft.trim() || chat.sending}
                aria-label="Kirim pesan"
                className="btn-dream flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45"
              >
                <SendHorizontal className="size-[1.125rem]" aria-hidden />
              </button>
            </form>
            <p className="mt-1.5 px-2 text-center text-xs text-ink-subtle">
              {draft.length > MAX_INPUT - 400 ? `${draft.length}/${MAX_INPUT} karakter · ` : ''}Sera adalah AI, bukan psikolog. Untuk masalah berat, ngobrol juga dengan profesional ya.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Akun demo: contoh obrolan samar (gaya gelembung asli) supaya terbayang rasanya,
 * lalu ajakan daftar. Contoh ini statis dan tidak disimpan.
 */
function DemoChat({ myName, partnerName }: { myName: string; partnerName: string | null }) {
  const them = partnerName ?? 'dia'
  const sample: { mine: boolean; text: string }[] = [
    { mine: false, text: `Hai ${myName}! Lagi ada yang ganjel soal hubungan atau persiapan nikah? Cerita aja, santai.` },
    { mine: true, text: `Aku sama ${them} beda pendapat soal jumlah tamu. Dia mau ramai, aku maunya sederhana.` },
    {
      mine: false,
      text: 'Wajar banget kok. Coba mulai dari alasan masing-masing: kamu ingin sederhana karena biaya, rasa nyaman, atau hal lain? Dari situ biasanya ketemu jalan tengah, misalnya akad yang intim lalu resepsi yang lebih terbuka.',
    },
    { mine: true, text: 'Iya ya, aku belum pernah tanya alasan dia sebenarnya.' },
  ]
  return (
    <div className="space-y-6">
      <div aria-hidden className="pointer-events-none select-none opacity-55">
        <p className="eyebrow mb-4">Contoh obrolan</p>
        <ol className="space-y-3">
          {sample.map((msg, i) => (
            <li key={i} className={cn('flex items-end gap-2.5', msg.mine && 'justify-end')}>
              {!msg.mine && <SeraAvatar className="size-8" />}
              <div
                className={cn(
                  'max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-[75%] lg:max-w-[min(72%,40rem)]',
                  msg.mine ? 'rounded-br-md bg-primary text-on-primary' : 'rounded-bl-md border border-border/80 bg-surface text-ink',
                )}
              >
                <p className="leading-relaxed">{msg.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex flex-col items-start gap-4 border-y border-border py-6 sm:flex-row sm:items-center">
        <Sera mood="wink" size={56} sparkles={false} />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[1.375rem] leading-tight text-ink lg:text-[1.625rem]">Teman curhat butuh akun asli</h2>
          <p className="mt-1 max-w-xl text-meta text-ink-muted">
            Supaya riwayat ceritamu tersimpan privat dan hanya bisa kamu baca, fitur ini hanya tersedia untuk akun terdaftar.
          </p>
        </div>
        <ButtonLink to="/register" className="w-full shrink-0 sm:w-auto">
          Daftar gratis
        </ButtonLink>
      </div>
    </div>
  )
}

/** Avatar kecil Sera di samping gelembung obrolan. */
function SeraAvatar({ className, mood = 'happy' }: { className?: string; mood?: SeraMood }) {
  return (
    <span aria-hidden className={cn('flex shrink-0 items-center justify-center rounded-full border border-gold/40 bg-surface', className)}>
      <Sera mood={mood} size={26} bob={false} sparkles={false} />
    </span>
  )
}

function EmptyChat({ name, suggestions, onPick, disabled }: { name: string; suggestions: string[]; onPick: (s: string) => void; disabled: boolean }) {
  return (
    <m.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE_OUT }} className="py-2">
      <div className="flex items-end gap-2.5">
        <SeraAvatar className="size-8" mood="love" />
        <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-border/80 bg-surface px-4 py-3 leading-relaxed text-ink sm:max-w-[75%]">
          Hai {name}! Aku Sera. Lagi ada yang ganjel soal hubungan atau persiapan nikah? Cerita aja di sini, santai. Obrolan kita cuma kamu yang bisa baca.
        </div>
      </div>
      <p className="eyebrow mt-8 border-b border-border pb-2">Bingung mulai dari mana?</p>
      <ul className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-8">
        {suggestions.map((s, i) => (
          <m.li key={s} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35, ease: EASE_OUT, delay: 0.1 + i * 0.05 }} className="border-b border-border/70">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(s)}
              className="group flex min-h-13 w-full cursor-pointer items-center gap-3 py-3 text-left text-sm text-ink transition-colors hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
            >
              <span className="min-w-0 flex-1 font-display text-[1.0625rem] italic leading-snug">“{s}”</span>
              <ArrowUpRight className="size-4 shrink-0 text-ink-subtle transition-colors group-hover:text-primary" aria-hidden />
            </button>
          </m.li>
        ))}
      </ul>
      <div className="mt-5 grid grid-cols-1 gap-2 text-meta text-ink-muted sm:grid-cols-2 lg:hidden">
        <p className="flex items-center gap-2">
          <Brain className="size-4 shrink-0 text-lilac-ink" strokeWidth={1.75} aria-hidden />
          Hasil tes kepribadian kalian ikut jadi bahan pertimbangan.
        </p>
        <p className="flex items-center gap-2">
          <MessageCircleHeart className="size-4 shrink-0 text-blush-ink" strokeWidth={1.75} aria-hidden />
          Begitu juga jawaban deep talk yang sudah terbuka untukmu.
        </p>
      </div>
    </m.div>
  )
}

const dayKey = (iso: string) => new Date(iso).toDateString()

function dayLabel(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Hari ini'
  if (d.toDateString() === yesterday.toDateString()) return 'Kemarin'
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' }).format(d)
}

const timeLabel = (iso: string) => new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

function MessageRow({ msg, prev }: { msg: ChatMessage; prev?: ChatMessage }) {
  const mine = msg.role === 'user'
  const newDay = !prev || dayKey(prev.created_at) !== dayKey(msg.created_at)
  const grouped = !newDay && prev?.role === msg.role
  return (
    <li>
      {newDay && (
        <p className="rule-ornament my-6">
          <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-subtle">{dayLabel(msg.created_at)}</span>
        </p>
      )}
      <m.div
        initial={msg.streaming || msg.id.startsWith('me-') ? { opacity: 0, y: 8 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
        className={cn('flex items-end gap-2.5', mine && 'justify-end', grouped && '-mt-1.5')}
      >
        {!mine && (grouped ? <span className="w-8 shrink-0" /> : <SeraAvatar className="size-8" mood={msg.streaming ? 'think' : 'happy'} />)}
        <div
          className={cn(
            'max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-[75%] lg:max-w-[min(72%,40rem)]',
            mine ? 'rounded-br-md bg-primary text-on-primary' : 'rounded-bl-md border border-border/80 bg-surface text-ink',
          )}
        >
          {msg.content ? (
            <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
          ) : (
            <TypingDots />
          )}
          {!msg.streaming && (
            <p className={cn('mt-1 text-right text-xs tabular-nums', mine ? 'text-on-primary/70' : 'text-ink-subtle')}>{timeLabel(msg.created_at)}</p>
          )}
        </div>
      </m.div>
    </li>
  )
}

function TypingDots() {
  return (
    <span className="flex h-6 items-center gap-1" role="status" aria-label="Sera sedang mengetik">
      {[0, 1, 2].map((i) => (
        <m.span
          key={i}
          className="size-1.5 rounded-full bg-ink-subtle"
          animate={{ opacity: [0.25, 1, 0.25] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </span>
  )
}
