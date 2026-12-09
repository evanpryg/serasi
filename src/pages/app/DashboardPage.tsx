import { useEffect, useMemo, useState } from 'react'
import { useWedding, useWorkspace } from '@/auth/WorkspaceProvider'
import { PartnerInvite } from '@/components/couple/PartnerInvite'
import { useDashboardData, type DashboardData } from '@/hooks/useDashboardData'
import { useGuestsData } from '@/hooks/usePlanningData'
import { useIsDesktop } from '@/hooks/useIsDesktop'
import { Alert, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { calculateFinance, upcomingPayments } from '@/lib/finance'
import { buildPriorities, isChecklistTask, nextOpenTask } from '@/lib/priorities'
import { getCurrentDemoAccount } from '@/lib/demoData'
import type { Wedding } from '@/lib/database.types'
import { clearFlash, peekFlash } from '@/lib/flash'
import { HomeHeader } from './dashboard/HomeHeader'
import { Journey, journeyStops } from './dashboard/Journey'
import { Ledger, MoodArch, PriorityList, QuickLinks, type GuestSummary } from './dashboard/tiles'

function isDemo(): boolean {
  try {
    return getCurrentDemoAccount() != null
  } catch {
    return false
  }
}

/** Kolom bawah: daftar kerja utama + rel kanan (HP satu kolom). */
const COLUMNS = 'grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]'

/**
 * Beranda bergaya workspace: kepala ringkas (sapaan, tanggal, sisa hari), strip angka kunci yang
 * bisa diklik, lalu kolom: yang perlu diurus (kiri) dan catat cepat + Ruang kita (rel kanan).
 */
export function DashboardPage() {
  const wedding = useWedding()
  const { partner } = useWorkspace()
  const [flash] = useState(peekFlash)
  useEffect(clearFlash, [])
  const [demo] = useState(isDemo)
  const { state, reload } = useDashboardData(wedding.id)

  return (
    <div className="space-y-5 lg:space-y-6">
      {demo && <DemoStrip />}
      {flash && <Alert tone="success">{flash}</Alert>}

      <HomeHeader wedding={wedding} />

      <div aria-busy={state.status === 'loading' || undefined}>
        {state.status === 'loading' && <DashboardSkeleton />}
        {state.status === 'error' && <ErrorState message="Beranda gagal dimuat. Cek internetmu lalu coba lagi." onRetry={() => void reload()} />}
        {state.status === 'ready' && <DashboardContent wedding={wedding} data={state.data} showInvite={!partner} />}
      </div>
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
  const isDesktop = useIsDesktop()
  const guestsQuery = useGuestsData(wedding.id)
  const summary = useMemo(() => calculateFinance({ wedding, ...data }), [wedding, data])
  const vendorNames = useMemo(() => new Map(data.vendors.map((v) => [v.id, v.custom_name ?? 'vendor'])), [data.vendors])
  // Semua prioritas dihitung untuk angka di judul; yang tampil dipotong 3 (HP) / 6 (desktop).
  const allPriorities = useMemo(
    () => buildPriorities({ wedding, summary, tasks: data.tasks, payments: data.payments, vendorNames, limit: Number.POSITIVE_INFINITY }),
    [wedding, summary, data, vendorNames],
  )
  const priorities = useMemo(() => allPriorities.slice(0, isDesktop ? 6 : 3), [allPriorities, isDesktop])
  const checklistTasks = data.tasks.filter(isChecklistTask)
  const doneTasks = checklistTasks.filter((t) => t.status === 'done').length
  const duePayments = upcomingPayments(data.payments, new Date(), 30).length
  const next = useMemo(() => nextOpenTask(data.tasks), [data.tasks])
  const isFresh = data.expenses.length === 0 && data.vendors.length === 0 && data.payments.length === 0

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
    <div className="space-y-5 lg:space-y-6">
      <Ledger summary={summary} done={doneTasks} total={checklistTasks.length} vendors={data.vendors} duePayments={duePayments} guests={guests} />

      {showInvite && <PartnerInvite wide />}

      <div className={COLUMNS}>
        {isFresh ? (
          <Journey
            stops={journeyStops({
              hasBudget: summary.totalBudget > 0,
              hasDoneTask: doneTasks > 0,
              hasGuests: guests.status === 'ready' && guests.invites > 0,
            })}
          />
        ) : (
          <PriorityList items={priorities} total={allPriorities.length} next={next} />
        )}
        <div className="flex flex-col gap-5 lg:gap-6">
          <QuickLinks />
          <MoodArch className="lg:flex-1" />
        </div>
      </div>
    </div>
  )
}

/** Kerangka strip angka + kolom (kepala sudah tampil di atasnya). */
function DashboardSkeleton() {
  return (
    <div className="space-y-5 lg:space-y-6">
      <Skeleton className="h-48 rounded-card xl:h-40" />
      <div className={COLUMNS}>
        <Skeleton className="h-80 rounded-card" />
        <Skeleton className="h-64 rounded-card" />
      </div>
    </div>
  )
}
