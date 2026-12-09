import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ArrowDown, ArrowUp, ArrowUpDown, Crown, LayoutGrid, Pencil, Plus, Rows3, Send, SlidersHorizontal, Trash2, UsersRound } from 'lucide-react'
import { useWedding, useWorkspace } from '@/auth/WorkspaceProvider'
import { useGuestsData } from '@/hooks/usePlanningData'
import { Button, ButtonLink } from '@/components/ui/Button'
import { SelectField } from '@/components/ui/Field'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Sheet } from '@/components/ui/Sheet'
import { ChipGroup, ConfirmDialog, HelpButton, IconButton, SearchInput, SelectFilter, StackBar, useConfirm } from '@/components/ui/PageKit'
import { PageHero, Section, StarterTemplate, StatPill } from '@/components/ui/Dream'
import { CountUp, EASE_OUT, m } from '@/components/motion'
import { cn } from '@/lib/cn'
import type { Guest, MemberSide } from '@/lib/database.types'
import { DEFAULT_CATEGORY, GUEST_SIDE_LABEL, compareCategory, tallyByCategory, type Tally } from '@/lib/guests'
import { SIDE_TONE, resolveSide } from '@/lib/side'
import { LockedPanel, premiumHref } from '@/components/premium/Premium'
import { usePremium } from '@/hooks/usePremium'
import { useIsDesktop } from '@/hooks/useIsDesktop'
import { FREE_GUEST_LIMIT } from '@/lib/plans'
import { GuestSheet, RSVP_META, RSVP_ORDER, SwitchRow } from './guests/GuestSheet'
import { CategoryChip, GuestAvatar, InviteToggle, RsvpChip, SideChip } from './guests/GuestBits'
import { categoryStyle } from './guests/categoryStyle'
import { GUEST_TEMPLATE } from './guests/template'

type Rsvp = Guest['rsvp_status']
type SideFilter = 'all' | MemberSide
type View = 'daftar' | 'kategori'
type SortKey = 'kategori' | 'nama' | 'pihak' | 'orang' | 'jawaban' | 'undangan'
type Sort = { key: SortKey; dir: 'asc' | 'desc' }

const DEFAULT_SORT: Sort = { key: 'kategori', dir: 'asc' }
const RSVP_RANK: Record<Rsvp, number> = { hadir: 0, menunggu: 1, tidak_hadir: 2 }
const SORT_OPTIONS: { value: string; label: string; sort: Sort }[] = [
  { value: 'kategori', label: 'Kategori', sort: DEFAULT_SORT },
  { value: 'nama', label: 'Nama A sampai Z', sort: { key: 'nama', dir: 'asc' } },
  { value: 'orang', label: 'Jumlah orang terbanyak', sort: { key: 'orang', dir: 'desc' } },
  { value: 'jawaban', label: 'Jawaban (hadir dulu)', sort: { key: 'jawaban', dir: 'asc' } },
  { value: 'undangan', label: 'Belum dikirim dulu', sort: { key: 'undangan', dir: 'asc' } },
]

const people = (list: Guest[]) => list.reduce((s, g) => s + g.guest_count, 0)
const catOf = (g: Guest) => g.group_name || 'Lainnya'

function compareGuests(a: Guest, b: Guest, key: SortKey): number {
  switch (key) {
    case 'nama':
      return a.name.localeCompare(b.name, 'id', { sensitivity: 'base' })
    case 'pihak':
      return a.side === b.side ? 0 : a.side === 'cpp' ? -1 : 1
    case 'orang':
      return a.guest_count - b.guest_count
    case 'jawaban':
      return RSVP_RANK[a.rsvp_status] - RSVP_RANK[b.rsvp_status]
    case 'undangan':
      return (a.invitation_status === 'terkirim' ? 1 : 0) - (b.invitation_status === 'terkirim' ? 1 : 0)
    case 'kategori':
      return compareCategory(catOf(a), catOf(b))
  }
}

