/**
 * Menu "Undangan digital": kelola isi undangan publik (/u/:slug) dan
 * bagikan teks undangan via WhatsApp per tamu, lengkap dengan ?to=Nama.
 * Dua tab (hash #kirim / #isi): kirim ke tamu dan isi undangan.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useFieldArray, useForm, type FieldErrors, type Path } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  BookHeart,
  CalendarHeart,
  Check,
  Copy,
  Gift,
  ImagePlus,
  Images,
  Link2,
  MessageCircle,
  MessageSquareHeart,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react'
import { useWedding } from '@/auth/WorkspaceProvider'
import { useInvitationData, useInvitationWishes, SlugTakenError } from '@/hooks/useInvitation'
import { useGuestsData } from '@/hooks/usePlanningData'
import { useIsDesktop } from '@/hooks/useIsDesktop'
import { Button, ButtonLink, buttonClass } from '@/components/ui/Button'
import { TextField, FieldShell, inputClass } from '@/components/ui/Field'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { ChipGroup, Disclosure, IconButton, InlineSuccess, LIST_LIMIT, SearchInput, Segmented, ShowAllButton } from '@/components/ui/PageKit'
import { PageHero, type Tone } from '@/components/ui/Dream'
import { Sheet } from '@/components/ui/Sheet'
import { Sera } from '@/components/brand/Sera'
import { EASE_OUT, m } from '@/components/motion'
import {
  defaultInvitationInput,
  invitationPreviewUrl,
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
import { SAMPLE_GALLERY, SAMPLE_PHOTOS } from '@/lib/invitationSamples'
import { THEME_PRESETS, sameTheme } from '@/lib/invitationTheme'
import { invitationPhotoUrl, removeInvitationPhoto, uploadInvitationPhoto } from '@/lib/invitationPhoto'
import { validateItemPhoto } from '@/lib/itemPhoto'
import type { Guest, Invitation, InvitationPhotos } from '@/lib/database.types'
import { GuestAvatar } from './guests/GuestBits'
import { InvitationPreview, type PendingPhotoUrls } from './undangan/InvitationPreview'
import { ThemePicker } from './undangan/ThemePicker'
import { STORY_TEMPLATE, eventTemplate } from './undangan/template'

/** Tempat foto di undangan dan jenis foto yang cocok; contohnya di SAMPLE_PHOTOS. */
const PHOTO_SLOTS: { key: keyof InvitationPhotos; label: string; tip: string }[] = [
  { key: 'cover', label: 'Foto sampul', tip: 'Berdua, tegak, wajah di tengah' },
  { key: 'groom', label: 'Foto mempelai pria', tip: 'Sendiri, tegak, setengah badan' },
  { key: 'bride', label: 'Foto mempelai wanita', tip: 'Sendiri, tegak, setengah badan' },
  { key: 'couple', label: 'Foto berdua', tip: 'Tegak, foto terbaik kalian' },
  { key: 'closing', label: 'Foto penutup', tip: 'Berdua, suasana tenang' },
]

type Tab = 'kirim' | 'isi'
const TAB_IDS = { idPrefix: 'undangan-tab', panelId: 'undangan-panel' }

