/**
 * Menu "Undangan digital": kelola isi undangan publik (/u/:slug) dan
 * bagikan teks undangan via WhatsApp per tamu, lengkap dengan ?to=Nama.
 * Dua tab (hash #kirim / #isi): kirim ke tamu dan isi undangan.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useFieldArray, useForm, type FieldErrors, type Path } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check, Copy, ImagePlus, MessageCircle, Plus, Search, Trash2, X } from 'lucide-react'
import { useWedding } from '@/auth/WorkspaceProvider'
import { useInvitationData, useInvitationWishes, SlugTakenError } from '@/hooks/useInvitation'
import { useGuestsData } from '@/hooks/usePlanningData'
import { Card } from '@/components/ui/Card'
import { Button, ButtonLink } from '@/components/ui/Button'
import { TextField, FieldShell, inputClass } from '@/components/ui/Field'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Disclosure, IconButton, InlineSuccess, ListCard, PageHeader, ScrollChips, SearchInput, Segmented } from '@/components/ui/PageKit'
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
import { cn } from '@/lib/cn'
import { invitationPhotoUrl, removeInvitationPhoto, uploadInvitationPhoto } from '@/lib/invitationPhoto'
import { validateItemPhoto } from '@/lib/itemPhoto'
import type { Guest, Invitation, InvitationPhotos } from '@/lib/database.types'

/** Slot foto undangan beserta keterangan letaknya di halaman publik. */
const PHOTO_SLOTS: { key: keyof InvitationPhotos; label: string; hint: string }[] = [
  { key: 'cover', label: 'Foto sampul', hint: 'Oval kecil di sampul undangan' },
  { key: 'groom', label: 'Foto mempelai pria', hint: 'Bagian The Groom & Bride' },
  { key: 'bride', label: 'Foto mempelai wanita', hint: 'Bagian The Groom & Bride' },
  { key: 'couple', label: 'Foto berdua', hint: 'Foto lebar dan bagian Love Story' },
  { key: 'closing', label: 'Foto penutup', hint: 'Foto lebar sebelum Save the Date' },
]

type Tab = 'kirim' | 'isi'
const TAB_IDS = { idPrefix: 'undangan-tab', panelId: 'undangan-panel' }

type SectionKey = 'mempelai' | 'acara' | 'lainnya'
const SECTION_ORDER: SectionKey[] = ['mempelai', 'acara', 'lainnya']
/** Field form per bagian; dipakai untuk membuka bagian pertama yang punya error. */
const SECTION_FIELDS: Record<SectionKey, (keyof InvitationFormInput)[]> = {
  mempelai: [
    'slug',
    'groom_name',
    'groom_full',
    'groom_parents',
    'groom_instagram',
    'bride_name',
    'bride_full',
    'bride_parents',
    'bride_instagram',
    'photos',
    'gallery',
    'story',
  ],
  acara: ['events'],
  lainnya: ['quote_text', 'quote_source', 'rsvp_whatsapp', 'music_url', 'gifts', 'gift_address'],
}

/** Path field pertama yang ber-error (mis. "events.1.name"), atau null. */
function firstErrorPath(err: unknown, path: string): string | null {
  if (!err || typeof err !== 'object') return null
  const e = err as Record<string, unknown>
  if (typeof e.message === 'string' && 'type' in e) return path
  for (const key of Object.keys(e)) {
    if (key === 'ref' || key === 'root' || key === 'message' || key === 'type') continue
    const found = firstErrorPath(e[key], path ? `${path}.${key}` : key)
    if (found) return found
  }
  return null
}

function sectionHasError(errors: FieldErrors<InvitationFormInput>, key: SectionKey) {
  return SECTION_FIELDS[key].some((f) => errors[f] != null)
}

