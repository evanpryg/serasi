import { describe, expect, it } from 'vitest'
import { durationLabel, guessPhase, phasesFor } from './phase'
import { RUNDOWN_TEMPLATE, templateInputs } from './template'

describe('fase rundown', () => {
  it('menebak fase dari kata kunci', () => {
    expect(guessPhase('Akad nikah (ijab kabul)')).toBe('akad')
    expect(guessPhase('Kirab, prosesi masuk pengantin')).toBe('resepsi')
    expect(guessPhase('Rias pengantin')).toBe('persiapan')
    expect(guessPhase('Doa bersama')).toBeNull()
  })

  it('sesi tanpa kata kunci mengikuti sesi sebelumnya', () => {
    expect(phasesFor(['Akad nikah', 'Doa', 'Resepsi dimulai', 'Doa penutup'])).toEqual(['akad', 'akad', 'resepsi', 'resepsi'])
    expect(phasesFor(['Pembukaan', 'Akad nikah'])).toEqual(['akad', 'akad'])
    expect(phasesFor(['Pembukaan'])).toEqual(['acara'])
  })

  it('template membentuk blok persiapan → akad → resepsi', () => {
    const phases = phasesFor(RUNDOWN_TEMPLATE.map((t) => t.title))
    expect(phases[0]).toBe('persiapan')
    expect(phases).toContain('akad')
    expect(phases[phases.length - 1]).toBe('resepsi')
    // Tidak ada fase yang muncul lagi setelah berganti (blok utuh).
    const order = phases.filter((p, i) => i === 0 || phases[i - 1] !== p)
    expect(new Set(order).size).toBe(order.length)
  })

  it('template memakai waktu WIB dan jam berurutan', () => {
    const inputs = templateInputs('2026-11-14')
    expect(inputs[0]?.starts_at).toBe('2026-11-14T06:30:00+07:00')
    for (let i = 1; i < inputs.length; i++) {
      expect(inputs[i]!.starts_at! >= inputs[i - 1]!.ends_at!).toBe(true)
    }
  })

  it('label durasi', () => {
    expect(durationLabel(45)).toBe('45 mnt')
    expect(durationLabel(60)).toBe('1 jam')
    expect(durationLabel(90)).toBe('1 j 30 mnt')
    expect(durationLabel(0)).toBe('')
  })
})
