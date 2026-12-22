import { db, supabase } from './supabase'
import { getCurrentDemoAccount } from './demoData'
import { blobToDataUrl } from './avatar'
import { shrinkImage, validateItemPhoto } from './itemPhoto'

/**
 * Foto undangan digital (sampul, mempelai, galeri, dst).
 * Bucket PUBLIK `invitation-photos` — tamu membuka undangan tanpa login,
 * jadi foto diakses lewat public URL, bukan signed URL.
 * - akun riil: path `<wedding_id>/undangan/<uuid>.webp`;
 * - akun demo: data URL WebP kecil (tersimpan bersama undangan di localStorage).
 */
const BUCKET = 'invitation-photos'

export async function uploadInvitationPhoto(weddingId: string, file: File): Promise<string> {
  const invalid = validateItemPhoto(file)
  if (invalid) throw new Error(invalid)

  // Demo: simpan kecil agar muat di localStorage.
  if (getCurrentDemoAccount()) return blobToDataUrl(await shrinkImage(file, 560, 0.72))

  const blob = await shrinkImage(file, 1600, 0.82)
  const path = `${weddingId}/undangan/${crypto.randomUUID()}.webp`
  const { error } = await db().storage.from(BUCKET).upload(path, blob, { contentType: 'image/webp', upsert: false })
  if (error) throw error
  return path
}

/** Hapus file lama (diam-diam; file yatim tidak memengaruhi data). */
export async function removeInvitationPhoto(path: string | null | undefined) {
  if (!path || path.startsWith('data:') || getCurrentDemoAccount()) return
  await db().storage.from(BUCKET).remove([path])
}

/** URL tampil — sinkron karena bucket publik. Data URL (demo), blob (belum diunggah), dan foto contoh dikembalikan apa adanya. */
export function invitationPhotoUrl(path: string | null | undefined): string | null {
  if (!path) return null
  if (/^(data:|blob:|http|\/)/.test(path)) return path
  if (!supabase) return null
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}
