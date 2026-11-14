/**
 * Menu "Undangan digital": kelola isi undangan publik (/u/:slug) dan
 * bagikan teks undangan via WhatsApp per tamu, lengkap dengan ?to=Nama.
 */
import { useMemo, useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Link2,
  MailOpen,
  MessageCircle,
  Plus,
  Send,
  Trash2,
} from 'lucide-react'
import { useWedding } from '@/auth/WorkspaceProvider'
import { useInvitationData, SlugTakenError } from '@/hooks/useInvitation'
import { useGuestsData } from '@/hooks/usePlanningData'
import { Badge, Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { TextField, FieldShell, inputClass } from '@/components/ui/Field'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { HowTo, IconButton, PageHeader, SearchInput, Stat } from '@/components/ui/PageKit'
import {
  defaultInvitationInput,
  invitationSchema,
  invitationToFormInput,
  invitationUrl,
  shareText,
  slugify,
  waShareLink,
  type InvitationFormInput,
  type InvitationFormValues,
} from '@/lib/invitation'
import { GUEST_SIDE_LABEL } from '@/lib/guests'
import { cn } from '@/lib/cn'
import type { Guest, Invitation } from '@/lib/database.types'

export function UndanganPage() {
  const wedding = useWedding()
  const { state, save, setPublished } = useInvitationData(wedding.id)

  if (state.status === 'loading') {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-28 rounded-card" />
        <Skeleton className="h-96 rounded-card" />
      </div>
    )
  }

  if (state.status === 'error') {
    return <ErrorState message="Gagal memuat undangan digital." onRetry={() => window.location.reload()} />
  }

  return <UndanganBody key={state.data?.updated_at ?? 'new'} invitation={state.data} save={save} setPublished={setPublished} />
}

