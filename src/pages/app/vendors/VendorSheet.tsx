/**
 * Lembar vendor: mode tambah (nama, kategori, harga penawaran, detail terlipat) dan mode detail
 * (tahap, harga, WhatsApp, jadwal bayar, isi paket & catatan, hitung di anggaran, hapus).
 * Menggantikan VendorModal lama.
 */
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  Brush,
  Building2,
  Camera,
  ClipboardList,
  Flower2,
  Mail,
  MessageCircle,
  Music,
  Pencil,
  Store,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'
import { Button, buttonClass } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FieldShell, MoneyField, SelectField, TextField, inputClass } from '@/components/ui/Field'
import { AddRow, ConfirmDialog, Disclosure, IconButton, InlineSuccess, ListCard, ListRow, SectionLabel, Segmented } from '@/components/ui/PageKit'
import { Sheet } from '@/components/ui/Sheet'
import type { VendorsData, useVendorsData } from '@/hooks/usePlanningData'
import type { BudgetCategory, BudgetEvent, Payment, PaymentType, WeddingVendor, WeddingVendorStatus } from '@/lib/database.types'
import { VENDOR_STAGE_LABEL, lateText, paymentTitle } from '@/lib/financeLabels'
import { daysBetween, formatDateShort, formatRupiah, parseDateOnly, toDateOnly } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PaymentSheet } from './PaymentSheet'

// ---------------------------------------------------------------------------
// Kategori vendor, tautan WhatsApp, pilihan "Hitung di anggaran"
// ---------------------------------------------------------------------------

export const VENDOR_CATEGORIES: { key: string; label: string; icon: LucideIcon }[] = [
  { key: 'venue', label: 'Venue & gedung', icon: Building2 },
  { key: 'katering', label: 'Katering', icon: UtensilsCrossed },
  { key: 'dekorasi', label: 'Dekorasi', icon: Flower2 },
  { key: 'foto_video', label: 'Foto & video', icon: Camera },
  { key: 'mua', label: 'MUA & busana', icon: Brush },
  { key: 'undangan', label: 'Undangan & souvenir', icon: Mail },
  { key: 'hiburan', label: 'Musik & hiburan', icon: Music },
  { key: 'wedding_organizer', label: 'Wedding organizer', icon: ClipboardList },
  { key: 'lainnya', label: 'Lainnya', icon: Store },
]

const CATEGORY_OPTIONS = VENDOR_CATEGORIES.map((c) => ({ value: c.key, label: c.label }))

export function vendorCategoryLabel(key: string | null | undefined): string {
  return VENDOR_CATEGORIES.find((c) => c.key === key)?.label ?? 'Vendor'
}

export function VendorCategoryIcon({ category, className }: { category: string | null | undefined; className?: string }) {
  const Icon = VENDOR_CATEGORIES.find((c) => c.key === category)?.icon ?? Store
  return <Icon className={cn('size-5 shrink-0 text-ink-subtle', className)} aria-hidden />
}

/** Nomor HP dari catatan kontak → tautan wa.me (0812… → 62812…). null bila tidak ada nomor. */
export function whatsappLink(contact: string | null | undefined): string | null {
  if (!contact) return null
  const match = contact.match(/(?:\+?62|0)8[\d\s.-]{7,16}\d/)
  if (!match) return null
  let digits = match[0].replace(/\D/g, '')
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`
  if (digits.length < 10 || digits.length > 15) return null
  return `https://wa.me/${digits}`
}

/** Pilihan "Hitung di anggaran": "<Acara> · <Kebutuhan>", urut acara lalu kebutuhan. */
export function budgetLinkOptions(categories: BudgetCategory[], events: BudgetEvent[], currentId?: string | null) {
  const eventName = new Map(events.map((e) => [e.id, e.name]))
  const eventOrder = new Map(events.map((e, i) => [e.id, i]))
  const rank = (c: BudgetCategory) => (c.event_id != null ? (eventOrder.get(c.event_id) ?? 999) : 999)
  const options = categories
    .filter((c) => !c.is_archived)
    .sort((a, b) => rank(a) - rank(b) || a.sort_order - b.sort_order)
    .map((c) => {
      const ev = c.event_id ? eventName.get(c.event_id) : undefined
      return { value: c.id, label: ev ? `${ev} · ${c.name}` : c.name }
    })
  if (currentId && !options.some((o) => o.value === currentId)) {
    const old = categories.find((c) => c.id === currentId)
    options.push({ value: currentId, label: old ? `${old.name} (diarsipkan)` : 'Kebutuhan lama' })
  }
  return options
}

