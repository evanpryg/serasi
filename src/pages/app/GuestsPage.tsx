import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Check, Clock, Crown, Mail, MailCheck, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import { useWedding, useWorkspace } from '@/auth/WorkspaceProvider'
import { useGuestsData } from '@/hooks/usePlanningData'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { SelectField } from '@/components/ui/Field'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Sheet } from '@/components/ui/Sheet'
import {
  ChipGroup,
  ConfirmDialog,
  IconButton,
  PageHeader,
  ScrollChips,
  SearchInput,
  SummaryCard,
  useConfirm,
} from '@/components/ui/PageKit'
import { cn } from '@/lib/cn'
import type { Guest, MemberSide } from '@/lib/database.types'
import { DEFAULT_CATEGORY, GUEST_SIDE_LABEL, compareCategory, tallyByCategory, type Tally } from '@/lib/guests'
import { SIDE_TONE, resolveSide } from '@/lib/side'
import { LockedPanel, premiumHref } from '@/components/premium/Premium'
import { usePremium } from '@/hooks/usePremium'
import { FREE_GUEST_LIMIT } from '@/lib/plans'
import { GuestSheet, RSVP_META, RSVP_ORDER, SwitchRow } from './guests/GuestSheet'

type Rsvp = Guest['rsvp_status']
type SideFilter = 'all' | MemberSide

const RSVP_ICON: Record<Rsvp, typeof Check> = { hadir: Check, menunggu: Clock, tidak_hadir: X }

const people = (list: Guest[]) => list.reduce((s, g) => s + g.guest_count, 0)

