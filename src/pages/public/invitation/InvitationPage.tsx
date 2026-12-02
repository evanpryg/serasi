/**
 * Halaman undangan digital publik: /u/:slug?to=Nama+Tamu
 * Tema "vintage Jawa" (kertas krem, gravur sepia, mawar, emas) — meniru susunan
 * & nuansa undangan websiteinvite.id dengan aset gambar milik sendiri.
 * Teks bawaan mengikuti contoh; pasangan tinggal mengganti teks & foto.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  Copy,
  Gift,
  Heart,
  MapPin,
  MessageCircle,
  Music,
  Pause,
} from 'lucide-react'
import { AnimatePresence, Reveal, m } from '@/components/motion'
import { usePublicInvitation, useInvitationWishes, type WishInput } from '@/hooks/useInvitation'
import { calendarLink, rsvpLink } from '@/lib/invitation'
import { invitationPhotoUrl } from '@/lib/invitationPhoto'
import { formatDate } from '@/lib/format'
import type { Invitation, InvitationEvent, InvitationWish } from '@/lib/database.types'
import { Bouquet, EtchScene, EtchTree, FloralDivider, OrnateCorner, RoseCluster } from './ornaments'
import './invitation.css'

/** Ikon Instagram (lucide tidak lagi menyertakan ikon merek). */
function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

const WEEKDAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

function weekdayOf(date: string | null): string | null {
  if (!date) return null
  const d = new Date(`${date}T00:00:00`)
  return Number.isNaN(d.getTime()) ? null : (WEEKDAYS[d.getDay()] ?? null)
}

/** Target hitung mundur: acara paling awal yang punya tanggal. */
function countdownTarget(events: InvitationEvent[]): Date | null {
  const dates = events
    .filter((e) => e.date)
    .map((e) => new Date(`${e.date}T${e.time_start ?? '08:00'}:00`))
    .filter((d) => !Number.isNaN(d.getTime()))
    .sort((a, b) => a.getTime() - b.getTime())
  return dates[0] ?? null
}

function useCountdown(target: Date | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!target) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [target])
  if (!target) return null
  const diff = Math.max(0, target.getTime() - now)
  const s = Math.floor(diff / 1000)
  return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60, passed: diff === 0 }
}

