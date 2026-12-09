import { Database } from 'lucide-react'
import { Logo } from '@/components/ui/Logo'

/** Tampil saat VITE_SUPABASE_* belum diisi, sehingga fitur privat belum bisa dipakai. */
export function SetupNotice() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-10 bg-canvas px-5 py-12">
      <Logo />
      <div className="w-full max-w-xl border-y border-gold/40 py-8 text-center sm:py-10">
        <span className="mx-auto flex size-11 items-center justify-center rounded-full border border-gold/50 text-gold-text">
          <Database className="size-5" strokeWidth={1.5} aria-hidden />
        </span>
        <p className="eyebrow mt-5">Pengaturan server</p>
        <h1 className="mt-2 font-display text-[2rem] font-normal leading-tight text-ink sm:text-[2.5rem]">
          Supabase belum <span className="italic text-primary">terhubung</span>
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-body text-ink-muted">
          Isi <code className="rounded bg-surface-muted px-1.5 py-0.5 text-sm">VITE_SUPABASE_URL</code> dan{' '}
          <code className="rounded bg-surface-muted px-1.5 py-0.5 text-sm">VITE_SUPABASE_PUBLISHABLE_KEY</code> di file{' '}
          <code className="rounded bg-surface-muted px-1.5 py-0.5 text-sm">.env.local</code> (lokal) atau di Environment Variables
          Netlify, lalu jalankan ulang aplikasi. Panduan lengkap ada di README.
        </p>
      </div>
    </div>
  )
}
