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
import { cn } from '@/lib/cn'
import { CoverHero } from './dashboard/CoverHero'
import { Journey, journeyStops } from './dashboard/Journey'
import { Ledger, MoodArch, PriorityList, QuickLinks, type GuestSummary } from './dashboard/tiles'

function isDemo(): boolean {
  try {
    return getCurrentDemoAccount() != null
  } catch {
    return false
  }
}

/** Kolom bawah: daftar utama + rel kanan (HP satu kolom; lg dua kolom; xl tiga kolom). */
const COLUMNS =
  'grid grid-cols-1 gap-y-9 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-x-10 xl:grid-cols-[minmax(0,1fr)_19rem_18rem] xl:gap-x-10 2xl:grid-cols-[minmax(0,1fr)_22rem_21rem] 2xl:gap-x-14'
/** Garis rambut tegak pemisah kolom rel (desktop). */
const RAIL = 'lg:border-l lg:border-border/70 lg:pl-10 2xl:pl-14'

/**
 * Beranda bergaya majalah: sampul editorial (nama, tanggal, hitung mundur), buku besar angka
 * selebar layar, lalu kolom: yang perlu diurus (daftar bergaris), catat cepat, dan foto Ruang kita.
 */
export function DashboardPage() {
  const wedding = useWedding()
  const { partner } = useWorkspace()
  const [flash] = useState(peekFlash)
  useEffect(clearFlash, [])
  const [demo] = useState(isDemo)
  const { state, reload } = useDashboardData(wedding.id)

  return (
    <div className="space-y-7 lg:space-y-10">
      {demo && <DemoStrip />}
      {flash && <Alert tone="success">{flash}</Alert>}

      {/* Sampul tetap terpasang (tidak beranimasi ulang) saat data selesai dimuat. */}
      <CoverHero wedding={wedding} />

      <div aria-busy={state.status === 'loading' || undefined}>
        {state.status === 'loading' && <DashboardSkeleton />}
        {state.status === 'error' && <ErrorState message="Beranda gagal dimuat. Cek internetmu lalu coba lagi." onRetry={() => void reload()} />}
        {state.status === 'ready' && <DashboardContent wedding={wedding} data={state.data} showInvite={!partner} />}
      </div>
    </div>
  )
}

function DemoStrip() {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 border-b border-border/70 text-meta text-ink-muted">
      <span className="flex min-w-0 items-center gap-2.5 py-1.5 leading-snug">
        <span className="size-1.5 shrink-0 rounded-full bg-gold" aria-hidden />
        Kamu sedang mencoba akun demo.
      </span>
      <a
        href="/register"
        className="inline-flex min-h-11 shrink-0 items-center font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
    <div className="space-y-9 lg:space-y-12">
      <Ledger summary={summary} done={doneTasks} total={checklistTasks.length} vendors={data.vendors} duePayments={duePayments} guests={guests} />

      {showInvite && <PartnerInvite wide />}

      <div className={COLUMNS}>
        {isFresh ? (
          <Journey
            className="lg:row-span-2 xl:row-span-1"
            stops={journeyStops({
              hasBudget: summary.totalBudget > 0,
              hasDoneTask: doneTasks > 0,
              hasGuests: guests.status === 'ready' && guests.invites > 0,
            })}
          />
        ) : (
          <PriorityList items={priorities} total={allPriorities.length} next={next} className="lg:row-span-2 xl:row-span-1" />
        )}
        <QuickLinks className={RAIL} />
        <MoodArch className={cn(RAIL, 'lg:pt-2 xl:pt-0')} />
      </div>
    </div>
  )
}

/** Kerangka buku besar + kolom (sampul sudah tampil di atasnya). */
function DashboardSkeleton() {
  return (
    <div className="space-y-9 lg:space-y-12">
      <div className="grid grid-cols-3 gap-x-4 gap-y-4 border-y border-border py-5 lg:gap-x-8 lg:py-7 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Skeleton className="col-span-3 h-24 rounded-xl lg:h-28 xl:col-span-1" />
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-20 rounded-xl lg:h-28" />
        ))}
      </div>
      <div className={COLUMNS}>
        <Skeleton className="h-72 rounded-card lg:row-span-2 xl:row-span-1" />
        <Skeleton className="h-64 rounded-card" />
        <Skeleton className="h-64 rounded-card" />
      </div>
    </div>
  )
}
