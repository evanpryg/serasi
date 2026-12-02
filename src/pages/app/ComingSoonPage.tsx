import type { ReactNode } from 'react'
import { EmptyState } from '@/components/ui/Feedback'
import { PageHeader } from '@/components/ui/PageKit'

/** Halaman modul yang dibangun di sprint berikutnya (lihat PRD §16). */
export function ComingSoonPage({ title, description, icon, emptyTitle, emptyText }: { title: string; description: string; icon: ReactNode; emptyTitle: string; emptyText: string }) {
  return (
    <div className="space-y-5 lg:space-y-8">
      <PageHeader title={title} meta="Segera hadir" description={description} />
      <EmptyState icon={icon} title={emptyTitle} description={emptyText} />
    </div>
  )
}
