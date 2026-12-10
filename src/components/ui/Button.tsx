import type { ComponentProps, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold' | 'link'
type Size = 'sm' | 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap select-none ' +
  'transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out-soft ' +
  'cursor-pointer active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

const variants: Record<Variant, string> = {
  primary: 'btn-dream text-on-primary disabled:!bg-surface-muted disabled:!text-ink-subtle disabled:!shadow-none disabled:opacity-100',
  secondary: 'bg-surface text-ink border border-border-strong hover:border-ink/30 hover:bg-surface-muted',
  ghost: 'text-ink-muted hover:text-ink hover:bg-active',
  danger: 'bg-danger text-on-fill hover:bg-[color-mix(in_srgb,var(--color-danger)_85%,var(--color-ink))]',
  gold: 'bg-gold-soft text-gold-text border border-gold/50 hover:border-gold hover:bg-[color-mix(in_srgb,var(--color-gold-soft)_70%,var(--color-gold))]',
  // Teks tautan dengan area sentuh 44px; tanpa latar dan tanpa padding samping.
  link: 'text-primary hover:underline underline-offset-4 decoration-2 decoration-primary/40 rounded-none',
}

// Tinggi minimum 44px untuk target sentuh (md/lg); sm hanya untuk toolbar padat di desktop.
const sizes: Record<Size, string> = {
  sm: 'h-9 px-3 text-meta',
  md: 'h-11 px-4 text-sm',
  lg: 'h-12 px-5 text-body',
}

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', className?: string) {
  // Varian link selalu setinggi 44px tanpa padding samping, apa pun ukurannya.
  const sizeClass = variant === 'link' ? cn('h-11 px-0', size === 'lg' ? 'text-body' : size === 'sm' ? 'text-meta' : 'text-sm') : sizes[size]
  return cn(base, variants[variant], sizeClass, className)
}

type ButtonProps = ComponentProps<'button'> & {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
}

export function Button({ variant, size, loading, icon, className, children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
}

type ButtonLinkProps = LinkProps & { variant?: Variant; size?: Size; icon?: ReactNode }

export function ButtonLink({ variant, size, icon, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClass(variant, size, typeof className === 'string' ? className : undefined)} {...rest}>
      {icon}
      {children}
    </Link>
  )
}
