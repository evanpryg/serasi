/**
 * Template awal checklist (pengganti keadaan kosong). Isinya diambil dari daftar tugas bawaan
 * Serasi (buildInitialTasks) supaya sama persis dengan "Mulai ulang checklist".
 */
import type { Task } from '@/lib/database.types'
import type { ChecklistEventKey } from '@/lib/checklistTypes'
import { buildInitialTasks } from '@/lib/checklistTemplates'
import { eventOf } from '@/lib/checklistView'

/** Semua tugas bawaan (belum dicentang), atau hanya satu acara. Tugas Berkas KUA tidak ikut. */
export function starterTasks(weddingId: string, weddingDate: string | null, event?: ChecklistEventKey): Task[] {
  return buildInitialTasks(weddingId, weddingDate, { fresh: true }).filter((t) =>
    event ? eventOf(t) === event : eventOf(t) !== 'legalitas',
  )
}

/** Data untuk createTask (satu per satu) dari tugas bawaan. */
export function toCreateInput(t: Task): Partial<Task> {
  return {
    title: t.title,
    event: t.event,
    category: t.category,
    subcategory: t.subcategory,
    priority: t.priority,
    due_date: t.due_date,
    notes: t.notes,
  }
}
