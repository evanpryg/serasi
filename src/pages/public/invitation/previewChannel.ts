import type { Invitation } from '@/lib/database.types'

/** Pesan antara halaman pengelola undangan dan iframe pratinjaunya (/undangan-pratinjau). */
export const PREVIEW_PATH = '/undangan-pratinjau'
export type PreviewView = 'sampul' | 'isi'

/** Pengelola → iframe */
export type PreviewCommand = { kind: 'serasi:pratinjau'; draft?: Invitation; view?: PreviewView }
/** Iframe → pengelola: siap menerima isi, atau sampulnya baru dibuka dari dalam pratinjau. */
export type PreviewEvent = { kind: 'serasi:pratinjau-siap' } | { kind: 'serasi:pratinjau-dibuka' }

export const isPreviewCommand = (data: unknown): data is PreviewCommand => (data as PreviewCommand | null)?.kind === 'serasi:pratinjau'
export const isPreviewEvent = (data: unknown): data is PreviewEvent => ['serasi:pratinjau-siap', 'serasi:pratinjau-dibuka'].includes((data as PreviewEvent | null)?.kind ?? '')