export function UndanganPage() {
  const wedding = useWedding()
  const { state, save, setPublished } = useInvitationData(wedding.id)

  if (state.status === 'loading') {
    return (
      <div className="space-y-5 lg:space-y-8">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-28 rounded-card" />
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-72 rounded-card" />
      </div>
    )
  }

  if (state.status === 'error') {
    return <ErrorState message="Gagal memuat undangan digital." onRetry={() => window.location.reload()} />
  }

  return <UndanganBody invitation={state.data} save={save} setPublished={setPublished} />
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
  const location = useLocation()
  const navigate = useNavigate()

  // Tab mengikuti hash (#kirim / #isi). Tanpa hash: kirim bila undangan sudah ada, selain itu isi.
  const hashTab: Tab | null = location.hash === '#kirim' ? 'kirim' : location.hash === '#isi' ? 'isi' : null
  const tab: Tab = hashTab ?? (invitation ? 'kirim' : 'isi')
  const setTab = (next: Tab) => void navigate({ hash: next }, { replace: true, preventScrollReset: true })
  useEffect(() => {
    // Kunci tab awal di hash agar tidak berpindah sendiri setelah undangan pertama tersimpan.
    if (!hashTab) void navigate({ hash: tab }, { replace: true, preventScrollReset: true })
  }, [hashTab, tab, navigate])

  const [saved, setSaved] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [open, setOpen] = useState<Record<SectionKey, boolean>>({ mempelai: !invitation, acara: false, lainnya: false })

  const form = useForm<InvitationFormInput, unknown, InvitationFormValues>({
    resolver: zodResolver(invitationSchema),
    defaultValues: invitation ? invitationToFormInput(invitation) : defaultInvitationInput(wedding),
    // Field di bagian yang tertutup tidak bisa difokus; fokus diatur sendiri setelah bagiannya dibuka.
    shouldFocusError: false,
  })
  const { register, handleSubmit, control, formState, setValue, getValues, watch, reset, setFocus } = form
  const events = useFieldArray({ control, name: 'events' })
  const story = useFieldArray({ control, name: 'story' })
  const gifts = useFieldArray({ control, name: 'gifts' })

  // Foto: file baru menunggu unggah saat disimpan; path lama yang diganti/dihapus
  // baru dibersihkan dari storage setelah simpan berhasil.
  const [pendingPhotos, setPendingPhotos] = useState<Partial<Record<keyof InvitationPhotos, File>>>({})
  const [pendingGallery, setPendingGallery] = useState<File[]>([])
  const [toDelete, setToDelete] = useState<string[]>([])
  const photosValue = watch('photos')
  const galleryValue = watch('gallery')
  const groomName = watch('groom_name')
  const brideName = watch('bride_name')
  const eventValues = watch('events')
  const slugValue = watch('slug')

  const toggleSection = (key: SectionKey) => (next: boolean) => setOpen((o) => ({ ...o, [key]: next }))

  const onInvalid = (errors: FieldErrors<InvitationFormInput>) => {
    for (const key of SECTION_ORDER) {
      const path = SECTION_FIELDS[key].map((f) => firstErrorPath(errors[f], f)).find(Boolean)
      if (!path) continue
      setOpen((o) => ({ ...o, [key]: true }))
      window.setTimeout(() => {
        try {
          setFocus(path as Path<InvitationFormInput>)
        } catch {
          /* field tanpa elemen fokus (mis. foto) */
        }
      }, 60)
      return
    }
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setSaved(false)
    try {
      const cleanup = [...toDelete]
      const photos = { ...values.photos }
      for (const { key } of PHOTO_SLOTS) {
        const file = pendingPhotos[key]
        if (!file) continue
        const path = await uploadInvitationPhoto(wedding.id, file)
        if (photos[key]) cleanup.push(photos[key])
        photos[key] = path
      }
      const gallery = [...values.gallery]
      for (const file of pendingGallery) {
        if (gallery.length >= 12) break
        gallery.push(await uploadInvitationPhoto(wedding.id, file))
      }
      const result = await save({ ...values, photos, gallery })
      reset(invitationToFormInput(result))
      setPendingPhotos({})
      setPendingGallery([])
      setToDelete([])
      for (const p of cleanup) void removeInvitationPhoto(p)
      setSaved(true)
    } catch (e) {
      if (e instanceof SlugTakenError) {
        setFormError('Link undangan ini sudah dipakai pasangan lain. Coba tambahkan angka atau kata lain.')
        setOpen((o) => ({ ...o, mempelai: true }))
      } else {
        setFormError('Gagal menyimpan undangan. Coba lagi.')
      }
    }
  }, onInvalid)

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
  const hasPending = Object.keys(pendingPhotos).length > 0 || pendingGallery.length > 0
  const dirty = formState.isDirty || hasPending
  const showBar = !invitation || dirty || saved || formError != null

  const eventNames = (eventValues ?? []).map((e) => e.name.trim()).filter(Boolean)
  const acaraSummary = `Acara: ${eventValues?.length ?? 0} acara${eventNames.length ? ` (${eventNames.join(', ')})` : ''}`
  const mempelaiSummary = `Mempelai: ${groomName?.trim() || 'Pria'} & ${brideName?.trim() || 'Wanita'}`
  const errorMeta = <span className="text-danger">Perlu dicek</span>

  return (
    <div className="space-y-5 lg:space-y-8">
      <PageHeader title="Undangan" description="Kirim lewat WhatsApp dengan nama tamu di sampul." />

      {/* Status & link */}
      <Card className="divide-y divide-border overflow-hidden">
        {invitation ? (
          <>
            <button
              type="button"
              role="switch"
              aria-checked={invitation.is_published}
              aria-busy={publishing || undefined}
              disabled={publishing}
              onClick={() => void togglePublish()}
              className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:cursor-wait"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-body font-medium text-ink">Bisa dibuka tamu</span>
                <span className="mt-0.5 block text-meta text-ink-muted">
                  {invitation.is_published ? 'Nyala: siapa pun yang punya link bisa membuka.' : 'Mati: hanya kalian yang bisa lihat pratinjau.'}
                </span>
              </span>
              <span
                aria-hidden
                className={cn(
                  'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors',
                  invitation.is_published ? 'bg-primary' : 'bg-border-strong',
                )}
              >
                <span
                  className={cn(
                    'size-5 rounded-full bg-white shadow-sm transition-transform duration-200',
                    invitation.is_published ? 'translate-x-[1.125rem]' : 'translate-x-0.5',
                  )}
                />
              </span>
            </button>
            <div className="flex min-h-14 items-center gap-1 py-2 pl-4 pr-2">
              <div className="min-w-0 flex-1">
                <p className="text-meta text-ink-muted">Link undangan</p>
                <p className="truncate text-sm font-medium text-ink">{liveUrl!.replace(/^https?:\/\//, '')}</p>
              </div>
              <CopyButton text={liveUrl!} label="Salin link undangan" />
              <a
                href={invitationUrl(invitation.slug, 'Nama Tamu')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-semibold text-primary underline-offset-2 hover:underline"
              >
                Pratinjau
              </a>
            </div>
          </>
        ) : (
          <div className="px-4 py-4">
            <p className="text-body font-medium text-ink">Undangan belum dibuat</p>
            <p className="mt-0.5 text-meta text-ink-muted">Isi data mempelai dan acara, lalu simpan untuk mendapatkan link.</p>
          </div>
        )}
      </Card>

      <Segmented<Tab>
        label="Bagian undangan"
        asTabs={TAB_IDS}
        options={[
          { value: 'kirim', label: 'Kirim ke tamu' },
          { value: 'isi', label: 'Isi undangan' },
        ]}
        value={tab}
        onChange={setTab}
      />

      <div id={TAB_IDS.panelId} role="tabpanel" aria-labelledby={`${TAB_IDS.idPrefix}-${tab}`} className="space-y-5">
        {tab === 'kirim' &&
          (invitation ? (
            <KirimPanel invitation={invitation} />
          ) : (
            <EmptyState
              title="Belum ada undangan"
              description="Isi data mempelai dan acara, lalu simpan. Setelah itu undangan bisa dikirim ke tamu."
              action={<Button onClick={() => setTab('isi')}>Isi undangan</Button>}
            />
          ))}

        {/* Form tetap terpasang di kedua tab agar isian yang belum disimpan tidak hilang. */}
        <form onSubmit={(e) => void onSubmit(e)} noValidate hidden={tab !== 'isi'} className="space-y-4">
          <Card className="divide-y divide-border overflow-hidden">
            <Disclosure
              summary={mempelaiSummary}
              meta={sectionHasError(formState.errors, 'mempelai') ? errorMeta : undefined}
              open={open.mempelai}
              onOpenChange={toggleSection('mempelai')}
            >
              <div className="space-y-6 px-4 pb-5 pt-2 lg:px-6">
                <TextField
                  label="Link undangan"
                  hint={`${window.location.origin.replace(/^https?:\/\//, '')}/u/${slugValue || 'nama-kalian'}`}
                  error={formState.errors.slug?.message}
                  placeholder="wahid-mifta"
                  autoCapitalize="none"
                  {...register('slug', { onBlur: () => setValue('slug', slugify(getValues('slug'))) })}
                />
                <div className="grid gap-6 sm:grid-cols-2">
                  <fieldset className="space-y-4">
                    <legend className="mb-3 flex items-center gap-2 text-section font-semibold text-ink">
                      <span className="size-2 rounded-full bg-cpp" aria-hidden />
                      Mempelai pria
                    </legend>
                    <TextField label="Nama panggilan" hint="Tampil besar di sampul." error={formState.errors.groom_name?.message} placeholder="Wahid" {...register('groom_name')} />
                    <TextField label="Nama lengkap" optional error={formState.errors.groom_full?.message} placeholder="Wahid Hasyim, S.T." {...register('groom_full')} />
                    <TextField
                      label="Nama orang tua"
                      optional
                      error={formState.errors.groom_parents?.message}
                      placeholder="Putra pertama Bapak … & Ibu …"
                      {...register('groom_parents')}
                    />
                    <TextField label="Instagram" optional error={formState.errors.groom_instagram?.message} placeholder="tanpa @, contoh: wahid.nur" autoCapitalize="none" {...register('groom_instagram')} />
                  </fieldset>
                  <fieldset className="space-y-4">
                    <legend className="mb-3 flex items-center gap-2 text-section font-semibold text-ink">
                      <span className="size-2 rounded-full bg-cpw" aria-hidden />
                      Mempelai wanita
                    </legend>
                    <TextField label="Nama panggilan" hint="Tampil besar di sampul." error={formState.errors.bride_name?.message} placeholder="Mifta" {...register('bride_name')} />
                    <TextField label="Nama lengkap" optional error={formState.errors.bride_full?.message} placeholder="Miftahul Jannah, S.Pd." {...register('bride_full')} />
                    <TextField
                      label="Nama orang tua"
                      optional
                      error={formState.errors.bride_parents?.message}
                      placeholder="Putri kedua Bapak … & Ibu …"
                      {...register('bride_parents')}
                    />
                    <TextField label="Instagram" optional error={formState.errors.bride_instagram?.message} placeholder="tanpa @, contoh: mifta.widya" autoCapitalize="none" {...register('bride_instagram')} />
                  </fieldset>
                </div>

                <div className="space-y-3">
                  <SubHeading title="Foto" hint="Kosongkan foto yang tidak ingin ditampilkan." />
                  <div className="grid gap-3 sm:grid-cols-2">
                    {PHOTO_SLOTS.map(({ key, label, hint }) => (
                      <PhotoSlot
                        key={key}
                        label={label}
                        hint={hint}
                        savedPath={photosValue?.[key] ?? ''}
                        file={pendingPhotos[key] ?? null}
                        onPick={(file) => setPendingPhotos((p) => ({ ...p, [key]: file }))}
                        onClear={() => {
                          const curr = getValues(`photos.${key}`)
                          if (curr) {
                            setToDelete((d) => [...d, curr])
                            setValue(`photos.${key}`, '', { shouldDirty: true })
                          }
                          setPendingPhotos((p) => {
                            const { [key]: _drop, ...rest } = p
                            return rest
                          })
                        }}
                      />
                    ))}
                  </div>
                  <GalleryField
                    saved={galleryValue ?? []}
                    pending={pendingGallery}
                    onAdd={(files) => setPendingGallery((p) => [...p, ...files].slice(0, 12 - (galleryValue?.length ?? 0)))}
                    onRemoveSaved={(i) => {
                      const list = getValues('gallery')
                      const removed = list[i]
                      if (removed) setToDelete((d) => [...d, removed])
                      setValue(
                        'gallery',
                        list.filter((_, idx) => idx !== i),
                        { shouldDirty: true },
                      )
                    }}
                    onRemovePending={(i) => setPendingGallery((p) => p.filter((_, idx) => idx !== i))}
                  />
                </div>

                <div className="space-y-3">
                  <SubHeading title="Love story" hint="Opsional. Babak cerita tampil berurutan di undangan." />
                  {story.fields.length > 0 && (
                    <div className="divide-y divide-border">
                      {story.fields.map((field, i) => (
                        <fieldset key={field.id} className="space-y-4 py-4 first:pt-0">
                          <RepeatHeader label={`Babak ${i + 1}`} removeLabel={`Hapus babak ${i + 1}`} onRemove={() => story.remove(i)} />
                          <TextField
                            label="Judul"
                            error={formState.errors.story?.[i]?.title?.message}
                            placeholder="Awal Bertemu, Juli 2017"
                            {...register(`story.${i}.title`)}
                          />
                          <FieldShell id={`story-text-${i}`} label="Cerita" error={formState.errors.story?.[i]?.text?.message}>
                            <textarea
                              id={`story-text-${i}`}
                              rows={3}
                              aria-invalid={formState.errors.story?.[i]?.text ? true : undefined}
                              className={cn(inputClass, 'h-auto py-2.5')}
                              {...register(`story.${i}.text`)}
                            />
                          </FieldShell>
                        </fieldset>
                      ))}
                    </div>
                  )}
                  {story.fields.length < 6 && (
                    <Button variant="secondary" icon={<Plus className="size-4" aria-hidden />} onClick={() => story.append({ title: '', text: '' })}>
                      Tambah babak
                    </Button>
                  )}
                </div>
              </div>
            </Disclosure>

            <Disclosure
              summary={acaraSummary}
              meta={sectionHasError(formState.errors, 'acara') ? errorMeta : undefined}
              open={open.acara}
              onOpenChange={toggleSection('acara')}
            >
              <div className="space-y-3 px-4 pb-5 pt-2 lg:px-6">
                <p className="text-meta text-ink-muted">Maksimal 4 acara, misalnya akad dan resepsi.</p>
                {events.fields.length === 0 && <p className="text-meta text-ink-muted">Belum ada acara. Tambahkan minimal satu agar tamu tahu kapan dan di mana.</p>}
                {events.fields.length > 0 && (
                  <div className="divide-y divide-border">
                    {events.fields.map((field, i) => (
                      <fieldset key={field.id} className="space-y-4 py-4 first:pt-1">
                        <RepeatHeader label={`Acara ${i + 1}`} removeLabel={`Hapus acara ${i + 1}`} onRemove={() => events.remove(i)} />
                        <div className="grid gap-4 sm:grid-cols-2">
                          <TextField label="Nama acara" error={formState.errors.events?.[i]?.name?.message} placeholder="Akad Nikah" {...register(`events.${i}.name`)} />
                          <TextField label="Tanggal" type="date" error={formState.errors.events?.[i]?.date?.message} {...register(`events.${i}.date`)} />
                          <div className="grid grid-cols-2 gap-3">
                            <TextField label="Jam mulai" type="time" {...register(`events.${i}.time_start`)} />
                            <TextField label="Jam selesai" type="time" {...register(`events.${i}.time_end`)} />
                          </div>
                          <TextField label="Tempat" optional error={formState.errors.events?.[i]?.venue?.message} placeholder="Gedung Serbaguna" {...register(`events.${i}.venue`)} />
                          <TextField
                            label="Alamat"
                            optional
                            error={formState.errors.events?.[i]?.address?.message}
                            placeholder="Jl. …, Kota …"
                            wrapperClassName="sm:col-span-2"
                            {...register(`events.${i}.address`)}
                          />
                          <TextField
                            label="Link Google Maps"
                            optional
                            error={formState.errors.events?.[i]?.maps_url?.message}
                            placeholder="https://maps.app.goo.gl/…"
                            autoCapitalize="none"
                            wrapperClassName="sm:col-span-2"
                            {...register(`events.${i}.maps_url`)}
                          />
                        </div>
                      </fieldset>
                    ))}
                  </div>
                )}
                {events.fields.length < 4 && (
                  <Button
                    variant="secondary"
                    icon={<Plus className="size-4" aria-hidden />}
                    onClick={() => events.append({ name: '', date: wedding.wedding_date ?? '', time_start: '', time_end: '', venue: '', address: '', maps_url: '' })}
                  >
                    Tambah acara
                  </Button>
                )}
              </div>
            </Disclosure>

            <Disclosure
              summary="Kutipan, kado & konfirmasi hadir"
              meta={sectionHasError(formState.errors, 'lainnya') ? errorMeta : undefined}
              open={open.lainnya}
              onOpenChange={toggleSection('lainnya')}
            >
              <div className="space-y-6 px-4 pb-5 pt-2 lg:px-6">
                <div className="space-y-4">
                  <FieldShell id="quote-text" label="Kutipan atau ayat" optional hint="Tampil setelah sampul dibuka." error={formState.errors.quote_text?.message}>
                    <textarea
                      id="quote-text"
                      rows={3}
                      aria-invalid={formState.errors.quote_text ? true : undefined}
                      className={cn(inputClass, 'h-auto py-2.5')}
                      {...register('quote_text')}
                    />
                  </FieldShell>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label="Sumber kutipan" optional error={formState.errors.quote_source?.message} placeholder="QS. Ar-Rum: 21" {...register('quote_source')} />
                    <TextField
                      label="Nomor WhatsApp untuk konfirmasi hadir"
                      optional
                      inputMode="numeric"
                      error={formState.errors.rsvp_whatsapp?.message}
                      hint="Tanpa spasi, contoh: 6281234567890"
                      placeholder="6281234567890"
                      {...register('rsvp_whatsapp')}
                    />
                  </div>
                  <TextField
                    label="Musik latar (link audio)"
                    optional
                    error={formState.errors.music_url?.message}
                    hint="Link file mp3. Kosongkan jika tanpa musik."
                    placeholder="https://…/lagu.mp3"
                    autoCapitalize="none"
                    {...register('music_url')}
                  />
                </div>

                <div className="space-y-3">
                  <SubHeading title="Kado digital" hint="Opsional. Rekening atau e-wallet, plus alamat kirim kado." />
                  {gifts.fields.length > 0 && (
                    <div className="divide-y divide-border">
                      {gifts.fields.map((field, i) => (
                        <fieldset key={field.id} className="space-y-4 py-4 first:pt-0">
                          <RepeatHeader label={`Rekening ${i + 1}`} removeLabel={`Hapus rekening ${i + 1}`} onRemove={() => gifts.remove(i)} />
                          <div className="grid gap-4 sm:grid-cols-3">
                            <TextField label="Bank atau e-wallet" error={formState.errors.gifts?.[i]?.bank?.message} placeholder="BCA, DANA, …" {...register(`gifts.${i}.bank`)} />
                            <TextField label="Nomor rekening" inputMode="numeric" error={formState.errors.gifts?.[i]?.number?.message} placeholder="1234567890" {...register(`gifts.${i}.number`)} />
                            <TextField label="Atas nama" error={formState.errors.gifts?.[i]?.holder?.message} placeholder="Nama pemilik" {...register(`gifts.${i}.holder`)} />
                          </div>
                        </fieldset>
                      ))}
                    </div>
                  )}
                  {gifts.fields.length < 4 && (
                    <Button variant="secondary" icon={<Plus className="size-4" aria-hidden />} onClick={() => gifts.append({ bank: '', number: '', holder: '' })}>
                      Tambah rekening
                    </Button>
                  )}
                  <TextField
                    label="Alamat kirim kado"
                    optional
                    error={formState.errors.gift_address?.message}
                    placeholder="Jl. …, RT/RW …, Kota …"
                    {...register('gift_address')}
                  />
                </div>
              </div>
            </Disclosure>
          </Card>

          {showBar && (
            <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 -mx-4 border-t border-border bg-surface px-4 py-3 shadow-pop sm:-mx-6 sm:px-6 lg:bottom-0 lg:mx-0 lg:rounded-card lg:border lg:px-4">
              {formError && (
                <p role="alert" className="mb-2 text-meta text-danger">
                  {formError}
                </p>
              )}
              <div className="flex min-h-11 items-center justify-between gap-3">
                {dirty || !invitation ? (
                  <>
                    <p className="min-w-0 truncate text-meta text-ink-muted">{invitation ? 'Ada perubahan belum disimpan' : 'Belum disimpan'}</p>
                    <Button type="submit" loading={formState.isSubmitting} className="shrink-0">
                      {invitation ? 'Simpan perubahan' : 'Simpan dan buat undangan'}
                    </Button>
                  </>
                ) : saved ? (
                  <InlineSuccess message="Undangan tersimpan." onDone={() => setSaved(false)} />
                ) : (
                  <span />
                )}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}

function SubHeading({ title, hint }: { title: string; hint?: string }) {
  return (
    <div>
      <h3 className="text-section font-semibold text-ink">{title}</h3>
      {hint && <p className="mt-0.5 text-meta text-ink-muted">{hint}</p>}
    </div>
  )
}

function RepeatHeader({ label, removeLabel, onRemove }: { label: string; removeLabel: string; onRemove: () => void }) {
  return (
    <div className="-my-1 flex items-center justify-between gap-2">
      <legend className="float-left text-sm font-semibold text-ink">{label}</legend>
      <IconButton label={removeLabel} tone="danger" onClick={onRemove}>
        <Trash2 className="size-4" aria-hidden />
      </IconButton>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Foto undangan
// ---------------------------------------------------------------------------

/** Pratinjau + pilih satu slot foto undangan. */
function PhotoSlot({
  label,
  hint,
  savedPath,
  file,
  onPick,
  onClear,
}: {
  label: string
  hint: string
  savedPath: string
  file: File | null
  onPick: (file: File) => void
  onClear: () => void
}) {
  const inputId = `inv-photo-${label.replace(/\s+/g, '-')}`
  const [error, setError] = useState<string | null>(null)
  const fileUrl = useObjectUrl(file)
  const preview = fileUrl ?? invitationPhotoUrl(savedPath)
  const has = Boolean(file || savedPath)

  return (
    <div className="rounded-xl border border-border p-3">
      <p className="text-sm font-semibold text-ink">{label}</p>
      <p className="text-xs text-ink-muted">{hint}</p>
      <div className="mt-2 flex items-center gap-2">
        <label
          htmlFor={inputId}
          className={cn(
            'flex h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-xl border px-1.5 text-sm font-semibold transition-colors',
            has ? 'border-border bg-surface text-ink hover:border-border-strong' : 'border-dashed border-border-strong text-primary hover:bg-primary-soft/50',
          )}
        >
          {preview ? (
            <img src={preview} alt="" className="size-8 shrink-0 rounded-lg object-cover" />
          ) : (
            <span className="flex size-8 shrink-0 items-center justify-center">
              <ImagePlus className="size-4.5" aria-hidden />
            </span>
          )}
          <span className="truncate">{has ? 'Ganti foto' : 'Pilih foto'}</span>
          <input
            id={inputId}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const picked = e.target.files?.[0]
              e.target.value = ''
              if (!picked) return
              const invalid = validateItemPhoto(picked)
              setError(invalid)
              if (!invalid) onPick(picked)
            }}
          />
        </label>
        {has && (
          <button
            type="button"
            onClick={onClear}
            aria-label={`Hapus ${label.toLowerCase()}`}
            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink-subtle hover:bg-danger-soft hover:text-danger"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1 text-meta text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

/** Galeri: foto tersimpan + foto baru yang menunggu unggah. */
function GalleryField({
  saved,
  pending,
  onAdd,
  onRemoveSaved,
  onRemovePending,
}: {
  saved: string[]
  pending: File[]
  onAdd: (files: File[]) => void
  onRemoveSaved: (index: number) => void
  onRemovePending: (index: number) => void
}) {
  const total = saved.length + pending.length
  return (
    <div className="rounded-xl border border-border p-3">
      <p className="text-sm font-semibold text-ink">
        Galeri <span className="text-xs font-normal text-ink-muted">({total}/12 foto)</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {saved.map((p, i) => (
          <GalleryThumb key={`s-${p}`} src={invitationPhotoUrl(p)} onRemove={() => onRemoveSaved(i)} />
        ))}
        {pending.map((f, i) => (
          <PendingThumb key={`p-${i}-${f.name}`} file={f} onRemove={() => onRemovePending(i)} />
        ))}
        {total < 12 && (
          <label className="flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border-strong text-xs font-semibold text-primary hover:bg-primary-soft/50">
            <ImagePlus className="size-5" aria-hidden />
            Tambah
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []).filter((f) => !validateItemPhoto(f))
                e.target.value = ''
                if (files.length) onAdd(files)
              }}
            />
          </label>
        )}
      </div>
    </div>
  )
}

function GalleryThumb({ src, onRemove }: { src: string | null; onRemove: () => void }) {
  return (
    <div className="relative size-20 overflow-hidden rounded-xl bg-surface-muted">
      {src && <img src={src} alt="" className="size-full object-cover" />}
      <RemoveThumbButton onRemove={onRemove} />
    </div>
  )
}

function PendingThumb({ file, onRemove }: { file: File; onRemove: () => void }) {
  const url = useObjectUrl(file)
  return (
    <div className="relative size-20 overflow-hidden rounded-xl bg-surface-muted">
      {url && <img src={url} alt="" className="size-full object-cover" />}
      <span className="absolute inset-x-0 bottom-0 bg-ink/60 py-0.5 text-center text-xs font-semibold text-white">baru</span>
      <RemoveThumbButton onRemove={onRemove} />
    </div>
  )
}

/** Tombol hapus di pojok thumbnail: ikon 24px dengan area sentuh 44px. */
function RemoveThumbButton({ onRemove }: { onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label="Hapus foto"
      className="group absolute -right-1.5 -top-1.5 flex size-11 cursor-pointer items-center justify-center"
    >
      <span className="flex size-6 items-center justify-center rounded-full bg-ink/60 text-white group-hover:bg-danger">
        <X className="size-3.5" aria-hidden />
      </span>
    </button>
  )
}

function useObjectUrl(file: File | null): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!file) {
      setUrl(null)
      return
    }
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  return url
}

// ---------------------------------------------------------------------------
// Kirim ke tamu
// ---------------------------------------------------------------------------

type SendFilter = 'belum' | 'semua'

function KirimPanel({ invitation }: { invitation: Invitation }) {
  const wedding = useWedding()
  const { state, updateGuestInvitation } = useGuestsData(wedding.id)
  const [filter, setFilter] = useState<SendFilter | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [search, setSearch] = useState('')
  // Tamu yang baru dikirimi di sesi ini tetap tampil di "Belum dikirim" agar baris tidak melompat.
  const [sentNow, setSentNow] = useState<Set<string>>(() => new Set())

  const all = useMemo(() => (state.status === 'ready' ? state.data : []), [state])
  const unsent = all.filter((g) => g.invitation_status !== 'terkirim').length
  const active: SendFilter = filter ?? (unsent > 0 ? 'belum' : 'semua')

  const list = useMemo(() => {
    const q = search.trim().toLowerCase()
    return all.filter((g) => {
      if (active === 'belum' && g.invitation_status === 'terkirim' && !sentNow.has(g.id)) return false
      return !q || g.name.toLowerCase().includes(q)
    })
  }, [all, active, search, sentNow])

  function markSent(g: Guest) {
    if (g.invitation_status === 'terkirim') return
    setSentNow((s) => new Set(s).add(g.id))
    void updateGuestInvitation(g.id, 'terkirim')
  }

  if (state.status === 'loading') {
    return (
      <div className="space-y-3">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-11 w-64 rounded-full" />
        <Skeleton className="h-56 rounded-card" />
      </div>
    )
  }
  if (state.status === 'error') {
    return <ErrorState message="Gagal memuat daftar tamu." onRetry={() => window.location.reload()} />
  }

  return (
    <div className="space-y-3">
      {!invitation.is_published && (
        <p className="rounded-xl bg-warning-soft px-3 py-2.5 text-meta text-ink">
          Tamu belum bisa membuka undangan. Nyalakan <strong className="font-semibold">Bisa dibuka tamu</strong> di atas.
        </p>
      )}

      {all.length === 0 ? (
        <EmptyState
          title="Belum ada daftar tamu"
          description="Tambahkan tamu di halaman Tamu, lalu kembali ke sini untuk mengirim undangan."
          action={
            <ButtonLink to="/app/guests#tambah" icon={<Plus className="size-4" aria-hidden />}>
              Tambah tamu
            </ButtonLink>
          }
        />
      ) : (
        <>
          <p className="text-meta text-ink-muted">
            <span className="font-semibold text-ink tabular">{unsent}</span> dari <span className="tabular">{all.length}</span> tamu belum dikirimi
          </p>
          <ScrollChips<SendFilter>
            label="Saring tamu"
            options={[
              { value: 'belum', label: 'Belum dikirim', count: unsent },
              { value: 'semua', label: 'Semua', count: all.length },
            ]}
            value={active}
            onChange={setFilter}
            trailing={
              <IconButton
                label="Cari tamu"
                aria-expanded={searchOpen}
                className={cn(searchOpen && 'bg-surface-muted text-ink')}
                onClick={() => {
                  if (searchOpen) setSearch('')
                  setSearchOpen((o) => !o)
                }}
              >
                <Search className="size-4.5" aria-hidden />
              </IconButton>
            }
          />
          {searchOpen && <SearchInput value={search} onChange={setSearch} placeholder="Cari nama tamu" label="Cari tamu" autoFocus />}

          {list.length === 0 ? (
            <p className="py-6 text-center text-meta text-ink-muted">
              {search.trim() ? 'Tidak ada tamu yang cocok.' : 'Semua tamu sudah dikirimi undangan.'}
            </p>
          ) : (
            <ListCard role="list" aria-label="Daftar tamu">
              {list.map((g) => (
                <GuestShareRow key={g.id} guest={g} invitation={invitation} onShared={() => markSent(g)} />
              ))}
            </ListCard>
          )}
        </>
      )}

      <WishesModeration invitation={invitation} />
    </div>
  )
}

function GuestShareRow({ guest, invitation, onShared }: { guest: Guest; invitation: Invitation; onShared: () => void }) {
  const text = shareText(invitation, guest.name)
  const sent = guest.invitation_status === 'terkirim'
  const isCpw = guest.side === 'cpw'

  return (
    <div role="listitem" className="flex min-h-14 items-center gap-3 py-1.5 pl-4 pr-2">
      <span
        aria-hidden
        className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold', isCpw ? 'bg-cpw-soft text-cpw' : 'bg-cpp-soft text-cpp')}
      >
        {isCpw ? 'W' : 'P'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-medium text-ink">
          <span className="sr-only">{isCpw ? 'Pihak wanita: ' : 'Pihak pria: '}</span>
          {guest.name}
        </p>
        {sent && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted">
            <Check className="size-3.5 text-success" aria-hidden />
            Terkirim
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <a
          href={waShareLink(text)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onShared}
          aria-label={`Kirim undangan ke ${guest.name} lewat WhatsApp`}
          title="Kirim lewat WhatsApp"
          className="inline-flex size-11 items-center justify-center rounded-xl bg-success-soft text-success transition-colors hover:bg-success hover:text-white"
        >
          <MessageCircle className="size-5" aria-hidden />
        </a>
        <CopyButton text={text} label={`Salin teks undangan untuk ${guest.name}`} onCopied={onShared} />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Moderasi ucapan tamu
// ---------------------------------------------------------------------------

const WISH_ATTENDANCE_LABEL = { hadir: 'Hadir', tidak_hadir: 'Tidak hadir', ragu: 'Masih ragu' } as const

function WishesModeration({ invitation }: { invitation: Invitation }) {
  const { state, remove } = useInvitationWishes(invitation.id)
  if (state.status !== 'ready' || state.data.length === 0) return null
  return (
    <Card className="overflow-hidden">
      <Disclosure summary="Ucapan dari tamu" meta={state.data.length} storageKey="serasi:undangan-ucapan">
        <p className="px-4 pb-2 text-meta text-ink-muted">Hapus ucapan yang tidak pantas.</p>
        <ul className="divide-y divide-border border-t border-border">
          {state.data.map((w) => (
            <li key={w.id} className="flex items-start gap-3 py-3 pl-4 pr-2">
              <div className="min-w-0 flex-1">
                <p className="text-body font-medium text-ink">{w.name}</p>
                <p className="text-xs text-ink-muted">{WISH_ATTENDANCE_LABEL[w.attendance] ?? 'Hadir'}</p>
                <p className="mt-1 text-meta text-ink-muted">{w.message}</p>
              </div>
              <IconButton label={`Hapus ucapan dari ${w.name}`} tone="danger" onClick={() => void remove(w.id)}>
                <Trash2 className="size-4" aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
      </Disclosure>
    </Card>
  )
}

function CopyButton({ text, label, onCopied }: { text: string; label: string; onCopied?: () => void }) {
  const [copied, setCopied] = useState(false)
  const icon: ReactNode = copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />
  return (
    <IconButton
      label={copied ? 'Tersalin' : label}
      onClick={() => {
        void navigator.clipboard
          .writeText(text)
          .then(() => {
            setCopied(true)
            onCopied?.()
            window.setTimeout(() => setCopied(false), 2000)
          })
          .catch(() => {
            /* clipboard tidak tersedia */
          })
      }}
    >
      {icon}
    </IconButton>
  )
}
