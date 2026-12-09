import { describe, expect, it } from 'vitest'
import { POS_TEMPLATES, POS_TEMPLATE_DEFAULT, templateFor, templateKeyFor, withoutExisting } from './template'

describe('templateKeyFor', () => {
  it('memakai template_key bawaan', () => {
    expect(templateKeyFor({ template_key: 'honeymoon', name: 'Liburan' })).toBe('honeymoon')
  })
  it('menebak dari nama acara', () => {
    expect(templateKeyFor({ template_key: null, name: 'Pre-wedding Bali' })).toBe('prewedding')
    expect(templateKeyFor({ template_key: null, name: 'Akad & resepsi' })).toBe('wedding')
    expect(templateKeyFor({ template_key: null, name: 'Tunangan' })).toBe('lamaran')
    expect(templateKeyFor({ template_key: null, name: 'Siraman' })).toBeNull()
  })
})

describe('templateFor', () => {
  it('acara tak dikenal memakai template umum', () => {
    expect(templateFor({ template_key: null, name: 'Pengajian' })).toBe(POS_TEMPLATE_DEFAULT)
  })
  it('tanpa acara sama sekali memakai template Wedding', () => {
    expect(templateFor(null, false)).toBe(POS_TEMPLATES.wedding)
  })
})

describe('withoutExisting', () => {
  it('membuang nama yang sudah ada', () => {
    const out = withoutExisting(POS_TEMPLATES.prewedding, ['make up', ' Busana '])
    expect(out.map((p) => p.name)).not.toContain('Make up')
    expect(out.map((p) => p.name)).not.toContain('Busana')
    expect(out.length).toBe(POS_TEMPLATES.prewedding.length - 2)
  })
})