function UndanganBody({
  invitation,
  save,
  setPublished,
}: {
  invitation: Invitation | null
  save: (v: InvitationFormValues) => Promise<Invitation>
  setPublished: (inv: Invitation, published: boolean) => Promise<void>
}) {
  const wedding = useWedding()
  const [saved, setSaved] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)

  const form = useForm<InvitationFormInput, unknown, InvitationFormValues>({
    resolver: zodResolver(invitationSchema),
    defaultValues: invitation ? invitationToFormInput(invitation) : defaultInvitationInput(wedding),
  })
  const { register, handleSubmit, control, formState, setValue, getValues } = form
  const events = useFieldArray({ control, name: 'events' })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      await save(values)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (e) {
      setFormError(e instanceof SlugTakenError ? e.message : 'Gagal menyimpan undangan. Coba lagi.')
    }
  })

  async function togglePublish() {
    if (!invitation) return
    setPublishing(true)
    try {
      await setPublished(invitation, !invitation.is_published)
    } finally {
      setPublishing(false)
    }
  }

  const liveUrl = invitation ? invitationUrl(invitation.slug) : null

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader
        title="Undangan digital"
        description="Undangan online dengan animasi 3D yang bisa dibagikan ke tamu lewat WhatsApp — lengkap dengan nama tamu di sampulnya."
        actions={
          invitation && (
            <>
              <Button
                variant="secondary"
                icon={<Eye className="size-4" aria-hidden />}
                onClick={() => window.open(invitationUrl(invitation.slug, 'Nama Tamu'), '_blank', 'noopener')}
              >
                Pratinjau
              </Button>
              <Button
                variant={invitation.is_published ? 'secondary' : 'primary'}
                loading={publishing}
                icon={invitation.is_published ? <EyeOff className="size-4" aria-hidden /> : <Globe className="size-4" aria-hidden />}
                onClick={() => void togglePublish()}
              >
                {invitation.is_published ? 'Sembunyikan' : 'Publikasikan'}
              </Button>
            </>
          )
        }
      />

      <HowTo
        id="undangan"
        steps={[
          <>Lengkapi data mempelai dan acara, lalu <strong className="text-ink">simpan</strong>.</>,
          <>Tekan <strong className="text-ink">Publikasikan</strong> agar undangan bisa dibuka siapa pun lewat link.</>,
          <>Bagikan ke tamu satu per satu — nama tamu otomatis tampil di sampul undangan.</>,
        ]}
      />

      {/* Status & link */}
      <Card className="p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat
            label="Status undangan"
            value={
              invitation ? (
                invitation.is_published ? (
                  <span className="text-success">Terbit</span>
                ) : (
                  'Draf'
                )
              ) : (
                'Belum dibuat'
              )
            }
            hint={invitation?.is_published ? 'Bisa dibuka siapa pun yang punya link' : 'Hanya kamu yang bisa melihat pratinjau'}
          />
          <div className="sm:col-span-2">
            <p className="flex items-center gap-1.5 text-sm text-ink-muted">
              <Link2 className="size-4" aria-hidden />
              Alamat undangan
            </p>
            {liveUrl ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <code className="truncate rounded-lg bg-surface-muted px-3 py-2 text-sm text-ink">{liveUrl}</code>
                <CopyButton text={liveUrl} label="Salin link undangan" />
                <a
                  href={invitationUrl(invitation!.slug, 'Nama Tamu')}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Buka undangan di tab baru"
                  title="Buka undangan di tab baru"
                  className="inline-flex size-10 items-center justify-center rounded-xl text-ink-subtle hover:bg-surface-muted hover:text-ink"
                >
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              </div>
            ) : (
              <p className="mt-1.5 text-sm text-ink-subtle">Simpan dulu data undangan di bawah untuk mendapatkan link.</p>
            )}
          </div>
        </div>
      </Card>

      {/* Form isi undangan */}
      <form onSubmit={(e) => void onSubmit(e)} className="space-y-6">
        <Card>
          <CardHeader title="Alamat & mempelai" description="Nama panggilan tampil besar di sampul undangan." />
          <CardBody className="space-y-5">
            <TextField
              label="Alamat undangan (slug)"
              hint={`Undangan akan beralamat di ${window.location.origin}/u/…`}
              error={formState.errors.slug?.message}
              placeholder="wahid-mifta"
              {...register('slug', { onBlur: () => setValue('slug', slugify(getValues('slug'))) })}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-4 rounded-2xl border border-border p-4">
                <p className="text-sm font-bold text-primary">Mempelai pria</p>
                <TextField label="Nama panggilan" error={formState.errors.groom_name?.message} placeholder="Wahid" {...register('groom_name')} />
                <TextField label="Nama lengkap" optional error={formState.errors.groom_full?.message} placeholder="Wahid Hasyim, S.T." {...register('groom_full')} />
                <TextField
                  label="Nama orang tua"
                  optional
                  error={formState.errors.groom_parents?.message}
                  placeholder="Putra dari Bapak … & Ibu …"
                  {...register('groom_parents')}
                />
              </div>
              <div className="space-y-4 rounded-2xl border border-border p-4">
                <p className="text-sm font-bold text-partner">Mempelai wanita</p>
                <TextField label="Nama panggilan" error={formState.errors.bride_name?.message} placeholder="Mifta" {...register('bride_name')} />
                <TextField label="Nama lengkap" optional error={formState.errors.bride_full?.message} placeholder="Miftahul Jannah, S.Pd." {...register('bride_full')} />
                <TextField
                  label="Nama orang tua"
                  optional
                  error={formState.errors.bride_parents?.message}
                  placeholder="Putri dari Bapak … & Ibu …"
                  {...register('bride_parents')}
                />
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Rangkaian acara"
            description="Akad, resepsi, atau acara lainnya — maksimal 4."
            action={
              events.fields.length < 4 && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Plus className="size-4" aria-hidden />}
                  onClick={() => events.append({ name: '', date: wedding.wedding_date ?? '', time_start: '', time_end: '', venue: '', address: '', maps_url: '' })}
                >
                  Tambah acara
                </Button>
              )
            }
          />
          <CardBody className="space-y-5">
            {events.fields.length === 0 && <p className="text-sm text-ink-subtle">Belum ada acara. Tambahkan minimal satu agar tamu tahu kapan dan di mana.</p>}
            {events.fields.map((field, i) => (
              <fieldset key={field.id} className="space-y-4 rounded-2xl border border-border p-4">
                <div className="flex items-center justify-between gap-2">
                  <legend className="float-left text-sm font-bold text-ink">Acara {i + 1}</legend>
                  <IconButton label={`Hapus acara ${i + 1}`} tone="danger" onClick={() => events.remove(i)}>
                    <Trash2 className="size-4" aria-hidden />
                  </IconButton>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="Nama acara" error={formState.errors.events?.[i]?.name?.message} placeholder="Akad Nikah" {...register(`events.${i}.name`)} />
                  <TextField label="Tanggal" type="date" error={formState.errors.events?.[i]?.date?.message} {...register(`events.${i}.date`)} />
                  <div className="grid grid-cols-2 gap-3">
                    <TextField label="Jam mulai" type="time" {...register(`events.${i}.time_start`)} />
                    <TextField label="Jam selesai" type="time" {...register(`events.${i}.time_end`)} />
                  </div>
                  <TextField label="Tempat" optional error={formState.errors.events?.[i]?.venue?.message} placeholder="Gedung Serbaguna / Masjid …" {...register(`events.${i}.venue`)} />
                  <TextField label="Alamat" optional error={formState.errors.events?.[i]?.address?.message} placeholder="Jl. …, Kota …" wrapperClassName="sm:col-span-2" {...register(`events.${i}.address`)} />
                  <TextField
                    label="Link Google Maps"
                    optional
                    error={formState.errors.events?.[i]?.maps_url?.message}
                    placeholder="https://maps.app.goo.gl/…"
                    wrapperClassName="sm:col-span-2"
                    {...register(`events.${i}.maps_url`)}
                  />
                </div>
              </fieldset>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Kutipan & konfirmasi kehadiran" description="Kutipan tampil setelah sampul dibuka. Nomor WhatsApp dipakai tamu untuk konfirmasi hadir." />
          <CardBody className="space-y-5">
            <FieldShell id="quote-text" label="Kutipan / ayat" optional error={formState.errors.quote_text?.message}>
              <textarea id="quote-text" rows={3} className={cn(inputClass, 'h-auto py-2.5')} {...register('quote_text')} />
            </FieldShell>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Sumber kutipan" optional error={formState.errors.quote_source?.message} placeholder="QS. Ar-Rum: 21" {...register('quote_source')} />
              <TextField
                label="Nomor WhatsApp untuk RSVP"
                optional
                inputMode="numeric"
                error={formState.errors.rsvp_whatsapp?.message}
                hint="Format internasional tanpa spasi, contoh: 6281234567890"
                placeholder="6281234567890"
                {...register('rsvp_whatsapp')}
              />
            </div>
          </CardBody>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={formState.isSubmitting} icon={<MailOpen className="size-4" aria-hidden />}>
            {invitation ? 'Simpan perubahan' : 'Simpan & buat undangan'}
          </Button>
          {saved && (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-success">
              <Check className="size-4" aria-hidden />
              Tersimpan
            </span>
          )}
          {formError && <p className="text-sm font-medium text-danger">{formError}</p>}
        </div>
      </form>

      {invitation && <ShareSection invitation={invitation} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Bagikan ke tamu
// ---------------------------------------------------------------------------
function ShareSection({ invitation }: { invitation: Invitation }) {
  const wedding = useWedding()
  const { state, updateGuestInvitation } = useGuestsData(wedding.id)
  const [search, setSearch] = useState('')

  const guests = useMemo(() => {
    if (state.status !== 'ready') return []
    const q = search.trim().toLowerCase()
    return q ? state.data.filter((g) => g.name.toLowerCase().includes(q)) : state.data
  }, [state, search])

  if (state.status !== 'ready') return null

  return (
    <Card>
      <CardHeader
        title="Bagikan ke tamu"
        description={
          invitation.is_published
            ? 'Teks undangan disalin lengkap dengan link ber-nama tamu, siap ditempel di WhatsApp.'
            : 'Undangan masih draf — publikasikan dulu agar link bisa dibuka tamu.'
        }
      />
      <CardBody className="space-y-4">
        {state.data.length === 0 ? (
          <EmptyState
            icon={<Send className="size-7" aria-hidden />}
            title="Belum ada daftar tamu"
            description="Tambahkan tamu di menu Tamu, lalu kembali ke sini untuk membagikan undangan."
          />
        ) : (
          <>
            <SearchInput value={search} onChange={setSearch} placeholder="Cari nama tamu…" label="Cari tamu" />
            <ul className="divide-y divide-border">
              {guests.map((g) => (
                <GuestShareRow
                  key={g.id}
                  guest={g}
                  invitation={invitation}
                  onShared={() => void updateGuestInvitation(g.id, 'terkirim')}
                />
              ))}
            </ul>
            {guests.length === 0 && <p className="py-4 text-center text-sm text-ink-subtle">Tidak ada tamu yang cocok dengan pencarian.</p>}
          </>
        )}
      </CardBody>
    </Card>
  )
}

function GuestShareRow({ guest, invitation, onShared }: { guest: Guest; invitation: Invitation; onShared: () => void }) {
  const [copied, setCopied] = useState(false)
  const text = shareText(invitation, guest.name)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      if (guest.invitation_status !== 'terkirim') onShared()
    } catch {
      /* clipboard tidak tersedia */
    }
  }

  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-ink">{guest.name}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
          <Badge tone={guest.side === 'cpw' ? 'primary' : 'neutral'}>Pihak {GUEST_SIDE_LABEL[guest.side]}</Badge>
          {guest.invitation_status === 'terkirim' && <Badge tone="success">Terkirim</Badge>}
        </div>
      </div>
      <Button variant="secondary" size="sm" icon={copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />} onClick={() => void copy()}>
        {copied ? 'Tersalin' : 'Salin teks'}
      </Button>
      <a
        href={waShareLink(text)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => guest.invitation_status !== 'terkirim' && onShared()}
        aria-label={`Bagikan undangan ke ${guest.name} via WhatsApp`}
        title="Bagikan via WhatsApp"
        className="inline-flex size-9 items-center justify-center rounded-xl bg-success-soft text-success transition-colors hover:bg-success hover:text-white"
      >
        <MessageCircle className="size-4" aria-hidden />
      </a>
    </li>
  )
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <IconButton
      label={label}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        })
      }}
    >
      {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
    </IconButton>
  )
}
