import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { ChevronRight, Crown, Lock, LogOut, Moon, Music, Sun, UserPlus, VolumeX, X } from 'lucide-react'
import { AnimatePresence, EASE_OUT, SPRING, m } from '@/components/motion'
import { Logo } from '@/components/ui/Logo'
import { Sheet } from '@/components/ui/Sheet'
import { Sera } from '@/components/brand/Sera'
import { MemberAvatar } from '@/components/couple/Cover'
import { SideGate } from '@/components/couple/SidePicker'
import { useSound } from '@/components/sound/SoundProvider'
import { useAuth } from '@/auth/AuthProvider'
import { firstName, useWedding, useWorkspace } from '@/auth/WorkspaceProvider'
import { PremiumProvider, usePremium } from '@/hooks/usePremium'
import { getCurrentDemoAccount } from '@/lib/demoData'
import { cn } from '@/lib/cn'
import { applyTheme, useTheme } from '@/lib/theme'
import { daysBetween, formatDateShort, formatRupiahShort, parseDateOnly } from '@/lib/format'
import { GROUPS, NAV, activeGroup, itemActive, type NavGroup, type NavItem } from './nav'

/**
 * Shell aplikasi "workspace":
 * - Laptop (>=1024px): sidebar berlabel di kiri (nama produk, ruang pasangan, menu per kelompok,
 *   lalu Premium/Pengaturan/akun di bawah). Tidak ada topbar; judul halaman langsung di kanvas.
 * - HP/tablet: bar atas 56px (logo + akun), sub-menu grup sebagai tab, dan tab bawah yang menempel.
 */

/** Route yang konten utamanya mengisi penuh lebar layar. */
const FULL_WIDTH_ROUTES = ['/app/kita/curhat']
/** Route tempat tombol Sera melayang (HP) disembunyikan. */
const HIDE_SERA_ROUTES = ['/app/kita/curhat', '/app/undangan']

const LAST_KEY = 'serasi:nav-last'

/** Ingat halaman terakhir per grup, supaya tab bawah kembali ke sub-menu yang terakhir dibuka. */
function useLastVisited() {
  const location = useLocation()
  const [map, setMap] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(LAST_KEY) ?? '{}') as Record<string, string>
    } catch {
      return {}
    }
  })
  useEffect(() => {
    const g = activeGroup(location)
    if (!g) return
    const path = location.pathname + location.search
    setMap((prev) => {
      if (prev[g.key] === path) return prev
      const next = { ...prev, [g.key]: path }
      try {
        sessionStorage.setItem(LAST_KEY, JSON.stringify(next))
      } catch {
        /* abaikan */
      }
      return next
    })
  }, [location])
  return (g: NavGroup) => map[g.key] ?? g.items[0]!.to
}

export function AppLayout() {
  const wedding = useWedding()
  return (
    <PremiumProvider weddingId={wedding.id}>
      <AppShell />
    </PremiumProvider>
  )
}

