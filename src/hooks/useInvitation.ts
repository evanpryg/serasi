import { useCallback, useEffect, useState } from 'react'
import { db, supabase } from '@/lib/supabase'
import { getCurrentDemoAccount } from '@/lib/demoData'
import { addDemoWish, deleteDemoWish, findDemoInvitationBySlug, getDemoInvitation, getDemoWishes, saveDemoInvitation } from '@/lib/demoStore'
import { normalizeEvents, normalizeGallery, normalizeGifts, normalizePhotos, normalizeStory, type InvitationFormValues } from '@/lib/invitation'
import { normalizeTheme } from '@/lib/invitationTheme'
import { withSamplePhotos } from '@/lib/invitationSamples'
import type { Invitation, InvitationWish } from '@/lib/database.types'

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }

/** Slug sudah dipakai workspace lain (unique constraint `invitations_slug_unique`). */
export class SlugTakenError extends Error {
  constructor() {
    super('Link undangan ini sudah dipakai pasangan lain. Coba tambahkan angka atau kata lain.')
    this.name = 'SlugTakenError'
  }
}

/** Kolom `theme` belum ada: migration 000016 belum dijalankan di database. */
function isMissingThemeColumn(error: { code?: string; message?: string }) {
  return (error.code === 'PGRST204' || error.code === '42703') && /\btheme\b/.test(error.message ?? '')
}

function normalize(row: Invitation): Invitation {
  return {
    ...row,
    events: normalizeEvents(row.events),
    photos: normalizePhotos(row.photos),
    gallery: normalizeGallery(row.gallery),
    story: normalizeStory(row.story),
    gifts: normalizeGifts(row.gifts),
    gift_address: typeof row.gift_address === 'string' ? row.gift_address : '',
    groom_instagram: typeof row.groom_instagram === 'string' ? row.groom_instagram : '',
    bride_instagram: typeof row.bride_instagram === 'string' ? row.bride_instagram : '',
    music_url: typeof row.music_url === 'string' ? row.music_url : '',
    theme: normalizeTheme(row.theme),
  }
}

// ---------------------------------------------------------------------------
// Pengelolaan undangan (halaman /app/undangan)
// ---------------------------------------------------------------------------
export function useInvitationData(weddingId: string) {
  const [state, setState] = useState<Load<Invitation | null>>({ status: 'loading' })

  const load = useCallback(async () => {
    const demo = getCurrentDemoAccount()
    if (demo) {
      setState({ status: 'ready', data: getDemoInvitation(demo.id) })
      return
    }
    // Selalu disaring wedding_id, jangan mengandalkan RLS untuk menemukan undangan sendiri.
    const { data, error } = await db().from('invitations').select('*').eq('wedding_id', weddingId).maybeSingle()
    if (error) {
      setState({ status: 'error' })
      return
    }
    setState({ status: 'ready', data: data ? normalize(data) : null })
  }, [weddingId])

  useEffect(() => {
    void load()
  }, [load])

  /** Simpan form (buat baru jika belum ada). is_published dipertahankan kecuali diubah lewat setPublished. */
  const save = useCallback(
    async (values: InvitationFormValues): Promise<Invitation> => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        const curr = getDemoInvitation(demo.id)
        const saved = saveDemoInvitation(demo.id, { wedding_id: weddingId, is_published: curr?.is_published ?? false, ...values })
        setState({ status: 'ready', data: saved })
        return saved
      }
      const upsert = (row: Omit<InvitationFormValues, 'theme'> & Partial<Pick<InvitationFormValues, 'theme'>>) =>
        db()
          .from('invitations')
          .upsert({ wedding_id: weddingId, ...row }, { onConflict: 'wedding_id' })
          .select()
          .single()
      let { data, error } = await upsert(values)
      if (error && isMissingThemeColumn(error)) {
        // Isi undangan tetap disimpan; halaman pengelola memberi tahu bahwa warnanya belum ikut.
        const { theme: _theme, ...rest } = values
        ;({ data, error } = await upsert(rest))
      }
      if (error || !data) {
        if (error?.code === '23505') throw new SlugTakenError()
        throw error
      }
      const saved = normalize(data)
      setState({ status: 'ready', data: saved })
      return saved
    },
    [weddingId],
  )

  const setPublished = useCallback(
    async (inv: Invitation, isPublished: boolean): Promise<void> => {
      const demo = getCurrentDemoAccount()
      if (demo) {
        const { id: _id, created_at: _c, updated_at: _u, ...rest } = inv
        const saved = saveDemoInvitation(demo.id, { ...rest, is_published: isPublished })
        setState({ status: 'ready', data: saved })
        return
      }
      const { data, error } = await db().from('invitations').update({ is_published: isPublished }).eq('id', inv.id).select().single()
      if (error) throw error
      setState({ status: 'ready', data: normalize(data) })
    },
    [],
  )

  return { state, reload: load, save, setPublished }
}

// ---------------------------------------------------------------------------
// Halaman publik /u/:slug (tanpa login)
// ---------------------------------------------------------------------------
export type PublicInvitation = { status: 'loading' } | { status: 'not_found' } | { status: 'ready'; data: Invitation }

/** Fungsi baca lewat link belum ada: migration 000018 belum dijalankan, jadi tabelnya masih dibaca langsung. */
function isMissingFunction(error: { code?: string } | null) {
  return error?.code === 'PGRST202'
}

