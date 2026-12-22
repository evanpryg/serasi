/** Pratinjau langsung: undangan sungguhan dalam bingkai HP, mengikuti isian form yang belum disimpan. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useWatch, type Control } from 'react-hook-form'
import { Segmented } from '@/components/ui/PageKit'
import { cn } from '@/lib/cn'
import type { InvitationPhotos } from '@/lib/database.types'
import { draftInvitation, type InvitationFormInput, type InvitationFormValues } from '@/lib/invitation'
import { withSamplePhotos } from '@/lib/invitationSamples'
import { PREVIEW_PATH, isPreviewEvent, type PreviewCommand, type PreviewView } from '@/pages/public/invitation/previewChannel'

/** Ukuran layar HP yang ditiru; bingkainya diperkecil dengan scale. Versi ringkas lebih pendek agar pilihan warna tetap terlihat. */
const SCREEN = { w: 390, h: 780 }
const COMPACT_SCREEN = { w: 390, h: 640 }

export type PendingPhotoUrls = { photos: Partial<Record<keyof InvitationPhotos, string>>; gallery: string[] }

export function InvitationPreview({
  control,
  pending,
  compact = false,
  className,
}: {
  control: Control<InvitationFormInput, unknown, InvitationFormValues>
  /** Foto yang baru dipilih dan belum diunggah. */
  pending: PendingPhotoUrls
  /** Untuk HP: bingkai kecil dengan tombol di sampingnya. */
  compact?: boolean
  className?: string
}) {
  const screen = compact ? COMPACT_SCREEN : SCREEN
  const values = useWatch({ control }) as InvitationFormInput
  const draft = useMemo(() => {
    const inv = draftInvitation(values)
    return withSamplePhotos({ ...inv, photos: { ...inv.photos, ...pending.photos }, gallery: [...inv.gallery, ...pending.gallery] })
  }, [values, pending])

  const frameRef = useRef<HTMLIFrameElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  /** Bertambah tiap kali iframe selesai dimuat, supaya isi dikirim lagi bila iframe-nya dimuat ulang. */
  const [loads, setLoads] = useState(0)
  const [view, setView] = useState<PreviewView>('sampul')

  const send = (command: Omit<PreviewCommand, 'kind'>) =>
    frameRef.current?.contentWindow?.postMessage({ kind: 'serasi:pratinjau', ...command } satisfies PreviewCommand, window.location.origin)

  useEffect(() => {
    const onMessage = (e: MessageEvent<unknown>) => {
      if (e.origin !== window.location.origin || e.source !== frameRef.current?.contentWindow || !isPreviewEvent(e.data)) return
      if (e.data.kind === 'serasi:pratinjau-siap') {
        setLoads((n) => n + 1)
      } else setView('isi')
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  useEffect(() => {
    if (loads) send({ draft })
  }, [loads, draft])

  // Iframe selalu mulai dari sampul. Bila "Isi" sudah dipilih sebelum iframe siap, ulangi permintaannya.
  useEffect(() => {
    if (loads && view === 'isi') send({ view })
  }, [loads])

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const ro = new ResizeObserver(() => setScale(box.clientWidth / SCREEN.w))
    ro.observe(box)
    return () => ro.disconnect()
  }, [])

  return (
    <div className={cn(compact && 'flex flex-row-reverse items-center justify-center gap-4', className)}>
      <Segmented<PreviewView>
        label="Bagian yang dilihat"
        options={[
          { value: 'sampul', label: 'Sampul' },
          { value: 'isi', label: 'Isi' },
        ]}
        value={view}
        onChange={(next) => {
          setView(next)
          send({ view: next })
        }}
        className={compact ? 'max-w-44' : 'mb-3'}
      />
      <div className={cn('bg-scrim shadow-lift', compact ? 'w-[clamp(6.5rem,17dvh,9rem)] shrink-0 rounded-[1.25rem] p-1' : 'rounded-[1.9rem] p-1.5')}>
        <div ref={boxRef} className={cn('relative overflow-hidden bg-surface-muted', compact ? 'rounded-2xl' : 'rounded-[1.55rem]')} style={{ aspectRatio: `${screen.w} / ${screen.h}` }}>
          <iframe
            ref={frameRef}
            src={PREVIEW_PATH}
            title="Pratinjau undangan"
            className="absolute left-0 top-0 origin-top-left border-0"
            style={{ width: screen.w, height: screen.h, transform: `scale(${scale})` }}
          />
        </div>
      </div>
    </div>
  )
}