export function InvitationPage() {
  const { slug } = useParams()
  const [params] = useSearchParams()
  const guestName = (params.get('to') ?? '').trim()
  const state = usePublicInvitation(slug)

  useEffect(() => {
    const prev = document.title
    if (state.status === 'ready') document.title = `${state.data.groom_name} & ${state.data.bride_name}`
    return () => {
      document.title = prev
    }
  }, [state])

  if (state.status === 'loading') {
    return (
      <div className="inv-root flex min-h-dvh items-center justify-center">
        <Heart className="size-8 animate-pulse text-[#9c2733]" aria-hidden />
        <span className="sr-only">Memuat undangan…</span>
      </div>
    )
  }

  if (state.status === 'not_found') {
    return (
      <div className="inv-root flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <Heart className="size-10 text-[#9c2733]" aria-hidden />
        <h1 className="inv-smallcaps text-3xl">Undangan tidak ditemukan</h1>
        <p className="max-w-md text-sm text-[var(--inv-ink-soft)]">
          Alamat undangan salah, atau undangannya belum dipublikasikan oleh pasangan pengantin.
        </p>
        <Link to="/" className="inv-btn mt-2">
          Ke beranda Serasi
        </Link>
      </div>
    )
  }

  return <InvitationBody inv={state.data} guestName={guestName} />
}

// ---------------------------------------------------------------------------
// Isi undangan
// ---------------------------------------------------------------------------

function InvitationBody({ inv, guestName }: { inv: Invitation; guestName: string }) {
  const [opened, setOpened] = useState(false)
  const target = useMemo(() => countdownTarget(inv.events), [inv.events])
  const mainEvent = inv.events.find((e) => e.date) ?? null
  const mainDate = mainEvent?.date ?? null
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)

  const photo = {
    cover: invitationPhotoUrl(inv.photos.cover),
    groom: invitationPhotoUrl(inv.photos.groom),
    bride: invitationPhotoUrl(inv.photos.bride),
    couple: invitationPhotoUrl(inv.photos.couple),
    closing: invitationPhotoUrl(inv.photos.closing),
  }

  // Kunci scroll selama sampul belum dibuka.
  useEffect(() => {
    document.documentElement.style.overflow = opened ? '' : 'hidden'
    return () => {
      document.documentElement.style.overflow = ''
    }
  }, [opened])

  function open() {
    setOpened(true)
    const audio = audioRef.current
    if (audio) {
      audio.volume = 0.6
      void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
    }
  }

  function toggleMusic() {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      void audio.play().then(() => setPlaying(true)).catch(() => undefined)
    } else {
      audio.pause()
      setPlaying(false)
    }
  }

  return (
    <div className="inv-root relative min-h-dvh overflow-x-clip">
      {inv.music_url && <audio ref={audioRef} src={inv.music_url} loop preload="none" />}
      <Backdrop />

      {/* ---------------- Sampul ---------------- */}
      <AnimatePresence>
        {!opened && (
          <m.div
            key="cover"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, y: -60, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } }}
            className="fixed inset-0 z-30 overflow-hidden"
          >
            <div className="absolute inset-0 bg-[var(--inv-paper)]" />
            <EtchScene className="absolute inset-x-0 bottom-0 w-full opacity-45" />
            <OrnateCorner className="absolute left-2 top-2" />
            <OrnateCorner className="absolute right-2 top-2 -scale-x-100" />
            <OrnateCorner className="absolute bottom-2 left-2 -scale-y-100" />
            <OrnateCorner className="absolute bottom-2 right-2 -scale-100" />
            <div className="relative flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
              {photo.cover && (
                <m.div
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1, transition: { delay: 0.15, duration: 0.7 } }}
                  className="inv-oval h-44 w-32 sm:h-52 sm:w-38"
                >
                  <img src={photo.cover} alt="" className="size-full object-cover" />
                </m.div>
              )}
              <m.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0, transition: { delay: 0.25 } }}
                className="inv-smallcaps text-sm uppercase tracking-[0.3em] text-[var(--inv-ink-soft)]"
              >
                The Wedding of
              </m.p>
              <m.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0, transition: { delay: 0.4 } }}
                className="inv-smallcaps text-4xl text-[var(--inv-ink)] sm:text-5xl"
              >
                {inv.groom_name} &amp; {inv.bride_name}
              </m.h1>
              <m.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.55 } }} className="mt-2 space-y-1">
                <p className="text-sm text-[var(--inv-ink-soft)]">Kepada Yth. Ibu/Bapak/Saudara/i</p>
                <p className="text-2xl font-semibold text-[var(--inv-ink)]">{guestName || 'Tamu Undangan'}</p>
              </m.div>
              <m.button
                type="button"
                onClick={open}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0, transition: { delay: 0.7 } }}
                whileTap={{ scale: 0.97 }}
                className="inv-btn mt-4 uppercase"
              >
                Buka Undangan
              </m.button>
              <m.p initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.85 } }} className="text-xs text-[var(--inv-ink-soft)]">
                Mohon maaf apabila ada kesalahan pada penulisan nama &amp; gelar
              </m.p>
            </div>
          </m.div>
        )}
      </AnimatePresence>

      {/* ---------------- Isi ---------------- */}
      <div className={opened ? 'relative z-10' : 'invisible relative z-10 max-h-dvh overflow-hidden'} aria-hidden={!opened}>
        {/* Hero berbingkai */}
        <section className="px-4 py-6 sm:px-8">
          <div className="inv-frame mx-auto flex min-h-[88dvh] max-w-xl flex-col items-center justify-center gap-5 px-6 py-16 text-center">
            <Reveal>
              <p className="inv-smallcaps text-lg text-[var(--inv-ink-soft)]">The Wedding of</p>
            </Reveal>
            <Reveal delay={0.1}>
              <h2 className="inv-script text-6xl leading-snug text-[var(--inv-ink)] sm:text-7xl">{inv.groom_name}</h2>
              <p className="inv-script my-1 text-3xl text-[var(--inv-ink-soft)]">and</p>
              <h2 className="inv-script text-6xl leading-snug text-[var(--inv-ink)] sm:text-7xl">{inv.bride_name}</h2>
            </Reveal>
            {mainDate && (
              <Reveal delay={0.2}>
                <p className="inv-smallcaps text-lg tracking-[0.12em] text-[var(--inv-ink)]">
                  {weekdayOf(mainDate)}, {formatDate(mainDate)}
                </p>
              </Reveal>
            )}
            <div className="mt-4 flex h-12 w-7 justify-center rounded-full border border-[var(--inv-ink-soft)] pt-2" aria-hidden>
              <span className="inv-scroll-dot block h-2.5 w-1 rounded-full bg-[var(--inv-ink-soft)]" />
            </div>
          </div>
        </section>

        {photo.couple && <PhotoBand src={photo.couple} />}

        {/* Kutipan */}
        {inv.quote_text && (
          <section className="inv-panel px-5 py-14">
            <Reveal className="mx-auto max-w-xl">
              <div className="relative rounded-2xl bg-[rgb(255_250_238/0.92)] px-6 py-10 text-center text-[var(--inv-ink)] shadow-lg">
                <Bouquet width={110} className="absolute -top-8 left-1/2 -translate-x-1/2" />
                <p className="text-base leading-relaxed">&ldquo; {inv.quote_text} &rdquo;</p>
                {inv.quote_source && <p className="mt-5 font-semibold">({inv.quote_source})</p>}
              </div>
            </Reveal>
          </section>
        )}

        {/* Mempelai */}
        <section className="relative px-5 py-16">
          <div className="mx-auto max-w-xl text-center">
            <Reveal>
              <h3 className="inv-smallcaps text-3xl text-[var(--inv-ink)]">The Groom &amp; Bride</h3>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--inv-ink-soft)]">
                Tanpa mengurangi rasa hormat. Kami mengundang Bapak/Ibu/Saudara/i serta kerabat sekalian untuk menghadiri acara pernikahan kami
              </p>
            </Reveal>
            <PersonProfile photoUrl={photo.groom} nickname={inv.groom_name} full={inv.groom_full} parents={inv.groom_parents} instagram={inv.groom_instagram} />
            <Reveal className="my-2 flex flex-col items-center">
              <span className="inv-script text-7xl leading-none text-[var(--inv-ink)]">&amp;</span>
              <FloralDivider className="mt-2" />
            </Reveal>
            <PersonProfile photoUrl={photo.bride} nickname={inv.bride_name} full={inv.bride_full} parents={inv.bride_parents} instagram={inv.bride_instagram} />
          </div>
        </section>

        {photo.closing && <PhotoBand src={photo.closing} />}

        {/* Save the Date */}
        <section className="inv-panel px-5 py-16 text-center">
          <Reveal className="flex flex-col items-center">
            <Bouquet width={120} />
            <h3 className="inv-smallcaps mt-4 text-3xl text-[var(--inv-gold-soft)]">Save the Date</h3>
          </Reveal>
          <Countdown target={target} />
          {mainEvent && (
            <Reveal delay={0.15}>
              <a href={calendarLink(inv, mainEvent) ?? '#'} target="_blank" rel="noopener noreferrer" className="inv-btn mt-8">
                <CalendarDays className="size-4" aria-hidden />
                Save The Date
              </a>
            </Reveal>
          )}
        </section>

        {/* Rangkaian acara */}
        {inv.events.length > 0 && (
          <section className="space-y-10 px-5 py-14">
            {inv.events.map((ev, i) => (
              <EventCard key={i} ev={ev} />
            ))}
          </section>
        )}

        {/* Love Story */}
        {inv.story.length > 0 && (
          <section className="px-5 py-14">
            <Reveal className="mx-auto max-w-xl rounded-[2rem] bg-[rgb(250_245_231/0.94)] px-6 py-10 text-center shadow-xl">
              <h3 className="inv-smallcaps text-3xl text-[var(--inv-ink)]">Love Story</h3>
              {photo.couple && (
                <div className="mx-auto mt-6 max-w-sm overflow-hidden rounded-2xl shadow-md">
                  <img src={photo.couple} alt="" loading="lazy" className="w-full object-cover" />
                </div>
              )}
              <div className="mt-8 space-y-8">
                {inv.story.map((s, i) => (
                  <Reveal key={i}>
                    <h4 className="inv-smallcaps text-xl uppercase tracking-wide text-[var(--inv-ink)]">{s.title}</h4>
                    <p className="mt-2 text-[15px] leading-relaxed text-[var(--inv-ink-soft)]">{s.text}</p>
                  </Reveal>
                ))}
              </div>
            </Reveal>
          </section>
        )}

        {/* Galeri */}
        {inv.gallery.length > 0 && (
          <section className="inv-panel px-5 py-16">
            <Reveal className="text-center">
              <h3 className="inv-smallcaps text-3xl text-[var(--inv-gold-soft)]">Our Gallery</h3>
            </Reveal>
            <div className="mx-auto mt-8 grid max-w-xl grid-cols-2 gap-3">
              {inv.gallery.map((p, i) => {
                const url = invitationPhotoUrl(p)
                return (
                  url && (
                    <Reveal key={i} delay={(i % 2) * 0.08}>
                      <img src={url} alt={`Foto galeri ${i + 1}`} loading="lazy" className="w-full rounded-sm object-cover shadow-md" />
                    </Reveal>
                  )
                )
              })}
            </div>
          </section>
        )}

        {/* Wedding Gift */}
        {(inv.gifts.length > 0 || inv.gift_address) && (
          <section className="px-5 py-14">
            <Reveal className="mx-auto max-w-xl rounded-[2rem] bg-[rgb(250_245_231/0.94)] px-5 py-10 text-center shadow-xl sm:px-8">
              <h3 className="inv-smallcaps text-3xl text-[var(--inv-ink)]">Wedding Gift</h3>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--inv-ink-soft)]">
                Doa restu Anda merupakan karunia yang sangat berarti bagi kami. Namun jika memberi adalah ungkapan tanda kasih, Anda dapat memberi kado secara cashless.
              </p>
              <div className="mt-7 space-y-5">
                {inv.gifts.map((g, i) => (
                  <GiftCard key={i} label={g.bank} number={g.number} holder={g.holder} copyValue={g.number.replace(/[^0-9]/g, '')} />
                ))}
                {inv.gift_address && (
                  <GiftCard label="GIFT" number={null} holder="Kirim kado ke alamat" note={inv.gift_address} copyValue={inv.gift_address} />
                )}
              </div>
            </Reveal>
          </section>
        )}

        {/* Doa & Ucapan */}
        <WishesSection inv={inv} guestName={guestName} />

        {/* Penutup */}
        <ClosingSection inv={inv} guestName={guestName} photoUrl={photo.closing ?? photo.couple} />
      </div>

      {opened && <FloatingButtons playing={playing} hasMusic={Boolean(inv.music_url)} onToggleMusic={toggleMusic} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Latar belakang
// ---------------------------------------------------------------------------

function Backdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0" aria-hidden>
      <div className="absolute inset-0 bg-[var(--inv-paper)]" />
      <EtchScene className="absolute inset-x-0 bottom-0 w-full opacity-40" />
      <EtchTree className="absolute -left-8 top-[12%] w-24 opacity-70 sm:w-32" />
      <EtchTree className="absolute -right-10 top-[34%] w-28 -scale-x-100 opacity-70 sm:w-36" />
      <RoseCluster className="absolute -left-6 bottom-0 w-36 sm:w-44" />
      <RoseCluster flip className="absolute -right-6 bottom-0 w-36 sm:w-44" />
    </div>
  )
}

