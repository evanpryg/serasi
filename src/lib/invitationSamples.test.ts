import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EMPTY_PHOTOS } from './invitation'
import { SAMPLE_GALLERY, SAMPLE_PHOTOS, isSamplePhoto, withSamplePhotos } from './invitationSamples'

describe('foto contoh undangan', () => {
  it('semua berkasnya ada', () => {
    for (const p of [...Object.values(SAMPLE_PHOTOS), ...SAMPLE_GALLERY]) expect(existsSync(new URL(`../../public${p}`, import.meta.url))).toBe(true)
  })

  it('mengisi semua tempat yang kosong', () => {
    const out = withSamplePhotos({ photos: EMPTY_PHOTOS, gallery: [] })
    expect(out.photos).toEqual(SAMPLE_PHOTOS)
    expect(out.gallery).toEqual(SAMPLE_GALLERY)
  })

  it('tidak pernah mengganti foto milik pasangan', () => {
    const own = { cover: 'a', groom: 'b', bride: 'c', couple: 'd', closing: 'e' }
    expect(withSamplePhotos({ photos: own, gallery: ['f'] })).toEqual({ photos: own, gallery: ['f'] })
  })

  it('sampul dan penutup kosong mengikuti foto berdua, sama seperti yang dilihat tamu', () => {
    const { photos } = withSamplePhotos({ photos: { ...EMPTY_PHOTOS, couple: 'punya-kami' }, gallery: [] })
    expect(photos).toMatchObject({ cover: '', couple: 'punya-kami', closing: '' })
  })

  it('mengenali foto contoh', () => {
    expect(isSamplePhoto(SAMPLE_PHOTOS.cover)).toBe(true)
    for (const p of [null, '', 'data:image/webp;base64,x', 'https://x.test/images/undangan-contoh/a.webp']) expect(isSamplePhoto(p)).toBe(false)
  })
})
