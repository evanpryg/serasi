/**
 * Halaman undangan digital publik: /u/:slug?to=Nama+Tamu
 * Tema "gebyok Jawa": sampul berupa pintu berukir yang terbuka, bunga Rive yang mekar, latar gravur.
 * Warna mengikuti pilihan pasangan (theme.ts). ?pratinjau=1 dipakai pasangan untuk melihat draf beserta foto contoh.
 * Sapaan di sampul, isi undangan, form ucapan, dan penutup mengikuti nama tamu pada link.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type Ref } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  Copy,
  Gift,
  Heart,
  MailOpen,
  MapPin,
  MessageCircle,
  Music,
  Pause,
} from 'lucide-react'
import { Reveal, m } from '@/components/motion'
import { usePublicInvitation, useInvitationWishes, type WishInput } from '@/hooks/useInvitation'
import { calendarLink, guestAddress, guestNameFrom, rsvpLink } from '@/lib/invitation'
import { invitationPhotoUrl } from '@/lib/invitationPhoto'
import { formatDate } from '@/lib/format'
import type { Invitation, InvitationEvent, InvitationWish } from '@/lib/database.types'
import type { RiveArtHandle } from '@/components/brand/RiveArt'
import { cn } from '@/lib/cn'
import { Bouquet, Capsule, CornerFlowers, FallingPetals, GapuraHalf, NotchFrame, SampleTag } from './ornaments'
import { ThemeAssetsContext, useThemeLook, type ThemeLook } from './theme'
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
  const guestName = guestNameFrom(params)
  const state = usePublicInvitation(slug, params.has('pratinjau'))
  const look = useThemeLook(state.status === 'ready' ? state.data.theme : null)

  useEffect(() => {
    const prev = document.title
    if (state.status === 'ready') document.title = `${state.data.groom_name} & ${state.data.bride_name}`
    return () => {
      document.title = prev
    }
  }, [state])

  if (state.status === 'loading' || (state.status === 'ready' && !look)) {
    return (
      <div className="inv-root flex min-h-dvh items-center justify-center">
        <Heart className="size-8 animate-pulse text-[var(--inv-maroon)]" aria-hidden />
        <span className="sr-only">Memuat undangan…</span>
      </div>
    )
  }

  if (state.status === 'not_found') {
    return (
      <div className="inv-root flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <Heart className="size-10 text-[var(--inv-maroon)]" aria-hidden />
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

  return <InvitationBody inv={state.data} guestName={guestName} look={look!} />
}

// ---------------------------------------------------------------------------
// Isi undangan
// ---------------------------------------------------------------------------

export function InvitationBody({
  inv,
  guestName,
  look,
  startOpened = false,
  onOpened,
}: {
  inv: Invitation
  guestName: string
  look: ThemeLook
  /** Langsung ke isi, tanpa sampul (pratinjau di halaman pengelola). */
  startOpened?: boolean
  onOpened?: () => void
}) {
  const [opened, setOpened] = useState(startOpened)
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

  const initials = `${inv.groom_name.charAt(0)}&${inv.bride_name.charAt(0)}`
  const flowersLeft = useRef<RiveArtHandle>(null)
  const flowersRight = useRef<RiveArtHandle>(null)
  /** Sampul dilepas setelah pintunya selesai terbuka. */
  const [coverGone, setCoverGone] = useState(startOpened)

  // Kunci scroll selama sampul belum dibuka.
  useEffect(() => {
    document.documentElement.style.overflow = opened ? '' : 'hidden'
    return () => {
      document.documentElement.style.overflow = ''
    }
  }, [opened])

  useEffect(() => {
    if (!opened) return
    const t = window.setTimeout(() => setCoverGone(true), 2600)
    return () => window.clearTimeout(t)
  }, [opened])

  function open() {
    flowersLeft.current?.fire()
    flowersRight.current?.fire()
    setOpened(true)
    onOpened?.()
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
    <ThemeAssetsContext value={look.assets}>
    <div className="inv-root relative min-h-dvh overflow-x-clip" style={look.style}>
      {inv.music_url && <audio ref={audioRef} src={inv.music_url} loop preload="none" />}
      {!coverGone && (
        <Cover
          inv={inv}
          guestName={guestName}
          photoUrl={photo.cover ?? photo.couple}
          initials={initials}
          opened={opened}
          onOpen={open}
          flowersLeft={flowersLeft}
          flowersRight={flowersRight}
        />
      )}
      {opened && !startOpened && <FallingPetals />}

      {/* ---------------- Isi ---------------- */}
      <div className={opened ? 'relative' : 'relative max-h-dvh overflow-hidden'} inert={!opened}>
        {/* Pembuka: nama kedua mempelai di antara pepohonan */}
        <section className="relative bg-cover bg-center px-5 py-6 sm:px-8" style={{ backgroundImage: `url("${look.assets.rimba}")` }}>
          <div className="mx-auto h-[calc(100dvh-3rem)] max-h-[58rem] min-h-[34rem] max-w-lg">
            <NotchFrame className="flex flex-col items-center justify-center gap-4 px-6 text-center">
              <Bouquet className="w-52" />
              <p className="inv-smallcaps text-base text-[var(--inv-ink-soft)]">The Wedding of</p>
              <h1 className="inv-script leading-[1.15] text-[var(--inv-maroon)]">
                <span className="block text-6xl sm:text-7xl">{inv.groom_name}</span>
                <span className="block text-4xl text-[var(--inv-gold)]">&amp;</span>
                <span className="block text-6xl sm:text-7xl">{inv.bride_name}</span>
              </h1>
              {mainDate && (
                <p className="inv-smallcaps text-lg tracking-[0.12em] text-[var(--inv-ink)]">
                  {weekdayOf(mainDate)}, {formatDate(mainDate)}
                </p>
              )}
              <div className="mt-3 flex h-12 w-7 justify-center rounded-full border border-[var(--inv-ink-soft)] pt-2" aria-hidden>
                <span className="inv-scroll-dot block h-2.5 w-1 rounded-full bg-[var(--inv-ink-soft)]" />
              </div>
            </NotchFrame>
          </div>
        </section>

        {/* Foto berdua + kutipan */}
        {(photo.couple || inv.quote_text) && (
          <section className="inv-panel px-5 py-16">
            <div className="mx-auto max-w-md">
              {photo.couple && (
                <Reveal>
                  <h2 className="inv-smallcaps mb-8 text-center text-3xl text-[var(--inv-gold-soft)]">Our Journey</h2>
                  <div className="relative">
                    <img src={photo.couple} alt={`${inv.groom_name} dan ${inv.bride_name}`} loading="lazy" className="inv-arch aspect-[3/4] w-full border-4 border-[var(--inv-gold-soft)] object-cover" />
                    {/* Kartu kutipan dan buketnya menutupi bagian bawah foto. */}
                    <SampleTag src={photo.couple} bottom={inv.quote_text ? '6.5rem' : undefined} />
                  </div>
                </Reveal>
              )}
              {inv.quote_text && (
                <Reveal className={cn('relative', photo.couple ? 'z-10 -mt-10' : 'mt-14')}>
                  <div className="rounded-3xl bg-[var(--inv-cream)] px-7 pb-9 pt-16 text-center text-[var(--inv-ink)] shadow-xl">
                    <Bouquet className="absolute -top-12 left-1/2 -translate-x-1/2" />
                    <p className="text-[1.0625rem] leading-relaxed">&ldquo;{inv.quote_text}&rdquo;</p>
                    {inv.quote_source && <p className="mt-4 font-semibold text-[var(--inv-maroon)]">{inv.quote_source}</p>}
                  </div>
                </Reveal>
              )}
            </div>
          </section>
        )}

        {/* Mempelai */}
        <section className="inv-toile px-5 py-14">
          <div className="inv-arch relative mx-auto max-w-lg border border-[var(--inv-gold-soft)] bg-[var(--inv-cream)] px-6 pb-14 pt-20 text-center shadow-xl">
            <Reveal>
              <h2 className="inv-smallcaps text-3xl text-[var(--inv-maroon)]">The Groom &amp; Bride</h2>
              <p className="mx-auto mt-4 max-w-sm text-base leading-relaxed text-[var(--inv-ink-soft)]">
                Tanpa mengurangi rasa hormat, kami mengundang <strong className="font-semibold text-[var(--inv-ink)]">{guestAddress(guestName)}</strong> untuk menghadiri acara pernikahan kami.
              </p>
            </Reveal>
            <PersonProfile photoUrl={photo.groom} nickname={inv.groom_name} full={inv.groom_full} parents={inv.groom_parents} instagram={inv.groom_instagram} />
            <p className="inv-script mt-8 text-6xl leading-none text-[var(--inv-gold)]" aria-hidden>
              &amp;
            </p>
            <PersonProfile photoUrl={photo.bride} nickname={inv.bride_name} full={inv.bride_full} parents={inv.bride_parents} instagram={inv.bride_instagram} />
          </div>
        </section>

        {/* Save the Date */}
        <section className="inv-panel px-5 py-16 text-center">
          <Reveal className="flex flex-col items-center">
            <Bouquet className="w-52" />
            <h2 className="inv-smallcaps mt-3 text-3xl text-[var(--inv-gold-soft)]">Save the Date</h2>
          </Reveal>
          <Countdown target={target} />
          {mainEvent && (
            <Reveal delay={0.15}>
              <a href={calendarLink(inv, mainEvent) ?? '#'} target="_blank" rel="noopener noreferrer" className="inv-btn mt-8">
                <CalendarDays className="size-4" aria-hidden />
                Simpan ke kalender
              </a>
            </Reveal>
          )}
        </section>

        {/* Rangkaian acara */}
        {inv.events.length > 0 && (
          <section className="inv-toile space-y-10 px-5 py-14">
            {inv.events.map((ev, i) => (
              <EventCard key={i} ev={ev} />
            ))}
          </section>
        )}

        {/* Love Story */}
        {inv.story.length > 0 && (
          <section className="px-6 py-16">
            <h2 className="inv-smallcaps text-center text-3xl text-[var(--inv-maroon)]">Love Story</h2>
            <ol className="mx-auto mt-9 max-w-md space-y-9 border-l-[1.5px] border-[var(--inv-gold)] pl-7">
              {inv.story.map((s, i) => (
                <li key={i} className="relative">
                  <span className="absolute -left-[2.3rem] top-1 flex size-4 items-center justify-center rounded-full border-[1.5px] border-[var(--inv-maroon)] bg-[var(--inv-paper)]" aria-hidden>
                    <span className="size-1.5 rounded-full bg-[var(--inv-maroon)]" />
                  </span>
                  <Reveal>
                    <h3 className="inv-smallcaps text-xl leading-snug text-[var(--inv-ink)]">{s.title}</h3>
                    <p className="mt-2 text-base leading-relaxed text-[var(--inv-ink-soft)]">{s.text}</p>
                  </Reveal>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Galeri: foto pertama selebar kolom, sisanya dua-dua */}
        {inv.gallery.length > 0 && (
          <section className="inv-panel px-5 py-16">
            <h2 className="inv-smallcaps text-center text-3xl text-[var(--inv-gold-soft)]">Our Gallery</h2>
            <div className="mx-auto mt-8 grid max-w-xl grid-cols-2 gap-3">
              {inv.gallery.map((p, i) => {
                const url = invitationPhotoUrl(p)
                const wide = i === 0 && inv.gallery.length % 2 === 1
                return (
                  url && (
                    <Reveal key={i} delay={(i % 2) * 0.08} className={cn('relative', wide && 'col-span-2')}>
                      <img src={url} alt={`Foto galeri ${i + 1}`} loading="lazy" className={cn('w-full rounded-xl object-cover shadow-md', wide ? 'aspect-[4/3]' : 'aspect-[3/4]')} />
                      <SampleTag src={url} />
                    </Reveal>
                  )
                )
              })}
            </div>
          </section>
        )}

        {/* Wedding Gift */}
        {(inv.gifts.length > 0 || inv.gift_address) && (
          <section className="inv-toile px-5 py-14">
            <Reveal className="mx-auto max-w-lg rounded-[2rem] bg-[var(--inv-cream)] px-5 py-10 text-center shadow-xl sm:px-8">
              <h2 className="inv-smallcaps text-3xl text-[var(--inv-maroon)]">Wedding Gift</h2>
              <p className="mx-auto mt-3 max-w-sm text-base leading-relaxed text-[var(--inv-ink-soft)]">
                Doa restu Anda sangat berarti bagi kami. Bila ingin memberi tanda kasih, bisa dikirim ke sini.
              </p>
              <div className="mt-7 space-y-5">
                {inv.gifts.map((g, i) => (
                  <GiftCard key={i} label={g.bank} number={g.number} holder={g.holder} copyValue={g.number.replace(/[^0-9]/g, '')} />
                ))}
                {inv.gift_address && (
                  <GiftCard label="Kado" number={null} holder="Kirim kado ke alamat" note={inv.gift_address} copyValue={inv.gift_address} />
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

      {coverGone && <FloatingButtons playing={playing} hasMusic={Boolean(inv.music_url)} onToggleMusic={toggleMusic} />}
    </div>
    </ThemeAssetsContext>
  )
}

// ---------------------------------------------------------------------------
// Sampul: pintu gebyok dengan nama tamu
// ---------------------------------------------------------------------------

function Cover({
  inv,
  guestName,
  photoUrl,
  initials,
  opened,
  onOpen,
  flowersLeft,
  flowersRight,
}: {
  inv: Invitation
  guestName: string
  photoUrl: string | null
  initials: string
  opened: boolean
  onOpen: () => void
  flowersLeft: Ref<RiveArtHandle>
  flowersRight: Ref<RiveArtHandle>
}) {
  const gapura = 'absolute inset-y-0 w-[min(100%,17rem)]'
  const flowers = 'absolute -bottom-3 w-[min(98%,17rem)]'
  return (
    <div className={cn('inv-doors fixed inset-0 z-30 overflow-hidden', opened && 'inv-open pointer-events-none')} inert={opened}>
      {/* Pintu ditahan sebentar supaya bunganya sempat mekar. */}
      <div className="inv-door inv-door-left left-0 origin-left" style={{ transitionDelay: '0.75s' }}>
        <div className="inv-door-scene left-0" />
        <GapuraHalf className={cn(gapura, 'right-0')} />
        <CornerFlowers ref={flowersLeft} className={cn(flowers, 'right-[2%] sm:right-[13rem]')} />
      </div>
      <div className="inv-door inv-door-right right-0 origin-right" style={{ transitionDelay: '0.75s' }}>
        <div className="inv-door-scene right-0" />
        <GapuraHalf className={cn(gapura, 'left-0 -scale-x-100')} />
        <CornerFlowers ref={flowersRight} className={cn(flowers, 'left-[2%] sm:left-[13rem] -scale-x-100')} />
      </div>

      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={opened ? { opacity: 0, scale: 1.04 } : { opacity: 1, y: 0 }}
        transition={opened ? { duration: 0.45, delay: 0.35 } : { duration: 0.7, delay: 0.1 }}
        className="relative mx-auto flex h-full max-w-[21rem] flex-col items-center px-11 pb-[min(34vw,8.5rem)] pt-[min(27vw,7.5rem)] text-center"
      >
        <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-[1.6dvh]">
          <Capsule src={photoUrl} alt="" initials={initials} className="mb-2 h-[21dvh] max-h-48 shrink-0 aspect-[3/4.2]" />
          <p className="inv-smallcaps text-sm uppercase tracking-[0.22em] text-[var(--inv-ink-soft)]">The Wedding of</p>
          <p className="inv-smallcaps text-[1.75rem] leading-tight text-[var(--inv-maroon)]">
            {inv.groom_name} &amp; {inv.bride_name}
          </p>
          <div>
            <p className="text-[0.9375rem] text-[var(--inv-ink-soft)]">Kepada Yth. Ibu/Bapak/Saudara/i</p>
            <p className="mt-1 line-clamp-3 text-balance break-words text-[1.625rem] font-semibold leading-tight text-[var(--inv-ink)]">{guestName || 'Tamu Undangan'}</p>
          </div>
          <button type="button" onClick={onOpen} className="inv-btn mt-1 uppercase">
            <MailOpen className="size-4" aria-hidden />
            Buka Undangan
          </button>
          <p className="text-[0.8125rem] leading-snug text-[var(--inv-ink-soft)]">Mohon maaf bila ada kesalahan penulisan nama dan gelar</p>
        </div>
      </m.div>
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
      {photoUrl && <Capsule src={photoUrl} alt={`Foto ${nickname}`} initials="" className="h-72 w-52" />}
      <h3 className="inv-script mt-6 text-5xl text-[var(--inv-maroon)]">{nickname}</h3>
      {full && <p className="inv-smallcaps mt-3 text-xl uppercase tracking-wide text-[var(--inv-ink)]">{full}</p>}
      {parents && <p className="mt-2 whitespace-pre-line text-base leading-relaxed text-[var(--inv-ink-soft)]">{parents}</p>}
      {instagram && (
        <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noopener noreferrer" className="inv-btn mt-4">
          <InstagramIcon className="size-4" />
          {instagram}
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
          Hari bahagia telah tiba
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
          <div key={p.label} className="w-[4.5rem] rounded-xl bg-[var(--inv-field)] px-2 py-3 text-[var(--inv-ink)] shadow-md sm:w-20">
            <span className="block text-2xl font-semibold sm:text-3xl">{String(p.value).padStart(2, '0')}</span>
            <span className="inv-sans mt-0.5 block text-xs text-[var(--inv-ink-soft)]">{p.label}</span>
          </div>
        ))}
      </div>
    </Reveal>
  )
}

function EventCard({ ev }: { ev: InvitationEvent }) {
  const time = ev.time_start ? `${ev.time_start.replace(':', '.')} WIB - ${ev.time_end ? ev.time_end.replace(':', '.') + ' WIB' : 'Selesai'}` : null
  return (
    <Reveal className="mx-auto max-w-md">
      <div className="inv-arch border-[5px] border-double border-[var(--inv-gold)] bg-[var(--inv-cream)] px-7 pb-11 pt-12 text-center shadow-xl">
        <Bouquet className="mx-auto" />
        <h2 className="inv-script mt-3 text-5xl leading-tight text-[var(--inv-maroon)]">{ev.name}</h2>
        {ev.date && (
          <p className="inv-smallcaps mt-5 text-xl text-[var(--inv-ink)]">
            {weekdayOf(ev.date)}, {formatDate(ev.date)}
          </p>
        )}
        {time && <p className="mt-1.5 text-base text-[var(--inv-ink-soft)]">{time}</p>}
        {(ev.venue || ev.address) && (
          <>
            <MapPin className="mx-auto mt-5 size-5 text-[var(--inv-ink-soft)]" aria-hidden />
            {ev.venue && <p className="mt-1.5 text-lg font-semibold text-[var(--inv-ink)]">{ev.venue}</p>}
            {ev.address && <p className="mt-1 text-base leading-relaxed text-[var(--inv-ink-soft)]">{ev.address}</p>}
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
        <button type="button" onClick={() => void copy()} className="inv-btn !px-4">
          {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {copied ? 'Tersalin' : 'Salin'}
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
  const { state, add } = useInvitationWishes(inv.id || null)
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
    if (!attendance) {
      setError('Pilih dulu: hadir, tidak hadir, atau masih ragu.')
      return
    }
    setSending(true)
    try {
      await add({ name: name.trim().slice(0, 80), attendance, message: message.trim().slice(0, 600) })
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
        <h2 className="inv-smallcaps text-3xl text-[var(--inv-gold-soft)]">Doa &amp; Ucapan</h2>
        <p className="mt-2 text-base text-[var(--inv-on-panel-soft)]">{guestName ? `${guestName}, tinggalkan doa untuk kami` : 'Tinggalkan doa untuk kami'}</p>
      </Reveal>
      <form onSubmit={(e) => void submit(e)} className="mx-auto mt-7 max-w-xl space-y-3">
        <label className="sr-only" htmlFor="wish-name">
          Nama
        </label>
        <input id="wish-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Nama" className="inv-input" />
        <div role="radiogroup" aria-label="Konfirmasi kehadiran" className="grid grid-cols-3 gap-2">
          {(Object.keys(ATTENDANCE_LABEL) as InvitationWish['attendance'][]).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={attendance === v}
              onClick={() => setAttendance(v)}
              className={cn(
                'min-h-11 cursor-pointer rounded-[0.6rem] border px-1 text-base transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--inv-gold-soft)]',
                attendance === v ? 'border-[var(--inv-gold-soft)] bg-[var(--inv-maroon)] font-semibold text-[#fffaf0]' : 'border-[var(--inv-field-line)] bg-[var(--inv-field)] text-[var(--inv-ink)]',
              )}
            >
              {ATTENDANCE_LABEL[v]}
            </button>
          ))}
        </div>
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
            <p className="font-semibold text-[var(--inv-cream)]">
              {w.name}
              <span className="inv-sans ml-2 rounded-full bg-[rgb(255_248_230/0.15)] px-2 py-0.5 text-xs font-medium text-[var(--inv-on-panel-soft)]">
                {ATTENDANCE_LABEL[w.attendance] ?? 'Hadir'}
              </span>
            </p>
            <p className="mt-0.5 text-base leading-relaxed text-[var(--inv-on-panel)]">{w.message}</p>
          </div>
        ))}
        {state.status === 'ready' && wishes.length === 0 && (
          <p className="text-center text-sm text-[var(--inv-on-panel-soft)]">Jadilah yang pertama memberikan ucapan &amp; doa.</p>
        )}
      </div>

      {pageCount > 1 && (
        <nav className="mx-auto mt-7 flex max-w-xl items-center justify-center gap-1.5" aria-label="Halaman ucapan">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inv-sans cursor-pointer rounded-lg px-3 py-1.5 text-xs text-[var(--inv-on-panel)] disabled:opacity-40"
          >
            Sebelumnya
          </button>
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setPage(n)}
              aria-current={n === page ? 'page' : undefined}
              className={`inv-sans size-8 cursor-pointer rounded-lg text-xs ${n === page ? 'bg-[var(--inv-gold)] text-white' : 'text-[var(--inv-on-panel)]'}`}
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            disabled={page === pageCount}
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
            className="inv-sans cursor-pointer rounded-lg px-3 py-1.5 text-xs text-[var(--inv-on-panel)] disabled:opacity-40"
          >
            Berikutnya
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
    <footer className="relative overflow-hidden">
      {photoUrl && (
        <div className="relative">
          <img src={photoUrl} alt="" loading="lazy" className="max-h-[80dvh] w-full object-cover" />
          <SampleTag src={photoUrl} />
        </div>
      )}
      <CornerFlowers className="absolute -left-4 bottom-12 w-36 sm:w-56" />
      <CornerFlowers className="absolute -right-4 bottom-12 w-36 -scale-x-100 sm:w-56" />
      <div className="relative px-8 pb-48 pt-14 text-center sm:pb-56">
        <Reveal>
          <p className="mx-auto max-w-md text-base leading-relaxed text-[var(--inv-ink)]">
            Merupakan suatu kebahagiaan dan kehormatan bagi kami apabila {guestAddress(guestName)} berkenan hadir dan memberikan doa restu.
          </p>
          <p className="mt-6 text-base font-semibold text-[var(--inv-ink)]">Kami yang berbahagia,</p>
          <p className="inv-script mt-2 text-5xl leading-tight text-[var(--inv-maroon)]">
            {inv.groom_name} &amp; {inv.bride_name}
          </p>
        </Reveal>
        <Reveal className="mt-6 flex items-center justify-center gap-3">
          {rsvp && (
            <a
              href={rsvp}
              target="_blank"
              rel="noopener noreferrer"
              className="inv-btn"
            >
              <MessageCircle className="size-4" aria-hidden />
              Konfirmasi lewat WhatsApp
            </a>
          )}
        </Reveal>
      </div>
      <div className="relative bg-[var(--inv-brown-deep)] px-6 py-5 text-center">
        <p className="inv-sans text-xs text-[var(--inv-on-panel-soft)]">
          Undangan digital dibuat dengan{' '}
          {/* Di dalam iframe pratinjau, pindah halaman akan mematikan pratinjaunya: buka di tab baru. */}
          <Link to="/" target={window.parent !== window ? '_blank' : undefined} className="font-semibold text-[var(--inv-gold-soft)] hover:underline">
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

  const btn = 'flex size-11 cursor-pointer items-center justify-center rounded-full border border-[var(--inv-gold)] bg-[color-mix(in_srgb,var(--inv-brown-deep)_86%,transparent)] text-[var(--inv-on-panel)] shadow-lg backdrop-blur-sm'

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