const STAGES: WeddingVendorStatus[] = ['kandidat', 'dihubungi', 'dipertimbangkan', 'dipilih']
const STAGE_OPTIONS = STAGES.map((s) => ({ value: s, label: VENDOR_STAGE_LABEL[s] }))

const textareaClass = inputClass.replace('h-11', 'min-h-[5.5rem] py-2.5 leading-normal')

/** "20 Sep" (tahun hanya bila bukan tahun ini). */
function dayMonth(value: string): string {
  const full = formatDateShort(value)
  const year = String(new Date().getFullYear())
  return full.endsWith(` ${year}`) ? full.slice(0, -(year.length + 1)) : full
}

function TextArea({ label, value, onChange, placeholder, optional }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; optional?: boolean }) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} optional={optional}>
      <textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={2000} className={textareaClass} />
    </FieldShell>
  )
}

type VendorsApi = ReturnType<typeof useVendorsData>
export type VendorSheetApi = Pick<
  VendorsApi,
  'createVendor' | 'updateVendor' | 'deleteVendor' | 'createPayment' | 'updatePayment' | 'deletePayment' | 'markPaymentPaid'
>

export type VendorSheetProps = {
  open: boolean
  onClose: () => void
  /** null = tambah vendor baru. */
  vendor: WeddingVendor | null
  data: VendorsData
  api: VendorSheetApi
}

export function VendorSheet(props: VendorSheetProps) {
  if (props.vendor) return <VendorDetailSheet {...props} vendor={props.vendor} />
  return <VendorAddSheet {...props} />
}

// ---------------------------------------------------------------------------
// Tambah vendor
// ---------------------------------------------------------------------------

function VendorAddSheet({ open, onClose, data, api }: VendorSheetProps) {
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [price, setPrice] = useState<number | null>(null)
  const [stage, setStage] = useState<WeddingVendorStatus>('kandidat')
  const [contact, setContact] = useState('')
  const [scope, setScope] = useState('')
  const [notes, setNotes] = useState('')
  // FIX: default selalu "Belum" (tidak dikaitkan), bukan kebutuhan pertama.
  const [budgetCat, setBudgetCat] = useState('')
  const [detailOpen, setDetailOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [nameError, setNameError] = useState<string | undefined>()
  const [success, setSuccess] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const isDeal = stage === 'dipilih'
  const formId = 'vendor-add-form'

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      setNameError('Isi nama vendornya dulu.')
      nameRef.current?.focus()
      return
    }
    setNameError(undefined)
    setSaveError(null)
    setBusy(true)
    try {
      await api.createVendor({
        custom_name: cleanName,
        vendor_category: category || 'lainnya',
        category_id: budgetCat || null,
        status: stage,
        quoted_amount: isDeal ? null : price,
        contract_amount: isDeal ? price : null,
        contact_note: contact.trim() || null,
        service_scope: scope.trim() || null,
        notes: notes.trim() || null,
      })
      setSuccess(`${cleanName} tersimpan.`)
      setName('')
      setCategory('')
      setPrice(null)
      setStage('kandidat')
      setContact('')
      setScope('')
      setNotes('')
      setBudgetCat('')
      setDetailOpen(false)
      nameRef.current?.focus()
    } catch {
      setSaveError('Vendor gagal disimpan. Cek internetmu lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Tambah vendor"
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose}>
            Selesai
          </Button>
          <Button type="submit" form={formId} loading={busy} className="flex-1">
            Simpan vendor
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        <TextField
          ref={nameRef}
          label="Nama vendor"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Contoh: Puri Suryalaya"
          autoFocus
          error={nameError}
          maxLength={120}
        />
        <SelectField label="Kategori" value={category} onChange={(e) => setCategory(e.target.value)} options={CATEGORY_OPTIONS} placeholder="Pilih kategori" />
        <MoneyField label={isDeal ? 'Harga deal' : 'Harga penawaran'} optional value={price} onChange={setPrice} />

        <Disclosure summary="Tambah detail" open={detailOpen} onOpenChange={setDetailOpen} className="overflow-hidden rounded-xl border border-border">
          <div className="space-y-4 px-4 pb-4 pt-1">
            <div className="space-y-1.5">
              <p className="text-meta font-semibold text-ink">Tahap</p>
              <Segmented<WeddingVendorStatus> label="Tahap vendor" options={STAGE_OPTIONS} value={stage} onChange={setStage} />
            </div>
            <TextField label="Nomor WhatsApp" optional inputMode="tel" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Contoh: 0812 3456 7890 (Mbak Rini)" />
            <TextArea label="Isi paket" optional value={scope} onChange={setScope} placeholder="Contoh: prasmanan 500 porsi + 3 stall" />
            <TextArea label="Catatan" optional value={notes} onChange={setNotes} />
            <SelectField
              label="Hitung di anggaran"
              value={budgetCat}
              onChange={(e) => setBudgetCat(e.target.value)}
              options={budgetLinkOptions(data.categories, data.events)}
              placeholder="Belum"
              hint="Pilih kebutuhan agar kontraknya masuk anggaran itu."
            />
          </div>
        </Disclosure>

        {saveError && (
          <p role="alert" className="text-meta text-danger">
            {saveError}
          </p>
        )}
        {success && <InlineSuccess message={success} onDone={() => setSuccess(null)} />}
      </form>
    </Sheet>
  )
}

