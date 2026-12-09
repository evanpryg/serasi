import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { ArrowUpRight, ChevronDown, ChevronRight, Crown, Lock, LogOut, Music, UserPlus, X } from 'lucide-react'
import { AnimatePresence, EASE_OUT, SPRING, m } from '@/components/motion'
import { Logo } from '@/components/ui/Logo'
import { Sheet } from '@/components/ui/Sheet'
import { IconBlob } from '@/components/ui/Dream'
import { Sera } from '@/components/brand/Sera'
import { MemberAvatar } from '@/components/couple/Cover'
import { SideGate } from '@/components/couple/SidePicker'
import { useSound } from '@/components/sound/SoundProvider'
import { useAuth } from '@/auth/AuthProvider'
import { firstName, useWedding, useWorkspace } from '@/auth/WorkspaceProvider'
import { PremiumProvider, usePremium } from '@/hooks/usePremium'
import { getCurrentDemoAccount } from '@/lib/demoData'
import { cn } from '@/lib/cn'
import { daysBetween, formatDate, formatRupiahShort, parseDateOnly } from '@/lib/format'
import { GROUPS, NAV, activeGroup, itemActive, type NavGroup, type NavItem } from './nav'

/** Route yang konten utamanya mengisi penuh lebar layar. */
const FULL_WIDTH_ROUTES = ['/app/kita/curhat']
/** Route tempat tombol Sera melayang disembunyikan. */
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

  return (
    <div data-premium={isPremium || undefined} className="relative isolate min-h-dvh">
      <div className="app-backdrop" aria-hidden />
      <a href="#main" className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Lewati ke konten utama
      </a>

      <TopBar isDemo={isDemo} isAdmin={isAdmin} onSignOut={() => void signOut()} lastFor={lastFor} />

      <main
        id="main"
        className={cn(
          'mx-auto w-full px-4 pb-[calc(9.5rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 lg:px-10 lg:pb-20 lg:pt-6 2xl:px-14',
          fullWidth ? 'max-w-none' : 'max-w-[1760px]',
        )}
      >
        {group && group.items.length > 1 && <GroupTabs group={group} />}
        {/* Transisi halaman: masuk lembut setiap pindah route */}
        <m.div
          key={location.pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE_OUT }}
        >
          <Outlet />
        </m.div>
      </main>

      <BottomNav lastFor={lastFor} />
      {!HIDE_SERA_ROUTES.some((p) => location.pathname.startsWith(p)) && <FloatingSera />}
      <SideGate />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Topbar
// ---------------------------------------------------------------------------

