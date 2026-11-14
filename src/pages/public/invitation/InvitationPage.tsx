/**
 * Halaman undangan digital publik: /u/:slug?to=Nama+Tamu
 * Tema berdiri sendiri (gelap, mawar & emas) — tidak mengikuti tema aplikasi,
 * karena halaman ini dilihat tamu, bukan pengguna Serasi.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { CalendarDays, Clock3, Heart, MailOpen, MapPin, MessageCircle } from 'lucide-react'
import { AnimatePresence, Float, Reveal, m } from '@/components/motion'
import { usePublicInvitation } from '@/hooks/useInvitation'
import { rsvpLink } from '@/lib/invitation'
import { formatDate } from '@/lib/format'
import type { Invitation, InvitationEvent } from '@/lib/database.types'
import { PetalCanvas } from './PetalCanvas'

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
    if (state.status === 'ready') document.title = `Undangan ${state.data.groom_name} & ${state.data.bride_name}`
    return () => {
      document.title = prev
    }
  }, [state])

  if (state.status === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#150d13] text-[#e9cdd8]">
        <Heart className="size-8 animate-pulse" aria-hidden />
        <span className="sr-only">Memuat undangan…</span>
      </div>
    )
  }

  if (state.status === 'not_found') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#150d13] px-6 text-center text-[#f3e4ea]">
        <Heart className="size-10 text-[#e8a4b8]" aria-hidden />
        <h1 className="font-display text-3xl">Undangan tidak ditemukan</h1>
        <p className="max-w-md text-sm text-[#c9a9b6]">
          Alamat undangan salah, atau undangannya belum dipublikasikan oleh pasangan pengantin.
        </p>
        <Link to="/" className="mt-2 rounded-full border border-[#e8a4b8]/40 px-5 py-2.5 text-sm font-semibold text-[#e8a4b8] hover:bg-[#e8a4b8]/10">
          Ke beranda Serasi
        </Link>
      </div>
    )
  }

  return <InvitationBody inv={state.data} guestName={guestName} />
}

function InvitationBody({ inv, guestName }: { inv: Invitation; guestName: string }) {
  const [opened, setOpened] = useState(false)
  const target = useMemo(() => countdownTarget(inv.events), [inv.events])
  const couple = `${inv.groom_name} & ${inv.bride_name}`
  const mainDate = inv.events.find((e) => e.date)?.date ?? null
  const rsvp = rsvpLink(inv.rsvp_whatsapp, guestName, couple)

  // Kunci scroll selama sampul belum dibuka.
  useEffect(() => {
    document.documentElement.style.overflow = opened ? '' : 'hidden'
    return () => {
      document.documentElement.style.overflow = ''
    }
  }, [opened])

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-[radial-gradient(120%_90%_at_50%_0%,#2a1420_0%,#150d13_55%,#0d080c_100%)] text-[#f3e4ea]">
      <PetalCanvas />

      {/* ---------------- Sampul ---------------- */}
      <AnimatePresence>
        {!opened && (
          <m.div
            key="cover"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, y: -60, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } }}
            className="fixed inset-0 z-20 flex flex-col items-center justify-center gap-6 px-6 text-center"
          >
            <m.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.2 } }} className="text-xs uppercase tracking-[0.35em] text-[#d9b878]">
              The Wedding Of
            </m.p>
            <m.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.35 } }}
              className="font-display text-5xl leading-tight text-[#fbeff4] sm:text-6xl"
            >
              {inv.groom_name}
              <span className="mx-3 text-[#e8a4b8]">&amp;</span>
              {inv.bride_name}
            </m.h1>
            {mainDate && (
              <m.p initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.5 } }} className="text-sm tracking-widest text-[#c9a9b6]">
                {formatDate(mainDate)}
              </m.p>
            )}
            <m.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.65 } }} className="mt-4 space-y-1">
              <p className="text-xs uppercase tracking-[0.25em] text-[#c9a9b6]">Kepada Yth. Bapak/Ibu/Saudara/i</p>
              <p className="font-display text-2xl text-[#fbeff4]">{guestName || 'Tamu Undangan'}</p>
            </m.div>
            <m.button
              type="button"
              onClick={() => setOpened(true)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.8 } }}
              whileTap={{ scale: 0.97 }}
              className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#e8a4b8] px-7 py-3.5 text-sm font-bold text-[#3b1626] shadow-[0_10px_40px_-10px_rgba(232,164,184,0.7)] transition-transform hover:scale-[1.03]"
            >
              <MailOpen className="size-4" aria-hidden />
              Buka Undangan
            </m.button>
          </m.div>
        )}
      </AnimatePresence>

      {/* ---------------- Isi ---------------- */}
      {/* Sebelum sampul dibuka, isi disembunyikan agar tidak tembus di belakang sampul transparan. */}
      <div className={opened ? 'relative z-10' : 'invisible relative z-10 max-h-dvh overflow-hidden'} aria-hidden={!opened}>
        {/* Hero */}
        <section className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 py-20 text-center">
          <Reveal>
            <p className="text-xs uppercase tracking-[0.35em] text-[#d9b878]">Kami Menikah</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h2 className="font-display text-5xl leading-tight text-[#fbeff4] sm:text-7xl">
              {inv.groom_name}
              <span className="mx-3 text-[#e8a4b8]">&amp;</span>
              {inv.bride_name}
            </h2>
          </Reveal>
          {mainDate && (
            <Reveal delay={0.2}>
              <p className="text-base tracking-[0.2em] text-[#c9a9b6]">
                {weekdayOf(mainDate)}, {formatDate(mainDate)}
              </p>
            </Reveal>
          )}
          <Countdown target={target} />
        </section>

        {/* Kutipan */}
        {inv.quote_text && (
          <section className="mx-auto max-w-2xl px-6 py-16 text-center">
            <Reveal>
              <Heart className="mx-auto size-6 text-[#e8a4b8]" aria-hidden />
              <blockquote className="mt-6 font-display text-lg italic leading-relaxed text-[#eed7e0] sm:text-xl">
                “{inv.quote_text}”
              </blockquote>
              {inv.quote_source && <p className="mt-4 text-sm font-semibold tracking-widest text-[#d9b878]">{inv.quote_source}</p>}
            </Reveal>
          </section>
        )}

        {/* Mempelai */}
        <section className="mx-auto max-w-4xl px-6 py-16">
          <Reveal className="text-center">
            <p className="text-xs uppercase tracking-[0.35em] text-[#d9b878]">Mempelai</p>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#c9a9b6]">
              Dengan memohon rahmat dan ridha Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan putra-putri kami.
            </p>
          </Reveal>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            <PersonCard role="Mempelai Pria" nickname={inv.groom_name} full={inv.groom_full} parents={inv.groom_parents} />
            <PersonCard role="Mempelai Wanita" nickname={inv.bride_name} full={inv.bride_full} parents={inv.bride_parents} />
          </div>
        </section>

        {/* Acara */}
        {inv.events.length > 0 && (
          <section className="mx-auto max-w-4xl px-6 py-16">
            <Reveal className="text-center">
              <p className="text-xs uppercase tracking-[0.35em] text-[#d9b878]">Rangkaian Acara</p>
            </Reveal>
            <div className="mt-10 grid gap-6 sm:grid-cols-2">
              {inv.events.map((ev, i) => (
                <EventCard key={i} ev={ev} />
              ))}
            </div>
          </section>
        )}

        {/* RSVP */}
        {rsvp && (
          <section className="mx-auto max-w-2xl px-6 py-16 text-center">
            <Reveal>
              <p className="text-xs uppercase tracking-[0.35em] text-[#d9b878]">Konfirmasi Kehadiran</p>
              <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[#c9a9b6]">
                Mohon konfirmasi kehadiran {guestName ? <strong className="text-[#fbeff4]">{guestName}</strong> : 'Anda'} agar kami dapat mempersiapkan acara dengan baik.
              </p>
              <a
                href={rsvp}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#25d366] px-7 py-3.5 text-sm font-bold text-[#0b3b22] shadow-[0_10px_40px_-12px_rgba(37,211,102,0.6)] transition-transform hover:scale-[1.03]"
              >
                <MessageCircle className="size-4" aria-hidden />
                Konfirmasi via WhatsApp
              </a>
            </Reveal>
          </section>
        )}

        {/* Penutup */}
        <footer className="px-6 pb-16 pt-10 text-center">
          <Reveal>
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#c9a9b6]">
              Merupakan suatu kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.
            </p>
            <p className="mt-6 text-xs uppercase tracking-[0.3em] text-[#d9b878]">Hormat kami</p>
            <Float>
              <p className="mt-2 font-display text-3xl text-[#fbeff4]">{inv.groom_name} &amp; {inv.bride_name}</p>
            </Float>
            <p className="mt-10 text-xs text-[#8d6f7e]">
              Undangan digital dibuat dengan{' '}
              <Link to="/" className="font-semibold text-[#e8a4b8] hover:underline">
                Serasi
              </Link>
            </p>
          </Reveal>
        </footer>
      </div>
    </div>
  )
}

