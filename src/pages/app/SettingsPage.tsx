import { useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { ReactNode } from 'react'
import { Camera, Crown, Database, Download, Loader2, LogOut, Monitor, Moon, Save, ShieldAlert, ShieldCheck, Sun, Trash2, UserMinus } from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { firstName, useWedding, useWorkspace } from '@/auth/WorkspaceProvider'
import { getCurrentDemoAccount } from '@/lib/demoData'
import { updateDemoMemberName, updateDemoWedding } from '@/lib/demoStore'
import { deleteProfileAvatar, uploadProfileAvatar, validateAvatarFile } from '@/lib/avatar'
import { CoverImage, CoverPhotoControls, MemberAvatar } from '@/components/couple/Cover'
import { PartnerInvite } from '@/components/couple/PartnerInvite'
import { SidePicker } from '@/components/couple/SidePicker'
import { SIDE_LABEL, SIDE_TONE, applySideTheme } from '@/lib/side'
import { cn } from '@/lib/cn'
import { useTheme, type ThemePref } from '@/lib/theme'
import { Segmented } from '@/components/ui/PageKit'
import { Button, ButtonLink } from '@/components/ui/Button'
import { PremiumBadge } from '@/components/premium/Premium'
import { usePremium } from '@/hooks/usePremium'
import { Alert } from '@/components/ui/Feedback'
import { MoneyField, SelectField, TextField } from '@/components/ui/Field'
import { PageHero, Section, StatPill } from '@/components/ui/Dream'
import { Stagger, StaggerItem } from '@/components/motion'
import { EventFields, type WeddingForm } from '@/components/wedding/WeddingFields'
import { useIsDesktop } from '@/hooks/useIsDesktop'
import { db } from '@/lib/supabase'
import { formatDate, formatRupiah, toDateOnly } from '@/lib/format'
import { TRADITION_OPTIONS, WEDDING_STYLE_OPTIONS, weddingSchema, type WeddingFormInput, type WeddingFormValues } from '@/lib/wedding'

type Status = { tone: 'success' | 'danger'; text: string } | null

const SECTIONS = [
  { id: 'profil', label: 'Profil & akun' },
  { id: 'pasangan', label: 'Pasangan & peran' },
  { id: 'acara', label: 'Tanggal, kota & acara' },
  { id: 'sampul', label: 'Foto sampul' },
  { id: 'tampilan', label: 'Tampilan' },
  { id: 'paket', label: 'Paket' },
  { id: 'data', label: 'Data kamu' },
] as const

export function SettingsPage() {
  const { isPremium } = usePremium()
  const { me, partner } = useWorkspace()
  return (
    <div className="space-y-6 lg:space-y-10">
      <PageHero tone="lilac" eyebrow="Akun & workspace" title="Pengaturan" mood="wink" description="Profil, data pernikahan, dan akun kalian.">
        <div className="grid grid-cols-3 gap-3 lg:max-w-md">
          <StatPill label="Paket" value={isPremium ? 'Premium' : 'Gratis'} className="lg:!border-l-0 lg:!pl-0" />
          <StatPill label="Peranku" value={me?.side ? SIDE_LABEL[me.side].short : 'Belum'} />
          <StatPill label="Pasangan" value={partner ? firstName(partner.name) : 'Belum'} />
        </div>
      </PageHero>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[18rem_minmax(0,1fr)] xl:gap-16">
        <SettingsIndex />
        <Stagger inView={false} className="min-w-0 space-y-10 lg:space-y-14">
          <StaggerItem>
            <AccountCard />
          </StaggerItem>
          <StaggerItem>
            <CoupleCard />
          </StaggerItem>
          <StaggerItem>
            <WeddingProfileCard />
          </StaggerItem>
          <StaggerItem>
            <CoverCard />
          </StaggerItem>
          <StaggerItem>
            <AppearanceCard />
          </StaggerItem>
          <StaggerItem>
            <PlanCard />
          </StaggerItem>
          <StaggerItem>
            <DataCard />
          </StaggerItem>
        </Stagger>
      </div>
    </div>
  )
}

/** Kolom kiri (desktop): ringkasan profil + daftar isi bernomor yang melompat ke tiap bagian. */
function SettingsIndex() {
  const { user } = useAuth()
  const { me } = useWorkspace()
  const { isPremium } = usePremium()
  return (
    <aside className="hidden lg:block">
      <div className="sticky top-8 space-y-8">
        {me && (
          <div className="flex items-center gap-4 border-b border-border pb-6">
            <MemberAvatar member={me} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold lg:text-lg leading-tight text-ink">{me.name}</p>
              <p className="mt-0.5 truncate text-xs text-ink-muted">{user?.email}</p>
              <p className="mt-2 flex items-center gap-2 text-xs text-ink-muted">
                {me.side && <span aria-hidden className={cn('size-2 rounded-full', SIDE_TONE[me.side].bg)} />}
                {me.side ? SIDE_LABEL[me.side].long : 'Peran belum dipilih'}
              </p>
              {isPremium && <PremiumBadge className="mt-2" />}
            </div>
          </div>
        )}
        <nav aria-label="Bagian pengaturan">
          <p className="eyebrow mb-2">Daftar isi</p>
          <ol>
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="group flex min-h-11 items-center gap-3 border-b border-border/60 text-sm text-ink-muted transition-colors hover:text-ink"
                >
                  <span className="flex-1">{s.label}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </aside>
  )
}

/** Bagian pengaturan: panel bersepasang judul + isi. */
function Block({
  id,
  title,
  description,
  action,
  children,
  className,
}: {
  id: (typeof SECTIONS)[number]['id']
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <Section
      id={id}
      title={title}
      description={description}
      action={action}
      className={cn('scroll-mt-24', className)}
    >
      {children}
    </Section>
  )
}

const THEME_OPTIONS: { value: ThemePref; label: ReactNode }[] = [
  { value: 'light', label: <span className="inline-flex items-center gap-1.5"><Sun className="size-4" aria-hidden />Terang</span> },
  { value: 'dark', label: <span className="inline-flex items-center gap-1.5"><Moon className="size-4" aria-hidden />Gelap</span> },
  { value: 'system', label: <span className="inline-flex items-center gap-1.5"><Monitor className="size-4" aria-hidden />Perangkat</span> },
]

/** Tema terang/gelap untuk perangkat ini. Warna peran (navy/burgundy) tetap mengikuti peranmu. */
function AppearanceCard() {
  const { pref, setPref } = useTheme()
  const { me } = useWorkspace()
  const palette = me?.side === 'cpw' ? 'Burgundy & Rose Gold' : 'Midnight Navy & Gold'
  return (
    <Block id="tampilan" title="Tampilan" description={`Tema ${palette}. Pilih terang, gelap, atau ikuti pengaturan perangkat.`}>
      <Segmented label="Tema" options={THEME_OPTIONS} value={pref} onChange={setPref} className="max-w-md" />
      <p className="mt-2 text-meta text-ink-muted">Hanya berlaku di perangkat ini. Undangan untuk tamu tetap terang.</p>
    </Block>
  )
}

/** Paket aktif workspace + jalan pintas admin. */
function PlanCard() {
  const { isPremium, price, isAdmin, entitlement, isDemo } = usePremium()
  return (
    <Block id="paket" title="Paket" description="Satu paket untuk kalian berdua.">
      <div className="flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="eyebrow">Paket aktif</p>
          <p className="mt-1 flex items-center gap-2 text-xl font-semibold leading-none text-ink">
            {isPremium ? (
              <>
                <Crown className="size-5 text-gold" aria-hidden /> <span>Premium</span>
              </>
            ) : (
              'Gratis'
            )}
          </p>
          <p className="mt-2 max-w-xl text-meta text-ink-muted">
            {isPremium
              ? isDemo
                ? 'Akun demo dengan semua fitur terbuka.'
                : `Aktif sejak ${formatDate(entitlement?.activated_at?.slice(0, 10))}, berlaku selamanya.`
              : `Upgrade ${formatRupiah(price)} sekali bayar: tamu tanpa batas, analisis lengkap, semua deep talk, foto di anggaran.`}
          </p>
        </div>
        <ButtonLink to="/app/premium" variant={isPremium ? 'secondary' : 'primary'} icon={<Crown className="size-4" aria-hidden />} className="self-start sm:self-auto">
          {isPremium ? 'Lihat paket' : 'Lihat Premium'}
        </ButtonLink>
      </div>
      {isAdmin && (
        <ButtonLink to="/app/admin/pembayaran" variant="link" icon={<ShieldCheck className="size-4" aria-hidden />} className="mt-2">
          Verifikasi pembayaran (admin)
        </ButtonLink>
      )}
    </Block>
  )
}

function WeddingProfileCard() {
  const wedding = useWedding()
  const { refresh } = useWorkspace()
  const [status, setStatus] = useState<Status>(null)

  const form = useForm<WeddingFormInput, unknown, WeddingFormValues>({
    resolver: zodResolver(weddingSchema),
    defaultValues: {
      title: wedding.title,
      partnerNames: wedding.partner_names ?? '',
      weddingDate: wedding.wedding_date ?? '',
      city: wedding.city,
      eventTypes: wedding.event_types,
      guestEstimate: wedding.guest_estimate,
      budgetTarget: wedding.budget_target,
      availableFunds: wedding.available_funds,
      weddingStyle: wedding.wedding_style ?? '',
      tradition: wedding.tradition ?? '',
    },
  })

  async function onSubmit(v: WeddingFormValues) {
    setStatus(null)
    const demo = getCurrentDemoAccount()
    if (demo) {
      updateDemoWedding(demo.id, {
        title: v.title,
        partner_names: v.partnerNames,
        wedding_date: v.weddingDate,
        city: v.city,
        event_types: v.eventTypes,
        guest_estimate: v.guestEstimate,
        budget_target: v.budgetTarget,
        available_funds: v.availableFunds,
        wedding_style: v.weddingStyle,
        tradition: v.tradition,
      })
      await refresh()
      form.reset(form.getValues())
      setStatus({ tone: 'success', text: 'Profil pernikahan berhasil diperbarui.' })
      return
    }

    const { error } = await db()
      .from('weddings')
      .update({
        title: v.title,
        partner_names: v.partnerNames,
        wedding_date: v.weddingDate,
        city: v.city,
        event_types: v.eventTypes,
        guest_estimate: v.guestEstimate,
        budget_target: v.budgetTarget,
        available_funds: v.availableFunds,
        wedding_style: v.weddingStyle,
        tradition: v.tradition,
      })
      .eq('id', wedding.id)
    if (error) return setStatus({ tone: 'danger', text: 'Perubahan gagal disimpan. Coba lagi.' })
    await refresh()
    form.reset(form.getValues())
    setStatus({ tone: 'success', text: 'Profil pernikahan tersimpan.' })
  }

  return (
    <Block id="acara" title="Tanggal, kota & acara" description="Tanggal, kota, target tabungan, dan gaya acara kalian.">
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-8">
        <EventFields form={form} />
        <div className="border-t border-border/70 pt-6">
          <p className="eyebrow mb-4">Uang & tamu</p>
          <MoneyFields form={form} />
        </div>
        <div className="border-t border-border/70 pt-6">
          <p className="eyebrow mb-4">Gaya & tradisi</p>
          <SettingsStyleFields form={form} />
        </div>
        {status && <Alert tone={status.tone}>{status.text}</Alert>}
        {/* Tombol simpan baru muncul setelah ada perubahan, agar kertas tetap bersih. */}
        {(form.formState.isDirty || form.formState.isSubmitting) && (
          <div className="flex justify-end border-t border-border/70 pt-5">
            <Button type="submit" loading={form.formState.isSubmitting} icon={<Save className="size-4" aria-hidden />}>
              Simpan perubahan
            </Button>
          </div>
        )}
      </form>
    </Block>
  )
}

/** Opsi pilihan + nilai tersimpan lama yang tidak ada di daftar, agar select tidak tampil kosong. */
function withCurrent(options: { value: string; label: string }[], current: string | null | undefined) {
  return current && !options.some((o) => o.value === current) ? [{ value: current, label: current }, ...options] : options
}

/** Gaya & tradisi: sama dengan StyleFields, tetapi nilai lama di luar daftar tetap tampil. */
function SettingsStyleFields({ form }: { form: WeddingForm }) {
  const wedding = useWedding()
  const {
    register,
    formState: { errors },
  } = form
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <SelectField
        label="Gaya pernikahan"
        optional
        placeholder="Belum ditentukan"
        options={withCurrent(WEDDING_STYLE_OPTIONS, wedding.wedding_style)}
        error={errors.weddingStyle?.message}
        {...register('weddingStyle', { setValueAs: (v) => v ?? '' })}
      />
      <SelectField
        label="Adat atau tradisi"
        optional
        placeholder="Belum ditentukan"
        options={withCurrent(TRADITION_OPTIONS, wedding.tradition)}
        error={errors.tradition?.message}
        {...register('tradition', { setValueAs: (v) => v ?? '' })}
      />
    </div>
  )
}