// ---------------------------------------------------------------------------
// Detail vendor
// ---------------------------------------------------------------------------

function PriceRow({
  label,
  value,
  prefill,
  startEditing = false,
  saveLabel = 'Simpan',
  onSave,
}: {
  label: string
  value: number | null
  prefill?: number | null
  startEditing?: boolean
  saveLabel?: string
  onSave: (value: number | null) => Promise<void>
}) {
  const [editing, setEditing] = useState(startEditing)
  const [draft, setDraft] = useState<number | null>(value ?? prefill ?? null)
  const [busy, setBusy] = useState(false)

  if (!editing) {
    return (
      <ListRow
        title={label}
        trailing={value != null ? formatRupiah(value) : <span className="font-normal text-ink-subtle">Belum diisi</span>}
        chevron
        onClick={() => {
          setDraft(value ?? prefill ?? null)
          setEditing(true)
        }}
      />
    )
  }

  async function save() {
    setBusy(true)
    try {
      await onSave(draft)
      setEditing(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 px-4 py-3">
      <MoneyField label={label} value={draft} onChange={setDraft} />
      <div className="flex gap-2">
        <Button onClick={() => void save()} loading={busy}>
          {saveLabel}
        </Button>
        {!startEditing && (
          <Button variant="ghost" onClick={() => setEditing(false)} disabled={busy}>
            Batal
          </Button>
        )}
      </div>
    </div>
  )
}

function paymentMeta(p: Payment, today: Date): ReactNode {
  if (p.status === 'paid') return <span className="text-success">Lunas {p.payment_date ? dayMonth(p.payment_date) : ''}</span>
  if (p.status === 'cancelled') return 'Dibatalkan'
  if (!p.due_date) return 'Belum ada tanggal bayar'
  const days = daysBetween(today, parseDateOnly(p.due_date))
  if (days < 0) return <span className="font-medium text-danger">{lateText(days)}</span>
  return `Bayar sebelum ${dayMonth(p.due_date)}`
}

/** Panel di bawah baris terjadwal: nominal + tanggal, lalu "Simpan, lunas Rp X". */
function MarkPaidPanel({
  payment,
  onPaid,
  onEdit,
  onCancel,
  markPaymentPaid,
}: {
  payment: Payment
  onPaid: (message: string) => void
  onEdit: () => void
  onCancel: () => void
  markPaymentPaid: VendorSheetApi['markPaymentPaid']
}) {
  const [amount, setAmount] = useState<number | null>(payment.amount)
  const [date, setDate] = useState(toDateOnly(new Date()))
  const [changeDate, setChangeDate] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isToday = date === toDateOnly(new Date())

  async function save() {
    if (amount == null || amount <= 0) {
      setError('Isi nominal yang dibayar.')
      return
    }
    if (!date) {
      setError('Pilih tanggal bayar.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await markPaymentPaid(payment.id, { amount, payment_date: date })
      onPaid(`${paymentTitle(payment)} ${formatRupiah(amount)} lunas.`)
    } catch {
      setError('Gagal menyimpan. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 bg-surface-muted/40 px-4 py-3">
      <MoneyField label="Dibayar" value={amount} onChange={setAmount} />
      {changeDate ? (
        <TextField label="Tanggal bayar" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      ) : (
        <div className="flex items-center justify-between gap-3 text-meta text-ink-muted">
          <span>Tanggal: {isToday ? 'hari ini' : formatDateShort(date)}</span>
          <button type="button" onClick={() => setChangeDate(true)} className="min-h-11 cursor-pointer px-1 font-semibold text-primary hover:underline">
            Ganti
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
      <Button onClick={() => void save()} loading={busy} className="w-full">
        Simpan, lunas {formatRupiah(amount ?? 0)}
      </Button>
      <div className="flex items-center justify-between">
        <button type="button" onClick={onEdit} className="min-h-11 cursor-pointer px-1 text-meta font-semibold text-primary hover:underline">
          Ubah atau hapus
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 cursor-pointer px-1 text-meta font-semibold text-ink-muted hover:text-ink">
          Batal
        </button>
      </div>
    </div>
  )
}

function VendorDetailSheet({ open, onClose, vendor, data, api }: VendorSheetProps & { vendor: WeddingVendor }) {
  const vendorName = vendor.custom_name ?? 'Tanpa nama'
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Ubah nama, kategori, kontak
  const [editIdentity, setEditIdentity] = useState(false)
  const [idName, setIdName] = useState(vendor.custom_name ?? '')
  const [idCategory, setIdCategory] = useState(vendor.vendor_category ?? '')
  const [idContact, setIdContact] = useState(vendor.contact_note ?? '')
  const [idBusy, setIdBusy] = useState(false)
  const [idNameError, setIdNameError] = useState<string | undefined>()

  // Isi paket & catatan
  const [scope, setScope] = useState(vendor.service_scope ?? '')
  const [notes, setNotes] = useState(vendor.notes ?? '')
  const [noteBusy, setNoteBusy] = useState(false)
  const notesDirty = scope !== (vendor.service_scope ?? '') || notes !== (vendor.notes ?? '')

  // Jadwal bayar
  const [payingId, setPayingId] = useState<string | null>(null)
  const [paymentSheet, setPaymentSheet] = useState<{ open: boolean; payment: Payment | null; key: number }>({ open: false, payment: null, key: 0 })
  const [confirmDelete, setConfirmDelete] = useState(false)

  const today = new Date()
  const mine = data.payments.filter((p) => p.wedding_vendor_id === vendor.id)
  const time = (d: string | null) => (d ? parseDateOnly(d).getTime() : Number.MAX_SAFE_INTEGER)
  const rank = { paid: 0, scheduled: 1, cancelled: 2 } as const
  const ordered = [...mine].sort(
    (a, b) =>
      rank[a.status] - rank[b.status] ||
      (a.status === 'paid' ? time(a.payment_date) - time(b.payment_date) : time(a.due_date) - time(b.due_date)),
  )
  const defaultType: PaymentType = mine.length === 0 ? 'dp' : 'termin'
  const cancelled = vendor.status === 'dibatalkan'
  const isDeal = vendor.status === 'dipilih'
  const wa = whatsappLink(vendor.contact_note)

  async function run(action: () => Promise<void>, failMessage: string, okMessage?: string) {
    setError(null)
    try {
      await action()
      if (okMessage) setSuccess(okMessage)
    } catch {
      setError(failMessage)
    }
  }

  async function saveIdentity(e: FormEvent) {
    e.preventDefault()
    const clean = idName.trim()
    if (!clean) {
      setIdNameError('Nama vendor tidak boleh kosong.')
      return
    }
    setIdNameError(undefined)
    setIdBusy(true)
    await run(
      () => api.updateVendor(vendor.id, { custom_name: clean, vendor_category: idCategory || 'lainnya', contact_note: idContact.trim() || null }),
      'Perubahan gagal disimpan. Coba lagi.',
      'Tersimpan.',
    )
    setIdBusy(false)
    setEditIdentity(false)
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={vendorName}
        description={`${vendorCategoryLabel(vendor.vendor_category)}${cancelled ? ' · Batal' : ''}`}
        headerAction={
          !editIdentity && (
            <IconButton
              label="Ubah nama dan kontak"
              onClick={() => {
                setIdName(vendor.custom_name ?? '')
                setIdCategory(vendor.vendor_category ?? '')
                setIdContact(vendor.contact_note ?? '')
                setEditIdentity(true)
              }}
            >
              <Pencil className="size-4" aria-hidden />
            </IconButton>
          )
        }
      >
        {editIdentity && (
          <form onSubmit={(e) => void saveIdentity(e)} className="space-y-4 rounded-xl border border-border p-4" noValidate>
            <TextField label="Nama vendor" value={idName} onChange={(e) => setIdName(e.target.value)} autoFocus error={idNameError} maxLength={120} />
            <SelectField label="Kategori" value={idCategory} onChange={(e) => setIdCategory(e.target.value)} options={CATEGORY_OPTIONS} placeholder="Pilih kategori" />
            <TextField label="Nomor WhatsApp" optional inputMode="tel" value={idContact} onChange={(e) => setIdContact(e.target.value)} placeholder="Contoh: 0812 3456 7890" />
            <div className="flex gap-2">
              <Button type="submit" loading={idBusy}>
                Simpan
              </Button>
              <Button variant="ghost" onClick={() => setEditIdentity(false)} disabled={idBusy}>
                Batal
              </Button>
            </div>
          </form>
        )}

        {/* Tahap */}
        {cancelled ? (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted px-4 py-1">
            <p className="text-meta text-ink-muted">Vendor ini tidak jadi dipakai.</p>
            <button
              type="button"
              onClick={() => void run(() => api.updateVendor(vendor.id, { status: 'kandidat' }), 'Gagal mengaktifkan vendor.')}
              className="min-h-11 shrink-0 cursor-pointer px-1 text-sm font-semibold text-primary hover:underline"
            >
              Aktifkan lagi
            </button>
          </div>
        ) : (
          <Segmented<WeddingVendorStatus>
            label="Tahap vendor"
            options={STAGE_OPTIONS}
            value={vendor.status}
            onChange={(s) => void run(() => api.updateVendor(vendor.id, { status: s }), 'Tahap gagal disimpan. Coba lagi.')}
          />
        )}

        {(wa || vendor.contact_note || !cancelled) && (
          <div className="flex items-center justify-between gap-3">
            {wa ? (
              <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary', 'md')}>
                <MessageCircle className="size-4" aria-hidden />
                Chat WhatsApp
              </a>
            ) : vendor.contact_note ? (
              <p className="min-w-0 truncate text-meta text-ink-muted">Kontak: {vendor.contact_note}</p>
            ) : (
              <span />
            )}
            {!cancelled && (
              <button
                type="button"
                onClick={() => void run(() => api.updateVendor(vendor.id, { status: 'dibatalkan' }), 'Gagal membatalkan vendor.')}
                className="min-h-11 shrink-0 cursor-pointer px-1 text-meta font-semibold text-ink-muted hover:text-danger"
              >
                Batalkan vendor
              </button>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="text-meta text-danger">
            {error}
          </p>
        )}
        {success && <InlineSuccess message={success} onDone={() => setSuccess(null)} />}

        {/* Harga */}
        <ListCard>
          <PriceRow
            label="Harga penawaran"
            value={vendor.quoted_amount}
            onSave={(v) => run(() => api.updateVendor(vendor.id, { quoted_amount: v }), 'Harga gagal disimpan.', 'Harga penawaran tersimpan.')}
          />
          {(isDeal || vendor.contract_amount != null) && (
            <PriceRow
              key={`deal-${isDeal && vendor.contract_amount == null}`}
              label="Harga deal"
              value={vendor.contract_amount}
              prefill={vendor.quoted_amount}
              startEditing={isDeal && vendor.contract_amount == null}
              saveLabel={isDeal && vendor.contract_amount == null ? 'Simpan harga deal' : 'Simpan'}
              onSave={(v) => run(() => api.updateVendor(vendor.id, { contract_amount: v }), 'Harga gagal disimpan.', 'Harga deal tersimpan.')}
            />
          )}
        </ListCard>

        {/* Jadwal bayar */}
        <section aria-labelledby="vendor-jadwal-bayar">
          <SectionLabel id="vendor-jadwal-bayar">Jadwal bayar</SectionLabel>
          <ListCard>
            {ordered.map((p) => (
              <div key={p.id}>
                <ListRow
                  title={paymentTitle(p)}
                  meta={paymentMeta(p, today)}
                  trailing={formatRupiah(p.amount)}
                  onClick={() => {
                    if (p.status === 'scheduled') setPayingId((cur) => (cur === p.id ? null : p.id))
                    else setPaymentSheet((s) => ({ open: true, payment: p, key: s.key + 1 }))
                  }}
                />
                {payingId === p.id && p.status === 'scheduled' && (
                  <MarkPaidPanel
                    payment={p}
                    markPaymentPaid={api.markPaymentPaid}
                    onPaid={(msg) => {
                      setPayingId(null)
                      setSuccess(msg)
                    }}
                    onEdit={() => {
                      setPayingId(null)
                      setPaymentSheet((s) => ({ open: true, payment: p, key: s.key + 1 }))
                    }}
                    onCancel={() => setPayingId(null)}
                  />
                )}
              </div>
            ))}
            <AddRow label="Catat pembayaran" onClick={() => setPaymentSheet((s) => ({ open: true, payment: null, key: s.key + 1 }))} />
          </ListCard>
        </section>

        {/* Isi paket & catatan */}
        <Card className="overflow-hidden">
          <Disclosure summary="Isi paket & catatan" meta={vendor.service_scope || vendor.notes ? undefined : 'kosong'}>
            <div className="space-y-4 px-4 pb-4 pt-1">
              <TextArea label="Isi paket" value={scope} onChange={setScope} placeholder="Contoh: prasmanan 500 porsi + 3 stall" />
              <TextArea label="Catatan" value={notes} onChange={setNotes} />
              {vendor.extra_costs_note && <p className="text-meta text-ink-muted">Biaya tambahan: {vendor.extra_costs_note}</p>}
              <Button
                variant="secondary"
                disabled={!notesDirty}
                loading={noteBusy}
                onClick={() => {
                  setNoteBusy(true)
                  void run(
                    () => api.updateVendor(vendor.id, { service_scope: scope.trim() || null, notes: notes.trim() || null }),
                    'Catatan gagal disimpan.',
                    'Isi paket & catatan tersimpan.',
                  ).finally(() => setNoteBusy(false))
                }}
              >
                Simpan perubahan
              </Button>
            </div>
          </Disclosure>
        </Card>

        <SelectField
          label="Hitung di anggaran"
          value={vendor.category_id ?? ''}
          onChange={(e) => {
            const next = e.target.value || null
            void run(() => api.updateVendor(vendor.id, { category_id: next }), 'Gagal menyimpan pilihan anggaran.', 'Tersimpan.')
          }}
          options={budgetLinkOptions(data.categories, data.events, vendor.category_id)}
          placeholder="Belum"
          hint={vendor.category_id ? undefined : 'Belum masuk kebutuhan mana pun di Anggaran.'}
        />

        <div className="border-t border-border pt-2">
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="min-h-11 cursor-pointer px-1 text-sm font-semibold text-danger hover:underline"
          >
            Hapus vendor
          </button>
        </div>
      </Sheet>

      <PaymentSheet
        key={paymentSheet.key}
        open={paymentSheet.open}
        onClose={() => setPaymentSheet((s) => ({ ...s, open: false }))}
        vendorId={vendor.id}
        vendorName={vendorName}
        payment={paymentSheet.payment}
        defaultType={defaultType}
        createPayment={api.createPayment}
        updatePayment={api.updatePayment}
        deletePayment={api.deletePayment}
        onSaved={setSuccess}
      />

      {mine.length > 0 ? (
        // Database melarang hapus vendor yang punya pembayaran (payments_vendor_fk, on delete no action).
        <ConfirmDialog
          open={confirmDelete}
          title="Vendor ini tidak bisa dihapus"
          message={
            <>
              <strong className="text-ink">{vendorName}</strong> punya {mine.length} catatan pembayaran. Riwayat pembayaran tetap disimpan, jadi
              vendornya tidak bisa dihapus. Tandai Batal kalau tidak jadi dipakai, atau hapus dulu pembayarannya di Jadwal bayar.
            </>
          }
          confirmLabel="Tandai batal"
          onConfirm={() => run(() => api.updateVendor(vendor.id, { status: 'dibatalkan' }), 'Gagal membatalkan vendor.')}
          onClose={() => setConfirmDelete(false)}
        />
      ) : (
        <ConfirmDialog
          open={confirmDelete}
          title="Hapus vendor ini?"
          message={
            <>
              <strong className="text-ink">{vendorName}</strong> akan dihapus dari daftar. Kalau hanya tidak jadi dipakai, tandai Batal saja.
            </>
          }
          onConfirm={async () => {
            await api.deleteVendor(vendor.id)
            onClose()
          }}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </>
  )
}