type SectionKey = 'mempelai' | 'warna' | 'foto' | 'cerita' | 'acara' | 'lainnya'
const SECTION_ORDER: SectionKey[] = ['mempelai', 'warna', 'foto', 'cerita', 'acara', 'lainnya']
/** Field form per bagian; dipakai untuk membuka bagian pertama yang punya error. */
const SECTION_FIELDS: Record<SectionKey, (keyof InvitationFormInput)[]> = {
  mempelai: ['slug', 'groom_name', 'groom_full', 'groom_parents', 'groom_instagram', 'bride_name', 'bride_full', 'bride_parents', 'bride_instagram'],
  warna: ['theme'],
  foto: ['photos', 'gallery'],
  cerita: ['story'],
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
      <div className="space-y-5 lg:space-y-7">
        <Skeleton className="h-72 rounded-card lg:h-80" />
        <Skeleton className="h-12 max-w-md rounded-full" />
        <div className="grid grid-cols-1 gap-x-10 gap-y-2 lg:grid-cols-2 2xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-14 rounded-lg" />
          ))}
        </div>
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
  const guestsData = useGuestsData(wedding.id)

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
  const [open, setOpen] = useState<Record<SectionKey, boolean>>({ mempelai: !invitation, warna: false, foto: false, cerita: false, acara: false, lainnya: false })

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
  const themeValue = watch('theme')
  const eventValues = watch('events')
  const slugValue = watch('slug')
  const quoteValue = watch('quote_text')
  const pendingUrls = usePendingUrls(pendingPhotos, pendingGallery)
  const isDesktop = useIsDesktop()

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
      const themeSkipped = !sameTheme(result.theme, values.theme)
      if (themeSkipped) setValue('theme', values.theme, { shouldDirty: true })
      setPendingPhotos({})
      setPendingGallery([])
      setToDelete([])
      for (const p of cleanup) void removeInvitationPhoto(p)
      if (themeSkipped) setFormError('Isi undangan tersimpan, tapi warnanya belum. Database perlu diperbarui dulu (migration 000016).')
      else setSaved(true)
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
  const photoCount = PHOTO_SLOTS.filter(({ key }) => Boolean(pendingPhotos[key] || photosValue?.[key])).length
  const galleryCount = (galleryValue?.length ?? 0) + pendingGallery.length
  const errorMeta = <span className="text-danger">Perlu dicek</span>
  const themeName = THEME_PRESETS.find((p) => sameTheme(p.theme, themeValue))?.label ?? 'Pilihan sendiri'

  /** Ringkasan kelengkapan per bagian (kolom pratinjau desktop); klik membuka bagiannya. */
  const progress: { key: SectionKey; label: string; done: boolean; optional?: boolean }[] = [
    { key: 'mempelai', label: 'Mempelai', done: Boolean(groomName?.trim() && brideName?.trim()) },
    { key: 'foto', label: 'Foto & galeri', done: photoCount > 0 || galleryCount > 0, optional: true },
    { key: 'cerita', label: 'Love story', done: story.fields.length > 0, optional: true },
    { key: 'acara', label: 'Acara', done: eventNames.length > 0 },
    { key: 'lainnya', label: 'Kutipan & kado', done: Boolean(quoteValue?.trim()) || gifts.fields.length > 0, optional: true },
  ]
  const jumpTo = (key: SectionKey) => {
    setOpen((o) => ({ ...o, [key]: true }))
    requestAnimationFrame(() => document.getElementById(`undangan-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  return (
    <div className="space-y-6 lg:space-y-10">
      <PageHero
        tone="blush"
        eyebrow="Untuk tamu"
        title="Undangan"
        accent="digital"
        slot="undangan-cover-bg"
        mood="love"
        actions={
          !invitation && tab !== 'isi' ? (
            <Button onClick={() => setTab('isi')} icon={<Sparkles className="size-4" aria-hidden />}>
              Isi undangan
            </Button>
          ) : undefined
        }
      >
        {invitation ? (
          <div className="lg:max-w-xl">
            <div className="flex min-h-14 items-center gap-2 border-y border-border/80 py-1.5">
              <Link2 className="size-4 shrink-0 text-gold-text" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="eyebrow">Link undangan</p>
                <p className="truncate text-sm font-semibold text-ink">{liveUrl!.replace(/^https?:\/\//, '')}</p>
              </div>
              <CopyButton text={liveUrl!} label="Salin link undangan" />
              <a
                href={invitationPreviewUrl(invitation.slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
              >
                Pratinjau
              </a>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={invitation.is_published}
              aria-busy={publishing || undefined}
              disabled={publishing}
              onClick={() => void togglePublish()}
              className="flex min-h-14 w-full cursor-pointer items-center gap-3 border-b border-border/80 py-2.5 text-left transition-colors hover:bg-active/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:cursor-wait"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink">Bisa dibuka tamu</span>
                {!invitation.is_published && <span className="mt-0.5 block text-meta font-semibold text-warning">Nyalakan dulu sebelum mengirim ke tamu</span>}
              </span>
              <span
                aria-hidden
                className={cn(
                  'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors',
                  invitation.is_published ? 'btn-dream' : 'bg-border-strong',
                )}
              >
                <span
                  className={cn(
                    'size-6 rounded-full bg-surface shadow-sm transition-transform duration-300 ease-out-soft',
                    invitation.is_published ? 'translate-x-[1.375rem]' : 'translate-x-0.5',
                  )}
                />
              </span>
            </button>

          </div>
        ) : (
          <div className="border-l-2 border-gold/50 pl-4 lg:max-w-xl lg:border-l-0 lg:pl-0">
            <p className="text-body font-semibold text-ink">Undangan belum dibuat</p>
            <p className="mt-0.5 text-meta text-ink-muted">Isi data mempelai dan acara, lalu simpan untuk mendapatkan link.</p>
          </div>
        )}
      </PageHero>

      <div className="max-w-md">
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
      </div>

      <div id={TAB_IDS.panelId} role="tabpanel" aria-labelledby={`${TAB_IDS.idPrefix}-${tab}`} className="space-y-5">
        {tab === 'kirim' &&
          (invitation ? (
            <KirimPanel
              invitation={invitation}
              guests={guestsData}
            />
          ) : (
            <EmptyState
              title="Belum ada undangan"
              description="Isi data mempelai dan acara, lalu simpan. Setelah itu undangan bisa dikirim ke tamu."
              action={<Button onClick={() => setTab('isi')}>Isi undangan</Button>}
            />
          ))}

        {/* Form tetap terpasang di kedua tab agar isian yang belum disimpan tidak hilang. */}
        <form onSubmit={(e) => void onSubmit(e)} noValidate hidden={tab !== 'isi'} className="space-y-6">
          <div className="grid grid-cols-1 gap-0 lg:grid-cols-12 lg:gap-x-12 xl:gap-x-16">
            <div className="min-w-0 self-start border-b border-border lg:col-span-7">
              <EditorCard
                id={`undangan-mempelai`}
                index={0}
                tone="blush"
                icon={<UsersRound aria-hidden />}
                title="Mempelai"
                sub={`${groomName?.trim() || 'Pria'} & ${brideName?.trim() || 'Wanita'}`}
                meta={sectionHasError(formState.errors, 'mempelai') ? errorMeta : undefined}
                open={open.mempelai}
                onOpenChange={toggleSection('mempelai')}
              >
                <div className="space-y-6">
                  <TextField
                    label="Link undangan"
                    hint={`${window.location.origin.replace(/^https?:\/\//, '')}/u/${slugValue || 'nama-kalian'}`}
                    error={formState.errors.slug?.message}
                    placeholder="wahid-mifta"
                    autoCapitalize="none"
                    {...register('slug', { onBlur: () => setValue('slug', slugify(getValues('slug'))) })}
                  />
                  <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-6">
                    <div className="border-l-2 border-cpp/40 pl-4">
                      <fieldset className="space-y-4">
                        <legend className="eyebrow mb-3 flex items-center gap-2 !text-ink">
                          <span className="size-1.5 rounded-full bg-cpp" aria-hidden />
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
                    </div>
                    <div className="border-l-2 border-cpw/40 pl-4">
                      <fieldset className="space-y-4">
                        <legend className="eyebrow mb-3 flex items-center gap-2 !text-ink">
                          <span className="size-1.5 rounded-full bg-cpw" aria-hidden />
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
                  </div>
                </div>
              </EditorCard>

              <EditorCard
                id={`undangan-warna`}
                index={1}
                tone="blush"
                icon={<Palette aria-hidden />}
                title="Warna"
                sub={themeName}
                open={open.warna}
                onOpenChange={toggleSection('warna')}
              >
                {/* HP: pratinjau menempel di atas pilihan warna. Desktop: pratinjaunya di kolom kanan. */}
                {!isDesktop && open.warna && tab === 'isi' && (
                  <div className="sticky top-14 z-10 -mx-4 mb-4 bg-canvas px-4 pb-3 pt-2">
                    <InvitationPreview control={control} pending={pendingUrls} compact />
                  </div>
                )}
                <ThemePicker value={themeValue} onChange={(theme) => setValue('theme', theme, { shouldDirty: true })} />
              </EditorCard>

              <EditorCard
                id={`undangan-foto`}
                index={2}
                tone="peach"
                icon={<Images aria-hidden />}
                title="Foto & galeri"
                sub={`${photoCount} dari ${PHOTO_SLOTS.length} foto · galeri ${galleryCount}`}
                meta={sectionHasError(formState.errors, 'foto') ? errorMeta : undefined}
                open={open.foto}
                onOpenChange={toggleSection('foto')}
              >
                <div className="space-y-3">
                  <p className="text-meta text-ink-muted">Foto contoh tidak tampil ke tamu. Ganti dengan foto kalian.</p>
                  <div className="divide-y divide-border/70 border-y border-border/70">
                    {PHOTO_SLOTS.map(({ key, label, tip }) => (
                      <PhotoSlot
                        key={key}
                        label={label}
                        tip={tip}
                        sample={SAMPLE_PHOTOS[key]}
                        savedPath={photosValue?.[key] ?? ''}
                        pendingUrl={pendingUrls.photos[key] ?? null}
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
                    pending={pendingUrls.gallery}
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
              </EditorCard>

              <EditorCard
                id={`undangan-cerita`}
                index={3}
                tone="lilac"
                icon={<BookHeart aria-hidden />}
                title="Love story"
                sub={story.fields.length ? `${story.fields.length} babak cerita` : 'Opsional, tampil berurutan'}
                meta={sectionHasError(formState.errors, 'cerita') ? errorMeta : undefined}
                open={open.cerita}
                onOpenChange={toggleSection('cerita')}
              >
                <div className="space-y-3">
                  {story.fields.length > 0 && (
                    <div className="space-y-4">
                      {story.fields.map((field, i) => (
                        <fieldset key={field.id} className="space-y-4 border-t border-border/70 pt-4 first:border-t-0 first:pt-0">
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
                  {story.fields.length === 0 && (
                    <TemplateHint
                      tone="lilac"
                      title="Contoh tiga babak"
                      items={STORY_TEMPLATE.map((s) => s.title)}
                      actionLabel="Pakai contoh cerita"
                      onApply={() => story.append(STORY_TEMPLATE)}
                    />
                  )}
                  {story.fields.length < 6 && (
                    <Button variant="secondary" icon={<Plus className="size-4" aria-hidden />} onClick={() => story.append({ title: '', text: '' })}>
                      Tambah babak
                    </Button>
                  )}
                </div>
              </EditorCard>

              <EditorCard
                id={`undangan-acara`}
                index={4}
                tone="mint"
                icon={<CalendarHeart aria-hidden />}
                title="Acara"
                sub={`${eventValues?.length ?? 0} acara${eventNames.length ? ` · ${eventNames.join(', ')}` : ''}`}
                meta={sectionHasError(formState.errors, 'acara') ? errorMeta : undefined}
                open={open.acara}
                onOpenChange={toggleSection('acara')}
              >
                <div className="space-y-3">
                  <p className="text-meta text-ink-muted">Maksimal 4 acara, misalnya akad dan resepsi.</p>
                  {events.fields.length === 0 && (
                    <TemplateHint
                      tone="mint"
                      title="Susunan yang paling umum"
                      items={['Akad Nikah · 08.00', 'Resepsi · 11.00']}
                      actionLabel="Pakai akad & resepsi"
                      onApply={() => events.append(eventTemplate(wedding.wedding_date ?? ''))}
                    />
                  )}
                  {events.fields.length > 0 && (
                    <div className="space-y-4">
                      {events.fields.map((field, i) => (
                        <fieldset key={field.id} className="space-y-4 border-t border-border/70 pt-4 first:border-t-0 first:pt-0">
                          <RepeatHeader label={`Acara ${i + 1}`} removeLabel={`Hapus acara ${i + 1}`} onRemove={() => events.remove(i)} />
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              </EditorCard>

              <EditorCard
                id={`undangan-lainnya`}
                index={5}
                tone="butter"
                icon={<Gift aria-hidden />}
                title="Kutipan & kado"
                sub={gifts.fields.length ? `${gifts.fields.length} rekening kado · konfirmasi hadir` : 'Ayat, WA konfirmasi hadir, musik, kado'}
                meta={sectionHasError(formState.errors, 'lainnya') ? errorMeta : undefined}
                open={open.lainnya}
                onOpenChange={toggleSection('lainnya')}
              >
                <div className="space-y-6">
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
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                      <div className="space-y-4">
                        {gifts.fields.map((field, i) => (
                          <fieldset key={field.id} className="space-y-4 border-t border-border/70 pt-4 first:border-t-0 first:pt-0">
                            <RepeatHeader label={`Rekening ${i + 1}`} removeLabel={`Hapus rekening ${i + 1}`} onRemove={() => gifts.remove(i)} />
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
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
              </EditorCard>
            </div>

            {/* Pratinjau langsung (desktop): menempel di samping form, ikut berubah saat diisi. */}
            <aside aria-label="Pratinjau undangan" className="hidden lg:col-span-5 lg:block">
              <div className="sticky top-8 grid grid-cols-1 items-start gap-8 border-t border-border pt-6 xl:grid-cols-[auto_minmax(0,1fr)]">
                {isDesktop && tab === 'isi' && <InvitationPreview control={control} pending={pendingUrls} className="mx-auto w-64 xl:mx-0" />}
                <div className="min-w-0">
                  <p className="text-base font-semibold leading-tight text-ink lg:text-lg">Pratinjau langsung</p>
                  <ol className="mt-4 divide-y divide-border/70 border-y border-border/70">
                    {progress.map((row) => (
                      <li key={row.key}>
                        <button
                          type="button"
                          onClick={() => jumpTo(row.key)}
                          className="group flex min-h-11 w-full cursor-pointer items-center gap-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                        >
                          <span className="min-w-0 flex-1 truncate text-sm text-ink group-hover:text-primary">{row.label}</span>
                          {row.done ? (
                            <span className="shrink-0 text-success">
                              <Check className="size-4" aria-hidden />
                              <span className="sr-only">Sudah diisi</span>
                            </span>
                          ) : (
                            !row.optional && <span className="shrink-0 text-xs text-ink-subtle">Belum</span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </aside>
          </div>

          {showBar && (
            <m.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="glass sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 rounded-2xl px-4 py-3 shadow-lift lg:bottom-6"
            >
              {formError && (
                <p role="alert" className="mb-2 text-meta text-danger">
                  {formError}
                </p>
              )}
              <div className="flex min-h-11 items-center justify-between gap-3">
                {dirty || !invitation ? (
                  <>
                    <p className="hidden min-w-0 truncate text-meta text-ink-muted sm:block">{invitation ? 'Ada perubahan belum disimpan' : 'Belum disimpan'}</p>
                    <Button type="submit" loading={formState.isSubmitting} className="ml-auto shrink-0">
                      {invitation ? 'Simpan perubahan' : 'Simpan dan buat undangan'}
                    </Button>
                  </>
                ) : saved ? (
                  <InlineSuccess message="Undangan tersimpan." onDone={() => setSaved(false)} />
                ) : (
                  <span />
                )}
              </div>
            </m.div>
          )}
        </form>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Kartu editor
// ---------------------------------------------------------------------------

function EditorCard({
  id,
  index,
  tone,
  icon,
  title,
  sub,
  meta,
  open,
  onOpenChange,
  children,
}: {
  id?: string
  index: number
  tone: Tone
  icon: ReactNode
  title: string
  sub: ReactNode
  meta?: ReactNode
  open: boolean
  onOpenChange: (next: boolean) => void
  children: ReactNode
}) {
  return (
    <m.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE_OUT, delay: index * 0.05 }}
      id={id}
      className={cn(`tone-${tone}`, 'scroll-mt-24 border-t border-border')}
    >
      <Disclosure
        summary={
          <span className="flex min-w-0 items-center gap-4">
            <span className="hidden size-9 shrink-0 items-center justify-center rounded-full border border-border/80 text-[color:var(--tone-ink)] sm:flex [&>svg]:size-4 [&>svg]:stroke-[1.75]">{icon}</span>
            <span className="min-w-0">
              <span className="line-clamp-2 block text-base font-semibold lg:text-lg leading-tight text-ink">{title}</span>
              <span className="mt-0.5 block truncate text-xs font-normal text-ink-muted">{sub}</span>
            </span>
          </span>
        }
        meta={meta}
        open={open}
        onOpenChange={onOpenChange}
        buttonClassName="min-h-[4.75rem] px-0 py-3 hover:bg-transparent [&:hover_.font-semibold]:text-primary"
      >
        <div className="pb-8 pl-0 pt-2 sm:pl-11">{children}</div>
      </Disclosure>
    </m.section>
  )
}

/** Isi contoh untuk bagian yang masih kosong: pratinjau singkat + satu tombol pakai. */
function TemplateHint({ tone, title, items, actionLabel, onApply }: { tone: Tone; title: string; items: string[]; actionLabel: string; onApply: () => void }) {
  return (
    <div className={cn(`tone-${tone}`, 'flex flex-wrap items-center gap-3 border-l-2 border-gold/50 py-1 pl-4')}>
      <div className="min-w-0 flex-1">
        <p className="eyebrow !text-gold-text">{title}</p>
        <p className="mt-0.5 truncate text-body font-semibold text-ink">{items.join(' · ')}</p>
      </div>
      <Button size="md" onClick={onApply} icon={<Sparkles className="size-4" aria-hidden />} className="w-full sm:w-auto">
        {actionLabel}
      </Button>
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

/** Satu tempat foto: foto sekarang (atau foto contohnya) dan tombol ganti. */
function PhotoSlot({
  label,
  tip,
  sample,
  savedPath,
  pendingUrl,
  onPick,
  onClear,
}: {
  label: string
  tip: string
  sample: string
  savedPath: string
  pendingUrl: string | null
  onPick: (file: File) => void
  onClear: () => void
}) {
  const [error, setError] = useState<string | null>(null)
  const own = pendingUrl ?? invitationPhotoUrl(savedPath)

  return (
    <div className="py-3">
      <div className="flex items-center gap-2">
        <label className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary">
          <span className="relative block h-24 w-18 shrink-0 overflow-hidden rounded-xl bg-surface-muted">
            <img src={own ?? sample} alt="" loading="lazy" className="size-full object-cover" />
            {!own && <SampleBadge />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-ink">{label}</span>
            <span className="block text-xs text-ink-muted">{tip}</span>
            <span className="mt-1.5 inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border-strong px-3 text-xs font-semibold text-primary transition-colors group-hover:border-primary/50 group-hover:bg-primary-soft">
              <ImagePlus className="size-3.5" aria-hidden />
              Ganti foto
            </span>
          </span>
          <input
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
        {own && (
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

function SampleBadge() {
  return <span className="absolute inset-x-0 bottom-0 bg-scrim/65 py-0.5 text-center text-xs font-semibold text-white">Contoh</span>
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
  /** Foto baru yang menunggu unggah (blob URL). */
  pending: string[]
  onAdd: (files: File[]) => void
  onRemoveSaved: (index: number) => void
  onRemovePending: (index: number) => void
}) {
  const total = saved.length + pending.length
  return (
    <div className="pt-2">
      <p className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-ink">Galeri</span>
        <span className="text-xs text-ink-muted tabular">{total}/12 foto</span>
      </p>
      <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2">
        {saved.map((p, i) => (
          <GalleryThumb key={`s-${i}-${p}`} src={invitationPhotoUrl(p)} onRemove={() => onRemoveSaved(i)} />
        ))}
        {pending.map((url, i) => (
          <GalleryThumb key={url} src={url} isNew onRemove={() => onRemovePending(i)} />
        ))}
        {total < 12 && (
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border-strong text-xs font-semibold text-primary transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary hover:border-primary/50">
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
        {total === 0 &&
          SAMPLE_GALLERY.map((src) => (
            <div key={src} className="relative aspect-square overflow-hidden rounded-xl bg-surface-muted">
              <img src={src} alt="" loading="lazy" className="size-full object-cover" />
              <SampleBadge />
            </div>
          ))}
      </div>
    </div>
  )
}

function GalleryThumb({ src, isNew, onRemove }: { src: string | null; isNew?: boolean; onRemove: () => void }) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl bg-surface-muted">
      {src && <img src={src} alt="" className="size-full object-cover" />}
      {isNew && <span className="absolute inset-x-0 bottom-0 bg-scrim/60 py-0.5 text-center text-xs font-semibold text-white">baru</span>}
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
      <span className="flex size-6 items-center justify-center rounded-full bg-scrim/60 text-white group-hover:bg-danger">
        <X className="size-3.5" aria-hidden />
      </span>
    </button>
  )
}

/** Blob URL untuk foto yang belum diunggah; dilepas setelah fotonya diganti, dihapus, atau tersimpan. */
function usePendingUrls(photos: Partial<Record<keyof InvitationPhotos, File>>, gallery: File[]): PendingPhotoUrls {
  const made = useRef(new Map<File, string>())
  const urls = useMemo(() => {
    const url = (file: File) => {
      let u = made.current.get(file)
      if (!u) {
        u = URL.createObjectURL(file)
        made.current.set(file, u)
      }
      return u
    }
    return {
      photos: Object.fromEntries(Object.entries(photos).map(([key, file]) => [key, url(file)])) as PendingPhotoUrls['photos'],
      gallery: gallery.map(url),
    }
  }, [photos, gallery])
  useEffect(() => {
    const used = new Set<File>([...Object.values(photos), ...gallery])
    for (const [file, u] of made.current) {
      if (used.has(file)) continue
      URL.revokeObjectURL(u)
      made.current.delete(file)
    }
  }, [photos, gallery])
  useEffect(() => {
    const map = made.current
    return () => {
      for (const u of map.values()) URL.revokeObjectURL(u)
      map.clear()
    }
  }, [])
  return urls
}

// ---------------------------------------------------------------------------
// Kirim ke tamu
// ---------------------------------------------------------------------------

type SendFilter = 'belum' | 'semua'
type GuestsData = ReturnType<typeof useGuestsData>

function KirimPanel({ invitation, guests }: { invitation: Invitation; guests: GuestsData }) {
  const { state, updateGuestInvitation } = guests
  const [filter, setFilter] = useState<SendFilter | null>(null)
  const [search, setSearch] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  // Tamu yang baru dikirimi di sesi ini tetap tampil di "Belum dikirim" agar baris tidak melompat.
  const [sentNow, setSentNow] = useState<Set<string>>(() => new Set())

  const all = useMemo(() => (state.status === 'ready' ? state.data : []), [state])
  const unsent = all.filter((g) => g.invitation_status !== 'terkirim').length
  const sent = all.length - unsent
  const active: SendFilter = filter ?? (unsent > 0 ? 'belum' : 'semua')
  const openGuest = all.find((g) => g.id === openId)
  const pct = all.length ? Math.round((sent / all.length) * 100) : 0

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
        <Skeleton className="h-28 rounded-card" />
        <div className="grid grid-cols-1 gap-x-10 gap-y-2 lg:grid-cols-2 2xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-14 rounded-lg" />
          ))}
        </div>
      </div>
    )
  }
  if (state.status === 'error') {
    return <ErrorState message="Gagal memuat daftar tamu." onRetry={() => window.location.reload()} />
  }

  return (
    <div className="space-y-4">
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
          <section aria-label="Progres kirim undangan">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-body font-semibold text-ink">Undangan terkirim</p>
              <p className="font-num text-lg font-semibold text-ink tabular">
                {sent}
                <span className="text-sm text-ink-muted"> dari {all.length}</span>
              </p>
            </div>
            <div
              role="progressbar"
              aria-label="Undangan terkirim"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              className="mt-2 h-2 overflow-hidden rounded-full bg-border"
            >
              <m.div className="h-full rounded-full bg-success" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.7, ease: EASE_OUT }} />
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
              <ChipGroup<SendFilter>
                label="Saring tamu"
                options={[
                  { value: 'belum', label: 'Belum dikirim' },
                  { value: 'semua', label: 'Semua' },
                ]}
                value={active}
                onChange={setFilter}
                className="shrink-0 gap-1.5"
              />
              <SearchInput value={search} onChange={setSearch} placeholder="Cari nama tamu" label="Cari tamu" className="sm:ml-auto sm:w-80" />
            </div>
          </section>

          {list.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              {!search.trim() && <Sera mood="love" size={56} sparkles={false} />}
              <p className="text-meta text-ink-muted">{search.trim() ? 'Tidak ada tamu yang cocok.' : 'Semua tamu sudah dikirimi undangan.'}</p>
            </div>
          ) : (
            <div>
              <div role="list" aria-label="Daftar tamu" className="grid grid-cols-1 border-t border-border/70 lg:grid-cols-2 lg:gap-x-10 2xl:grid-cols-3">
                {(showAll ? list : list.slice(0, LIST_LIMIT)).map((g, i) => (
                  <GuestShareCard key={g.id} guest={g} index={i} invitation={invitation} onOpen={() => setOpenId(g.id)} onShared={() => markSent(g)} />
                ))}
              </div>
              <ShowAllButton total={list.length} open={showAll} onOpenChange={setShowAll} noun="tamu" />
            </div>
          )}
        </>
      )}

      <WishesModeration invitation={invitation} />

      <GuestLinkSheet key={openGuest?.id} guest={openGuest} invitation={invitation} onClose={() => setOpenId(null)} onShared={markSent} />
    </div>
  )
}

/** Undangan untuk satu tamu: linknya sendiri, siap disalin atau dikirim. */
function GuestLinkSheet({ guest, invitation, onClose, onShared }: { guest: Guest | undefined; invitation: Invitation; onClose: () => void; onShared: (g: Guest) => void }) {
  const [copied, setCopied] = useState<'link' | 'teks' | 'gagal' | null>(null)
  const url = guest ? invitationUrl(invitation.slug, guest.name) : ''
  const text = guest ? shareText(invitation, guest.name) : ''

  async function copy(kind: 'link' | 'teks') {
    if (!guest) return
    try {
      await navigator.clipboard.writeText(kind === 'link' ? url : text)
      setCopied(kind)
      onShared(guest)
    } catch {
      setCopied('gagal')
    }
  }

  return (
    <Sheet open={guest != null} onClose={onClose} title={guest?.name ?? ''}>
      <div className="space-y-3">
        <p className="select-all break-all rounded-2xl bg-surface-muted px-4 py-3 text-sm text-ink">{url.replace(/^https?:\/\//, '')}</p>
        <Button className="w-full" size="lg" onClick={() => void copy('link')} icon={copied === 'link' ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}>
          {copied === 'link' ? 'Link tersalin' : 'Salin link'}
        </Button>
        <div className="flex justify-between gap-2">
          <Button variant="ghost" onClick={() => void copy('teks')}>
            {copied === 'teks' ? 'Teks tersalin' : 'Salin teks undangan'}
          </Button>
          <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass('ghost', 'md')}>
            Lihat undangannya
          </a>
        </div>
        {copied === 'gagal' && (
          <p role="alert" className="text-meta text-danger">
            Tidak bisa menyalin otomatis. Tekan lama link di atas untuk menyalinnya.
          </p>
        )}
      </div>
    </Sheet>
  )
}

function GuestShareCard({ guest, index, invitation, onOpen, onShared }: { guest: Guest; index: number; invitation: Invitation; onOpen: () => void; onShared: () => void }) {
  const text = shareText(invitation, guest.name)
  const sent = guest.invitation_status === 'terkirim'
  const isCpw = guest.side === 'cpw'

  return (
    <m.div
      role="listitem"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE_OUT, delay: Math.min(index, 15) * 0.025 }}
      className="group flex min-h-16 items-center gap-3 border-b border-border/70 py-2 transition-colors hover:bg-active/40"
    >
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <GuestAvatar guest={guest} />
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-body font-semibold leading-tight', sent ? 'text-ink-muted' : 'text-ink')}>
            <span className="sr-only">{isCpw ? 'Pihak wanita: ' : 'Pihak pria: '}</span>
            {guest.name}
          </span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-ink-muted">
            {sent && (
              <>
                <Check className="size-3.5 shrink-0 text-success" aria-hidden />
                Terkirim ·
              </>
            )}
            <span className="truncate">{invitationUrl(invitation.slug, guest.name).split('?')[1]}</span>
          </span>
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-1">
        <a
          href={waShareLink(text)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onShared}
          aria-label={`Kirim undangan ke ${guest.name} lewat WhatsApp`}
          title="Kirim lewat WhatsApp"
          className="inline-flex size-11 items-center justify-center rounded-full border border-success/30 text-success transition-colors duration-200 hover:border-success hover:bg-success hover:text-on-fill focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <MessageCircle className="size-5" aria-hidden />
        </a>
      </div>
    </m.div>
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
    <section className="tone-lilac border-y border-border">
      <Disclosure
        summary={
          <span className="flex items-center gap-3">
            <MessageSquareHeart className="size-4 shrink-0 text-lilac-ink" strokeWidth={1.75} aria-hidden />
            <span className="truncate text-base font-semibold lg:text-lg text-ink">Ucapan dari tamu</span>
          </span>
        }
        meta={state.data.length}
        storageKey="serasi:undangan-ucapan"
        buttonClassName="min-h-16 px-0 hover:bg-transparent"
      >
        <p className="pb-2 text-meta text-ink-muted">Hapus ucapan yang tidak pantas.</p>
        <ul className="grid grid-cols-1 border-t border-border/70 lg:grid-cols-2 lg:gap-x-10 2xl:grid-cols-3">
          {state.data.map((w) => (
            <li key={w.id} className="flex items-start gap-2 border-b border-border/70 py-3 last:border-b-0 lg:last:border-b">
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-2">
                  <span className="truncate text-body font-semibold text-ink">{w.name}</span>
                  <span className="shrink-0 text-xs font-medium text-[color:var(--tone-ink)]">{WISH_ATTENDANCE_LABEL[w.attendance] ?? 'Hadir'}</span>
                </p>
                <p className="mt-1 text-body leading-snug text-ink-muted">“{w.message}”</p>
              </div>
              <IconButton label={`Hapus ucapan dari ${w.name}`} tone="danger" onClick={() => void remove(w.id)}>
                <Trash2 className="size-4" aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
      </Disclosure>
    </section>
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