function TopBar({ isDemo, isAdmin, onSignOut, lastFor }: { isDemo: boolean; isAdmin: boolean; onSignOut: () => void; lastFor: (g: NavGroup) => string }) {
  const { isPremium } = usePremium()
  const { couple, me } = useWorkspace()
  const [accountOpen, setAccountOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setAccountOpen(false), [location.pathname, location.search])

  return (
    <header className={cn('glass sticky top-0 z-40 !border-x-0 !border-t-0', isPremium && '!border-b-gold/50')}>
      <div className="mx-auto flex h-14 w-full max-w-[1760px] items-center gap-2 pl-4 pr-2 sm:pl-6 lg:h-[4.25rem] lg:px-10 2xl:px-14">
        <Logo to="/app/dashboard" className="shrink-0 [&>span]:text-[1.375rem] [&>svg]:size-7 lg:[&>span]:text-[1.6rem] lg:[&>svg]:size-8" />

        <nav aria-label="Navigasi utama" className="mx-auto hidden items-center gap-0.5 lg:flex">
          {GROUPS.map((g) => (
            <TopGroup key={g.key} group={g} to={lastFor(g)} />
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          {isPremium ? (
            <NavLink to="/app/premium" aria-label="Premium aktif" className="flex min-h-11 items-center">
              <span className="premium-sheen inline-flex h-8 items-center gap-1 rounded-full bg-primary-deep px-3 text-xs font-semibold text-gold-on-dark ring-1 ring-gold/50">
                <Crown className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">Premium</span>
              </span>
            </NavLink>
          ) : (
            <NavLink to="/app/premium" className="hidden min-h-11 items-center sm:flex">
              <span className="inline-flex h-8 items-center gap-1 rounded-full bg-gold-soft px-3 text-xs font-semibold text-gold-text ring-1 ring-gold/50 transition-transform hover:-translate-y-px">
                <Crown className="size-3.5" aria-hidden />
                Upgrade
              </span>
            </NavLink>
          )}
          {isDemo && <span className="hidden h-8 items-center rounded-full bg-surface-muted px-3 text-xs font-semibold text-ink-muted sm:inline-flex">Demo</span>}
          <AccountButton open={accountOpen} onToggle={() => setAccountOpen((v) => !v)} couple={couple} hasMe={Boolean(me)} />
        </div>
      </div>

      {/* Desktop: panel akun turun; HP: lembar */}
      <AccountPanel open={accountOpen} onClose={() => setAccountOpen(false)} isDemo={isDemo} isAdmin={isAdmin} onSignOut={onSignOut} />
    </header>
  )
}

function TopGroup({ group, to }: { group: NavGroup; to: string }) {
  const location = useLocation()
  const active = group.items.some((it) => itemActive(it, location))
  const [open, setOpen] = useState(false)
  const closeTimer = useRef<number | undefined>(undefined)
  const panelId = useId()
  const single = group.items.length === 1
  useEffect(() => setOpen(false), [location.pathname, location.search])

  const show = () => {
    window.clearTimeout(closeTimer.current)
    if (!single) setOpen(true)
  }
  const hide = () => {
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setOpen(false), 120)
  }

  return (
    <div
      className="relative"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hide()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      <Link
        to={to}
        aria-current={active ? 'page' : undefined}
        aria-expanded={single ? undefined : open}
        aria-controls={single ? undefined : panelId}
        className={cn(
          'group/top relative flex h-11 items-center gap-1.5 whitespace-nowrap px-3 text-sm font-semibold transition-colors duration-200 xl:px-4',
          active ? 'text-ink' : 'text-ink-muted hover:text-ink',
        )}
      >
        {active && <m.span layoutId="top-active" transition={SPRING} className="absolute inset-x-3 -bottom-[0.6rem] h-[2px] rounded-full bg-primary xl:inset-x-4" aria-hidden />}
        {!active && <span className="absolute inset-x-3 -bottom-[0.6rem] h-px origin-left scale-x-0 bg-ink/40 transition-transform duration-300 group-hover/top:scale-x-100 xl:inset-x-4" aria-hidden />}
        <span className="relative">{group.label}</span>
        {!single && <ChevronDown className={cn('relative size-3.5 transition-transform duration-300', open && 'rotate-180')} aria-hidden />}
      </Link>

      <AnimatePresence>
        {open && !single && (
          <m.div
            id={panelId}
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98, transition: { duration: 0.15 } }}
            transition={{ duration: 0.28, ease: EASE_OUT }}
            className="absolute left-1/2 top-full z-50 w-[23rem] -translate-x-1/2 pt-3"
          >
            <div className={cn('glass overflow-hidden rounded-2xl p-2 shadow-pop', `tone-${group.tone}`)}>
              <p className="eyebrow px-3 pb-1.5 pt-2">{group.label}</p>
              <ul>
                {group.items.map((it, i) => (
                  <m.li key={it.to} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i, duration: 0.25, ease: EASE_OUT }}>
                    <DropItem item={it} tone={group.tone} />
                  </m.li>
                ))}
              </ul>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function DropItem({ item, tone }: { item: NavItem; tone: NavGroup['tone'] }) {
  const location = useLocation()
  const active = itemActive(item, location)
  const Icon = item.icon
  return (
    <Link
      to={item.to}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors duration-200',
        active ? 'bg-surface-muted' : 'hover:bg-surface-muted/70',
      )}
    >
      <IconBlob tone={tone}>
        <Icon aria-hidden />
      </IconBlob>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          {item.label}
          {item.private && <Lock className="size-3 text-ink-subtle" role="img" aria-label="Privat, hanya kamu" />}
        </span>
        {item.desc && <span className="block truncate text-xs text-ink-muted">{item.desc}</span>}
      </span>
      <ArrowUpRight className="size-4 shrink-0 text-ink-subtle opacity-0 transition-[opacity,transform] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden />
    </Link>
  )
}

function AccountButton({
  open,
  onToggle,
  couple,
  hasMe,
}: {
  open: boolean
  onToggle: () => void
  couple: ReturnType<typeof useWorkspace>['couple']
  hasMe: boolean
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label="Akun dan pengaturan"
      className="flex h-11 cursor-pointer items-center gap-1 rounded-full pl-1.5 pr-2.5 transition-colors hover:bg-primary-soft/60"
    >
      {hasMe ? (
        <span className="flex -space-x-2.5">
          {couple.map((mb) => (
            <MemberAvatar key={mb.userId} member={mb} size="sm" />
          ))}
        </span>
      ) : (
        <Sera size={32} bob={false} sparkles={false} />
      )}
      <ChevronDown className={cn('size-3.5 text-ink-subtle transition-transform duration-300', open && 'rotate-180')} aria-hidden />
    </button>
  )
}

