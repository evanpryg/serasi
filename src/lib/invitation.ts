import { z } from 'zod'
import type { Invitation, InvitationEvent, Wedding } from './database.types'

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
})

export type InvitationFormInput = z.input<typeof invitationSchema>
export type InvitationFormValues = z.output<typeof invitationSchema>

// ---------------------------------------------------------------------------
// Nilai awal dari profil pernikahan
// ---------------------------------------------------------------------------

export const DEFAULT_QUOTE = {
  text: 'Dan di antara tanda-tanda (kebesaran)-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.',
  source: 'QS. Ar-Rum: 21',
}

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
  }
}

// ---------------------------------------------------------------------------
// Link & teks bagikan (WhatsApp)
// ---------------------------------------------------------------------------

export function invitationUrl(slug: string, guestName?: string): string {
  const base = `${window.location.origin}/u/${slug}`
  if (!guestName?.trim()) return base
  const to = encodeURIComponent(guestName.trim()).replace(/%20/g, '+')
  return `${base}?to=${to}`
}

/** Teks undangan siap kirim via WhatsApp, mengikuti format undangan digital pada umumnya. */
export function shareText(inv: Pick<Invitation, 'slug' | 'groom_name' | 'bride_name'>, guestName: string): string {
  const name = guestName.trim() || 'Bapak/Ibu/Saudara/i'
  return [
    'Kepada Yth.',
    'Bapak/Ibu/Saudara/i',
    `*${name}*`,
    '_______',
    '',
    'Tanpa mengurangi rasa hormat, perkenankan kami mengundang Bapak/Ibu/Saudara/i, teman sekaligus sahabat, untuk menghadiri acara pernikahan kami.',
    '',
    'Berikut link undangan kami, untuk info lengkap dari acara, bisa kunjungi:',
    '',
    invitationUrl(inv.slug, guestName),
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
  const msg = `Halo ${coupleLabel}, saya ${guestName || '...'} ingin konfirmasi kehadiran di acara pernikahan kalian. 🎉`
  return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`
}

// ---------------------------------------------------------------------------
// Util tampilan
// ---------------------------------------------------------------------------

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
