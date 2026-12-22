import { Link } from 'react-router'
import { APP_NAME } from '@/lib/config'
import { cn } from '@/lib/cn'

export function LogoMark({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8', className)} aria-hidden>
      <rect width="32" height="32" rx="10" fill={light ? '#ffffff' : 'var(--color-primary)'} />
      {/* Dua cincin: dua pribadi yang serasi */}
      <circle cx="12.8" cy="16" r="6" fill="none" stroke={light ? 'var(--color-hero)' : 'var(--color-on-primary)'} strokeWidth="2.4" />
      <circle cx="19.2" cy="16" r="6" fill="none" stroke={light ? '#ff9f55' : 'var(--color-gold)'} strokeWidth="2.4" />
    </svg>
  )
}

export function Logo({ to = '/', light = false, className }: { to?: string; light?: boolean; className?: string }) {
  return (
    <Link to={to} className={cn('inline-flex items-center gap-2.5 rounded-lg', className)} aria-label={`${APP_NAME}, beranda`}>
      <LogoMark light={light} />
      <span className={cn('font-display text-[1.7rem] font-extrabold leading-none tracking-tight', light ? 'text-white' : 'text-ink')}>{APP_NAME}</span>
    </Link>
  )
}
