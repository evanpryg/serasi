import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, type Location } from 'react-router'
import {
  Brain,
  CalendarClock,
  ChevronRight,
  Crown,
  FileCheck2,
  Heart,
  HeartHandshake,
  LayoutDashboard,
  ListChecks,
  Lock,
  LogOut,
  MailOpen,
  Menu as MenuIcon,
  MessageCircleHeart,
  Music,
  PiggyBank,
  Settings,
  ShieldCheck,
  Store,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { EASE_OUT, SPRING, m } from '@/components/motion'
import { Logo } from '@/components/ui/Logo'
import { Sheet } from '@/components/ui/Sheet'
import { MemberAvatar } from '@/components/couple/Cover'
import { SideGate } from '@/components/couple/SidePicker'
import { useSound } from '@/components/sound/SoundProvider'
import { useAuth } from '@/auth/AuthProvider'
import { firstName, useWedding, useWorkspace } from '@/auth/WorkspaceProvider'
import { PremiumBadge } from '@/components/premium/Premium'
import { PremiumProvider, usePremium } from '@/hooks/usePremium'
import { getCurrentDemoAccount } from '@/lib/demoData'
import { cn } from '@/lib/cn'
import { formatDate, formatRupiahShort } from '@/lib/format'

/** private: hanya terlihat oleh akun ini (ditandai ikon gembok). isActive: aturan aktif khusus (mis. query ?tab). */
type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean; private?: boolean; isActive?: (loc: Location) => boolean }

const isBerkasTab = (loc: Location) => new URLSearchParams(loc.search).get('tab') === 'legalitas'
const onChecklist = (loc: Location) => loc.pathname.startsWith('/app/checklist')

const NAV = {
  beranda: { to: '/app/dashboard', label: 'Beranda', icon: LayoutDashboard },
  anggaran: { to: '/app/budget', label: 'Anggaran', icon: Wallet },
  tabungan: { to: '/app/tabungan', label: 'Tabungan', icon: PiggyBank },
  vendor: { to: '/app/vendors', label: 'Vendor', icon: Store },
  checklist: { to: '/app/checklist', label: 'Checklist', icon: ListChecks, isActive: (loc) => onChecklist(loc) && !isBerkasTab(loc) },
  berkas: { to: '/app/checklist?tab=legalitas', label: 'Berkas KUA', icon: FileCheck2, isActive: (loc) => onChecklist(loc) && isBerkasTab(loc) },
  tamu: { to: '/app/guests', label: 'Tamu', icon: Users },
  rundown: { to: '/app/rundown', label: 'Rundown', icon: CalendarClock },
  undangan: { to: '/app/undangan', label: 'Undangan', icon: MailOpen },
  kita: { to: '/app/kita', label: 'Kita berdua', icon: Heart, end: true },
  kepribadian: { to: '/app/kita/kepribadian', label: 'Tes kepribadian', icon: Brain },
  deeptalk: { to: '/app/kita/deeptalk', label: 'Deep talk', icon: MessageCircleHeart },
  curhat: { to: '/app/kita/curhat', label: 'Teman curhat', icon: HeartHandshake, private: true },
  premium: { to: '/app/premium', label: 'Premium', icon: Crown },
  settings: { to: '/app/settings', label: 'Pengaturan', icon: Settings },
  admin: { to: '/app/admin/pembayaran', label: 'Kelola akun Premium', icon: ShieldCheck },
} satisfies Record<string, NavItem>

const PLANNING: NavItem[] = [NAV.beranda, NAV.anggaran, NAV.tabungan, NAV.vendor, NAV.checklist, NAV.berkas, NAV.tamu, NAV.rundown, NAV.undangan]
const COUPLE: NavItem[] = [NAV.kita, NAV.kepribadian, NAV.deeptalk, NAV.curhat]

/** Route yang konten utamanya mengisi penuh lebar layar (tanpa batas max-w-6xl). */
const FULL_WIDTH_ROUTES = ['/app/kita/curhat']

