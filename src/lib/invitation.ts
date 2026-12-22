import { z } from 'zod'
import { DEFAULT_THEME, normalizeTheme } from './invitationTheme'
import type { Invitation, InvitationEvent, InvitationGift, InvitationPhotos, InvitationStory, Wedding } from './database.types'

// ---------------------------------------------------------------------------
// Slug
// ---------------------------------------------------------------------------

/** "Wahid & Mifta" → "wahid-mifta". Hanya a-z, 0-9, dan strip (sama dengan check di database). */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/

// ---------------------------------------------------------------------------
// Skema form (dipakai halaman pengelolaan undangan)
// ---------------------------------------------------------------------------

const text = (max: number) => z.string().trim().max(max, `Maksimal ${max} karakter.`)

export const invitationEventSchema = z.object({
  name: text(60).min(1, 'Nama acara wajib diisi.'),
  date: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .refine((v) => v == null || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Tanggal belum valid.'),
  time_start: z.string().transform((v) => (v === '' ? null : v)).nullable(),
  time_end: z.string().transform((v) => (v === '' ? null : v)).nullable(),
  venue: text(120),
  address: text(240),
  maps_url: text(500).refine((v) => v === '' || /^https?:\/\//.test(v), 'Link harus diawali https://'),
})

export const invitationStorySchema = z.object({
  title: text(80).min(1, 'Judul babak wajib diisi, contoh: Awal Bertemu - Juli 2017.'),
  text: text(600).min(1, 'Ceritanya wajib diisi.'),
})

export const invitationGiftSchema = z.object({
  bank: text(40).min(1, 'Nama bank / e-wallet wajib diisi.'),
  number: z.string().trim().min(1, 'Nomor rekening wajib diisi.').max(40).regex(/^[0-9 -]+$/, 'Hanya angka, spasi, dan strip.'),
  holder: text(80).min(1, 'Nama pemilik rekening wajib diisi.'),
})

/** Path foto di bucket `invitation-photos`, atau data URL pada akun demo. */
const photoPath = z.string().max(600_000)

export const invitationSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Minimal 3 karakter.')
    .max(60, 'Maksimal 60 karakter.')
    .regex(SLUG_RE, 'Hanya huruf kecil, angka, dan strip. Contoh: wahid-mifta'),
  groom_name: text(80).min(1, 'Nama panggilan mempelai pria wajib diisi.'),
  groom_full: text(120),
  groom_parents: text(160),
  bride_name: text(80).min(1, 'Nama panggilan mempelai wanita wajib diisi.'),
  bride_full: text(120),
  bride_parents: text(160),
  quote_text: text(600),
  quote_source: text(120),
  events: z.array(invitationEventSchema).max(4, 'Maksimal 4 acara.'),
  rsvp_whatsapp: z.string().trim().regex(/^[0-9+]{0,20}$/, 'Hanya angka, contoh: 6281234567890.'),
  photos: z.object({ cover: photoPath, groom: photoPath, bride: photoPath, couple: photoPath, closing: photoPath }),
  gallery: z.array(photoPath).max(12, 'Maksimal 12 foto galeri.'),
  story: z.array(invitationStorySchema).max(6, 'Maksimal 6 babak cerita.'),
  gifts: z.array(invitationGiftSchema).max(4, 'Maksimal 4 rekening.'),
  gift_address: text(240),
  groom_instagram: text(64).transform((v) => v.replace(/^@+/, '')),
  bride_instagram: text(64).transform((v) => v.replace(/^@+/, '')),
  music_url: text(500).refine((v) => v === '' || /^https?:\/\//.test(v), 'Link harus diawali https://'),
  theme: z.object({ flower: z.string(), paper: z.string(), accent: z.string(), wood: z.string() }).transform(normalizeTheme),
})

export type InvitationFormInput = z.input<typeof invitationSchema>
export type InvitationFormValues = z.output<typeof invitationSchema>

// ---------------------------------------------------------------------------
// Nilai awal dari profil pernikahan
// ---------------------------------------------------------------------------

export const DEFAULT_QUOTE = {
  text: 'Dan di antara tanda-tanda kekuasaan-Nya diciptakan-Nya untukmu pasangan hidup dari jenismu sendiri supaya kamu dapat ketenangan hati dan dijadikannya kasih sayang di antara kamu. Sesungguhnya yang demikian menjadi tanda-tanda kebesaran-Nya bagi orang-orang yang berpikir.',
  source: 'QS. Ar-Rum Ayat 21',
}

export const EMPTY_PHOTOS: InvitationPhotos = { cover: '', groom: '', bride: '', couple: '', closing: '' }

/** Tebak dua nama panggilan dari "Wahid & Mifta" / judul workspace. */
export function splitCoupleNames(wedding: Pick<Wedding, 'title' | 'partner_names'>): [string, string] {
  const source = wedding.partner_names || wedding.title
  const parts = source.split(/\s*(?:&|dan|\+)\s*/i).map((s) => s.trim()).filter(Boolean)
  return [parts[0] ?? '', parts[1] ?? '']
}

export function defaultInvitationInput(wedding: Wedding): InvitationFormInput {
  const [a, b] = splitCoupleNames(wedding)
  return {
    slug: slugify([a, b].filter(Boolean).join('-')) || slugify(wedding.title),
    groom_name: a,
    groom_full: '',
    groom_parents: '',
    bride_name: b,
    bride_full: '',
    bride_parents: '',
    quote_text: DEFAULT_QUOTE.text,
    quote_source: DEFAULT_QUOTE.source,
    events: [
      { name: 'Akad Nikah', date: wedding.wedding_date ?? '', time_start: '08:00', time_end: '10:00', venue: '', address: '', maps_url: '' },
      { name: 'Resepsi', date: wedding.wedding_date ?? '', time_start: '11:00', time_end: '14:00', venue: '', address: '', maps_url: '' },
    ],
    rsvp_whatsapp: '',
    photos: { ...EMPTY_PHOTOS },
    gallery: [],
    story: [],
    gifts: [],
    gift_address: '',
    groom_instagram: '',
    bride_instagram: '',
    music_url: '',
    theme: { ...DEFAULT_THEME },
  }
}

export function invitationToFormInput(inv: Invitation): InvitationFormInput {
  return {
    slug: inv.slug,
    groom_name: inv.groom_name,
    groom_full: inv.groom_full,
    groom_parents: inv.groom_parents,
    bride_name: inv.bride_name,
    bride_full: inv.bride_full,
    bride_parents: inv.bride_parents,
    quote_text: inv.quote_text,
    quote_source: inv.quote_source,
    events: inv.events.map((e) => ({ ...e, date: e.date ?? '', time_start: e.time_start ?? '', time_end: e.time_end ?? '' })),
    rsvp_whatsapp: inv.rsvp_whatsapp,
    photos: { ...EMPTY_PHOTOS, ...inv.photos },
    gallery: inv.gallery,
    story: inv.story,
    gifts: inv.gifts,
    gift_address: inv.gift_address,
    groom_instagram: inv.groom_instagram,
    bride_instagram: inv.bride_instagram,
    music_url: inv.music_url,
    theme: normalizeTheme(inv.theme),
  }
}

/** Isian form yang belum disimpan → undangan untuk pratinjau. Tanpa id (tidak menyentuh ucapan tamu) dan tanpa musik. */
export function draftInvitation(v: InvitationFormInput): Invitation {
  return {
    ...v,
    id: '',
    wedding_id: '',
    created_at: '',
    updated_at: '',
    is_published: false,
    groom_name: v.groom_name.trim() || 'Pria',
    bride_name: v.bride_name.trim() || 'Wanita',
    events: normalizeEvents(v.events),
    photos: normalizePhotos(v.photos),
    gallery: normalizeGallery(v.gallery),
    story: normalizeStory(v.story),
    gifts: normalizeGifts(v.gifts),
    theme: normalizeTheme(v.theme),
    music_url: '',
  }
}

// ---------------------------------------------------------------------------
// Link & teks bagikan (WhatsApp)
// ---------------------------------------------------------------------------

const NAME_MAX = 80

/** Rapikan nama tamu: buang karakter kontrol dan spasi ganda, batasi panjangnya. */
export function cleanGuestName(raw: string | null | undefined): string {
  return (raw ?? '')
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX)
    .trim()
}

