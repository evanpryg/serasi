import { useCallback, useEffect, useRef, useState } from 'react'
import { db } from '@/lib/supabase'
import { getCurrentDemoAccount } from '@/lib/demoData'
import type { CurhatMessage } from '@/lib/database.types'

const PAGE = 40

export type ChatMessage = Pick<CurhatMessage, 'id' | 'role' | 'content' | 'created_at'> & { streaming?: boolean }

export type CurhatRequestContext = {
  name: string
  partnerName?: string
  side?: 'cpp' | 'cpw' | null
  weddingDate?: string | null
  notes?: string
}

type Status = 'loading' | 'ready' | 'error' | 'demo'

const COLUMNS = 'id, role, content, created_at'

/**
 * Riwayat & pengiriman pesan teman curhat. Riwayat dibaca langsung dari Supabase
 * (RLS: hanya milik sendiri); balasan AI di-stream dari /api/curhat.
 */
export function useCurhat() {
  const [status, setStatus] = useState<Status>(() => (getCurrentDemoAccount() ? 'demo' : 'loading'))
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const loadLatest = useCallback(async () => {
    if (getCurrentDemoAccount()) return
    const { data, error: e } = await db().from('curhat_messages').select(COLUMNS).order('created_at', { ascending: false }).limit(PAGE)
    if (e) {
      setStatus('error')
      return
    }
    setMessages((data ?? []).slice().reverse() as ChatMessage[])
    setHasMore((data ?? []).length === PAGE)
    setStatus('ready')
  }, [])

  useEffect(() => {
    void loadLatest()
    return () => abortRef.current?.abort()
  }, [loadLatest])

  const loadOlder = useCallback(async () => {
    const oldest = messages[0]
    if (!oldest || loadingOlder) return
    setLoadingOlder(true)
    const { data, error: e } = await db()
      .from('curhat_messages')
      .select(COLUMNS)
      .lt('created_at', oldest.created_at)
      .order('created_at', { ascending: false })
      .limit(PAGE)
    setLoadingOlder(false)
    if (e) return setError('Riwayat lama belum bisa dimuat. Coba lagi.')
    setMessages((prev) => [...((data ?? []).slice().reverse() as ChatMessage[]), ...prev])
    setHasMore((data ?? []).length === PAGE)
  }, [messages, loadingOlder])

  const send = useCallback(
    async (text: string, context: CurhatRequestContext) => {
      const message = text.trim()
      if (!message || sending || status !== 'ready') return false
      setError(null)
      setSending(true)
      const now = new Date().toISOString()
      const replyId = `reply-${Date.now()}`
      setMessages((prev) => [
        ...prev,
        { id: `me-${Date.now()}`, role: 'user', content: message, created_at: now },
        { id: replyId, role: 'assistant', content: '', created_at: now, streaming: true },
      ])

      const controller = new AbortController()
      abortRef.current = controller
      try {
        const { data } = await db().auth.getSession()
        const token = data.session?.access_token
        if (!token) throw new Error('Sesi berakhir, silakan masuk lagi')

        const res = await fetch('/api/curhat', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
          body: JSON.stringify({ message, context }),
          signal: controller.signal,
        })
        if (!res.ok || !res.body) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null
          throw new Error(body?.error ?? 'Sera belum bisa membalas. Coba lagi sebentar.')
        }

        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          const chunk = decoder.decode(value, { stream: true })
          if (chunk) setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, content: m.content + chunk } : m)))
        }
        setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, streaming: false } : m)))
        return true
      } catch (e) {
        if (controller.signal.aborted) return false
        setError((e as Error).message || 'Sera belum bisa membalas. Coba lagi sebentar.')
        // Sumber kebenaran: database (pesan user bisa saja sudah tersimpan).
        await loadLatest()
        return false
      } finally {
        setSending(false)
        abortRef.current = null
      }
    },
    [sending, status, loadLatest],
  )

  return { status, messages, hasMore, loadingOlder, sending, error, setError, send, loadOlder, reload: loadLatest }
}