// Bottom nav: 4 tujuan utama + tombol Menu.
const MOBILE_PRIMARY: NavItem[] = [
  NAV.beranda,
  NAV.anggaran,
  { ...NAV.checklist, isActive: onChecklist },
  { to: '/app/kita', label: 'Kita', icon: Heart },
]

/** Isi lembar Menu di HP, dikelompokkan. */
const MOBILE_MENU = {
  persiapan: [NAV.tabungan, NAV.vendor, NAV.tamu, NAV.rundown, NAV.undangan, NAV.berkas],
  kita: [NAV.kepribadian, NAV.deeptalk, NAV.curhat],
  akun: [NAV.premium, NAV.settings],
} satisfies Record<string, NavItem[]>

/** Halaman yang membuat tombol Menu tampil aktif. */
const MENU_PATHS = ['/app/tabungan', '/app/vendors', '/app/guests', '/app/rundown', '/app/undangan', '/app/premium', '/app/settings', '/app/admin']

export function AppLayout() {
  const wedding = useWedding()
  return (
    <PremiumProvider weddingId={wedding.id}>
      <AppShell />
    </PremiumProvider>
  )
}

function AppShell() {
  const wedding = useWedding()
  const { me, partner, couple } = useWorkspace()
  const { isPremium, isAdmin } = usePremium()
  const { signOut, user } = useAuth()
  const location = useLocation()
  const isDemo = Boolean(getCurrentDemoAccount())

  return (
    <div data-premium={isPremium || undefined} className="relative isolate min-h-dvh lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <div className="app-backdrop" aria-hidden />
      <a href="#main" className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Lewati ke konten utama
      </a>

      {/* Sidebar desktop */}
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r bg-surface/80 px-4 py-6 backdrop-blur-md lg:flex [&>*]:shrink-0',
          isPremium ? 'border-gold/40' : 'border-border',
        )}
      >
        <Logo to="/app/dashboard" className="px-2" />

        {/* Premium: bingkai emas di kartu pasangan agar statusnya terasa di setiap halaman */}
        <div className={cn('mx-1 mt-5 rounded-[0.85rem]', isPremium && 'bg-gradient-to-br from-gold via-gold-soft to-gold p-px')}>
          <NavLink
            to="/app/kita"
            className={cn(
              'flex items-center gap-3 rounded-xl p-3 transition-colors',
              isPremium ? 'bg-gradient-to-br from-surface via-surface to-gold-soft/70' : 'bg-surface-muted hover:bg-primary-soft/60',
            )}
          >
            {me && (
              <span className="flex -space-x-2.5">
                {couple.map((mb) => (
                  <MemberAvatar key={mb.userId} member={mb} size="sm" />
                ))}
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-ink">
                {partner && me ? couple.map((mb) => firstName(mb.name)).join(' & ') : wedding.title}
              </span>
              <span className="block truncate text-xs text-ink-muted">{wedding.wedding_date ? formatDate(wedding.wedding_date) : wedding.city}</span>
              {isPremium && <PremiumBadge className="premium-sheen mt-1" label="Premium aktif" />}
            </span>
          </NavLink>
        </div>

        <nav aria-label="Navigasi utama" className="mt-6 flex-1 space-y-5">
          <NavGroup label="Persiapan" items={PLANNING} />
          <NavGroup label="Kita berdua" items={COUPLE} />
          <NavGroup items={[NAV.settings]} />
          {isAdmin && <NavGroup label="Admin Serasi" items={[NAV.admin]} />}
        </nav>

        {isPremium ? <PremiumCard /> : <UpgradeCard />}

        <div className="space-y-1 border-t border-border pt-3">
          <MusicSwitchRow />
          {isDemo ? (
            <>
              <p className="px-3 pt-1 text-xs text-ink-subtle">Kamu sedang mencoba akun demo</p>
              <a
                href="/register"
                className="mt-1 flex h-10 w-full items-center justify-center rounded-xl bg-primary px-3 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                Daftar gratis
              </a>
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex h-10 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                <LogOut className="size-4" aria-hidden />
                Keluar dari demo
              </button>
            </>
          ) : (
            <>
              <p className="truncate px-3 pt-1 text-xs text-ink-subtle">{user?.email}</p>
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex h-10 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                <LogOut className="size-4" aria-hidden />
                Keluar
              </button>
            </>
          )}
        </div>
      </aside>

      <div className="min-w-0">
        <header
          className={cn(
            'sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b bg-canvas/85 pl-4 pr-2 backdrop-blur-md lg:hidden',
            isPremium ? 'border-gold/40' : 'border-border',
          )}
        >
          <Logo to="/app/dashboard" className="[&>span]:text-[1.375rem] [&>svg]:size-7" />
          <div className="flex items-center gap-1.5">
            {isPremium && (
              <NavLink
                to="/app/premium"
                aria-label="Premium aktif"
                className="flex min-h-11 items-center"
              >
                <span className="premium-sheen inline-flex h-7 items-center gap-1 rounded-full bg-gradient-to-br from-primary-deep to-primary px-2.5 text-xs font-semibold text-gold-on-dark ring-1 ring-gold/50">
                  <Crown className="size-3.5" aria-hidden />
                  Premium
                </span>
              </NavLink>
            )}
            {isDemo && (
              <span className="inline-flex h-7 items-center rounded-full bg-surface-muted px-2.5 text-xs font-semibold text-ink-muted">Demo</span>
            )}
            {me && (
              <NavLink
                to="/app/kita"
                aria-label="Halaman Kita berdua"
                className="flex min-h-11 min-w-11 items-center justify-center rounded-full px-1"
              >
                <span className="flex -space-x-2.5">
                  {couple.map((mb) => (
                    <MemberAvatar key={mb.userId} member={mb} size="sm" />
                  ))}
                </span>
              </NavLink>
            )}
          </div>
        </header>

        <main
          id="main"
          className={cn(
            'mx-auto w-full px-4 pb-[calc(3.5rem+env(safe-area-inset-bottom)+2rem)] pt-4 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10',
            // Halaman obrolan memakai seluruh lebar area konten; halaman lain tetap dibatasi agar mudah dibaca.
            FULL_WIDTH_ROUTES.some((p) => location.pathname.startsWith(p)) ? 'max-w-none' : 'max-w-6xl',
          )}
        >
          {/* Transisi halaman: masuk lembut setiap pindah route */}
          <m.div key={location.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: EASE_OUT }}>
            <Outlet />
          </m.div>
        </main>
      </div>

      <MobileNav onSignOut={() => void signOut()} isDemo={isDemo} isAdmin={isAdmin} />
      <SideGate />
    </div>
  )
}