/** Foto pasangan selebar layar dengan tepi memudar ke warna kertas. */
function PhotoBand({ src }: { src: string }) {
  return (
    <div className="relative">
      <img src={src} alt="" loading="lazy" className="max-h-[80dvh] w-full object-cover" />
      <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[var(--inv-paper)] to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[var(--inv-paper)] to-transparent" />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Mempelai
// ---------------------------------------------------------------------------

function PersonProfile({
  photoUrl,
  nickname,
  full,
  parents,
  instagram,
}: {
  photoUrl: string | null
  nickname: string
  full: string
  parents: string
  instagram: string
}) {
  return (
    <Reveal className="mt-10 flex flex-col items-center">
      {photoUrl && (
        <div className="inv-oval h-72 w-56 sm:h-80 sm:w-60">
          <img src={photoUrl} alt={`Foto ${nickname}`} loading="lazy" className="size-full object-cover" />
        </div>
      )}
      <p className="inv-script mt-6 text-5xl text-[var(--inv-ink)]">{nickname}</p>
      {full && <p className="inv-smallcaps mt-3 text-xl uppercase tracking-wide text-[var(--inv-ink)]">{full}</p>}
      {parents && <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-[var(--inv-ink-soft)]">{parents}</p>}
      {instagram && (
        <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noopener noreferrer" className="inv-btn mt-4 !py-2 text-xs">
          <InstagramIcon className="size-3.5" />
          Instagram
        </a>
      )}
    </Reveal>
  )
}

// ---------------------------------------------------------------------------
// Hitung mundur & acara
// ---------------------------------------------------------------------------

function Countdown({ target }: { target: Date | null }) {
  const cd = useCountdown(target)
  if (!cd) return null
  if (cd.passed) {
    return (
      <Reveal delay={0.1}>
        <p className="mt-6 inline-block rounded-full border border-[var(--inv-gold-soft)] px-5 py-2 text-sm font-semibold text-[var(--inv-gold-soft)]">
          Hari bahagia telah tiba 🎉
        </p>
      </Reveal>
    )
  }
  const parts = [
    { label: 'Hari', value: cd.days },
    { label: 'Jam', value: cd.hours },
    { label: 'Menit', value: cd.minutes },
    { label: 'Detik', value: cd.seconds },
  ]
  return (
    <Reveal delay={0.1}>
      <div className="mt-7 flex justify-center gap-2.5 sm:gap-4" role="timer" aria-label="Hitung mundur menuju hari pernikahan">
        {parts.map((p) => (
          <div key={p.label} className="w-[4.5rem] rounded-xl bg-[rgb(253_249_238/0.96)] px-2 py-3 text-[var(--inv-ink)] shadow-md sm:w-20">
            <span className="block text-2xl font-semibold sm:text-3xl">{String(p.value).padStart(2, '0')}</span>
            <span className="inv-sans mt-0.5 block text-xs text-[var(--inv-ink-soft)]">{p.label}</span>
          </div>
        ))}
      </div>
    </Reveal>
  )
}

function EventCard({ ev }: { ev: InvitationEvent }) {
  const time = ev.time_start ? `${ev.time_start.replace(':', '.')} WIB - ${ev.time_end ? ev.time_end.replace(':', '.') + ' WIB' : 'Selesai'}` : 'Bebas'
  return (
    <Reveal className="mx-auto max-w-md">
      <div className="rounded-[2.4rem] border-[6px] border-double border-[var(--inv-gold)] bg-[rgb(250_245_231/0.95)] px-6 py-10 text-center shadow-xl">
        <Bouquet width={110} className="mx-auto" />
        <h3 className="inv-script mt-3 text-5xl text-[var(--inv-ink)]">{ev.name}</h3>
        {ev.date && (
          <p className="inv-smallcaps mt-5 text-xl text-[var(--inv-ink)]">
            {weekdayOf(ev.date)}, {formatDate(ev.date)}
          </p>
        )}
        <p className="mt-1.5 text-[15px] text-[var(--inv-ink-soft)]">{time}</p>
        {(ev.venue || ev.address) && (
          <>
            <MapPin className="mx-auto mt-5 size-5 text-[var(--inv-ink-soft)]" aria-hidden />
            {ev.venue && <p className="mt-1.5 text-lg font-semibold text-[var(--inv-ink)]">{ev.venue}</p>}
            {ev.address && <p className="mt-1 text-[15px] leading-relaxed text-[var(--inv-ink-soft)]">{ev.address}</p>}
          </>
        )}
        {ev.maps_url && (
          <a href={ev.maps_url} target="_blank" rel="noopener noreferrer" className="inv-btn mt-6">
            <MapPin className="size-4" aria-hidden />
            Google Maps
          </a>
        )}
      </div>
    </Reveal>
  )
}

// ---------------------------------------------------------------------------
// Wedding Gift
// ---------------------------------------------------------------------------

function GiftCard({ label, number, holder, note, copyValue }: { label: string; number: string | null; holder: string; note?: string; copyValue: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(copyValue)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard tidak tersedia */
    }
  }
  return (
    <div className="inv-giftcard px-5 py-5 text-left">
      <div className="flex items-start justify-between gap-3">
        <Gift className="size-8 text-[var(--inv-gold)]" aria-hidden />
        <span className="inv-smallcaps text-xl uppercase text-[var(--inv-ink)]">{label}</span>
      </div>
      {number && <p className="mt-4 text-2xl tracking-wider text-[var(--inv-ink)]">{number}</p>}
      <p className="inv-sans mt-1 text-xs font-semibold uppercase tracking-wide text-[var(--inv-ink-soft)]">{holder}</p>
      {note && <p className="mt-1.5 text-sm leading-relaxed text-[var(--inv-ink-soft)]">{note}</p>}
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={() => void copy()} className="inv-btn !px-4 !py-1.5 text-xs">
          {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {copied ? 'Tersalin' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Doa & Ucapan
// ---------------------------------------------------------------------------

const ATTENDANCE_LABEL: Record<InvitationWish['attendance'], string> = {
  hadir: 'Hadir',
  tidak_hadir: 'Tidak Hadir',
  ragu: 'Masih Ragu',
}

const WISHES_PER_PAGE = 10

function WishesSection({ inv, guestName }: { inv: Invitation; guestName: string }) {
  const { state, add } = useInvitationWishes(inv.id)
  const [name, setName] = useState(guestName)
  const [attendance, setAttendance] = useState<WishInput['attendance'] | ''>('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)

  const wishes = state.status === 'ready' ? state.data : []
  const pageCount = Math.max(1, Math.ceil(wishes.length / WISHES_PER_PAGE))
  const visible = wishes.slice((page - 1) * WISHES_PER_PAGE, page * WISHES_PER_PAGE)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim() || !message.trim()) {
      setError('Nama dan ucapan wajib diisi.')
      return
    }
    setSending(true)
    try {
      await add({ name: name.trim().slice(0, 80), attendance: attendance || 'hadir', message: message.trim().slice(0, 600) })
      setMessage('')
      setPage(1)
    } catch {
      setError('Gagal mengirim ucapan. Coba lagi.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="inv-panel px-5 py-16">
      <Reveal className="text-center">
        <h3 className="inv-smallcaps text-3xl text-[var(--inv-gold-soft)]">Doa &amp; Ucapan</h3>
        <p className="mt-2 text-sm text-[#e8dcc2]">Berikan ucapan harapan dan doa kepada kedua mempelai</p>
      </Reveal>
      <form onSubmit={(e) => void submit(e)} className="mx-auto mt-7 max-w-xl space-y-3">
        <label className="sr-only" htmlFor="wish-name">
          Nama
        </label>
        <input id="wish-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Nama" className="inv-input" />
        <label className="sr-only" htmlFor="wish-attendance">
          Konfirmasi Kehadiran
        </label>
        <select
          id="wish-attendance"
          value={attendance}
          onChange={(e) => setAttendance(e.target.value as WishInput['attendance'] | '')}
          className="inv-input"
        >
          <option value="">Konfirmasi Kehadiran</option>
          <option value="hadir">Hadir</option>
          <option value="tidak_hadir">Tidak Hadir</option>
          <option value="ragu">Masih Ragu</option>
        </select>
        <label className="sr-only" htmlFor="wish-message">
          Tulis Ucapan
        </label>
        <textarea
          id="wish-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={600}
          rows={4}
          placeholder="Tulis Ucapan"
          className="inv-input resize-y"
        />
        {error && (
          <p role="alert" className="text-sm font-semibold text-[#ffd9d0]">
            {error}
          </p>
        )}
        <div className="flex justify-end">
          <button type="submit" disabled={sending} className="inv-btn !px-7 disabled:opacity-60">
            {sending ? 'Mengirim…' : 'Kirim'}
          </button>
        </div>
      </form>

      <div className="mx-auto mt-8 max-w-xl space-y-5">
        {visible.map((w) => (
          <div key={w.id}>
            <p className="font-semibold text-[#fdf6e6]">
              {w.name}
              <span className="inv-sans ml-2 rounded-full bg-[rgb(255_248_230/0.15)] px-2 py-0.5 text-[10px] font-medium text-[#e8dcc2]">
                {ATTENDANCE_LABEL[w.attendance] ?? 'Hadir'}
              </span>
            </p>
            <p className="mt-0.5 text-[15px] leading-relaxed text-[#eee3c9]">{w.message}</p>
          </div>
        ))}
        {state.status === 'ready' && wishes.length === 0 && (
          <p className="text-center text-sm text-[#e8dcc2]">Jadilah yang pertama memberikan ucapan &amp; doa.</p>
        )}
      </div>

      {pageCount > 1 && (
        <nav className="mx-auto mt-7 flex max-w-xl items-center justify-center gap-1.5" aria-label="Halaman ucapan">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inv-sans cursor-pointer rounded-lg px-3 py-1.5 text-xs text-[#f3e9d2] disabled:opacity-40"
          >
            Previous
          </button>
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setPage(n)}
              aria-current={n === page ? 'page' : undefined}
              className={`inv-sans size-8 cursor-pointer rounded-lg text-xs ${n === page ? 'bg-[var(--inv-gold)] text-white' : 'text-[#f3e9d2]'}`}
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            disabled={page === pageCount}
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
            className="inv-sans cursor-pointer rounded-lg px-3 py-1.5 text-xs text-[#f3e9d2] disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Penutup
// ---------------------------------------------------------------------------

function ClosingSection({ inv, guestName, photoUrl }: { inv: Invitation; guestName: string; photoUrl: string | null }) {
  const rsvp = rsvpLink(inv.rsvp_whatsapp, guestName, `${inv.groom_name} & ${inv.bride_name}`)
  return (
    <footer className="relative">
      {photoUrl && <PhotoBand src={photoUrl} />}
      <div className="px-6 pb-10 pt-12 text-center">
        <Reveal>
          <p className="mx-auto max-w-xl text-[15px] leading-relaxed text-[var(--inv-ink)]">
            Merupakan suatu kebahagiaan dan kehormatan bagi kami, apabila Bapak/Ibu/Saudara/i, berkenan hadir dan memberikan doa restu kepada kami
          </p>
          <p className="mt-6 font-semibold text-[var(--inv-ink)]">Kami Yang Berbahagia,</p>
          <p className="inv-smallcaps mt-2 text-4xl text-[var(--inv-ink)]">
            {inv.groom_name} &amp; {inv.bride_name}
          </p>
        </Reveal>
        <Reveal className="mt-6 flex items-center justify-center gap-3">
          {(inv.groom_instagram || inv.bride_instagram) && (
            <a
              href={`https://instagram.com/${inv.groom_instagram || inv.bride_instagram}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram mempelai"
              className="flex size-11 items-center justify-center rounded-full bg-white text-[var(--inv-ink)] shadow-md"
            >
              <InstagramIcon className="size-5" />
            </a>
          )}
          {rsvp && (
            <a
              href={rsvp}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Konfirmasi kehadiran via WhatsApp"
              className="flex size-11 items-center justify-center rounded-full bg-white text-[var(--inv-ink)] shadow-md"
            >
              <MessageCircle className="size-5" aria-hidden />
            </a>
          )}
        </Reveal>
      </div>
      <div className="relative bg-[var(--inv-brown-deep)] px-6 py-5 text-center">
        <p className="inv-sans text-xs text-[#e8dcc2]">
          Undangan digital dibuat dengan{' '}
          <Link to="/" className="font-semibold text-[var(--inv-gold-soft)] hover:underline">
            Serasi
          </Link>
        </p>
      </div>
    </footer>
  )
}

// ---------------------------------------------------------------------------
// Tombol melayang: gulir otomatis, ke atas, musik
// ---------------------------------------------------------------------------

function FloatingButtons({ playing, hasMusic, onToggleMusic }: { playing: boolean; hasMusic: boolean; onToggleMusic: () => void }) {
  const [auto, setAuto] = useState(false)
  const autoRef = useRef(false)

  const stopAuto = useCallback(() => {
    autoRef.current = false
    setAuto(false)
  }, [])

  useEffect(() => {
    if (!auto) return
    autoRef.current = true
    let raf: number
    const step = () => {
      if (!autoRef.current) return
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (window.scrollY >= max - 2) {
        stopAuto()
        return
      }
      window.scrollBy(0, 1.4)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    const cancel = () => stopAuto()
    window.addEventListener('wheel', cancel, { passive: true })
    window.addEventListener('touchstart', cancel, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('wheel', cancel)
      window.removeEventListener('touchstart', cancel)
    }
  }, [auto, stopAuto])

  const btn = 'flex size-11 cursor-pointer items-center justify-center rounded-full border border-[var(--inv-gold)] bg-[rgb(60_49_36/0.82)] text-[#f0e4c8] shadow-lg backdrop-blur-sm'

  return (
    <div className="fixed bottom-5 right-4 z-20 flex flex-col gap-2.5">
      <button type="button" onClick={() => (auto ? stopAuto() : setAuto(true))} aria-label={auto ? 'Hentikan gulir otomatis' : 'Gulir otomatis'} className={btn}>
        {auto ? <Pause className="size-4.5" aria-hidden /> : <ArrowDown className="size-4.5" aria-hidden />}
      </button>
      <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Kembali ke atas" className={btn}>
        <ArrowUp className="size-4.5" aria-hidden />
      </button>
      {hasMusic && (
        <button type="button" onClick={onToggleMusic} aria-label={playing ? 'Matikan musik' : 'Putar musik'} className={`${btn} ${playing ? '' : 'opacity-70'}`}>
          <Music className="size-4.5" aria-hidden />
        </button>
      )}
    </div>
  )
}
