/**
 * Satu gambar Rive (maskot, karangan bunga undangan).
 * Gambar SVG tampil lebih dulu; Rive (wasm) baru dimuat saat terlihat di layar, lalu menggantikannya.
 * Bila perangkat meminta "kurangi gerak", mode hemat data aktif, atau Rive gagal dimuat, gambar SVG tetap dipakai.
 * Berkas .riv dibuat oleh scripts/build-maskot.mjs dan scripts/build-undangan.mjs.
 */
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import type { Rive } from '@rive-app/canvas-lite'
import { cn } from '@/lib/cn'

const MACHINE = 'Gerak'

/** Runtime dimuat sekali; tiap berkas .riv juga sekali, dipakai bersama semua gambar. */
let runtime: Promise<typeof import('@rive-app/canvas-lite')> | null = null
const files = new Map<string, Promise<ArrayBuffer>>()

function loadRuntime() {
  runtime ??= Promise.all([import('@rive-app/canvas-lite'), import('@rive-app/canvas-lite/rive.wasm?url')])
    .then(([rive, wasm]) => {
      rive.RuntimeLoader.setWasmUrl(wasm.default)
      return rive
    })
    .catch((e: unknown) => {
      runtime = null // boleh dicoba lagi oleh gambar berikutnya
      throw e
    })
  return runtime
}

function loadFile(url: string) {
  let file = files.get(url)
  if (!file) {
    file = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`${url} ${res.status}`)
        return res.arrayBuffer()
      })
      .catch((e: unknown) => {
        files.delete(url)
        throw e
      })
    files.set(url, file)
  }
  return file
}

export function prefersStill(): boolean {
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  return Boolean(saveData) || window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Panggil fire() untuk memutar gerak "sapa" (maskot melompat, bunga mekar). */
export type RiveArtHandle = { fire: () => void }

export function RiveArt({
  file,
  artboard,
  src,
  w,
  h,
  className,
  ref,
}: {
  /** URL berkas .riv */
  file: string
  artboard: string
  /** URL gambar SVG diam yang sama */
  src: string
  w: number
  h: number
  className?: string
  ref?: Ref<RiveArtHandle>
}) {
  const boxRef = useRef<HTMLSpanElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const riveRef = useRef<Rive | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const box = boxRef.current
    const canvas = canvasRef.current
    if (!box || !canvas || prefersStill()) return
    let disposed = false
    let started = false
    let visible = false

    const start = async () => {
      try {
        const [rive, buffer] = await Promise.all([loadRuntime(), loadFile(file)])
        if (disposed) return
        const instance = new rive.Rive({
          buffer: buffer.slice(0),
          canvas,
          artboard,
          stateMachines: MACHINE,
          autoplay: true,
          layout: new rive.Layout({ fit: rive.Fit.Contain, alignment: rive.Alignment.Center }),
          onLoad: () => {
            if (disposed) return
            instance.resizeDrawingSurfaceToCanvas()
            setReady(true)
            if (!visible) instance.pause()
          },
        })
        riveRef.current = instance
      } catch {
        // Gambar SVG tetap tampil.
      }
    }

    // Di luar layar animasi dijeda supaya hemat baterai.
    const io = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false
      if (visible && !started) {
        started = true
        void start()
      } else if (visible) riveRef.current?.play(MACHINE)
      else riveRef.current?.pause()
    })
    io.observe(box)
    const ro = new ResizeObserver(() => riveRef.current?.resizeDrawingSurfaceToCanvas())
    ro.observe(box)

    return () => {
      disposed = true
      io.disconnect()
      ro.disconnect()
      riveRef.current?.cleanup()
      riveRef.current = null
      setReady(false)
    }
  }, [file, artboard])

  const fire = () => riveRef.current?.stateMachineInputs(MACHINE)?.find((i) => i.name === 'sapa')?.fire()
  useImperativeHandle(ref, () => ({ fire }))

  // Disentuh pun ikut bergerak. Hiasan saja, jadi tidak masuk urutan fokus.
  return (
    <span ref={boxRef} aria-hidden onPointerDown={fire} className={cn('block shrink-0 select-none', className)}>
      <span className="relative block" style={{ aspectRatio: `${w} / ${h}` }}>
        <img src={src} alt="" width={w} height={h} draggable={false} className={cn('absolute inset-0 size-full', ready && 'invisible')} />
        <canvas ref={canvasRef} className={cn('absolute inset-0 size-full', !ready && 'invisible')} />
      </span>
    </span>
  )
}
