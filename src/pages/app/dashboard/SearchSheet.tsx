import { useMemo, useState } from 'react'
import { ListChecks, Store, UserRound, type LucideIcon } from 'lucide-react'
import { NAV } from '@/components/layout/nav'
import { ListRow, SearchInput } from '@/components/ui/PageKit'
import { Sheet } from '@/components/ui/Sheet'
import { useGuestsData } from '@/hooks/usePlanningData'
import type { DashboardData } from '@/hooks/useDashboardData'
import { dayMonth } from '@/lib/priorities'

type Hit = { key: string; title: string; meta: string; to: string; icon: LucideIcon }

const MENU: Hit[] = Object.values(NAV)
  .filter((n) => n.to !== NAV.admin.to && n.to !== NAV.beranda.to)
  .map((n) => ({ key: n.to, title: n.label, meta: n.desc, to: n.to, icon: n.icon }))
const MAX_PER_KIND = 6

/** Cari di seluruh aplikasi: menu, tugas, vendor, dan tamu. */
export function SearchSheet({ open, onClose, weddingId, data }: { open: boolean; onClose: () => void; weddingId: string; data: DashboardData | null }) {
  return (
    <Sheet open={open} onClose={onClose} title="Cari" size="tall">
      <SearchBody weddingId={weddingId} data={data} />
    </Sheet>
  )
}

function SearchBody({ weddingId, data }: { weddingId: string; data: DashboardData | null }) {
  const [query, setQuery] = useState('')
  const guests = useGuestsData(weddingId).state
  const q = query.trim().toLowerCase()

  const hits = useMemo(() => {
    if (!q) return MENU
    const has = (text: string | null | undefined) => Boolean(text?.toLowerCase().includes(q))
    const menu = MENU.filter((h) => has(h.title) || has(h.meta))
    const tasks = (data?.tasks ?? [])
      .filter((t) => has(t.title))
      .slice(0, MAX_PER_KIND)
      .map<Hit>((t) => ({
        key: `t-${t.id}`,
        title: t.title,
        meta: t.status === 'done' ? 'Tugas · beres' : t.due_date ? `Tugas · ${dayMonth(t.due_date)}` : 'Tugas',
        to: t.event === 'legalitas' ? NAV.berkas.to : NAV.checklist.to,
        icon: ListChecks,
      }))
    const vendors = (data?.vendors ?? [])
      .filter((v) => has(v.custom_name))
      .slice(0, MAX_PER_KIND)
      .map<Hit>((v) => ({ key: `v-${v.id}`, title: v.custom_name!, meta: 'Vendor', to: `/app/vendors#vendor-${v.id}`, icon: Store }))
    const people = (guests.status === 'ready' ? guests.data : [])
      .filter((g) => has(g.name))
      .slice(0, MAX_PER_KIND)
      .map<Hit>((g) => ({ key: `g-${g.id}`, title: g.name, meta: g.group_name ? `Tamu · ${g.group_name}` : 'Tamu', to: NAV.tamu.to, icon: UserRound }))
    return [...menu, ...tasks, ...vendors, ...people]
  }, [q, data, guests])

  return (
    <>
      <SearchInput label="Cari di Serasi" placeholder="Misalnya katering" value={query} onChange={setQuery} autoFocus />
      {hits.length === 0 ? (
        <p className="py-8 text-center text-meta text-ink-muted" role="status">
          Tidak ada yang cocok dengan "{query.trim()}".
        </p>
      ) : (
        <ul className="-mx-5">
          {hits.map(({ key, title, meta, to, icon: Icon }) => (
            <li key={key}>
              <ListRow
                to={to}
                title={title}
                meta={meta}
                chevron
                className="!px-5"
                leading={
                  <span className="icon-blob size-10">
                    <Icon className="size-[1.125rem]" aria-hidden />
                  </span>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
