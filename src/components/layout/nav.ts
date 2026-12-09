/**
 * Struktur navigasi aplikasi: 5 grup (bukan 14 tautan sejajar). Grup dengan >1 halaman tampil sebagai
 * menu turun di topbar desktop dan sebagai tab "sub-menu" di atas halaman (GroupTabs).
 */
import {
  Brain,
  CalendarClock,
  Crown,
  FileCheck2,
  Heart,
  HeartHandshake,
  LayoutDashboard,
  ListChecks,
  MailOpen,
  MessageCircleHeart,
  PiggyBank,
  Settings,
  ShieldCheck,
  Store,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { Location } from 'react-router'

export type Tone = 'lilac' | 'blush' | 'peach' | 'butter' | 'mint' | 'sky'

export type NavItem = {
  to: string
  label: string
  /** Kalimat pendek di menu turun desktop. */
  desc?: string
  icon: LucideIcon
  end?: boolean
  /** Hanya terlihat oleh akun ini (ikon gembok). */
  private?: boolean
  /** Aturan aktif khusus (mis. query ?tab). */
  isActive?: (loc: Location) => boolean
}

export type NavGroup = {
  key: string
  label: string
  /** Label pendek untuk tab bawah HP. */
  short: string
  icon: LucideIcon
  tone: Tone
  items: NavItem[]
}

const isBerkasTab = (loc: Location) => new URLSearchParams(loc.search).get('tab') === 'legalitas'
const onChecklist = (loc: Location) => loc.pathname.startsWith('/app/checklist')
const onPath = (p: string, end = false) => (loc: Location) => (end ? loc.pathname === p : loc.pathname === p || loc.pathname.startsWith(`${p}/`))

export const NAV = {
  beranda: { to: '/app/dashboard', label: 'Beranda', desc: 'Ringkasan hari ini', icon: LayoutDashboard },
  anggaran: { to: '/app/budget', label: 'Anggaran', desc: 'Uang tiap acara & yang sudah dibayar', icon: Wallet, isActive: onPath('/app/budget') },
  tabungan: { to: '/app/tabungan', label: 'Tabungan', desc: 'Setoran berdua menuju target', icon: PiggyBank },
  vendor: { to: '/app/vendors', label: 'Vendor', desc: 'Incaran, deal, dan cicilan', icon: Store },
  checklist: {
    to: '/app/checklist',
    label: 'Checklist',
    desc: 'Tugas dari lamaran sampai hari H',
    icon: ListChecks,
    isActive: (loc: Location) => onChecklist(loc) && !isBerkasTab(loc),
  },
  berkas: {
    to: '/app/checklist?tab=legalitas',
    label: 'Berkas KUA',
    desc: 'Dokumen nikah per orang',
    icon: FileCheck2,
    isActive: (loc: Location) => onChecklist(loc) && isBerkasTab(loc),
  },
  rundown: { to: '/app/rundown', label: 'Rundown', desc: 'Susunan acara jam demi jam', icon: CalendarClock },
  tamu: { to: '/app/guests', label: 'Daftar tamu', desc: 'Undangan pihak pria & wanita', icon: Users },
  undangan: { to: '/app/undangan', label: 'Undangan digital', desc: 'Kirim lewat WhatsApp', icon: MailOpen },
  kita: { to: '/app/kita', label: 'Ruang kita', desc: 'Profil berdua & kecocokan', icon: Heart, end: true, isActive: onPath('/app/kita', true) },
  kepribadian: { to: '/app/kita/kepribadian', label: 'Tes kepribadian', desc: 'Kenali cara kalian berpikir', icon: Brain },
  deeptalk: { to: '/app/kita/deeptalk', label: 'Deep talk', desc: 'Pertanyaan sebelum menikah', icon: MessageCircleHeart },
  curhat: { to: '/app/kita/curhat', label: 'Curhat ke Sera', desc: 'Teman cerita privat, hanya kamu', icon: HeartHandshake, private: true },
  premium: { to: '/app/premium', label: 'Premium', desc: 'Semua fitur terbuka', icon: Crown },
  settings: { to: '/app/settings', label: 'Pengaturan', desc: 'Akun, pasangan, tanggal', icon: Settings },
  admin: { to: '/app/admin/pembayaran', label: 'Kelola akun Premium', desc: 'Admin Serasi', icon: ShieldCheck },
} satisfies Record<string, NavItem>

export const GROUPS: NavGroup[] = [
  { key: 'beranda', label: 'Beranda', short: 'Beranda', icon: LayoutDashboard, tone: 'lilac', items: [NAV.beranda] },
  { key: 'uang', label: 'Keuangan', short: 'Uang', icon: Wallet, tone: 'butter', items: [NAV.anggaran, NAV.tabungan, NAV.vendor] },
  { key: 'persiapan', label: 'Persiapan', short: 'Persiapan', icon: ListChecks, tone: 'mint', items: [NAV.checklist, NAV.berkas, NAV.rundown] },
  { key: 'tamu', label: 'Tamu & undangan', short: 'Tamu', icon: Users, tone: 'blush', items: [NAV.tamu, NAV.undangan] },
  { key: 'kita', label: 'Kita berdua', short: 'Kita', icon: Heart, tone: 'lilac', items: [NAV.kita, NAV.kepribadian, NAV.deeptalk, NAV.curhat] },
]

/** Apakah tautan aktif di lokasi ini (pakai isActive bila ada, selain itu prefix path). */
export function itemActive(item: NavItem, loc: Location): boolean {
  if (item.isActive) return item.isActive(loc)
  const path = item.to.split('?')[0] ?? item.to
  return item.end ? loc.pathname === path : loc.pathname === path || loc.pathname.startsWith(`${path}/`)
}

export function activeGroup(loc: Location): NavGroup | undefined {
  return GROUPS.find((g) => g.items.some((it) => itemActive(it, loc)))
}
