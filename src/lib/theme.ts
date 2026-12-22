import { useSyncExternalStore } from 'react'

/**
 * Tema terang/gelap di dalam aplikasi. Pilihan disimpan per perangkat; "system" mengikuti
 * pengaturan HP/laptop. Halaman publik (landing, undangan tamu) selalu terang:
 * AppLayout memasang <html data-theme> saat dibuka dan melepasnya saat keluar.
 * Skrip kecil di index.html membaca kunci yang sama agar tidak berkedip saat dimuat.
 */
export type ThemePref = 'light' | 'dark' | 'system'
export type ThemeMode = 'light' | 'dark'

const STORAGE_KEY = 'serasi:theme'
const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v === 'light' || v === 'dark' || v === 'system') return v
  } catch {
    // localStorage bisa diblokir (mode privat): pakai bawaan.
  }
  return 'light'
}

let pref: ThemePref = typeof window !== 'undefined' ? readPref() : 'light'
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return
    pref = readPref()
    listener()
  }
  media?.addEventListener('change', listener)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    media?.removeEventListener('change', listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function resolveTheme(p: ThemePref): ThemeMode {
  if (p === 'system') return media?.matches ? 'dark' : 'light'
  return p
}

export function setThemePref(next: ThemePref): void {
  pref = next
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // tetap berlaku untuk sesi ini
  }
  emit()
}

/** Pilihan tema + mode yang sedang berlaku; ikut berubah bila pengaturan perangkat berubah. */
export function useTheme() {
  const current = useSyncExternalStore(subscribe, () => pref, () => 'light' as ThemePref)
  const mode = useSyncExternalStore(subscribe, () => resolveTheme(pref), () => 'light' as ThemeMode)
  return {
    pref: current,
    mode,
    setPref: setThemePref,
    toggle: () => setThemePref(mode === 'dark' ? 'light' : 'dark'),
  }
}

/** Pasang (atau lepas, dengan null) tema aplikasi di <html>, lalu samakan warna bilah browser. */
export function applyTheme(mode: ThemeMode | null): void {
  const root = document.documentElement
  if (mode === 'dark') root.dataset.theme = 'dark'
  else delete root.dataset.theme
  inApp = mode != null
  syncThemeColor()
}

let inApp = false

/** Warna bilah browser HP: di aplikasi = warna puncak halaman (hero), di halaman publik = kanvas. */
export function syncThemeColor(): void {
  const color = getComputedStyle(document.documentElement).getPropertyValue(inApp ? '--color-hero' : '--color-canvas').trim()
  if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
}