/** Nama tamu dari ?to=… pada link undangan. */
export function guestNameFrom(params: URLSearchParams): string {
  return cleanGuestName(params.get('to'))
}

/** Sapaan di dalam kalimat: nama tamunya, atau sapaan umum bila link tanpa nama. */
export function guestAddress(guestName: string): string {
  return guestName || 'Bapak/Ibu/Saudara/i'
}

/** Link undangan khusus satu tamu: /u/wahid-mifta?to=Andi+Frimawan */
export function invitationUrl(slug: string, guestName?: string): string {
  const base = `${window.location.origin}/u/${slug}`
  const name = cleanGuestName(guestName)
  if (!name) return base
  // Tanda kurung, petik, dan titik penutup ikut disandikan: aplikasi chat memotongnya dari ujung link ("Andi, S.T.").
  const to = encodeURIComponent(name)
    .replace(/%20/g, '+')
    .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/\.$/, '%2E')
  return `${base}?to=${to}`
}

/** Link untuk pasangan sendiri: draf ikut tampil dan foto kosong diisi foto contoh. Jangan dibagikan ke tamu. */
export function invitationPreviewUrl(slug: string): string {
  return `${invitationUrl(slug, 'Nama Tamu')}&pratinjau=1`
}

/** Teks undangan siap kirim via WhatsApp, mengikuti format undangan digital pada umumnya. */
export function shareText(inv: Pick<Invitation, 'slug' | 'groom_name' | 'bride_name'>, guestName: string): string {
  const name = cleanGuestName(guestName)
  return [
    'Kepada Yth.',
    'Bapak/Ibu/Saudara/i',
    ...(name ? [`*${name}*`] : []),
    '_______',
    '',
    `Tanpa mengurangi rasa hormat, perkenankan kami mengundang ${guestAddress(name)} untuk menghadiri acara pernikahan kami.`,
    '',
    'Berikut link undangan kami, untuk info lengkap dari acara, bisa kunjungi:',
    '',
    invitationUrl(inv.slug, name),
    '',
    'Merupakan suatu kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan untuk hadir dan memberikan doa restu.',
    '',
    'Terima Kasih',
    '',
    'Hormat kami,',
    `*${inv.groom_name} & ${inv.bride_name}*`,
  ].join('\n')
}