/** Satu undangan terbit. Tabelnya sendiri tertutup untuk tamu, supaya daftar semua undangan tidak bisa diambil.
 * GET: dicoba ulang otomatis oleh supabase-js bila jaringan tamu putus sesaat (POST tidak). */
async function fetchPublished(slug: string): Promise<Invitation | null> {
  const viaLink = await db().rpc('get_published_invitation', { p_slug: slug }, { get: true }).maybeSingle()
  if (!isMissingFunction(viaLink.error)) return viaLink.data
  const { data } = await db().from('invitations').select('*').eq('slug', slug).eq('is_published', true).maybeSingle()
  return data
}

/** Apakah yang membuka adalah anggota workspace-nya (RLS: `weddings` hanya terbaca anggota). */
async function isMember(weddingId: string): Promise<boolean> {
  if (!supabase) return false
  const { data } = await supabase.from('weddings').select('id').eq('id', weddingId).maybeSingle()
  return data != null
}

/**
 * preview = dibuka pasangan dari halaman pengelola: draf ikut tampil dan foto kosong diisi foto contoh.
 * Tamu yang memakai link pratinjau tetap melihat undangan biasa, karena keanggotaan diperiksa.
 */
export function usePublicInvitation(slug: string | undefined, preview = false) {
  const [state, setState] = useState<PublicInvitation>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    async function run() {
      if (!slug) {
        setState({ status: 'not_found' })
        return
      }
      // Pratinjau akun demo: undangan tersimpan di browser ini, tidak lewat database.
      const demoInv = findDemoInvitationBySlug(slug)
      if (demoInv) {
        const data = normalize(demoInv)
        setState({ status: 'ready', data: preview ? withSamplePhotos(data) : data })
        return
      }
      if (!supabase) {
        setState({ status: 'not_found' })
        return
      }
      if (preview) {
        const { data } = await supabase.from('invitations').select('*').eq('slug', slug).maybeSingle()
        if (data && (await isMember(data.wedding_id))) {
          if (!cancelled) setState({ status: 'ready', data: withSamplePhotos(normalize(data)) })
          return
        }
      }
      const data = await fetchPublished(slug)
      if (cancelled) return
      if (!data) {
        setState({ status: 'not_found' })
        return
      }
      setState({ status: 'ready', data: normalize(data) })
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [slug, preview])

  return state
}

// ---------------------------------------------------------------------------
// Ucapan & doa tamu ("Doa & Ucapan")
// ---------------------------------------------------------------------------

/** Undangan demo disimpan dengan id `inv_<akun>` di localStorage — ucapannya juga. */
const isDemoInvitationId = (id: string) => id.startsWith('inv_')

export type WishInput = Pick<InvitationWish, 'name' | 'attendance' | 'message'>

export function useInvitationWishes(invitationId: string | null) {
  const [state, setState] = useState<Load<InvitationWish[]>>({ status: 'loading' })

  const load = useCallback(async () => {
    if (!invitationId) {
      setState({ status: 'ready', data: [] })
      return
    }
    if (isDemoInvitationId(invitationId)) {
      setState({ status: 'ready', data: getDemoWishes(invitationId) })
      return
    }
    if (!supabase) {
      setState({ status: 'ready', data: [] })
      return
    }
    let { data, error } = await supabase.rpc('get_invitation_wishes', { p_invitation_id: invitationId }, { get: true })
    if (isMissingFunction(error)) {
      ;({ data, error } = await supabase
        .from('invitation_wishes')
        .select('*')
        .eq('invitation_id', invitationId)
        .order('created_at', { ascending: false })
        .limit(300))
    }
    if (error || !data) {
      setState({ status: 'error' })
      return
    }
    setState({ status: 'ready', data })
  }, [invitationId])

  useEffect(() => {
    void load()
  }, [load])

  const add = useCallback(
    async (input: WishInput): Promise<void> => {
      if (!invitationId) return
      if (isDemoInvitationId(invitationId)) {
        const wish = addDemoWish(invitationId, input)
        setState((s) => (s.status === 'ready' ? { status: 'ready', data: [wish, ...s.data] } : s))
        return
      }
      if (!supabase) throw new Error('Tidak terhubung ke server.')
      let { data, error } = await supabase.rpc('add_invitation_wish', {
        p_invitation_id: invitationId,
        p_name: input.name,
        p_attendance: input.attendance,
        p_message: input.message,
      })
      if (isMissingFunction(error)) {
        ;({ data, error } = await supabase.from('invitation_wishes').insert({ invitation_id: invitationId, ...input }).select().single())
      }
      if (error || !data) throw error ?? new Error('Ucapan tidak tersimpan.')
      const wish = data
      setState((s) => (s.status === 'ready' ? { status: 'ready', data: [wish, ...s.data] } : s))
    },
    [invitationId],
  )

  /** Moderasi oleh anggota workspace (dari halaman kelola undangan). */
  const remove = useCallback(
    async (wishId: string): Promise<void> => {
      if (!invitationId) return
      if (isDemoInvitationId(invitationId)) {
        deleteDemoWish(invitationId, wishId)
      } else {
        const { error } = await db().from('invitation_wishes').delete().eq('id', wishId)
        if (error) throw error
      }
      setState((s) => (s.status === 'ready' ? { status: 'ready', data: s.data.filter((w) => w.id !== wishId) } : s))
    },
    [invitationId],
  )

  return { state, add, remove, reload: load }
}