export function GuestsPage() {
  const wedding = useWedding()
  const { me } = useWorkspace()
  const { state, reload, updateGuestRsvp, updateGuestInvitation, createGuest, updateGuest, deleteGuest } = useGuestsData(wedding.id)
  const [side, setSide] = useState<SideFilter>('all')
  const [category, setCategory] = useState('all')
  const [rsvpFilter, setRsvpFilter] = useState<'all' | Rsvp>('all')
  const [query, setQuery] = useState('')
  const isDesktop = useIsDesktop()
  /** Hanya undangan yang belum dikirim. */
  const [unsentOnly, setUnsentOnly] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [recapOpen, setRecapOpen] = useState(false)
  const [view, setView] = useState<View>('daftar')
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT)
  const [sheet, setSheet] = useState<{ mode: 'add' } | { mode: 'edit'; id: string } | null>(null)
  const [applying, setApplying] = useState(false)
  const [templateError, setTemplateError] = useState<string | null>(null)
  const confirm = useConfirm<Guest>()
  const { isPremium } = usePremium()
  const navigate = useNavigate()
  const location = useLocation()
  const listRef = useRef<HTMLElement>(null)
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
      <div className="space-y-8 lg:space-y-10" aria-busy="true">
        <Skeleton className="h-56 rounded-card lg:h-72" />
        <div className="flex gap-6 overflow-hidden">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-36 shrink-0 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-12 w-full rounded-xl" />
        <div className="space-y-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-14 rounded-xl" />
          ))}
        </div>
      </div>
    )
  }

  if (state.status === 'error') {
    return <ErrorState message="Gagal memuat daftar tamu." onRetry={() => void reload()} />
  }

  const byRsvp = (r: Rsvp) => guests.filter((g) => g.rsvp_status === r)
  const hadir = byRsvp('hadir')
  const menunggu = byRsvp('menunggu')
  const tidak = byRsvp('tidak_hadir')
  const sent = guests.filter((g) => g.invitation_status === 'terkirim').length
  const unsent = guests.length - sent
  const expected = people(hadir) + people(menunggu)
  const categories = tally.rows.map((r) => r.category)
  const atLimit = !isPremium && guests.length >= FREE_GUEST_LIMIT
  const nearLimit = !isPremium && !atLimit && guests.length >= FREE_GUEST_LIMIT * 0.7
  const mySide: MemberSide = me ? resolveSide(me) : 'cpp'
  const addGuest = () => (atLimit ? navigate(premiumHref('tamu')) : setSheet({ mode: 'add' }))
  const editing = sheet?.mode === 'edit' ? guests.find((g) => g.id === sheet.id) : undefined
  const openGuest = (g: Guest) => setSheet({ mode: 'edit', id: g.id })
  const toggleInvite = (g: Guest) => void updateGuestInvitation(g.id, g.invitation_status === 'terkirim' ? 'belum' : 'terkirim')

  const q = query.trim().toLowerCase()
  const filteredList = guests.filter((g) => {
    if (side !== 'all' && g.side !== side) return false
    if (category !== 'all' && g.group_name !== category) return false
    if (rsvpFilter !== 'all' && g.rsvp_status !== rsvpFilter) return false
    if (unsentOnly && g.invitation_status === 'terkirim') return false
    if (!q) return true
    return [g.name, g.group_name, g.notes].some((f) => (f ?? '').toLowerCase().includes(q))
  })
  // Urutan stabil: kunci pilihan, lalu kategori, lalu urutan asli.
  const order = new Map(guests.map((g, i) => [g.id, i]))
  const shown = [...filteredList].sort((a, b) => {
    const primary = compareGuests(a, b, sort.key) * (sort.dir === 'asc' ? 1 : -1)
    if (primary !== 0) return primary
    const byCat = compareCategory(catOf(a), catOf(b))
    return byCat !== 0 ? byCat : (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)
  })
  const sections = Array.from(
    shown.reduce((map, g) => map.set(catOf(g), [...(map.get(catOf(g)) ?? []), g]), new Map<string, Guest[]>()),
  ).sort(([a], [b]) => compareCategory(a, b))
  const sheetFilterCount = (category !== 'all' ? 1 : 0) + (rsvpFilter !== 'all' ? 1 : 0) + (unsentOnly ? 1 : 0)
  const filtered = side !== 'all' || sheetFilterCount > 0 || q !== ''
  const sortValue = SORT_OPTIONS.find((o) => o.sort.key === sort.key && o.sort.dir === sort.dir)?.value ?? 'custom'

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
  }
  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'orang' ? 'desc' : 'asc' }))
  const closeGuestSheet = () => {
    setSheet(null)
    // Lepas #tambah agar menutup lembar tidak membukanya lagi saat halaman dimuat ulang.
    if (window.location.hash === '#tambah') {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    }
  }
  const applyTemplate = async () => {
    setApplying(true)
    setTemplateError(null)
    try {
      for (const draft of GUEST_TEMPLATE) await createGuest(draft)
    } catch (e) {
      setTemplateError(e instanceof Error ? e.message : 'Gagal menyiapkan daftar contoh. Coba lagi.')
    } finally {
      setApplying(false)
    }
  }

  const help = ['Tambah tamu per keluarga.', 'Ketuk amplop kalau undangan sudah dikirim.', 'Ketuk nama untuk mencatat jawaban.']

  return (
    <div className="space-y-8 lg:space-y-12">
      <PageHero
        tone="blush"
        title="Daftar"
        accent="tamu"
        eyebrow="Tamu undangan"
        mood="love"
        slot="guests-hero"
        description="Undangan pihak pria dan wanita, rapi per kategori."
        actions={
          <>
            <Button size="md" onClick={addGuest} aria-label="Tambah tamu" icon={atLimit ? <Crown className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}>
              Tambah tamu
            </Button>
            {guests.length > 0 && (
              <ButtonLink to="/app/undangan#kirim" variant="secondary" size="md" aria-label="Kirim undangan" icon={<Send className="size-4" aria-hidden />}>
                <span className="sm:hidden">Kirim</span>
                <span className="hidden sm:inline">Kirim undangan</span>
              </ButtonLink>
            )}
            <HelpButton steps={help} />
          </>
        }
      >
        {guests.length > 0 && (
          <div className="space-y-5">
            <div>
              <p className="eyebrow">Perkiraan yang datang</p>
              <p className="mt-2 flex items-baseline gap-2 leading-none text-ink">
                <CountUp value={expected} format={(n) => String(n)} className="font-display text-[3rem] font-normal tracking-tight tabular lg:text-[4rem]" />
                <span className="font-display text-lg italic text-ink-muted lg:text-xl">orang</span>
              </p>
              <p className="mt-2 text-meta text-ink-muted tabular">
                dari {guests.length} undangan · {people(guests)} orang diundang
              </p>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4 lg:grid-cols-2 2xl:grid-cols-4">
              <StatPill size="sm" label="Undangan" value={<span className="tabular">{guests.length}</span>} />
              <StatPill size="sm" label="Belum jawab" value={<span className="tabular">{menunggu.length}</span>} />
              <StatPill size="sm" label="Hadir" value={<span className="tabular text-success">{hadir.length}</span>} />
              {unsent > 0 ? (
                <button
                  type="button"
                  aria-pressed={unsentOnly}
                  onClick={() => {
                    setUnsentOnly(true)
                    scrollToList()
                  }}
                  className="group cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <StatPill
                    size="sm"
                    label={<span className={cn('text-primary underline-offset-4 group-hover:underline', unsentOnly && 'underline')}>Belum dikirim</span>}
                    value={<span className="tabular">{unsent}</span>}
                  />
                </button>
              ) : (
                <StatPill size="sm" label="Belum dikirim" value={<span className="text-success">Semua terkirim</span>} />
              )}
            </div>

            <div className="space-y-1.5">
              <StackBar
                label="Jawaban tamu"
                total={guests.length}
                segments={[
                  { value: hadir.length, tone: 'success', label: 'Hadir' },
                  { value: tidak.length, tone: 'muted', label: 'Tidak datang' },
                ]}
              />
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted" aria-hidden>
                <Legend dot="bg-success" label="Hadir" value={hadir.length} />
                <Legend dot="bg-border-strong" label="Tidak datang" value={tidak.length} />
                <Legend dot="bg-surface ring-1 ring-border-strong" label="Belum jawab" value={menunggu.length} />
              </p>
            </div>

            {nearLimit && (
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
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
          </div>
        )}
      </PageHero>

      {templateError && (
        <p role="alert" className="text-meta text-danger">
          {templateError}
        </p>
      )}

      {/* Tetap tampilkan template selama diterapkan: daftar terisi satu per satu. */}
      {guests.length === 0 || applying ? (
        <div className="space-y-3">
          <StarterTemplate
            tone="blush"
            mood="love"
            title="Mulai dari daftar contoh"
            description="Delapan undangan contoh dari pihak pria dan wanita. Tinggal ganti namanya atau hapus."
            items={GUEST_TEMPLATE.map((g) => {
              const Icon = categoryStyle(g.group_name ?? 'Lainnya').icon
              return {
                title: g.name.replace(' (contoh)', ''),
                meta: `${g.group_name} · pihak ${GUEST_SIDE_LABEL[g.side].toLowerCase()}`,
                trailing: `${g.guest_count} orang`,
                icon: <Icon aria-hidden />,
              }
            })}
            onApply={applyTemplate}
            applying={applying}
            secondary={
              <Button variant="secondary" size="lg" onClick={addGuest} icon={<Plus className="size-4" aria-hidden />}>
                Isi sendiri
              </Button>
            }
          />
        </div>
      ) : (
        <>
          {atLimit && (
            <LockedPanel
              source="tamu"
              title={`Batas ${FREE_GUEST_LIMIT} undangan paket Gratis tercapai`}
              description="Semua tamu yang sudah dicatat tetap aman dan bisa diubah. Upgrade untuk menambah tamu tanpa batas."
              className="rounded-card"
            />
          )}

          {/* Angka per kategori: ketuk untuk menyaring daftar. Di layar sangat lebar pindah ke kolom kanan. */}
          <Section
            title="Per kategori"
            eyebrow="Ketuk untuk menyaring"
            className="2xl:hidden"
            action={
              <button
                type="button"
                onClick={() => setRecapOpen(true)}
                aria-haspopup="dialog"
                className="inline-flex min-h-11 cursor-pointer items-center text-meta font-semibold text-primary underline-offset-4 hover:underline"
              >
                Lihat per kategori
              </button>
            }
          >
            <div className="-mx-4 flex snap-x gap-5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] lg:gap-x-8 lg:gap-y-5 lg:overflow-visible lg:px-0 lg:pb-0 [&::-webkit-scrollbar]:hidden">
              {tally.rows.map((row, i) => (
                <CategoryFigure
                  key={row.category}
                  index={i}
                  category={row.category}
                  total={row.total}
                  cpp={row.cpp.invites}
                  active={category === row.category}
                  onClick={() => setCategory((c) => (c === row.category ? 'all' : row.category))}
                />
              ))}
            </div>
          </Section>

          <div className="grid grid-cols-1 gap-10 2xl:grid-cols-[minmax(0,1fr)_22rem] 2xl:gap-14">
            <section ref={listRef} aria-labelledby="guest-list-title" className="min-w-0 scroll-mt-[4.5rem] space-y-3 lg:scroll-mt-24">
              <div className="flex flex-wrap items-end gap-x-3 gap-y-3">
                <div className="mr-auto min-w-0">
                  <p className="eyebrow mb-1 tabular">{guests.length} undangan · {people(guests)} orang</p>
                  <h2 id="guest-list-title" className="font-display text-[1.375rem] leading-tight text-ink lg:text-[1.75rem]">
                    Semua tamu
                  </h2>
                </div>
                <ChipGroup
                  label="Pihak tamu"
                  options={[
                    { value: 'all' as SideFilter, label: 'Semua', count: tally.total.invites },
                    { value: 'cpp' as SideFilter, label: GUEST_SIDE_LABEL.cpp, count: tally.cpp.invites },
                    { value: 'cpw' as SideFilter, label: GUEST_SIDE_LABEL.cpw, count: tally.cpw.invites },
                  ]}
                  value={side}
                  onChange={setSide}
                  className="order-last w-full sm:order-none sm:w-auto"
                />
                <ViewToggle view={view} onChange={setView} />
              </div>

              {/* Bilah cari: menempel tepat di bawah bilah atas saat daftar digulir (tinggi tetap 3.75rem, dipakai kepala tabel). */}
              <div className="sticky top-14 z-20 -mx-4 flex h-[3.75rem] items-center gap-2 border-y border-border bg-canvas/90 px-4 backdrop-blur-md sm:-mx-6 sm:px-6 lg:top-[4.25rem] lg:mx-0 lg:px-0">
                <SearchInput label="Cari tamu" value={query} onChange={setQuery} placeholder={isDesktop ? 'Cari nama, kategori, catatan' : 'Cari tamu'} className="min-w-0 flex-1" />
                <SelectFilter label="Kategori" value={category} onChange={setCategory} className="hidden w-48 md:block">
                  <option value="all">Semua kategori</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </SelectFilter>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => setFilterOpen(true)}
                  aria-haspopup="dialog"
                  aria-label={sheetFilterCount > 0 ? `Saring, ${sheetFilterCount} aktif` : 'Saring'}
                  icon={<SlidersHorizontal className="size-4" aria-hidden />}
                  className={cn('shrink-0', sheetFilterCount > 0 && 'border-primary! text-primary!')}
                >
                  <span className="hidden sm:inline">Saring</span>
                  {sheetFilterCount > 0 && <span className="tabular">{sheetFilterCount}</span>}
                </Button>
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
              ) : view === 'daftar' ? (
                <>
                  <GuestTable guests={shown} sort={sort} onSort={toggleSort} onOpen={openGuest} onToggleInvite={toggleInvite} onDelete={(g) => confirm.ask(g)} />
                  <ul aria-label="Daftar tamu" className="grid grid-cols-1 border-t border-border sm:grid-cols-2 sm:gap-x-8 lg:hidden">
                    {shown.map((guest, i) => (
                      <GuestRow key={guest.id} guest={guest} index={i} showSide={side === 'all'} onOpen={() => openGuest(guest)} onToggleInvite={() => toggleInvite(guest)} />
                    ))}
                  </ul>
                </>
              ) : (
                <div className="columns-1 gap-10 pt-2 lg:columns-2 2xl:columns-3">
                  {sections.map(([name, list], i) => (
                    <CategorySection
                      key={name}
                      name={name}
                      list={list}
                      index={i}
                      showSide={side === 'all'}
                      onOpen={openGuest}
                      onToggleInvite={toggleInvite}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Layar sangat lebar: rekap kategori × pihak selalu terlihat di kolom kanan. */}
            <aside aria-label="Rekap per kategori" className="hidden min-w-0 2xl:block">
              <div className="sticky top-[5.5rem]">
                <Section title="Per kategori" eyebrow="Ketuk angka untuk menyaring">
                  <CategoryRecap tally={tally} side={side} category={category} onPick={pick} />
                </Section>
              </div>
            </aside>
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
        <SelectField
          label="Urutkan"
          value={sortValue}
          onChange={(e) => {
            const found = SORT_OPTIONS.find((o) => o.value === e.target.value)
            if (found) setSort(found.sort)
          }}
          options={[
            ...SORT_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
            ...(sortValue === 'custom' ? [{ value: 'custom', label: 'Urutan tabel' }] : []),
          ]}
        />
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

function Legend({ dot, label, value }: { dot: string; label: string; value: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('size-2 rounded-full', dot)} />
      {label} <span className="font-semibold text-ink tabular">{value}</span>
    </span>
  )
}

function ViewToggle({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  const opts: { value: View; label: string; icon: typeof Rows3 }[] = [
    { value: 'daftar', label: 'Daftar', icon: Rows3 },
    { value: 'kategori', label: 'Per kategori', icon: LayoutGrid },
  ]
  return (
    <div role="radiogroup" aria-label="Tampilan daftar" className="flex rounded-full border border-border p-0.5">
      {opts.map(({ value, label, icon: Icon }) => {
        const active = view === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            onClick={() => onChange(value)}
            className={cn(
              'relative inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-meta font-semibold transition-colors',
              'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
              active ? 'text-ink' : 'text-ink-subtle hover:text-ink',
            )}
          >
            {active && <m.span layoutId="guest-view" className="absolute inset-0 rounded-full bg-surface ring-1 ring-border-strong" aria-hidden />}
            <Icon className="relative size-4" aria-hidden />
            <span aria-hidden className="relative hidden sm:inline">
              {label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Satu angka kategori (gaya indeks majalah): garis rambut kiri, nama, jumlah undangan & orang, rasio pria/wanita. */
function CategoryFigure({
  category,
  total,
  cpp,
  active,
  index,
  onClick,
}: {
  category: string
  total: Tally
  cpp: number
  active: boolean
  index: number
  onClick: () => void
}) {
  const { tone, icon: Icon } = categoryStyle(category)
  const cppPct = total.invites ? (cpp / total.invites) * 100 : 0
  return (
    <m.button
      type="button"
      aria-pressed={active}
      aria-label={`${category}: ${total.invites} undangan, ${total.people} orang${active ? ', sedang disaring' : ''}`}
      onClick={onClick}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT, delay: 0.08 + Math.min(index, 8) * 0.04 }}
      className={cn(
        `tone-${tone}`,
        'group min-h-11 w-36 shrink-0 snap-start cursor-pointer py-1 pl-3 text-left transition-colors lg:w-auto',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        active ? 'border-l-2 border-primary' : 'border-l border-border hover:border-border-strong',
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <Icon className="size-3.5 shrink-0 text-[color:var(--tone-ink)]" aria-hidden />
        <span className={cn('truncate text-sm font-semibold transition-colors', active ? 'text-primary' : 'text-ink group-hover:text-primary')}>{category}</span>
      </span>
      <span className="mt-1.5 flex items-baseline gap-1.5">
        <span className="font-display text-[1.75rem] leading-none text-ink tabular">{total.invites}</span>
        <span className="text-xs text-ink-muted tabular">{total.people} orang</span>
      </span>
      <span aria-hidden className="mt-2 flex h-[3px] overflow-hidden rounded-full bg-cpw/60">
        <span className="h-full bg-cpp" style={{ width: `${cppPct}%` }} />
      </span>
    </m.button>
  )
}

const COLS: { key: SortKey; label: string; className: string; align?: 'right' }[] = [
  { key: 'nama', label: 'Nama', className: '' },
  { key: 'pihak', label: 'Pihak', className: 'w-24' },
  { key: 'kategori', label: 'Kategori', className: 'w-40 xl:w-44' },
  { key: 'orang', label: 'Orang', className: 'w-24', align: 'right' },
  { key: 'jawaban', label: 'Jawaban', className: 'w-36' },
  { key: 'undangan', label: 'Undangan', className: 'w-32' },
]

/** Kepala tabel menempel tepat di bawah bilah cari (bilah atas 4.25rem + bilah cari 3.75rem). */
const TH_STICKY = 'sticky top-32 z-10 border-b border-border bg-canvas/95 backdrop-blur-md'

/** Tabel tamu (desktop): langsung di atas kertas, baris bergaris rambut, bisa diurutkan. */
function GuestTable({
  guests,
  sort,
  onSort,
  onOpen,
  onToggleInvite,
  onDelete,
}: {
  guests: Guest[]
  sort: Sort
  onSort: (key: SortKey) => void
  onOpen: (g: Guest) => void
  onToggleInvite: (g: Guest) => void
  onDelete: (g: Guest) => void
}) {
  return (
    <div className="hidden lg:block">
      <table className="w-full table-fixed border-collapse text-sm">
        <caption className="sr-only">Daftar tamu undangan. Klik judul kolom untuk mengurutkan.</caption>
        <colgroup>
          {COLS.map((c) => (
            <col key={c.key} className={c.className} />
          ))}
          <col className="w-24" />
        </colgroup>
        <thead>
          <tr>
            {COLS.map((c) => {
              const active = sort.key === c.key
              const SortIcon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className={cn(
                    TH_STICKY,
                    'py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-ink-subtle first:pl-0',
                    c.key === 'jawaban' ? 'pl-4 pr-1' : 'px-1',
                    c.align === 'right' ? 'text-right' : 'text-left',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSort(c.key)}
                    className={cn(
                      'group/sort inline-flex h-9 cursor-pointer items-center gap-1 rounded-full px-2 uppercase tracking-[0.12em] transition-colors hover:bg-surface-muted hover:text-ink',
                      'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
                      active && 'text-ink',
                    )}
                  >
                    {c.label}
                    <SortIcon className={cn('size-3.5 transition-opacity', active ? 'opacity-100' : 'opacity-40 group-hover/sort:opacity-80')} aria-hidden />
                  </button>
                </th>
              )
            })}
            <th scope="col" className={cn(TH_STICKY, 'px-2 py-1.5')}>
              <span className="sr-only">Aksi</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {guests.map((g, i) => (
            <m.tr
              key={g.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: EASE_OUT, delay: Math.min(i, 16) * 0.018 }}
              className="group border-b border-border/70 transition-colors hover:bg-surface/70"
            >
              <td className="py-1.5 pl-2 pr-2">
                <button
                  type="button"
                  onClick={() => onOpen(g)}
                  className="flex min-h-12 w-full min-w-0 cursor-pointer items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <GuestAvatar guest={g} />
                  <span className="min-w-0">
                    <span className="block truncate font-display text-[1.0625rem] leading-snug text-ink transition-colors group-hover:text-primary">{g.name}</span>
                    {g.notes && <span className="block truncate text-xs text-ink-muted">{g.notes}</span>}
                  </span>
                </button>
              </td>
              <td className="px-3">
                <SideChip side={g.side} />
              </td>
              <td className="px-3">
                <CategoryChip category={catOf(g)} />
              </td>
              <td className="px-3 text-right font-num font-semibold text-ink">{g.guest_count}</td>
              <td className="pl-6 pr-3">
                <RsvpChip rsvp={g.rsvp_status} />
              </td>
              <td className="px-2">
                <InviteToggle guest={g} onToggle={() => onToggleInvite(g)} />
              </td>
              <td className="pr-1">
                <div className="flex justify-end gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                  <IconButton label={`Ubah ${g.name}`} onClick={() => onOpen(g)}>
                    <Pencil className="size-4" aria-hidden />
                  </IconButton>
                  <IconButton label={`Hapus ${g.name}`} tone="danger" onClick={() => onDelete(g)}>
                    <Trash2 className="size-4" aria-hidden />
                  </IconButton>
                </div>
              </td>
            </m.tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-b border-border-strong text-xs text-ink-muted">
            <td className="py-3.5 pl-2 font-semibold text-ink" colSpan={3}>
              <span className="inline-flex items-center gap-2 uppercase tracking-[0.12em]">
                <UsersRound className="size-4 text-gold-text" aria-hidden />
                <span className="tabular">{guests.length} undangan</span>
              </span>
            </td>
            <td className="px-3 text-right font-num text-base font-semibold text-ink">{people(guests)}</td>
            <td colSpan={3} className="px-3">
              orang
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

/** Baris ringkas bergaris rambut (HP & tablet). */
function GuestRow({ guest, index, showSide, onOpen, onToggleInvite }: { guest: Guest; index: number; showSide: boolean; onOpen: () => void; onToggleInvite: () => void }) {
  const sideName = GUEST_SIDE_LABEL[guest.side]
  return (
    <m.li
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT, delay: Math.min(index, 12) * 0.025 }}
      className="group flex min-w-0 items-stretch border-b border-border/70"
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-16 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2.5 pr-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <GuestAvatar guest={guest} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-body font-semibold leading-tight text-ink">
            {showSide && <span className="sr-only">Pihak {sideName.toLowerCase()}, </span>}
            {guest.name}
          </span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
            <span className="shrink-0 tabular">{guest.guest_count} orang</span>
            <span aria-hidden className="text-border-strong">
              ·
            </span>
            <span className="min-w-0 truncate">{catOf(guest)}</span>
            <span aria-hidden className="text-border-strong">
              ·
            </span>
            <span className={cn('shrink-0 font-semibold', RSVP_META[guest.rsvp_status].text)}>{RSVP_META[guest.rsvp_status].label}</span>
          </span>
        </span>
      </button>
      <InviteToggle guest={guest} onToggle={onToggleInvite} variant="tile" />
    </m.li>
  )
}

/** Satu kategori (tampilan "Per kategori"): judul serif + baris bergaris rambut, tanpa kartu. */
function CategorySection({
  name,
  list,
  index,
  showSide,
  onOpen,
  onToggleInvite,
}: {
  name: string
  list: Guest[]
  index: number
  showSide: boolean
  onOpen: (g: Guest) => void
  onToggleInvite: (g: Guest) => void
}) {
  const { tone, icon: Icon } = categoryStyle(name)
  return (
    <m.section
      aria-label={name}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT, delay: Math.min(index, 6) * 0.05 }}
      className={cn(`tone-${tone}`, 'mb-10 break-inside-avoid')}
    >
      <header className="flex items-end gap-2.5 border-b border-border pb-2.5">
        <Icon className="mb-1 size-4 shrink-0 text-[color:var(--tone-ink)]" aria-hidden />
        <h3 className="min-w-0 flex-1 truncate font-display text-xl leading-tight text-ink">{name}</h3>
        <span className="shrink-0 pb-0.5 text-xs text-ink-muted tabular">
          {list.length} undangan · {people(list)} orang
        </span>
      </header>
      <ul className="divide-y divide-border/70">
        {list.map((g) => (
          <li key={g.id} className="group flex items-stretch transition-colors hover:bg-surface/60">
            <button
              type="button"
              onClick={() => onOpen(g)}
              className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pr-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            >
              {showSide && (
                <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full border border-border text-xs font-semibold', SIDE_TONE[g.side].text)}>
                  <span aria-hidden>{GUEST_SIDE_LABEL[g.side][0]}</span>
                  <span className="sr-only">Pihak {GUEST_SIDE_LABEL[g.side].toLowerCase()}, </span>
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-medium text-ink transition-colors group-hover:text-primary">{g.name}</span>
                <span className="block truncate text-meta text-ink-muted">{[`${g.guest_count} orang`, g.notes].filter(Boolean).join(' · ')}</span>
              </span>
              <RsvpChip rsvp={g.rsvp_status} compact />
            </button>
            <InviteToggle guest={g} onToggle={() => onToggleInvite(g)} variant="tile" />
          </li>
        ))}
      </ul>
    </m.section>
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
            'flex min-h-11 w-full cursor-pointer flex-col items-end justify-center rounded-xl px-2 py-1 text-right transition-colors disabled:cursor-default',
            active ? 'bg-primary-soft text-primary' : 'enabled:hover:bg-surface-muted',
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
