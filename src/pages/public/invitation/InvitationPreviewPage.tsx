/**
 * Isi iframe pratinjau di /app/undangan: undangan yang sama dengan milik tamu, datanya dikirim halaman pengelola
 * lewat postMessage (termasuk isian yang belum disimpan). Tidak membaca atau menulis database.
 */
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import type { Invitation } from '@/lib/database.types'
import { InvitationBody } from './InvitationPage'
import { isPreviewCommand, type PreviewEvent, type PreviewView } from './previewChannel'
import { useThemeLook } from './theme'

const send = (event: PreviewEvent) => window.parent.postMessage(event, window.location.origin)

export function InvitationPreviewPage() {
  const embedded = window.parent !== window
  const [draft, setDraft] = useState<Invitation | null>(null)
  /** n bertambah tiap kali diminta, supaya "Sampul" bisa ditutup lagi setelah dibuka. */
  const [view, setView] = useState<{ name: PreviewView; n: number }>({ name: 'sampul', n: 0 })
  const look = useThemeLook(draft?.theme ?? null)

  useEffect(() => {
    if (!embedded) return
    const onMessage = (e: MessageEvent<unknown>) => {
      if (e.origin !== window.location.origin || e.source !== window.parent || !isPreviewCommand(e.data)) return
      const { draft: next, view: name } = e.data
      if (next) setDraft(next)
      if (name) {
        window.scrollTo(0, 0)
        setView((v) => ({ name, n: v.n + 1 }))
      }
    }
    window.addEventListener('message', onMessage)
    // Bilah gulir desktop memakan lebar layar HP tiruan.
    document.documentElement.style.scrollbarWidth = 'none'
    send({ kind: 'serasi:pratinjau-siap' })
    return () => window.removeEventListener('message', onMessage)
  }, [embedded])

  if (!embedded) return <Navigate to="/" replace />
  if (!draft || !look) return null
  return <InvitationBody key={view.n} inv={draft} guestName="Nama Tamu" look={look} startOpened={view.name === 'isi'} onOpened={() => send({ kind: 'serasi:pratinjau-dibuka' })} />
}