function AppShell() {
  const { isPremium, isAdmin } = usePremium()
  const { signOut } = useAuth()
  const location = useLocation()
  const isDemo = Boolean(getCurrentDemoAccount())
  const lastFor = useLastVisited()
  const group = activeGroup(location)
  const fullWidth = FULL_WIDTH_ROUTES.some((p) => location.pathname.startsWith(p))
  const onSignOut = () => void signOut()
  const { mode } = useTheme()

  // Mode gelap hanya di dalam aplikasi: dipasang di sini, dilepas saat keluar ke halaman publik.
  useLayoutEffect(() => {
    applyTheme(mode)
  }, [mode])
  useEffect(() => () => applyTheme(null), [])

  return (
    <div data-premium={isPremium || undefined} className="relative isolate min-h-dvh lg:flex">
      <div className="app-backdrop" aria-hidden />
      <a href="#main" className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Lewati ke konten utama
      </a>

      <Sidebar isDemo={isDemo} isAdmin={isAdmin} onSignOut={onSignOut} />

      <div className="min-w-0 flex-1">
        <MobileTopBar isDemo={isDemo} isAdmin={isAdmin} onSignOut={onSignOut} />

        <main
          id="main"
          className={cn(
            'mx-auto w-full px-4 pb-[calc(8.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:px-8 lg:pb-16 lg:pt-8 xl:px-10',
            fullWidth ? 'max-w-none' : 'max-w-[1480px]',
          )}
        >
          {group && group.items.length > 1 && <GroupTabs group={group} />}
          {/* Pindah halaman: muncul cepat tanpa gerakan besar (layar kerja, bukan presentasi). */}
          <m.div key={location.pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18, ease: EASE_OUT }}>
            <Outlet />
          </m.div>
        </main>
      </div>

      <BottomNav lastFor={lastFor} />
      {!HIDE_SERA_ROUTES.some((p) => location.pathname.startsWith(p)) && <FloatingSera />}
      <SideGate />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Sidebar (laptop)
// ---------------------------------------------------------------------------

function Sidebar({ isDemo, isAdmin, onSignOut }: { isDemo: boolean; isAdmin: boolean; onSignOut: () => void }) {
  return (
    <aside
      aria-label="Menu aplikasi"
      className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-canvas lg:flex xl:w-64"
    >
      <div className="flex h-14 shrink-0 items-center px-5">
        <Logo to="/app/dashboard" className="[&>span]:text-[1.375rem] [&>svg]:size-7" />
      </div>

      <CoupleSwitch className="mx-3 mb-2" />

      <nav aria-label="Navigasi utama" className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-1">
        <ul>
          <li>
            <SideLink item={NAV.beranda} />
          </li>
        </ul>
        {GROUPS.filter((g) => g.key !== 'beranda').map((g) => (
          <div key={g.key} className="mt-4">
            <p className="px-3 pb-1 text-xs font-medium text-ink-subtle">{g.label}</p>
            <ul className="space-y-0.5">
              {g.items.map((it) => (
                <li key={it.to}>
                  <SideLink item={it} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-0.5 border-t border-border px-3 py-2.5">
        <PremiumRow />
        <SideLink item={NAV.settings} />
        {isAdmin && <SideLink item={NAV.admin} />}
        <AccountRow isDemo={isDemo} onSignOut={onSignOut} />
      </div>
    </aside>
  )
}

/** Ruang kerja pasangan di puncak sidebar: siapa, tanggal, hitung mundur. Menuju halaman Kita. */
function CoupleSwitch({ className }: { className?: string }) {
  const wedding = useWedding()
  const { me, partner, couple } = useWorkspace()
  const names = partner && me ? couple.map((mb) => firstName(mb.name)).join(' & ') : wedding.title
  const daysLeft = wedding.wedding_date ? daysBetween(new Date(), parseDateOnly(wedding.wedding_date)) : null
  const meta = [wedding.wedding_date ? formatDateShort(wedding.wedding_date) : null, daysLeft != null && daysLeft > 0 ? `${daysLeft} hari lagi` : null]
    .filter(Boolean)
    .join(' · ')
  return (
    <NavLink
      to="/app/kita"
      end
      className={({ isActive }) =>
        cn(
          'group flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors duration-150',
          isActive ? 'border-border-strong bg-surface' : 'border-border bg-surface hover:border-border-strong',
          className,
        )
      }
    >
      <span className="flex shrink-0 -space-x-2">
        {couple.map((mb) => (
          <MemberAvatar key={mb.userId} member={mb} size="sm" className="ring-2 ring-surface" />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink">{names}</span>
        {meta && <span className="block truncate text-xs text-ink-muted tabular">{meta}</span>}
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
    </NavLink>
  )
}

function SideLink({ item }: { item: NavItem }) {
  const location = useLocation()
  const active = itemActive(item, location)
  const Icon = item.icon
  const isCurhat = item.to === NAV.curhat.to
  return (
    <Link
      to={item.to}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-8 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors duration-150',
        active ? 'bg-active font-semibold text-ink' : 'text-ink-muted hover:bg-active/60 hover:text-ink',
      )}
    >
      {isCurhat ? (
        <Sera size={18} bob={false} sparkles={false} face={false} className="shrink-0" />
      ) : (
        <Icon className={cn('size-4 shrink-0 stroke-[1.75]', active ? 'text-primary' : 'text-ink-subtle')} aria-hidden />
      )}
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.private && <Lock className="size-3 shrink-0 text-ink-subtle" role="img" aria-label="Privat, hanya kamu" />}
    </Link>
  )
}

function PremiumRow() {
  const { isPremium, price } = usePremium()
  const location = useLocation()
  const active = itemActive(NAV.premium, location)
  return (
    <Link
      to="/app/premium"
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-8 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors duration-150',
        active ? 'bg-active text-ink' : 'text-ink-muted hover:bg-active/60 hover:text-ink',
      )}
    >
      <Crown className="size-4 shrink-0 text-gold-text" aria-hidden />
      <span className="min-w-0 flex-1 truncate">{isPremium ? 'Premium aktif' : 'Upgrade Premium'}</span>
      {!isPremium && <span className="shrink-0 text-xs text-gold-text tabular">{formatRupiahShort(price)}</span>}
    </Link>
  )
}

function AccountRow({ isDemo, onSignOut }: { isDemo: boolean; onSignOut: () => void }) {
  const { user } = useAuth()
  const { me } = useWorkspace()
  const { isPlaying, toggleSound } = useSound()
  const theme = useTheme()
  const dark = theme.mode === 'dark'
  return (
    <div className="mt-1.5 flex items-center gap-1 border-t border-border pl-3 pt-2.5">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">{me ? firstName(me.name) : 'Akun'}</span>
        {isDemo ? (
          <a href="/register" className="block truncate text-xs font-semibold text-primary hover:underline">
            Akun demo · Daftar gratis
          </a>
        ) : (
          <span className="block truncate text-xs text-ink-muted">{user?.email}</span>
        )}
      </span>
      <button
        type="button"
        onClick={toggleSound}
        aria-pressed={isPlaying}
        aria-label="Musik latar"
        title={isPlaying ? 'Matikan musik latar' : 'Putar musik latar'}
        className={cn(
          'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-active',
          isPlaying ? 'text-ink' : 'text-ink-subtle hover:text-ink',
        )}
      >
        {isPlaying ? <Music className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
      </button>
      <button
        type="button"
        onClick={theme.toggle}
        aria-pressed={dark}
        aria-label="Tema gelap"
        title={dark ? 'Pakai tema terang' : 'Pakai tema gelap'}
        className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-active hover:text-ink"
      >
        {dark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
      </button>
      <button
        type="button"
        onClick={onSignOut}
        aria-label={isDemo ? 'Keluar dari demo' : 'Keluar'}
        title={isDemo ? 'Keluar dari demo' : 'Keluar'}
        className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-active hover:text-ink"
      >
        <LogOut className="size-4" aria-hidden />
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Bar atas HP / tablet
// ---------------------------------------------------------------------------

function MobileTopBar({ isDemo, isAdmin, onSignOut }: { isDemo: boolean; isAdmin: boolean; onSignOut: () => void }) {
  const { isPremium } = usePremium()
  const { couple, me } = useWorkspace()
  const [accountOpen, setAccountOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setAccountOpen(false), [location.pathname, location.search])

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-canvas lg:hidden">
      <div className="flex h-14 items-center gap-2 pl-4 pr-2 sm:pl-6">
        <Logo to="/app/dashboard" className="shrink-0 [&>span]:text-[1.3rem] [&>svg]:size-7" />
        <div className="ml-auto flex items-center gap-1">
          <NavLink to="/app/premium" aria-label={isPremium ? 'Premium aktif' : 'Upgrade ke Premium'} className="flex min-h-11 items-center">
            <span
              className={cn(
                'inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold',
                isPremium ? 'bg-primary-deep text-gold-on-dark' : 'border border-gold/50 bg-gold-soft text-gold-text',
              )}
            >
              <Crown className="size-3.5" aria-hidden />
              {isPremium ? 'Premium' : 'Upgrade'}
            </span>
          </NavLink>
          {isDemo && <span className="hidden h-8 items-center rounded-full bg-active px-3 text-xs font-semibold text-ink-muted sm:inline-flex">Demo</span>}
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            aria-haspopup="dialog"
            aria-label="Akun dan pengaturan"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-active"
          >
            {me ? (
              <span className="flex -space-x-2.5">
                {couple.map((mb) => (
                  <MemberAvatar key={mb.userId} member={mb} size="sm" className="ring-2 ring-canvas" />
                ))}
              </span>
            ) : (
              <Sera size={30} bob={false} sparkles={false} />
            )}
          </button>
        </div>
      </div>

      <Sheet open={accountOpen} onClose={() => setAccountOpen(false)} title="Akun kita">
        <AccountBody isDemo={isDemo} isAdmin={isAdmin} onSignOut={onSignOut} />
      </Sheet>
    </header>
  )
}

function AccountBody({ isDemo, isAdmin, onSignOut }: { isDemo: boolean; isAdmin: boolean; onSignOut: () => void }) {
  const { isPremium, price } = usePremium()
  const { user } = useAuth()

  return (
    <div className="space-y-3">
      <CoupleSwitch />

      <NavLink
        to="/app/premium"
        className={cn(
          'flex items-center gap-3 rounded-xl border p-3 transition-colors',
          isPremium ? 'border-primary-deep bg-primary-deep text-white' : 'border-gold/45 bg-gold-soft hover:border-gold',
        )}
      >
        <Crown className={cn('size-4 shrink-0', isPremium ? 'text-gold-on-dark' : 'text-gold-text')} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className={cn('block text-sm font-semibold', isPremium ? 'text-gold-on-dark' : 'text-ink')}>{isPremium ? 'Serasi Premium' : 'Upgrade ke Premium'}</span>
          <span className={cn('block text-xs', isPremium ? 'text-white/85' : 'text-ink-muted')}>
            {isPremium ? 'Semua fitur terbuka, selamanya' : `${formatRupiahShort(price)} sekali bayar berdua`}
          </span>
        </span>
        <ChevronRight className={cn('size-4 shrink-0', isPremium ? 'text-white/70' : 'text-ink-subtle')} aria-hidden />
      </NavLink>

      <ul className="space-y-0.5">
        <li>
          <PanelLink item={NAV.settings} />
        </li>
        {isAdmin && (
          <li>
            <PanelLink item={NAV.admin} />
          </li>
        )}
        <li>
          <ThemeSwitchRow />
        </li>
        <li>
          <MusicSwitchRow />
        </li>
      </ul>

      <div className="space-y-1 border-t border-border pt-2">
        {isDemo ? (
          <>
            <a href="/register" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-primary hover:bg-primary-soft/60">
              <UserPlus className="size-4" aria-hidden />
              Daftar gratis
            </a>
            <button type="button" onClick={onSignOut} className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-ink-muted hover:bg-active">
              <LogOut className="size-4" aria-hidden />
              Keluar dari demo
            </button>
          </>
        ) : (
          <>
            <p className="truncate px-3 text-xs text-ink-subtle">{user?.email}</p>
            <button type="button" onClick={onSignOut} className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-danger hover:bg-danger-soft">
              <LogOut className="size-4" aria-hidden />
              Keluar
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function PanelLink({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        cn('group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors', isActive ? 'bg-active text-ink' : 'text-ink hover:bg-active/70')
      }
    >
      <Icon className="size-4 shrink-0 text-ink-subtle" aria-hidden />
      <span className="flex-1">{item.label}</span>
      <ChevronRight className="size-4 text-ink-subtle" aria-hidden />
    </NavLink>
  )
}

/** Saklar tema gelap di menu akun (HP/tablet). Pilihan "ikuti perangkat" ada di Pengaturan. */
function ThemeSwitchRow() {
  const { mode, toggle } = useTheme()
  const dark = mode === 'dark'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={toggle}
      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-ink transition-colors hover:bg-active/70"
    >
      <Moon className="size-4 shrink-0 text-ink-subtle" aria-hidden />
      <span className="flex-1">Tema gelap</span>
      <span aria-hidden className={cn('relative inline-flex h-5 w-8 shrink-0 items-center rounded-full transition-colors', dark ? 'bg-ink' : 'bg-border-strong')}>
        <span className={cn('size-4 rounded-full bg-surface transition-transform duration-200', dark ? 'translate-x-3.5' : 'translate-x-0.5')} />
      </span>
    </button>
  )
}

/** Saklar musik latar (tombol melayang hanya ada di halaman publik). */
function MusicSwitchRow() {
  const { isPlaying, toggleSound } = useSound()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isPlaying}
      onClick={toggleSound}
      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-ink transition-colors hover:bg-active/70"
    >
      <Music className="size-4 shrink-0 text-ink-subtle" aria-hidden />
      <span className="flex-1">Musik latar</span>
      <span aria-hidden className={cn('relative inline-flex h-5 w-8 shrink-0 items-center rounded-full transition-colors', isPlaying ? 'bg-ink' : 'bg-border-strong')}>
        <span className={cn('size-4 rounded-full bg-surface transition-transform duration-200', isPlaying ? 'translate-x-3.5' : 'translate-x-0.5')} />
      </span>
    </button>
  )
}

// ---------------------------------------------------------------------------
// Sub-menu grup (HP/tablet; di laptop sudah ada di sidebar)
// ---------------------------------------------------------------------------

function GroupTabs({ group }: { group: NavGroup }) {
  const location = useLocation()
  const navRef = useRef<HTMLElement>(null)
  // Deretan sub-menu bisa lebih lebar dari layar: geser tab aktif ke tengah.
  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]')
    active?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [location.pathname, location.search])
  return (
    <nav
      ref={navRef}
      aria-label={`Menu ${group.label}`}
      className="-mx-4 -mt-4 mb-4 overflow-x-auto border-b border-border bg-canvas px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden [&::-webkit-scrollbar]:hidden"
    >
      <ul className="flex w-max min-w-full items-center gap-5">
        {group.items.map((it) => {
          const active = itemActive(it, location)
          return (
            <li key={it.to}>
              <Link
                to={it.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex h-11 items-center gap-1.5 text-sm transition-colors duration-150',
                  active ? 'font-semibold text-ink' : 'font-medium text-ink-muted hover:text-ink',
                )}
              >
                {active && <m.span layoutId={`group-tab-${group.key}`} transition={SPRING} className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-ink" aria-hidden />}
                <span className="relative whitespace-nowrap">{it.label}</span>
                {it.private && <Lock className="relative size-3 text-ink-subtle" aria-label="Privat" />}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

// ---------------------------------------------------------------------------
// Tab bawah HP (menempel di dasar layar)
// ---------------------------------------------------------------------------

function BottomNav({ lastFor }: { lastFor: (g: NavGroup) => string }) {
  const location = useLocation()
  return (
    <nav aria-label="Navigasi bawah" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {GROUPS.map((g) => {
          const active = g.items.some((it) => itemActive(it, location))
          const Icon = g.icon
          return (
            <li key={g.key}>
              <Link
                to={lastFor(g)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors',
                  active ? 'font-semibold text-ink' : 'text-ink-subtle hover:text-ink',
                )}
              >
                <span className="relative flex h-7 w-12 items-center justify-center">
                  {active && <m.span layoutId="bottom-active" transition={SPRING} className="absolute inset-0 rounded-full bg-primary-soft" aria-hidden />}
                  <Icon className={cn('relative size-5 stroke-[1.75]', active ? 'text-primary' : '')} aria-hidden />
                </span>
                {g.short}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

// ---------------------------------------------------------------------------
// Sera melayang (HP saja; di laptop Sera ada di sidebar)
// ---------------------------------------------------------------------------

const SERA_LINES = ['Lagi pusing mikirin nikahan? Cerita ke Sera yuk', 'Sera siap dengerin, rahasia aman', 'Capek? Istirahat sebentar sama Sera']

function FloatingSera() {
  const navigate = useNavigate()
  const [bubble, setBubble] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('serasi:sera-bubble') === 'off'
    } catch {
      return false
    }
  })

  useEffect(() => {
    if (dismissed) return
    let i = 0
    const showOnce = () => {
      setBubble(SERA_LINES[i % SERA_LINES.length]!)
      i += 1
      window.setTimeout(() => setBubble(null), 5200)
    }
    const first = window.setTimeout(showOnce, 2500)
    const every = window.setInterval(showOnce, 40000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(every)
    }
  }, [dismissed])

  return (
    <div className="pointer-events-none fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-3 z-40 flex items-end gap-2 lg:hidden">
      <AnimatePresence>
        {bubble && !dismissed && (
          <m.div
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="glass pointer-events-auto relative mb-2 max-w-[14rem] rounded-2xl rounded-br-sm py-2.5 pl-3.5 pr-8 text-xs font-medium text-ink shadow-pop"
          >
            {bubble}
            <button
              type="button"
              onClick={() => {
                setDismissed(true)
                try {
                  sessionStorage.setItem('serasi:sera-bubble', 'off')
                } catch {
                  /* abaikan */
                }
              }}
              aria-label="Tutup pesan Sera"
              className="absolute right-1 top-1 flex size-7 cursor-pointer items-center justify-center rounded-full text-ink-subtle hover:bg-active"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </m.div>
        )}
      </AnimatePresence>
      <button
        type="button"
        onClick={() => navigate('/app/kita/curhat')}
        aria-label="Curhat ke Sera (privat)"
        className="pointer-events-auto relative flex size-12 cursor-pointer items-center justify-center rounded-full border border-border bg-surface shadow-pop transition-transform active:scale-95"
      >
        <Sera size={40} sparkles={false} bob={false} />
      </button>
    </div>
  )
}
