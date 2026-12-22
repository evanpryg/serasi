import { beforeAll, describe, expect, it, vi } from 'vitest'
import { guestAddress, guestNameFrom, invitationUrl, shareText } from './invitation'

beforeAll(() => {
  vi.stubGlobal('window', { location: { origin: 'https://serasi.test' } })
})

const readBack = (url: string) => guestNameFrom(new URL(url).searchParams)

describe('link undangan per tamu', () => {
  it('berakhir dengan nama tamunya', () => {
    expect(invitationUrl('wahid-mifta', 'Andi Frimawan')).toBe('https://serasi.test/u/wahid-mifta?to=Andi+Frimawan')
  })

  it('tanpa nama memakai link umum', () => {
    expect(invitationUrl('wahid-mifta')).toBe('https://serasi.test/u/wahid-mifta')
    expect(invitationUrl('wahid-mifta', '   ')).toBe('https://serasi.test/u/wahid-mifta')
  })

  it.each(['Andi Frimawan', 'Bapak Joko & Keluarga', 'dr. Siti Aminah, Sp.A.', "Ma'ruf (Kantor)", 'Rini + 1', 'Toko #5 50%?', 'Zoë 🌸'])('nama "%s" terbaca utuh di undangan', (name) => {
    expect(readBack(invitationUrl('a-b', name))).toBe(name)
  })

  it('tidak berakhir dengan tanda baca yang dipotong aplikasi chat', () => {
    for (const name of ['Andi, S.T.', 'Ibu Sri (Bude)', 'Halo!']) expect(invitationUrl('a-b', name)).toMatch(/[\w+]$/)
  })

  it('merapikan nama dari link yang ditulis tangan', () => {
    expect(readBack('https://serasi.test/u/a-b?to=Andi%20Frimawan')).toBe('Andi Frimawan')
    expect(readBack('https://serasi.test/u/a-b?to=%20Andi%0A%0AFrimawan+')).toBe('Andi Frimawan')
    expect(readBack('https://serasi.test/u/a-b')).toBe('')
    expect(readBack(`https://serasi.test/u/a-b?to=${'x'.repeat(500)}`)).toHaveLength(80)
  })
})

describe('sapaan', () => {
  const inv = { slug: 'wahid-mifta', groom_name: 'Wahid', bride_name: 'Mifta' }

  it('memakai nama tamu di teks WhatsApp dan linknya', () => {
    const text = shareText(inv, 'Andi Frimawan')
    expect(text).toContain('*Andi Frimawan*')
    expect(text).toContain('mengundang Andi Frimawan untuk menghadiri')
    expect(text).toContain('?to=Andi+Frimawan\n')
  })

  it('kembali ke sapaan umum bila tanpa nama', () => {
    expect(guestAddress('')).toBe('Bapak/Ibu/Saudara/i')
    expect(shareText(inv, '')).not.toContain('**')
  })
})