function Countdown({ target }: { target: Date | null }) {
  const cd = useCountdown(target)
  if (!cd) return null
  if (cd.passed) {
    return (
      <Reveal delay={0.3}>
        <p className="rounded-full border border-[#d9b878]/40 px-5 py-2 text-sm font-semibold text-[#d9b878]">Hari bahagia telah tiba 🎉</p>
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
    <Reveal delay={0.3}>
      <div className="mt-2 flex gap-3 sm:gap-4" role="timer" aria-label="Hitung mundur menuju hari pernikahan">
        {parts.map((p) => (
          <div key={p.label} className="flex w-[4.4rem] flex-col items-center rounded-2xl border border-[#e8a4b8]/25 bg-[#fbeff4]/5 px-2 py-3 backdrop-blur-sm sm:w-20">
            <span className="font-num text-2xl font-bold text-[#fbeff4] tabular sm:text-3xl">{String(p.value).padStart(2, '0')}</span>
            <span className="mt-1 text-[0.65rem] uppercase tracking-widest text-[#c9a9b6]">{p.label}</span>
          </div>
        ))}
      </div>
    </Reveal>
  )
}

function PersonCard({ role, nickname, full, parents }: { role: string; nickname: string; full: string; parents: string }) {
  return (
    <Reveal>
      <div className="rounded-3xl border border-[#e8a4b8]/20 bg-[#fbeff4]/5 p-8 text-center backdrop-blur-sm">
        <p className="text-[0.65rem] uppercase tracking-[0.3em] text-[#d9b878]">{role}</p>
        <p className="mt-3 font-display text-3xl text-[#fbeff4]">{nickname}</p>
        {full && <p className="mt-2 text-sm font-semibold text-[#eed7e0]">{full}</p>}
        {parents && <p className="mt-3 text-sm leading-relaxed text-[#c9a9b6]">{parents}</p>}
      </div>
    </Reveal>
  )
}

function EventCard({ ev }: { ev: InvitationEvent }) {
  const time = ev.time_start ? `${ev.time_start}${ev.time_end ? ` – ${ev.time_end}` : ''} WIB` : null
  return (
    <Reveal>
      <div className="flex h-full flex-col rounded-3xl border border-[#e8a4b8]/20 bg-[#fbeff4]/5 p-8 text-center backdrop-blur-sm">
        <p className="font-display text-2xl text-[#fbeff4]">{ev.name}</p>
        <div className="mt-5 space-y-2.5 text-sm text-[#eed7e0]">
          {ev.date && (
            <p className="flex items-center justify-center gap-2">
              <CalendarDays className="size-4 text-[#d9b878]" aria-hidden />
              {weekdayOf(ev.date)}, {formatDate(ev.date)}
            </p>
          )}
          {time && (
            <p className="flex items-center justify-center gap-2">
              <Clock3 className="size-4 text-[#d9b878]" aria-hidden />
              {time}
            </p>
          )}
          {ev.venue && (
            <p className="flex items-center justify-center gap-2 font-semibold">
              <MapPin className="size-4 text-[#d9b878]" aria-hidden />
              {ev.venue}
            </p>
          )}
          {ev.address && <p className="text-[#c9a9b6]">{ev.address}</p>}
        </div>
        {ev.maps_url && (
          <a
            href={ev.maps_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-auto mt-6 inline-flex items-center gap-2 rounded-full border border-[#e8a4b8]/40 px-5 py-2.5 text-sm font-semibold text-[#e8a4b8] transition-colors hover:bg-[#e8a4b8]/10"
          >
            <MapPin className="size-4" aria-hidden />
            Lihat Lokasi
          </a>
        )}
      </div>
    </Reveal>
  )
}