export function waShareLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}

/** Link konfirmasi kehadiran ke nomor pasangan. */
export function rsvpLink(whatsapp: string, guestName: string, coupleLabel: string): string | null {
  const num = whatsapp.replace(/[^0-9]/g, '')
  if (!num) return null
  const msg = `Halo ${coupleLabel}, saya ${guestName || '...'} ingin konfirmasi kehadiran di acara pernikahan kalian.`
  return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`
}

// ---------------------------------------------------------------------------
// Util tampilan
// ---------------------------------------------------------------------------

const str = (v: unknown): string => (typeof v === 'string' ? v : '')

export function normalizePhotos(raw: unknown): InvitationPhotos {
  const o = typeof raw === 'object' && raw != null ? (raw as Record<string, unknown>) : {}
  return { cover: str(o.cover), groom: str(o.groom), bride: str(o.bride), couple: str(o.couple), closing: str(o.closing) }
}

export function normalizeGallery(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string' && v !== '') : []
}

export function normalizeStory(raw: unknown): InvitationStory[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((e): e is Record<string, unknown> => typeof e === 'object' && e != null)
    .map((e) => ({ title: str(e.title), text: str(e.text) }))
    .filter((e) => e.title || e.text)
}

export function normalizeGifts(raw: unknown): InvitationGift[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((e): e is Record<string, unknown> => typeof e === 'object' && e != null)
    .map((e) => ({ bank: str(e.bank), number: str(e.number), holder: str(e.holder) }))
    .filter((e) => e.bank || e.number)
}

/** Link "Save The Date" → Google Calendar. */
export function calendarLink(inv: Pick<Invitation, 'groom_name' | 'bride_name'>, ev: InvitationEvent): string | null {
  if (!ev.date) return null
  const d = ev.date.replace(/-/g, '')
  const start = (ev.time_start ?? '08:00').replace(':', '') + '00'
  const end = (ev.time_end ?? ev.time_start ?? '10:00').replace(':', '') + '00'
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Pernikahan ${inv.groom_name} & ${inv.bride_name}`,
    dates: `${d}T${start}/${d}T${end}`,
    details: `Undangan pernikahan ${inv.groom_name} & ${inv.bride_name}`,
    location: [ev.venue, ev.address].filter(Boolean).join(', '),
    ctz: 'Asia/Jakarta',
  })
  return `https://calendar.google.com/calendar/render?${p.toString()}`
}

export function normalizeEvents(raw: unknown): InvitationEvent[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((e): e is Record<string, unknown> => typeof e === 'object' && e != null)
    .map((e) => ({
      name: typeof e.name === 'string' ? e.name : '',
      date: typeof e.date === 'string' && e.date ? e.date : null,
      time_start: typeof e.time_start === 'string' && e.time_start ? e.time_start : null,
      time_end: typeof e.time_end === 'string' && e.time_end ? e.time_end : null,
      venue: typeof e.venue === 'string' ? e.venue : '',
      address: typeof e.address === 'string' ? e.address : '',
      maps_url: typeof e.maps_url === 'string' ? e.maps_url : '',
    }))
}
