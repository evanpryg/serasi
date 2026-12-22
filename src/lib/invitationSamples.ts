/**
 * Foto contoh undangan: gambaran foto apa yang cocok di tiap tempat.
 * Hanya tampil di halaman pengelola dan pratinjau pasangan, tidak pernah di undangan yang dibuka tamu,
 * dan tidak pernah disimpan ke database. Sumber dan lisensi: public/images/undangan-contoh/README.md
 */
import type { Invitation, InvitationPhotos } from './database.types'

const DIR = '/images/undangan-contoh/'

export const SAMPLE_PHOTOS: InvitationPhotos = {
  cover: `${DIR}sampul.webp`,
  groom: `${DIR}pria.webp`,
  bride: `${DIR}wanita.webp`,
  couple: `${DIR}berdua.webp`,
  closing: `${DIR}penutup.webp`,
}

export const SAMPLE_GALLERY = [1, 2, 3, 4, 5].map((n) => `${DIR}galeri-${n}.webp`)

export const isSamplePhoto = (url: string | null | undefined): boolean => Boolean(url?.startsWith(DIR))

/** Isi tempat foto yang masih kosong dengan foto contoh. Foto milik pasangan tidak pernah diganti. */
export function withSamplePhotos<T extends Pick<Invitation, 'photos' | 'gallery'>>(inv: T): T {
  const { photos } = inv
  // Sampul dan penutup yang kosong memakai foto berdua milik pasangan; pratinjau harus sama dengan yang dilihat tamu.
  const own = (key: 'cover' | 'closing') => photos[key] || (photos.couple ? '' : SAMPLE_PHOTOS[key])
  return {
    ...inv,
    photos: {
      cover: own('cover'),
      groom: photos.groom || SAMPLE_PHOTOS.groom,
      bride: photos.bride || SAMPLE_PHOTOS.bride,
      couple: photos.couple || SAMPLE_PHOTOS.couple,
      closing: own('closing'),
    },
    gallery: inv.gallery.length ? inv.gallery : SAMPLE_GALLERY,
  }
}
