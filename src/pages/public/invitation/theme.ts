/**
 * Gambar undangan sesuai warna pilihan. Tema asli memakai berkas apa adanya; pilihan lain mengambil berkas yang sama,
 * mengganti warnanya di browser, lalu menyimpannya sebagai blob URL. Tiap pilihan hanya diwarnai sekali.
 */
import { createContext, use, useEffect, useMemo, useState, type CSSProperties } from 'react'
import riv from '@/assets/undangan/bunga.riv?url'
import buket from '@/assets/undangan/buket.svg?url'
import gapura from '@/assets/undangan/gapura.svg?url'
import motif from '@/assets/undangan/motif.svg?url'
import pemandangan from '@/assets/undangan/pemandangan.svg?url'
import rimba from '@/assets/undangan/rimba.svg?url'
import sudut from '@/assets/undangan/sudut.svg?url'
import tiang from '@/assets/undangan/tiang.svg?url'
import { prefersStill } from '@/components/brand/RiveArt'
import type { InvitationTheme } from '@/lib/database.types'
import { recolorRiv, recolorSvg, resolveTheme, themeVars } from '@/lib/invitationTheme'

const ORIGINAL = { riv, buket, sudut, gapura, tiang, pemandangan, rimba, motif }
export type ThemeAssets = typeof ORIGINAL

export const ThemeAssetsContext = createContext<ThemeAssets>(ORIGINAL)
export const useAssets = () => use(ThemeAssetsContext)

async function fetchAsset(url: string): Promise<Response> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  return res
}

async function svgIn(url: string, to: (hex: string) => string): Promise<string> {
  const text = await (await fetchAsset(url)).text()
  return URL.createObjectURL(new Blob([recolorSvg(text, to)], { type: 'image/svg+xml' }))
}

const cache = new Map<string, Promise<Partial<ThemeAssets>>>()

/** Satu bagian tema (mis. "flower:biru"), diwarnai sekali. Bila gagal: gambar asli dipakai, boleh dicoba lagi nanti. */
function once(key: string, make: () => Promise<Partial<ThemeAssets>>): Promise<Partial<ThemeAssets>> {
  let job = cache.get(key)
  if (!job) {
    job = make().catch(() => {
      cache.delete(key)
      return {}
    })
    cache.set(key, job)
  }
  return job
}

export async function loadThemeAssets(theme: InvitationTheme): Promise<ThemeAssets> {
  const { flower, wood, paper } = resolveTheme(theme)
  const jobs: Promise<Partial<ThemeAssets>>[] = []
  const { colors: petals } = flower
  if (petals) {
    jobs.push(
      once(`flower:${flower.id}`, async () => {
        const to = (hex: string) => petals[hex] ?? hex
        const recolorFlowers = async () => {
          if (prefersStill()) return riv // animasinya tidak akan dimuat
          const data = new Uint8Array(await (await fetchAsset(riv)).arrayBuffer())
          return URL.createObjectURL(new Blob([recolorRiv(data, petals) as Uint8Array<ArrayBuffer>]))
        }
        const [a, b, c] = await Promise.all([recolorFlowers(), svgIn(buket, to), svgIn(sudut, to)])
        return { riv: a, buket: b, sudut: c }
      }),
    )
  }
  const { colors: grain } = wood
  if (grain) {
    jobs.push(
      once(`wood:${wood.id}`, async () => {
        const to = (hex: string) => grain[hex] ?? hex
        const [a, b] = await Promise.all([svgIn(gapura, to), svgIn(tiang, to)])
        return { gapura: a, tiang: b }
      }),
    )
  }
  const { tone } = paper
  if (tone) {
    jobs.push(
      once(`paper:${paper.id}`, async () => {
        const [a, b, c] = await Promise.all([svgIn(pemandangan, tone), svgIn(rimba, tone), svgIn(motif, tone)])
        return { pemandangan: a, rimba: b, motif: c }
      }),
    )
  }
  return Object.assign({}, ORIGINAL, ...(await Promise.all(jobs)))
}

export type ThemeLook = { assets: ThemeAssets; style: CSSProperties }

/** null selama gambar tema pertama disiapkan. Saat tema diganti, tampilan lama bertahan sampai yang baru siap. */
export function useThemeLook(theme: InvitationTheme | null): ThemeLook | null {
  const [look, setLook] = useState<ThemeLook | null>(null)
  const key = theme && JSON.stringify(theme)
  const wanted = useMemo(() => (key ? (JSON.parse(key) as InvitationTheme) : null), [key])
  useEffect(() => {
    if (!wanted) return
    let cancelled = false
    void loadThemeAssets(wanted).then((assets) => {
      if (cancelled) return
      const images = Object.fromEntries(
        (['tiang', 'pemandangan', 'motif'] as const).filter((k) => assets[k] !== ORIGINAL[k]).map((k) => [`--inv-img-${k}`, `url("${assets[k]}")`]),
      )
      setLook({ assets, style: { ...themeVars(wanted), ...images } as CSSProperties })
    })
    return () => {
      cancelled = true
    }
  }, [wanted])
  return look
}
