import { useCallback, useEffect, useMemo, useState } from 'react'
import { useWedding, useWorkspace } from '@/auth/WorkspaceProvider'
import { PartnerInvite } from '@/components/couple/PartnerInvite'
import { useDashboardData, type DashboardData } from '@/hooks/useDashboardData'
import { useGuestsData } from '@/hooks/usePlanningData'
import { Alert, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { calculateFinance, upcomingPayments } from '@/lib/finance'
import { buildPriorities, dayMonth, isChecklistTask, nextOpenTask } from '@/lib/priorities'
import { getCurrentDemoAccount } from '@/lib/demoData'
import type { Wedding } from '@/lib/database.types'
import { clearFlash, peekFlash } from '@/lib/flash'
import { maskotFor } from '@/components/brand/Maskot'
import { otherSide } from '@/lib/side'
import { CountdownCard, HomeHeader } from './dashboard/HomeHeader'
import { SearchSheet } from './dashboard/SearchSheet'
import { Journey, journeyStops } from './dashboard/Journey'
import { SpotlightCard, StatCards, type GuestSummary } from './dashboard/tiles'

function isDemo(): boolean {
  try {
    return getCurrentDemoAccount() != null
  } catch {
    return false
  }
}

/** Dua kartu utama: hitung mundur + sorotan. */
const TOP = 'grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5'

/**
 * Beranda: sapaan + cari di atas gradasi warna peran, hitung mundur, satu hal paling dekat (kartu oranye),
 * lalu empat kartu angka. Akun baru juga melihat langkah awal.
 */
export function DashboardPage() {
  const wedding = useWedding()
  const { partner } = useWorkspace()
  const [flash] = useState(peekFlash)
  useEffect(clearFlash, [])
  const [demo] = useState(isDemo)
  const { state, reload } = useDashboardData(wedding.id)
  const [searching, setSearching] = useState(false)
  const closeSearch = useCallback(() => setSearching(false), [])

  return (
    <div className="space-y-4 lg:space-y-5">
      <HomeHeader wedding={wedding} onSearch={() => setSearching(true)} />
      <SearchSheet open={searching} onClose={closeSearch} weddingId={wedding.id} data={state.status === 'ready' ? state.data : null} />

      {flash && <Alert tone="success">{flash}</Alert>}

      <div aria-busy={state.status === 'loading' || undefined}>
        {state.status === 'loading' && <DashboardSkeleton />}
        {state.status === 'error' && <ErrorState message="Beranda gagal dimuat. Cek internetmu lalu coba lagi." onRetry={() => void reload()} />}
        {state.status === 'ready' && <DashboardContent wedding={wedding} data={state.data} showInvite={!partner} />}
      </div>
      {demo && <DemoStrip />}
    </div>
  )
}

/** Pengingat akun demo (HP saja; di desktop sudah ada di sidebar). */
function DemoStrip() {
  return (
    <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface py-1 pl-4 pr-2 text-meta text-ink-muted lg:hidden">
      <span className="min-w-0 leading-snug">Kamu sedang mencoba akun demo.</span>
      <a
        href="/register"
        className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 font-semibold text-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
      >
        Daftar gratis
      </a>
    </div>
  )
}

function DashboardContent({ wedding, data, showInvite }: { wedding: Wedding; data: DashboardData; showInvite: boolean }) {
  const guestsQuery = useGuestsData(wedding.id)
  const summary = useMemo(() => calculateFinance({ wedding, ...data }), [wedding, data])
  const vendorNames = useMemo(() => new Map(data.vendors.map((v) => [v.id, v.custom_name ?? 'vendor'])), [data.vendors])
  const allPriorities = useMemo(
    () => buildPriorities({ wedding, summary, tasks: data.tasks, payments: data.payments, vendorNames, limit: 1 }),
    [wedding, summary, data, vendorNames],
  )
  const checklistTasks = data.tasks.filter(isChecklistTask)
  const doneTasks = checklistTasks.filter((t) => t.status === 'done').length
  const duePayments = upcomingPayments(data.payments, new Date(), 30).length
  const next = useMemo(() => nextOpenTask(data.tasks), [data.tasks])
  const isFresh = data.expenses.length === 0 && data.vendors.length === 0 && data.payments.length === 0

  const { me } = useWorkspace()
  // Satu hal terdekat saja; daftar lengkapnya ada di halaman masing-masing.
  const top = allPriorities[0]
  const stops = journeyStops({
    hasBudget: summary.totalBudget > 0,
    hasDoneTask: doneTasks > 0,
    hasGuests: guestsQuery.state.status === 'ready' && guestsQuery.state.data.length > 0,
  })
  const firstStop = stops.find((s) => !s.done)
  const spotlight = isFresh && firstStop
    ? { title: firstStop.title, detail: firstStop.text, to: firstStop.to, action: 'Mulai' }
    : top
      ? { title: top.title, detail: top.detail, to: top.to, action: 'Urus sekarang' }
      : { title: 'Semua aman', detail: next ? `Berikutnya: ${next.title}, ${dayMonth(next.due_date)}` : 'Tidak ada yang mendesak.', to: '/app/checklist', action: 'Buka checklist' }

  const guestState = guestsQuery.state
  const guests: GuestSummary = useMemo(() => {
    if (guestState.status !== 'ready') return { status: guestState.status }
    const list = guestState.data
    return {
      status: 'ready',
      invites: list.length,
      people: list.reduce((sum, g) => sum + (g.guest_count || 0), 0),
      hadir: list.filter((g) => g.rsvp_status === 'hadir').length,
      menunggu: list.filter((g) => g.rsvp_status === 'menunggu').length,
    }
  }, [guestState])

  return (
    <div className="space-y-4 lg:space-y-5">
      <div className={TOP}>
        <CountdownCard wedding={wedding} tasks={data.tasks} />
        {/* Maskot pasangan: pria melihat kelinci, wanita melihat beruang. */}
        <SpotlightCard {...spotlight} scene={maskotFor(otherSide(me?.side ?? 'cpp'), 'pesan')} />
      </div>

      <StatCards summary={summary} done={doneTasks} total={checklistTasks.length} vendors={data.vendors} duePayments={duePayments} guests={guests} />

      {showInvite && <PartnerInvite wide />}

      {isFresh && <Journey stops={stops} />}
    </div>
  )
}

/** Kerangka kartu utama + kolom (kepala sudah tampil di atasnya). */
function DashboardSkeleton() {
  return (
    <div className="space-y-4 lg:space-y-5">
      <div className={TOP}>
        <Skeleton className="h-64 rounded-card" />
        <Skeleton className="h-44 rounded-card lg:h-64" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:gap-5 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-40 rounded-card" />
        ))}
      </div>
    </div>
  )
}
