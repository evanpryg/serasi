/**
 * Satu-satunya pola lembar (sheet) di aplikasi: lembar bawah di HP, dialog tengah di layar >=640px.
 * Memakai <dialog>.showModal() sehingga focus trap, Esc, dan latar inert ditangani browser.
 * Fokus dikembalikan ke elemen pembuka saat ditutup; scroll halaman dikunci selama terbuka.
 */
import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'

export type SheetProps = {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  /** Aksi kecil di kepala lembar (mis. tombol ⋯), tampil sebelum tombol Tutup. */
  headerAction?: ReactNode
  /** Area bawah yang menempel (tombol simpan dsb). */
  footer?: ReactNode
  children: ReactNode
  /** 'tall' = tinggi tetap 92dvh (untuk daftar panjang); 'auto' = mengikuti isi. */
  size?: 'auto' | 'tall'
  /**
   * Elemen yang difokuskan saat dibuka. Tanpa ini: elemen ber-atribut `data-autofocus`, lalu bawaan browser
   * (elemen fokus pertama). Prop `autoFocus` biasa tidak bekerja karena dialog belum terbuka saat isi dipasang;
   * TextField/MoneyField dengan autoFocus otomatis menambah `data-autofocus`.
   */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** Id judul khusus bila pemanggil perlu merujuknya. */
  labelledById?: string
  className?: string
}

export function Sheet({
  open,
  onClose,
  title,
  description,
  headerAction,
  footer,
  children,
  size = 'auto',
  initialFocusRef,
  labelledById,
  className,
}: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const openerRef = useRef<Element | null>(null)
  const autoId = useId()
  const titleId = labelledById ?? `${autoId}-title`
  const descId = `${autoId}-desc`
  // onClose terbaru tanpa memicu ulang efek buka/tutup.
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      openerRef.current = document.activeElement
      dialog.showModal()
      // autoFocus React tidak berjalan di dialog yang masih tertutup: pakai initialFocusRef atau [data-autofocus].
      const target = initialFocusRef?.current ?? dialog.querySelector<HTMLElement>('[data-autofocus]')
      target?.focus()
      const root = document.documentElement
      const prevOverflow = root.style.overflow
      root.style.overflow = 'hidden'
      return () => {
        root.style.overflow = prevOverflow
        if (dialog.open) dialog.close()
        const opener = openerRef.current
        if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
      }
    }
    if (!open && dialog.open) dialog.close()
    // initialFocusRef sengaja tidak masuk dependensi: hanya dipakai saat dibuka.
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      // Esc dan dialog.close() memicu 'close'; induk yang memegang state open.
      onClose={(e) => {
        // Event 'close' datang asinkron. Bila dialog sudah dibuka lagi (mis. efek StrictMode ditutup lalu dibuka
        // ulang, atau remount dengan open=true), event lama itu diabaikan agar lembar tidak langsung tertutup.
        if (open && !e.currentTarget.open) onCloseRef.current()
      }}
      onCancel={(e) => {
        e.preventDefault()
        onCloseRef.current()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current()
      }}
      className="m-0 mt-auto max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-scrim/40 sm:m-auto sm:max-w-lg"
    >
      {open && (
        <div
          className={cn(
            'animate-sheet-up flex max-h-[92dvh] flex-col rounded-t-3xl bg-surface shadow-pop sm:rounded-3xl',
            size === 'tall' && 'h-[92dvh]',
            className,
          )}
        >
          <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-border sm:hidden" aria-hidden />
          <div className="flex shrink-0 items-start gap-2 border-b border-border px-5 pb-3 pt-3">
            <div className="min-w-0 flex-1 pt-2">
              <h2 id={titleId} className="font-display text-title font-semibold text-ink">
                {title}
              </h2>
              {description && (
                <div id={descId} className="mt-0.5 text-meta text-ink-muted">
                  {description}
                </div>
              )}
            </div>
            {headerAction && <div className="flex shrink-0 items-center">{headerAction}</div>}
            <button
              type="button"
              onClick={() => onCloseRef.current()}
              aria-label="Tutup"
              className="-mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div
            className={cn(
              'flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pt-4',
              // Tanpa footer, isi paling bawah tetap di atas area aman (home indicator iPhone).
              footer ? 'pb-4' : 'pb-[calc(1rem+env(safe-area-inset-bottom))]',
            )}
          >
            {children}
          </div>
          {footer && (
            <div className="shrink-0 border-t border-border px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">{footer}</div>
          )}
        </div>
      )}
    </dialog>
  )
}