export function GuestsPage() {
  const wedding = useWedding()
  const { me } = useWorkspace()
  const { state, reload, updateGuestRsvp, updateGuestInvitation, createGuest, updateGuest, deleteGuest } = useGuestsData(wedding.id)
  const [side, setSide] = useState<SideFilter>('all')
  const [category, setCategory] = useState('all')
  const [rsvpFilter, setRsvpFilter] = useState<'all' | Rsvp>('all')
  const [query, setQuery] = useState('')
  /** Hanya undangan yang belum dikirim. */
  const [unsentOnly, setUnsentOnly] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [recapOpen, setRecapOpen] = useState(false)
  const [sheet, setSheet] = useState<{ mode: 'add' } | { mode: 'edit'; id: string } | null>(null)
  const confirm = useConfirm<Guest>()
  const { isPremium } = usePremium()
  const navigate = useNavigate()
  const location = useLocation()
  const listRef = useRef<HTMLDivElement>(null)
  const handledHashKey = useRef<string | null>(null)

  const guests = useMemo(() => (state.status === 'ready' ? state.data : []), [state])
  const tally = useMemo(() => tallyByCategory(guests), [guests])

  // Tautan langsung /app/guests#tambah → lembar tambah tamu terbuka (atau ke Premium bila batas Gratis tercapai).
  useEffect(() => {
    if (state.status !== 'ready' || location.hash !== '#tambah' || handledHashKey.current === location.key) return
    handledHashKey.current = location.key
    if (!isPremium && state.data.length >= FREE_GUEST_LIMIT) navigate(premiumHref('tamu'), { replace: true })
    else setSheet({ mode: 'add' })
  }, [state, location.hash, location.key, isPremium, navigate])

  if (state.status === 'loading') {
    return (
      <div className="space-y-5 lg:space-y-8">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-36 rounded-card" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-96 rounded-card" />
      </div>
    )
  }

  if (state.status === 'error') {
    return <ErrorState message="Gagal memuat daftar tamu." onRetry={() => void reload()} />
  }

  const byRsvp = (r: Rsvp) => guests.filter((g) => g.rsvp_status === r)
  const hadir = byRsvp('hadir')
  const menunggu = byRsvp('menunggu')
  const sent = guests.filter((g) => g.invitation_status === 'terkirim').length
  const unsent = guests.length - sent
  const categories = tally.rows.map((r) => r.category)
  const atLimit = !isPremium && guests.length >= FREE_GUEST_LIMIT
  const nearLimit = !isPremium && !atLimit && guests.length >= FREE_GUEST_LIMIT * 0.7
  const mySide: MemberSide = me ? resolveSide(me) : 'cpp'
  const addGuest = () => (atLimit ? navigate(premiumHref('tamu')) : setSheet({ mode: 'add' }))
  const editing = sheet?.mode === 'edit' ? guests.find((g) => g.id === sheet.id) : undefined

  const q = query.trim().toLowerCase()
  const shown = guests.filter((g) => {
    if (side !== 'all' && g.side !== side) return false
    if (category !== 'all' && g.group_name !== category) return false
    if (rsvpFilter !== 'all' && g.rsvp_status !== rsvpFilter) return false
    if (unsentOnly && g.invitation_status === 'terkirim') return false
    if (!q) return true
    return [g.name, g.group_name, g.notes].some((f) => (f ?? '').toLowerCase().includes(q))
  })
  const sections = Array.from(
    shown.reduce((map, g) => map.set(g.group_name || 'Lainnya', [...(map.get(g.group_name || 'Lainnya') ?? []), g]), new Map<string, Guest[]>()),
  ).sort(([a], [b]) => compareCategory(a, b))
  const sheetFilterCount = (category !== 'all' ? 1 : 0) + (rsvpFilter !== 'all' ? 1 : 0) + (unsentOnly ? 1 : 0)
  const filtered = side !== 'all' || sheetFilterCount > 0 || q !== ''

  const scrollToList = () => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const pick = (s: SideFilter, c: string) => {
    setSide(s)
    setCategory(c)
    setRecapOpen(false)
    scrollToList()
  }
  const clearSheetFilters = () => {
    setCategory('all')
    setRsvpFilter('all')
    setUnsentOnly(false)
  }
  const resetFilters = () => {
    setSide('all')
    clearSheetFilters()
    setQuery('')
    setSearchOpen(false)
  }
  const closeGuestSheet = () => {
    setSheet(null)
    // Lepas #tambah agar menutup lembar tidak membukanya lagi saat halaman dimuat ulang.
    if (window.location.hash === '#tambah') {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    }
  }

  return (
    <div className="space-y-5 lg:space-y-8">
      <PageHeader
        title="Tamu"
        description="Daftar undangan pihak pria dan wanita, per kategori."
        help={['Tambah tamu per keluarga.', 'Ketuk amplop kalau undangan sudah dikirim.', 'Ketuk nama untuk mencatat jawaban.']}
        actions={
          <Button size="md" onClick={addGuest} aria-label="Tambah tamu" icon={atLimit ? <Crown className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}>
            Tamu
          </Button>
        }
      />

      {guests.length === 0 ? (
        <EmptyState
          title="Belum ada tamu"
          description="Mulai dari saudara dekat, lalu teman dan rekan kerja. Satu baris untuk satu undangan."
          action={
            <Button onClick={addGuest} icon={<Plus className="size-4" aria-hidden />}>
              Tambah tamu pertama
            </Button>
          }
        />
      ) : (
        <>
          <SummaryCard
            label="Perkiraan yang datang"
            value={<span className="tabular">{people(hadir) + people(menunggu)} orang</span>}
            sub={
              <span className="tabular">
                dari {guests.length} undangan · {menunggu.length} belum jawab
              </span>
            }
            bar={{ segments: [{ value: sent, tone: 'primary', label: 'Terkirim' }], total: guests.length, label: 'Undangan terkirim' }}
            note={
              <>
                {unsent > 0 ? (
                  <button
                    type="button"
                    aria-pressed={unsentOnly}
                    onClick={() => {
                      setUnsentOnly(true)
                      scrollToList()
                    }}
                    className="-my-2.5 inline-flex min-h-11 cursor-pointer items-center font-semibold text-primary underline-offset-2 hover:underline"
                  >
                    Belum dikirim: <span className="ml-1 tabular">{unsent} undangan</span>
                  </button>
                ) : (
                  <p className="text-ink-muted">Semua undangan sudah dikirim.</p>
                )}
                {nearLimit && (
                  <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                    <span>
                      Paket Gratis: <span className="font-semibold text-ink tabular">{guests.length}</span> dari {FREE_GUEST_LIMIT} undangan.
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate(premiumHref('tamu'))}
                      className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-primary underline-offset-2 hover:underline"
                    >
                      Tanpa batas dengan Premium
                    </button>
                  </p>
                )}
              </>
            }
          />

          {atLimit && (
            <LockedPanel
              source="tamu"
              title={`Batas ${FREE_GUEST_LIMIT} undangan paket Gratis tercapai`}
              description="Semua tamu yang sudah dicatat tetap aman dan bisa diubah. Upgrade untuk menambah tamu tanpa batas."
            />
          )}

          <div ref={listRef} className="scroll-mt-16 space-y-3 lg:scroll-mt-6">
            {/* Toolbar: pihak (chip) + cari + saring, lalu tautan rekap. */}
            <div>
              <ScrollChips
                label="Pihak tamu"
                options={[
                  { value: 'all' as SideFilter, label: 'Semua', count: tally.total.invites },
                  { value: 'cpp' as SideFilter, label: GUEST_SIDE_LABEL.cpp, count: tally.cpp.invites },
                  { value: 'cpw' as SideFilter, label: GUEST_SIDE_LABEL.cpw, count: tally.cpw.invites },
                ]}
                value={side}
                onChange={setSide}
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setRecapOpen(true)}
                  aria-haspopup="dialog"
                  className="inline-flex min-h-11 cursor-pointer items-center text-meta font-semibold text-primary underline-offset-2 hover:underline"
                >
                  Lihat per kategori
                </button>
                <div className="flex items-center gap-2">
                  <IconButton
                    label={searchOpen ? 'Tutup pencarian' : 'Cari tamu'}
                    aria-expanded={searchOpen}
                    onClick={() => {
                      if (searchOpen) setQuery('')
                      setSearchOpen((o) => !o)
                    }}
                    className={cn(searchOpen && 'bg-surface-muted text-ink')}
                  >
                    {searchOpen ? <X className="size-5" aria-hidden /> : <Search className="size-5" aria-hidden />}
                  </IconButton>
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => setFilterOpen(true)}
                    aria-haspopup="dialog"
                    icon={<SlidersHorizontal className="size-4" aria-hidden />}
                    className={cn(sheetFilterCount > 0 && 'border-primary! text-primary!')}
                  >
                    Saring{sheetFilterCount > 0 && <span className="tabular"> ({sheetFilterCount})</span>}
                  </Button>
                </div>
              </div>
              {searchOpen && <SearchInput label="Cari tamu" value={query} onChange={setQuery} placeholder="Cari nama, kategori, catatan" autoFocus className="mt-1" />}
            </div>

            {filtered && shown.length > 0 && (
              <p className="flex items-center justify-between gap-2 text-meta text-ink-muted">
                <span className="tabular">
                  <span className="font-semibold text-ink">{shown.length}</span> undangan · {people(shown)} orang
                </span>
                <button type="button" onClick={resetFilters} className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-primary">
                  Tampilkan semua
                </button>
              </p>
            )}

            {shown.length === 0 ? (
              <EmptyState
                title="Tidak ada tamu yang cocok"
                description="Coba kata kunci lain atau tampilkan semua."
                action={
                  <Button variant="secondary" onClick={resetFilters}>
                    Tampilkan semua
                  </Button>
                }
              />
            ) : (
              <Card className="overflow-clip">
                {sections.map(([name, list]) => (
                  <section key={name} aria-label={name}>
                    <h3 className="sticky top-14 z-10 flex h-9 items-center justify-between gap-2 border-b border-border bg-surface-muted px-4 text-xs font-semibold text-ink-muted lg:top-0">
                      <span className="truncate text-ink">{name}</span>
                      <span className="shrink-0 font-medium tabular">
                        {list.length} undangan · {people(list)} orang
                      </span>
                    </h3>
                    <ul className="divide-y divide-border">
                      {list.map((guest) => (
                        <GuestRow
                          key={guest.id}
                          guest={guest}
                          showSide={side === 'all'}
                          onOpen={() => setSheet({ mode: 'edit', id: guest.id })}
                          onToggleInvite={() => void updateGuestInvitation(guest.id, guest.invitation_status === 'terkirim' ? 'belum' : 'terkirim')}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
              </Card>
            )}
          </div>
        </>
      )}

      <Sheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Saring tamu"
        footer={
          // flex-wrap: di HP 375px kedua label tanpa-bungkus bisa melebihi lebar lembar; tombol utama turun ke baris baru.
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" onClick={clearSheetFilters} disabled={sheetFilterCount === 0} className="mr-auto">
              Hapus saringan
            </Button>
            <Button onClick={() => setFilterOpen(false)} className="flex-1">
              Tampilkan {shown.length} undangan
            </Button>
          </div>
        }
      >
        <SelectField
          label="Kategori"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          options={[{ value: 'all', label: 'Semua kategori' }, ...categories.map((c) => ({ value: c, label: c }))]}
        />
        <div className="space-y-1.5">
          <p className="text-meta font-semibold text-ink">Jawaban</p>
          <ChipGroup
            label="Saring jawaban"
            options={[
              { value: 'all' as const, label: 'Semua' },
              ...RSVP_ORDER.map((r) => ({ value: r, label: RSVP_META[r].label, count: byRsvp(r).length })),
            ]}
            value={rsvpFilter}
            onChange={setRsvpFilter}
          />
        </div>
        <SwitchRow label="Hanya yang belum dikirim" hint={`${unsent} undangan belum dikirim`} checked={unsentOnly} onChange={setUnsentOnly} />
      </Sheet>

      <Sheet open={recapOpen} onClose={() => setRecapOpen(false)} title="Per kategori" description="Ketuk angka untuk melihat daftarnya.">
        <CategoryRecap tally={tally} side={side} category={category} onPick={pick} />
      </Sheet>

      {sheet && (sheet.mode === 'add' || editing) && (
        <GuestSheet
          key={sheet.mode === 'edit' ? sheet.id : 'add'}
          guest={editing}
          defaults={{ side: side === 'all' ? mySide : side, category: category === 'all' ? DEFAULT_CATEGORY : category }}
          categories={categories}
          onClose={closeGuestSheet}
          onCreate={createGuest}
          onUpdate={updateGuest}
          onRsvp={(id, r) => void updateGuestRsvp(id, r)}
          onInvite={(id, s) => void updateGuestInvitation(id, s)}
          onDelete={(g) => confirm.ask(g)}
        />
      )}
      <ConfirmDialog
        open={confirm.target != null}
        title="Hapus tamu ini?"
        message={
          <>
            <strong className="text-ink">{confirm.target?.name}</strong> akan dihapus dari daftar undangan.
          </>
        }
        onConfirm={() => {
          if (!confirm.target) return
          setSheet(null)
          return deleteGuest(confirm.target.id)
        }}
        onClose={confirm.close}
      />
    </div>
  )
}

/** Satu baris ringkas (±56px): pihak · nama · jumlah orang · jawaban · tombol amplop berlabel. */
function GuestRow({ guest, showSide, onOpen, onToggleInvite }: { guest: Guest; showSide: boolean; onOpen: () => void; onToggleInvite: () => void }) {
  const isSent = guest.invitation_status === 'terkirim'
  const rsvp = RSVP_META[guest.rsvp_status]
  const RsvpIcon = RSVP_ICON[guest.rsvp_status]
  const sideName = GUEST_SIDE_LABEL[guest.side]
  return (
    <li className="flex items-stretch">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-4 pr-2 text-left transition-colors hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        {showSide && (
          <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold', SIDE_TONE[guest.side].soft, SIDE_TONE[guest.side].text)}>
            <span aria-hidden>{sideName[0]}</span>
            <span className="sr-only">Pihak {sideName.toLowerCase()}, </span>
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-medium text-ink">{guest.name}</span>
          <span className="block truncate text-meta text-ink-muted">{[`${guest.guest_count} orang`, guest.notes].filter(Boolean).join(' · ')}</span>
        </span>
        <span className={cn('inline-flex shrink-0 items-center gap-1 text-xs font-semibold', rsvp.text)}>
          <RsvpIcon className="size-3.5" aria-hidden />
          <span aria-hidden>{rsvp.short}</span>
          <span className="sr-only">, {rsvp.label}</span>
        </span>
      </button>
      <button
        type="button"
        aria-pressed={isSent}
        aria-label={isSent ? `Undangan ${guest.name} sudah terkirim, ketuk untuk batalkan` : `Tandai undangan ${guest.name} terkirim`}
        onClick={onToggleInvite}
        className={cn(
          'flex w-16 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 transition-colors',
          'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
          isSent ? 'text-primary hover:bg-primary-soft' : 'text-ink-subtle hover:bg-surface-muted hover:text-ink',
        )}
      >
        {isSent ? <MailCheck className="size-5" aria-hidden /> : <Mail className="size-5" aria-hidden />}
        <span aria-hidden className={cn('text-xs font-semibold', isSent ? 'text-primary' : 'text-ink-muted')}>
          {isSent ? 'Terkirim' : 'Kirim'}
        </span>
      </button>
    </li>
  )
}

/** Tabel rekap: kategori × pihak. Setiap angka bisa diketuk untuk menyaring daftar. */
function CategoryRecap({
  tally,
  side,
  category,
  onPick,
}: {
  tally: ReturnType<typeof tallyByCategory>
  side: SideFilter
  category: string
  onPick: (side: SideFilter, category: string) => void
}) {
  const cols: SideFilter[] = ['cpp', 'cpw', 'all']
  const cell = (t: Tally, s: SideFilter, c: string, label: string) => {
    // Sorot hanya saat daftar sedang disaring (sel "Semua · Total" = tampilan bawaan).
    const active = side === s && category === c && !(s === 'all' && c === 'all')
    return (
      <td key={s} className="p-0.5">
        <button
          type="button"
          disabled={t.invites === 0}
          aria-pressed={active}
          aria-label={`${label}: ${t.invites} undangan, ${t.people} orang`}
          onClick={() => onPick(s, c)}
          className={cn(
            'flex min-h-11 w-full cursor-pointer flex-col items-end justify-center rounded-lg px-2 py-1 text-right transition-colors disabled:cursor-default',
            active ? 'bg-primary-soft' : 'enabled:hover:bg-surface-muted',
          )}
        >
          <span className={cn('text-sm font-semibold leading-tight tabular', t.invites ? 'text-ink' : 'text-ink-subtle')}>{t.invites}</span>
          <span className="text-xs leading-tight text-ink-muted tabular">{t.people} orang</span>
        </button>
      </td>
    )
  }
  const sideName = (s: SideFilter) => (s === 'all' ? 'Total' : `Pihak ${GUEST_SIDE_LABEL[s].toLowerCase()}`)

  return (
    <table className="w-full table-fixed border-collapse text-sm">
      <caption className="sr-only">Jumlah undangan dan orang per kategori untuk pihak pria dan wanita</caption>
      <colgroup>
        <col />
        <col className="w-[23%] sm:w-24" />
        <col className="w-[23%] sm:w-24" />
        <col className="w-[23%] sm:w-24" />
      </colgroup>
      <thead>
        <tr className="text-xs text-ink-muted">
          <th scope="col" className="px-1.5 py-1.5 text-left font-medium">
            Kategori
          </th>
          {cols.map((s) => (
            <th key={s} scope="col" className="px-2 py-1.5 text-right font-semibold">
              <span className="inline-flex items-center justify-end gap-1">
                {s !== 'all' && <span aria-hidden className={cn('size-2 rounded-full', SIDE_TONE[s].bg)} />}
                <span className={s === 'all' ? 'text-ink' : SIDE_TONE[s].text}>{s === 'all' ? 'Total' : GUEST_SIDE_LABEL[s]}</span>
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="border-t border-border">
        {tally.rows.map((row) => (
          <tr key={row.category} className="border-b border-border">
            <th scope="row" className="break-words px-1.5 py-1 text-left text-meta font-medium leading-tight text-ink">
              {/* Boleh pindah baris setelah "/" (Teman/Sahabat) tanpa memotong kata. */}
              {row.category.replaceAll('/', '/​')}
            </th>
            {cols.map((s) => cell(s === 'all' ? row.total : row[s], s, row.category, `${row.category}, ${sideName(s)}`))}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" className="px-1.5 text-left text-meta font-semibold text-ink">
            Semua
          </th>
          {cols.map((s) => cell(s === 'all' ? tally.total : tally[s], s, 'all', `Semua kategori, ${sideName(s)}`))}
        </tr>
      </tfoot>
    </table>
  )
}