/** Saklar musik latar (tombol melayang hanya ada di halaman publik). */
function MusicSwitchRow({ variant = 'sidebar' }: { variant?: 'sidebar' | 'sheet' }) {
  const { isPlaying, toggleSound } = useSound()
  const sheet = variant === 'sheet'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isPlaying}
      onClick={toggleSound}
      className={cn(
        'flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left font-medium transition-colors hover:bg-surface-muted',
        sheet ? 'min-h-12 text-body text-ink' : 'min-h-11 text-sm text-ink-muted hover:text-ink',
      )}
    >
      <Music className={cn('shrink-0', sheet ? 'size-5 text-ink-subtle' : 'size-4')} aria-hidden />
      <span className="flex-1">Musik latar</span>
      <span
        aria-hidden
        className={cn('relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors', isPlaying ? 'bg-primary' : 'bg-border-strong')}
      >
        <span className={cn('size-5 rounded-full bg-white shadow-sm transition-transform duration-200', isPlaying ? 'translate-x-[1.125rem]' : 'translate-x-0.5')} />
      </span>
    </button>
  )
}

/** Kartu status Premium di sidebar: gelap + emas, beda jelas dari ajakan upgrade paket Gratis. */
function PremiumCard() {
  return (
    <NavLink
      to="/app/premium"
      className="premium-sheen relative mx-1 mb-4 flex items-center gap-3 overflow-hidden rounded-xl bg-gradient-to-br from-primary-deep to-primary p-3 text-white ring-1 ring-gold/50"
    >
      <Crown className="size-4 shrink-0 text-gold-on-dark" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-gold-on-dark">Serasi Premium</span>
        <span className="block text-xs text-white/85">Semua fitur terbuka, selamanya</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-white/70" aria-hidden />
    </NavLink>
  )
}

