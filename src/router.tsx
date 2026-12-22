import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { GuestOnly, OnboardingGate, RequireAuth, RequireWorkspace } from '@/auth/guards'
import { FullPageSpinner, Spinner } from '@/components/ui/Feedback'
import { SoundToggle } from '@/components/sound/SoundToggle'
import { PublicLayout } from '@/pages/public/PublicLayout'
import { LandingPage } from '@/pages/public/LandingPage'

// Landing dimuat langsung; halaman lain dipecah per chunk agar ringan di koneksi seluler.
const named = <K extends string>(loader: () => Promise<Record<K, React.ComponentType<any>>>, name: K) =>
  lazy(() => loader().then((m) => ({ default: m[name] })))

const info = () => import('@/pages/public/InfoPages')
const NotFoundPage = named(info, 'NotFoundPage')
const PrivacyPage = named(info, 'PrivacyPage')
const TermsPage = named(info, 'TermsPage')
const VendorDirectoryPage = named(info, 'VendorDirectoryPage')
const LoginPage = named(() => import('@/pages/auth/LoginPage'), 'LoginPage')
const RegisterPage = named(() => import('@/pages/auth/RegisterPage'), 'RegisterPage')
const ForgotPasswordPage = named(() => import('@/pages/auth/ForgotPasswordPage'), 'ForgotPasswordPage')
const ResetPasswordPage = named(() => import('@/pages/auth/ResetPasswordPage'), 'ResetPasswordPage')
const AuthCallbackPage = named(() => import('@/pages/auth/AuthCallbackPage'), 'AuthCallbackPage')
const OnboardingPage = named(() => import('@/pages/OnboardingPage'), 'OnboardingPage')
const AppLayout = named(() => import('@/components/layout/AppLayout'), 'AppLayout')
const DashboardPage = named(() => import('@/pages/app/DashboardPage'), 'DashboardPage')
const SettingsPage = named(() => import('@/pages/app/SettingsPage'), 'SettingsPage')
const JoinPage = named(() => import('@/pages/JoinPage'), 'JoinPage')
const KitaPage = named(() => import('@/pages/app/kita/KitaPage'), 'KitaPage')
const PersonalityPage = named(() => import('@/pages/app/kita/PersonalityPage'), 'PersonalityPage')
const DeepTalkPage = named(() => import('@/pages/app/kita/DeepTalkPage'), 'DeepTalkPage')
const CurhatPage = named(() => import('@/pages/app/kita/CurhatPage'), 'CurhatPage')
const BudgetPage = named(() => import('@/pages/app/BudgetPage'), 'BudgetPage')
const SavingsPage = named(() => import('@/pages/app/SavingsPage'), 'SavingsPage')
const VendorsPage = named(() => import('@/pages/app/VendorsPage'), 'VendorsPage')
const ChecklistPage = named(() => import('@/pages/app/ChecklistPage'), 'ChecklistPage')
const GuestsPage = named(() => import('@/pages/app/GuestsPage'), 'GuestsPage')
const RundownPage = named(() => import('@/pages/app/RundownPage'), 'RundownPage')
const PremiumPage = named(() => import('@/pages/app/PremiumPage'), 'PremiumPage')
const AdminPaymentsPage = named(() => import('@/pages/app/AdminPaymentsPage'), 'AdminPaymentsPage')
const UndanganPage = named(() => import('@/pages/app/UndanganPage'), 'UndanganPage')
// Halaman undangan publik: chunk sendiri.
const InvitationPage = named(() => import('@/pages/public/invitation/InvitationPage'), 'InvitationPage')
const InvitationPreviewPage = named(() => import('@/pages/public/invitation/InvitationPreviewPage'), 'InvitationPreviewPage')

function Root() {
  // Di dalam aplikasi musik diatur dari Menu/sidebar ("Musik latar"); tombol melayang hanya untuk
  // landing dan halaman publik, agar pojok kanan bawah tidak menutupi angka dan chevron di daftar.
  const { pathname } = useLocation()
  // Undangan punya tombol musik sendiri.
  const hideSound = pathname.startsWith('/app') || pathname.startsWith('/u/') || pathname === '/undangan-pratinjau'
  return (
    <>
      <ScrollRestoration />
      <Suspense fallback={<FullPageSpinner />}>
        <Outlet />
      </Suspense>
      {!hideSound && <SoundToggle />}
    </>
  )
}

/** /app/berkas lama → Berkas KUA di Checklist; hash (#cpp, #cpw, #joint) ikut dibawa. */
function BerkasRedirect() {
  const { hash } = useLocation()
  return <Navigate to={`/app/checklist?tab=legalitas${hash}`} replace />
}

export const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { path: '/', element: <LandingPage /> },
          { path: '/vendors', element: <VendorDirectoryPage /> },
          { path: '/privasi', element: <PrivacyPage /> },
          { path: '/syarat', element: <TermsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ].map((r) => ({ ...r, element: <Suspense fallback={<Spinner className="py-24" />}>{r.element}</Suspense> })),
      },
      {
        element: <GuestOnly />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/register', element: <RegisterPage /> },
          { path: '/forgot-password', element: <ForgotPasswordPage /> },
        ],
      },
      { path: '/auth/callback', element: <AuthCallbackPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/join/:code', element: <JoinPage /> },
      { path: '/u/:slug', element: <InvitationPage /> },
      { path: '/undangan-pratinjau', element: <InvitationPreviewPage /> },
      {
        element: <RequireAuth />,
        children: [
          {
            path: '/onboarding',
            element: (
              <OnboardingGate>
                <OnboardingPage />
              </OnboardingGate>
            ),
          },
          {
            path: '/app',
            element: <RequireWorkspace />,
            children: [
              {
                element: <AppLayout />,
                children: [
                  { index: true, element: <Navigate to="/app/dashboard" replace /> },
                  { path: 'dashboard', element: <DashboardPage /> },
                  { path: 'budget', element: <BudgetPage /> },
                  { path: 'budget/:eventKey', element: <BudgetPage /> },
                  { path: 'tabungan', element: <SavingsPage /> },
                  { path: 'vendors', element: <VendorsPage /> },
                  { path: 'checklist', element: <ChecklistPage /> },
                  { path: 'guests', element: <GuestsPage /> },
                  { path: 'rundown', element: <RundownPage /> },
                  { path: 'undangan', element: <UndanganPage /> },
                  { path: 'berkas', element: <BerkasRedirect /> },
                  { path: 'kita', element: <KitaPage /> },
                  { path: 'kita/kepribadian', element: <PersonalityPage /> },
                  { path: 'kita/deeptalk', element: <DeepTalkPage /> },
                  { path: 'kita/curhat', element: <CurhatPage /> },
                  { path: 'settings', element: <SettingsPage /> },
                  { path: 'premium', element: <PremiumPage /> },
                  { path: 'admin/pembayaran', element: <AdminPaymentsPage /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
])