function AccountPanel({ open, onClose, isDemo, isAdmin, onSignOut }: { open: boolean; onClose: () => void; isDemo: boolean; isAdmin: boolean; onSignOut: () => void }) {
  const isDesktop = useIsDesktop()
  const body = <AccountBody isDemo={isDemo} isAdmin={isAdmin} onSignOut={onSignOut} />
  if (!isDesktop) {
    return (
      <Sheet open={open} onClose={onClose} title="Akun kita">
        {body}
      </Sheet>
    )
  }
  return (
    <AnimatePresence>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden />
          <m.div
            role="dialog"
            aria-label="Akun kita"
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98, transition: { duration: 0.15 } }}
            transition={{ duration: 0.28, ease: EASE_OUT }}
            onKeyDown={(e) => e.key === 'Escape' && onClose()}
            className="glass absolute right-6 top-[4.75rem] z-50 w-[22rem] origin-top-right rounded-2xl p-3 shadow-pop"
          >
            {body}
          </m.div>
        </>
      )}
    </AnimatePresence>
  )
}

function AccountBody({ isDemo, isAdmin, onSignOut }: { isDemo: boolean; isAdmin: boolean; onSignOut: () => void }) {
  const wedding = useWedding()
  const { me, partner, couple } = useWorkspace()
  const { isPremium, price } = usePremium()
  const { user } = useAuth()
  const names = partner && me ? couple.map((mb) => firstName(mb.name)).join(' & ') : wedding.title
  const daysLeft = wedding.wedding_date ? daysBetween(new Date(), parseDateOnly(wedding.wedding_date)) : null

  return (
    <div className="space-y-3">
      <NavLink to="/app/kita" className="dream-mesh tone-blush lift relative flex items-center gap-3 overflow-hidden rounded-xl border border-border/80 p-3.5">
        <span className="flex -space-x-3">
          {couple.map((mb) => (
            <MemberAvatar key={mb.userId} member={mb} size="md" />
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-lg font-semibold text-ink">{names}</span>
          <span className="block truncate text-xs text-ink-muted">
            {wedding.wedding_date ? formatDate(wedding.wedding_date) : wedding.city}
            {daysLeft != null && daysLeft > 0 && ` · ${daysLeft} hari lagi`}
          </span>
        </span>
      </NavLink>

      {isPremium ? (
        <NavLink
          to="/app/premium"
          className="premium-sheen flex items-center gap-3 rounded-xl bg-primary-deep p-3 text-white ring-1 ring-gold/50"
        >
          <Crown className="size-4 shrink-0 text-gold-on-dark" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-gold-on-dark">Serasi Premium</span>
            <span className="block text-xs text-white/85">Semua fitur terbuka, selamanya</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-white/70" aria-hidden />
        </NavLink>
      ) : (
        <NavLink to="/app/premium" className="lift flex items-center gap-3 rounded-xl bg-gold-soft p-3 ring-1 ring-gold/45">
          <Crown className="size-4 shrink-0 text-gold-text" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-ink">Upgrade ke Premium</span>
            <span className="block text-xs text-ink-muted">{formatRupiahShort(price)} sekali bayar berdua</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />
        </NavLink>
      )}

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
          <MusicSwitchRow />
        </li>
      </ul>

      <div className="space-y-1 border-t border-border/70 pt-2">
        {isDemo ? (
          <>
            <a href="/register" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-primary hover:bg-primary-soft/60">
              <UserPlus className="size-4" aria-hidden />
              Daftar gratis
            </a>
            <button type="button" onClick={onSignOut} className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-ink-muted hover:bg-surface-muted">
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
        cn('group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors', isActive ? 'bg-primary-soft text-primary' : 'text-ink hover:bg-primary-soft/50')
      }
    >
      <Icon className="size-4 shrink-0 text-ink-subtle" aria-hidden />
      <span className="flex-1">{item.label}</span>
      <ChevronRight className="size-4 text-ink-subtle transition-transform group-hover:translate-x-0.5" aria-hidden />
    </NavLink>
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
      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-ink transition-colors hover:bg-primary-soft/50"
    >
      <Music className="size-4 shrink-0 text-ink-subtle" aria-hidden />
      <span className="flex-1">Musik latar</span>
      <span aria-hidden className={cn('relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors', isPlaying ? 'bg-primary' : 'bg-border-strong')}>
        <span className={cn('size-5 rounded-full bg-white shadow-sm transition-transform duration-200', isPlaying ? 'translate-x-[1.125rem]' : 'translate-x-0.5')} />
      </span>
    </button>
  )
}

// ---------------------------------------------------------------------------
// Sub-menu grup (di atas halaman)
// ---------------------------------------------------------------------------

function GroupTabs({ group }: { group: NavGroup }) {
  const location = useLocation()
  const navRef = useRef<HTMLElement>(null)
  // Di HP deretan sub-menu bisa lebih lebar dari layar: geser tab aktif ke tengah.
  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]')
    active?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [location.pathname, location.search])
  return (
    <nav
      ref={navRef}
      aria-label={`Menu ${group.label}`}
      className="-mx-4 mb-5 overflow-x-auto px-4 [mask-image:linear-gradient(to_right,#000_88%,transparent)] [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:mb-8 lg:px-0 lg:[mask-image:none] [&::-webkit-scrollbar]:hidden"
    >
      <ul className={cn('flex w-max min-w-full items-center gap-5 border-b border-border lg:gap-8', `tone-${group.tone}`)}>
        {group.items.map((it) => {
          const active = itemActive(it, location)
          const Icon = it.icon
          return (
            <li key={it.to}>
              <Link
                to={it.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex h-11 items-center gap-2 text-sm font-semibold transition-colors duration-200',
                  active ? 'text-ink' : 'text-ink-muted hover:text-ink',
                )}
              >
                {active && (
                  <m.span
                    layoutId={`group-tab-${group.key}`}
                    transition={SPRING}
                    className="absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-primary"
                    aria-hidden
                  />
                )}
                <Icon className={cn('relative size-4 stroke-[1.75]', active ? 'text-primary' : '')} aria-hidden />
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
// Navigasi bawah HP (melayang)
// ---------------------------------------------------------------------------

function BottomNav({ lastFor }: { lastFor: (g: NavGroup) => string }) {
  const location = useLocation()
  return (
    <nav aria-label="Navigasi bawah" className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 lg:hidden">
      <ul className="glass mx-auto grid h-16 max-w-md grid-cols-5 rounded-2xl px-1 shadow-pop">
        {GROUPS.map((g) => {
          const active = g.items.some((it) => itemActive(it, location))
          const Icon = g.icon
          return (
            <li key={g.key}>
              <Link
                to={lastFor(g)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-16 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold transition-colors',
                  active ? 'text-primary' : 'text-ink-subtle hover:text-ink',
                )}
              >
                <span className="relative flex h-8 w-12 items-center justify-center">
                  {active && <m.span layoutId="bottom-active" transition={SPRING} className="absolute inset-0 rounded-full bg-primary-soft" aria-hidden />}
                  <Icon className={cn('relative size-5 stroke-[1.75] transition-transform duration-300', active ? 'text-primary' : '')} aria-hidden />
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
// Sera melayang (teman curhat)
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
    <div className="pointer-events-none fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-3 z-40 flex items-end gap-2 lg:bottom-6 lg:right-6">
      <AnimatePresence>
        {bubble && !dismissed && (
          <m.div
            initial={{ opacity: 0, x: 10, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 6, scale: 0.95, transition: { duration: 0.15 } }}
            transition={{ duration: 0.35, ease: EASE_OUT }}
            className="glass pointer-events-auto relative mb-3 max-w-[14rem] rounded-2xl rounded-br-sm py-2.5 pl-3.5 pr-8 text-xs font-medium text-ink shadow-pop"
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
              className="absolute right-1 top-1 flex size-7 cursor-pointer items-center justify-center rounded-full text-ink-subtle hover:bg-surface-muted"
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
        className="group pointer-events-auto relative flex size-14 cursor-pointer items-center justify-center rounded-full bg-surface shadow-pop ring-1 ring-gold/40 transition-transform duration-300 ease-out-soft hover:-translate-y-1 active:scale-95 lg:size-16"
      >
        <Sera size={50} sparkles={false} className="relative lg:scale-110" />
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------

function useIsDesktop() {
  const query = '(min-width: 64rem)'
  const [match, setMatch] = useState(() => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false))
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return match
}