/** Ajakan upgrade ringkas di sidebar (hanya untuk paket Gratis). */
function UpgradeCard() {
  const { price } = usePremium()
  return (
    <NavLink
      to="/app/premium"
      className="mx-1 mb-4 flex items-center gap-3 rounded-xl border border-gold/40 bg-gold-soft/50 p-3 transition-colors hover:bg-gold-soft"
    >
      <Crown className="size-4 shrink-0 text-gold-text" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">Upgrade ke Premium</span>
        <span className="block text-xs text-ink-muted">{formatRupiahShort(price)} sekali bayar berdua</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />
    </NavLink>
  )
}

function NavGroup({ label, items }: { label?: string; items: NavItem[] }) {
  return (
    <div>
      {label && <p className="mb-1.5 px-3 text-xs font-semibold text-ink-subtle">{label}</p>}
      <ul className="space-y-0.5">
        {items.map((item) => (
          <li key={item.to}>
            <SideLink item={item} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function SideLink({ item }: { item: NavItem }) {
  const Icon = item.icon
  const location = useLocation()
  const override = item.isActive?.(location)
  return (
    <NavLink
      to={item.to}
      end={item.end}
      // NavLink mengabaikan ?tab: tautan Checklist dan Berkas sama-sama cocok, jadi status dinyatakan manual.
      aria-current={override === false ? 'false' : 'page'}
      className={({ isActive }) =>
        cn(
          'relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-150',
          (override ?? isActive) ? 'text-on-primary' : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
        )
      }
    >
      {({ isActive }) => {
        const active = override ?? isActive
        return (
          <>
            {active && <m.span layoutId="side-active" transition={SPRING} className="absolute inset-0 rounded-xl bg-primary shadow-sm" />}
            <Icon className="relative size-4" aria-hidden />
            <span className="relative">{item.label}</span>
            {item.private && (
              <Lock className={cn('relative ml-auto size-3.5', active ? 'text-on-primary/80' : 'text-ink-subtle')} role="img" aria-label="Privat, hanya kamu" />
            )}
          </>
        )
      }}
    </NavLink>
  )
}

function MobileNav({ onSignOut, isDemo, isAdmin }: { onSignOut: () => void; isDemo: boolean; isAdmin?: boolean }) {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const moreActive = MENU_PATHS.some((p) => location.pathname.startsWith(p))

  // Tutup lembar Menu setiap pindah halaman (termasuk ganti ?tab).
  useEffect(() => setOpen(false), [location.pathname, location.search])

  return (
    <>
      <nav aria-label="Navigasi bawah" className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur-md lg:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {MOBILE_PRIMARY.map((item) => (
            <li key={item.to}>
              <BottomLink item={item} />
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={open}
              className={cn(
                'flex h-14 w-full cursor-pointer flex-col items-center justify-center gap-0.5 text-xs transition-colors',
                moreActive ? 'font-bold text-primary' : 'font-semibold text-ink-subtle hover:text-ink',
              )}
            >
              <span className="relative flex h-7 w-12 items-center justify-center">
                {moreActive && <m.span layoutId="bottom-active" transition={SPRING} className="absolute inset-0 rounded-full bg-primary-soft" />}
                <MenuIcon className="relative size-5" aria-hidden />
              </span>
              Menu
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={open} onClose={() => setOpen(false)} title="Menu">
        <MenuGroup label="Persiapan">
          <ul className="grid grid-cols-3 gap-2">
            {MOBILE_MENU.persiapan.map((item) => (
              <li key={item.to}>
                <MenuTile item={item} onNavigate={() => setOpen(false)} />
              </li>
            ))}
          </ul>
        </MenuGroup>

        <MenuGroup label="Kita berdua">
          <ul>
            {MOBILE_MENU.kita.map((item) => (
              <li key={item.to}>
                <MenuRow item={item} onNavigate={() => setOpen(false)} />
              </li>
            ))}
          </ul>
        </MenuGroup>

        <MenuGroup label="Akun">
          <ul>
            <li>
              <MusicSwitchRow variant="sheet" />
            </li>
            {MOBILE_MENU.akun.map((item) => (
              <li key={item.to}>
                <MenuRow item={item} onNavigate={() => setOpen(false)} />
              </li>
            ))}
            {isAdmin && (
              <li>
                <MenuRow item={NAV.admin} onNavigate={() => setOpen(false)} />
              </li>
            )}
            {isDemo ? (
              <>
                <li>
                  <a href="/register" className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-body font-semibold text-primary hover:bg-surface-muted">
                    <UserPlus className="size-5" aria-hidden />
                    Daftar gratis
                  </a>
                </li>
                <li>
                  <button type="button" onClick={onSignOut} className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-body font-medium text-ink-muted hover:bg-surface-muted">
                    <LogOut className="size-5" aria-hidden />
                    Keluar dari demo
                  </button>
                </li>
              </>
            ) : (
              <li>
                <button type="button" onClick={onSignOut} className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-body font-medium text-danger hover:bg-danger-soft">
                  <LogOut className="size-5" aria-hidden />
                  Keluar
                </button>
              </li>
            )}
          </ul>
        </MenuGroup>
      </Sheet>
    </>
  )
}

function BottomLink({ item }: { item: NavItem }) {
  const Icon = item.icon
  const location = useLocation()
  const override = item.isActive?.(location)
  return (
    <NavLink
      to={item.to}
      end={item.end}
      aria-current={override === false ? 'false' : 'page'}
      className={({ isActive }) =>
        cn(
          'flex h-14 flex-col items-center justify-center gap-0.5 text-xs transition-colors',
          (override ?? isActive) ? 'font-bold text-primary' : 'font-semibold text-ink-subtle hover:text-ink',
        )
      }
    >
      {({ isActive }) => {
        const active = override ?? isActive
        return (
          <>
            <span className="relative flex h-7 w-12 items-center justify-center">
              {active && <m.span layoutId="bottom-active" transition={SPRING} className="absolute inset-0 rounded-full bg-primary-soft" />}
              <Icon className="relative size-5" aria-hidden />
            </span>
            {item.label}
          </>
        )
      }}
    </NavLink>
  )
}

function MenuGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 px-1 text-xs font-semibold text-ink-subtle">{label}</h3>
      {children}
    </section>
  )
}

function MenuTile({ item, onNavigate }: { item: NavItem; onNavigate: () => void }) {
  const Icon = item.icon
  const location = useLocation()
  const override = item.isActive?.(location)
  return (
    <NavLink
      to={item.to}
      end={item.end}
      aria-current={override === false ? 'false' : 'page'}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-xl border px-1 text-center text-xs font-semibold transition-colors',
          (override ?? isActive) ? 'border-primary/30 bg-primary-soft text-primary' : 'border-border bg-surface text-ink hover:bg-surface-muted',
        )
      }
    >
      <Icon className="size-5" aria-hidden />
      <span className="leading-tight">{item.label}</span>
    </NavLink>
  )
}

function MenuRow({ item, onNavigate }: { item: NavItem; onNavigate: () => void }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex min-h-12 items-center gap-3 rounded-xl px-3 text-body font-medium transition-colors',
          isActive ? 'bg-primary-soft text-primary' : 'text-ink hover:bg-surface-muted',
        )
      }
    >
      <Icon className="size-5 shrink-0 text-ink-subtle" aria-hidden />
      <span className="flex-1">{item.label}</span>
      {item.private && <Lock className="size-4 text-ink-subtle" role="img" aria-label="Privat, hanya kamu" />}
    </NavLink>
  )
}
