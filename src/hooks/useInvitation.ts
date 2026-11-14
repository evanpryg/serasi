import { useCallback, useEffect, useState } from 'react'
import { db, supabase } from '@/lib/supabase'
import { getCurrentDemoAccount } from '@/lib/demoData'
import { findDemoInvitationBySlug, getDemoInvitation, saveDemoInvitation } from '@/lib/demoStore'
import { normalizeEvents, type InvitationFormValues } from '@/lib/invitation'
import type { Invitation } from '@/lib/database.types'

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }

/** Slug sudah dipakai workspace lain (unique constraint `invitations_slug_unique`). */
export class SlugTakenError extends Error {
  constructor() {
    super('Alamat undangan ini sudah dipakai pasangan lain. Coba tambahkan angka atau kata lain.')
    this.name = 'SlugTakenError'
  }
}

function normalize(row: Invitation): Invitation {
  return { ...row, events: normalizeEvents(row.events) }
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
      const { data, error } = await db()
        .from('invitations')
        .upsert({ wedding_id: weddingId, ...values }, { onConflict: 'wedding_id' })
        .select()
        .single()
      if (error) {
        if (error.code === '23505') throw new SlugTakenError()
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

export function usePublicInvitation(slug: string | undefined) {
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
        setState({ status: 'ready', data: normalize(demoInv) })
        return
      }
      if (!supabase) {
        setState({ status: 'not_found' })
        return
      }
      const { data, error } = await supabase.from('invitations').select('*').eq('slug', slug).eq('is_published', true).maybeSingle()
      if (cancelled) return
      if (error || !data) {
        setState({ status: 'not_found' })
        return
      }
      setState({ status: 'ready', data: normalize(data) })
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [slug])

  return state
}