/**
 * Field uang profil pernikahan. Sama dengan BudgetFields di onboarding, tetapi memakai kosakata aplikasi:
 * weddings.budget_target = "Target tabungan", available_funds = "Uang terkumpul".
 */
function MoneyFields({ form }: { form: WeddingForm }) {
  const {
    register,
    control,
    formState: { errors },
  } = form
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 xl:gap-8">
      <Controller
        control={control}
        name="budgetTarget"
        render={({ field, fieldState }) => (
          <MoneyField
            label="Target tabungan"
            hint="Jumlah yang ingin kalian kumpulkan berdua. Tampil di halaman Tabungan."
            value={field.value ?? null}
            onChange={(v) => field.onChange(v)}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="availableFunds"
        render={({ field, fieldState }) => (
          <MoneyField
            label="Uang terkumpul"
            hint="Total uang untuk pernikahan yang sudah ada saat ini. Isi 0 jika belum ada."
            value={field.value ?? null}
            onChange={(v) => field.onChange(v)}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />
      <TextField
        label="Perkiraan jumlah tamu"
        type="number"
        inputMode="numeric"
        min={0}
        optional
        hint="Dipakai untuk memperkirakan porsi katering."
        error={errors.guestEstimate?.message}
        {...register('guestEstimate', { setValueAs: (v) => (v === '' || v == null ? null : Number(v)) })}
      />
    </div>
  )
}

function ProfilePhotoSection() {
  const { user } = useAuth()
  const { me, wedding, refresh } = useWorkspace()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [status, setStatus] = useState<Status>(null)
  const isDesktop = useIsDesktop()

  if (!user || !me) return null

  async function handleFile(file: File | undefined) {
    if (!file || !user || !me) return
    const errorMsg = validateAvatarFile(file)
    if (errorMsg) {
      setStatus({ tone: 'danger', text: errorMsg })
      return
    }

    setUploading(true)
    setStatus(null)
    try {
      await uploadProfileAvatar({
        userId: user.id,
        weddingId: wedding?.id,
        file,
        previousUrl: me.avatarUrl,
      })
      await refresh()
      setStatus({ tone: 'success', text: 'Foto profil berhasil diperbarui.' })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto profil. Coba lagi.'
      setStatus({ tone: 'danger', text: msg })
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function handleDelete() {
    if (!user || !me) return
    setUploading(true)
    setStatus(null)
    try {
      await deleteProfileAvatar({
        userId: user.id,
        weddingId: wedding?.id,
        previousUrl: me.avatarUrl,
      })
      await refresh()
      setStatus({ tone: 'success', text: 'Foto profil dihapus. Kembali menggunakan avatar inisial.' })
    } catch {
      setStatus({ tone: 'danger', text: 'Gagal menghapus foto profil. Coba lagi.' })
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-row items-center gap-4 sm:gap-6">
        <div className="relative inline-flex shrink-0 rounded-full p-1 border border-border">
          <MemberAvatar member={me} size={isDesktop ? 'xl' : 'lg'} />
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-[1px]">
              <Loader2 className="size-6 animate-spin" aria-hidden />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="eyebrow">Foto profil</p>
            <p className="mt-0.5 text-meta text-ink-muted">Tampil di profil, halaman Kita, dan menu aplikasi.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
            <Button
              type="button"
              variant="secondary"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              icon={uploading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Camera className="size-4" aria-hidden />}
            >
              {me.avatarUrl ? 'Ganti foto profil' : 'Unggah foto profil'}
            </Button>
            {me.avatarUrl && (
              <Button
                type="button"
                variant="ghost"
                disabled={uploading}
                onClick={() => void handleDelete()}
                icon={<Trash2 className="size-4 text-danger" aria-hidden />}
                className="text-danger hover:bg-danger-soft"
              >
                Hapus foto
              </Button>
            )}
          </div>
          <p className="text-xs text-ink-muted">
            JPG, PNG, atau WebP, maksimal 5 MB. Foto dipotong persegi otomatis.
          </p>
        </div>
      </div>

      {status && <Alert tone={status.tone}>{status.text}</Alert>}
    </div>
  )
}

const accountSchema = z.object({ fullName: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(120, 'Nama terlalu panjang.') })

function AccountCard() {
  const { user, signOut } = useAuth()
  const { refresh, me } = useWorkspace()
  const [status, setStatus] = useState<Status>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<z.infer<typeof accountSchema>>({
    resolver: zodResolver(accountSchema),
    defaultValues: { fullName: String(me?.name ?? user?.user_metadata?.full_name ?? '') },
  })

  async function onSubmit({ fullName }: z.infer<typeof accountSchema>) {
    setStatus(null)
    const demo = getCurrentDemoAccount()
    if (demo && user) {
      updateDemoMemberName(demo.id, user.id, fullName)
      await refresh()
      reset({ fullName })
      setStatus({ tone: 'success', text: 'Nama profil berhasil diperbarui.' })
      return
    }

    // RLS: hanya baris profil dengan id = auth.uid() yang bisa diubah.
    const [profile, meta] = await Promise.all([
      db().from('profiles').update({ full_name: fullName }).eq('id', user!.id),
      db().auth.updateUser({ data: { full_name: fullName } }),
    ])
    if (profile.error || meta.error) return setStatus({ tone: 'danger', text: 'Nama gagal disimpan. Coba lagi.' })
    await refresh()
    reset({ fullName })
    setStatus({ tone: 'success', text: 'Profil akun tersimpan.' })
  }

  return (
    <Block id="profil" title="Profil & akun" description="Foto profil, nama, dan email.">
      <div className="space-y-6">
        <ProfilePhotoSection />

        <div className="border-t border-border/70 pt-6">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:gap-8">
              <TextField label="Nama lengkap" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
              <TextField
                label="Email"
                value={user?.email ?? ''}
                readOnly
                disabled
                hint="Metode login: Email"
              />
            </div>
            {status && <Alert tone={status.tone}>{status.text}</Alert>}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Button variant="secondary" onClick={() => void signOut()} icon={<LogOut className="size-4" aria-hidden />}>
                Keluar
              </Button>
              {(isDirty || isSubmitting) && (
                <Button type="submit" loading={isSubmitting} icon={<Save className="size-4" aria-hidden />}>
                  Simpan nama
                </Button>
              )}
            </div>
          </form>
        </div>
      </div>
    </Block>
  )
}

function DataCard() {
  const wedding = useWedding()
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function exportData() {
    setExporting(true)
    setError(null)
    const c = db()
    const tables = ['budget_categories', 'expenses', 'wedding_vendors', 'payments', 'tasks', 'guests', 'rundown_items', 'personality_results', 'deeptalk_answers'] as const
    const results = await Promise.all(tables.map((t) => c.from(t).select('*').eq('wedding_id', wedding.id)))
    const failed = results.find((r) => r.error)
    if (failed) {
      setError('Data gagal diunduh. Coba lagi.')
      setExporting(false)
      return
    }
    const payload = {
      exported_at: new Date().toISOString(),
      wedding,
      ...Object.fromEntries(tables.map((t, i) => [t, results[i]!.data])),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `serasi-${toDateOnly(new Date())}.json`
    a.click()
    URL.revokeObjectURL(url)
    setExporting(false)
  }

  return (
    <Block id="data" title="Data kamu" description="Data pernikahan kalian tetap milik kalian.">
      <div className="divide-y divide-border/70 border-b border-border/70">
        <div className="flex flex-col gap-3 pb-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
          <div className="flex min-w-0 gap-3">
            <Database className="mt-0.5 size-5 shrink-0 text-gold" strokeWidth={1.5} aria-hidden />
            <div className="min-w-0">
            <p className="text-body font-medium text-ink">Unduh semua data</p>
            <p className="text-meta text-ink-muted">Anggaran, vendor, pembayaran, tugas, tamu, rundown, tes kepribadian, dan deep talk dalam format JSON.</p>
            </div>
          </div>
          <Button variant="secondary" loading={exporting} onClick={() => void exportData()} icon={<Download className="size-4" aria-hidden />}>
            Unduh data
          </Button>
        </div>
        {error && (
          <div className="py-3">
            <Alert tone="danger">{error}</Alert>
          </div>
        )}
        <div className="flex gap-3 py-5">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-danger" strokeWidth={1.5} aria-hidden />
          <div>
            <p className="text-body font-medium text-ink">Hapus akun</p>
            <p className="text-meta text-ink-muted">
              Penghapusan akun permanen memerlukan verifikasi di server dan akan tersedia sebelum peluncuran publik. Sementara itu,
              unduh datamu terlebih dahulu lalu hubungi kami untuk permintaan penghapusan.
            </p>
          </div>
        </div>
      </div>
    </Block>
  )
}

/** Foto sampul berdua (tampil di Ruang kita dan undangan). */
function CoverCard() {
  const wedding = useWedding()
  return (
    <Block id="sampul" title="Foto sampul" description="Foto prewedding kalian, tampil di Ruang kita.">
      <div className="relative overflow-hidden rounded-card border border-border">
        <CoverImage path={wedding.cover_photo_path} alt="Foto sampul" className="h-48 sm:h-60 lg:h-72 xl:h-80" />
        <CoverPhotoControls className="absolute bottom-3 right-3" />
      </div>
    </Block>
  )
}

function CoupleCard() {
  const wedding = useWedding()
  const { me, partner, members, refresh, sidesSupported, setMySide } = useWorkspace()
  const [sideSaving, setSideSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [avatarStatus, setAvatarStatus] = useState<Status>(null)
  if (!me) return null

  async function removePartner() {
    if (!partner || !me) return
    setBusy(true)
    setError(null)
    const leaving = me.role === 'partner'
    const { error: err } = await db()
      .from('wedding_members')
      .delete()
      .eq('wedding_id', wedding.id)
      .eq('user_id', leaving ? me.userId : partner.userId)
    if (err) {
      setBusy(false)
      return setError('Gagal memproses. Coba lagi.')
    }
    if (leaving) window.location.assign('/onboarding')
    else {
      await refresh()
      setConfirming(false)
      setBusy(false)
    }
  }

  return (
    <Block id="pasangan" title="Pasangan & peran" description="Workspace ini dipakai bersama oleh kalian berdua.">
      <div className="space-y-6">
        {avatarStatus && <Alert tone={avatarStatus.tone}>{avatarStatus.text}</Alert>}
        <ul className="grid grid-cols-1 border-y border-border/70 md:grid-cols-2 md:divide-x md:divide-border/70 max-md:divide-y max-md:divide-border/70">
          {members.map((mem) => (
            <li key={mem.userId} className="flex min-h-16 items-center gap-3 py-3.5 md:px-5 md:first:pl-0">
              <MemberAvatar member={mem} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-medium text-ink">
                  {mem.name} {mem.isMe && <span className="font-normal text-ink-muted">(kamu)</span>}
                </p>
                <p className="text-meta text-ink-muted">
                  {mem.side ? SIDE_LABEL[mem.side].long : 'Peran belum dipilih'}
                  {mem.role === 'owner' && ' · pembuat workspace'}
                </p>
              </div>
              {mem.side && (
                <span className={cn('inline-flex shrink-0 items-center gap-1.5 text-body font-semibold', SIDE_TONE[mem.side].text)}>
                  <span aria-hidden className={cn('size-1.5 rounded-full', SIDE_TONE[mem.side].bg)} />
                  {SIDE_LABEL[mem.side].short}
                </span>
              )}
            </li>
          ))}
        </ul>
        {sidesSupported && (
          <div>
            <p className="eyebrow">Peranku</p>
            <p className="mt-0.5 text-meta text-ink-muted">
              Menentukan warna aplikasi (CPP biru, CPW pink) dan pembagian berkas KUA.
              {partner ? ` Peran ${firstName(partner.name)} ikut bertukar.` : ''}
            </p>
            <SidePicker
              value={me.side}
              disabledSide={partner?.side}
              className="mt-3"
              onChange={(s) => {
                if (s === me.side || sideSaving) return
                setSideSaving(true)
                setAvatarStatus(null)
                setMySide(s)
                  .then(() => setAvatarStatus({ tone: 'success', text: `Peran disimpan: ${SIDE_LABEL[s].long}.` }))
                  .catch((e: unknown) => {
                    if (me.side) applySideTheme(me.side)
                    setAvatarStatus({ tone: 'danger', text: e instanceof Error ? e.message : 'Peran gagal disimpan.' })
                  })
                  .finally(() => setSideSaving(false))
              }}
            />
          </div>
        )}
        {!partner && <PartnerInvite />}
        {partner && (
          <div className="border-t border-border/70 pt-5">
            {!confirming ? (
              <Button variant="secondary" onClick={() => setConfirming(true)} icon={<UserMinus className="size-4" aria-hidden />}>
                {me.role === 'owner' ? `Keluarkan ${firstName(partner.name)}` : 'Keluar dari workspace'}
              </Button>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-ink">
                  {me.role === 'owner'
                    ? `${firstName(partner.name)} tidak bisa lagi mengakses rencana pernikahan ini. Hasil tes kepribadian dan jawaban deep talk miliknya akan dihapus.`
                    : 'Kamu tidak bisa lagi mengakses rencana pernikahan ini. Hasil tes kepribadian dan jawaban deep talk milikmu akan dihapus.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="danger" loading={busy} onClick={() => void removePartner()}>
                    Ya, lanjutkan
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirming(false)}>
                    Batal
                  </Button>
                </div>
              </div>
            )}
            {error && <Alert tone="danger" className="mt-3">{error}</Alert>}
          </div>
        )}
      </div>
    </Block>
  )
}
