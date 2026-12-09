import { useId, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { MoneyField, TextField } from '@/components/ui/Field'
import { InlineSuccess } from '@/components/ui/PageKit'
import { cn } from '@/lib/cn'
import { formatRupiah } from '@/lib/format'
import type { Expense } from '@/lib/database.types'
import type { ExpenseInput } from '@/hooks/usePlanningData'
import { normalizeLink } from './links'
import { PhotoPicker } from './ItemPhoto'

/**
 * Patch nominal dibayar: `actual_amount` hanya dikirim bila berbeda dari harga (atau perlu dikosongkan),
 * sehingga rincian tetap bisa disimpan sebelum migration 000012 dijalankan.
 */
export function actualPatch(item: Pick<Expense, 'actual_amount'>, amount: number, actual: number | null): Pick<ExpenseInput, 'actual_amount'> {
  if (actual != null && actual !== amount) return { actual_amount: actual }
  return item.actual_amount != null ? { actual_amount: null } : {}
}

type ItemFormProps = {
  /** Rincian yang diubah; kosong = tambah rincian baru. */
  initial?: Expense
  /** Sisa kebutuhan sebelum rincian ini dihitung, untuk pratinjau "sisa setelah ini". */
  remainingBefore: number
  onSubmit: (input: ExpenseInput) => Promise<void>
  /** Unggah foto dan kembalikan path-nya (lib/itemPhoto). */
  uploadPhoto: (file: File) => Promise<string>
  onCancel: () => void
  autoFocus?: boolean
}

/**
 * Form rincian. Nama barang + harga cukup untuk menyimpan (Enter); link toko dan catatan dilipat.
 * Mode tambah: setelah tersimpan form dikosongkan, baris "tersimpan" muncul, fokus kembali ke nama
 * agar bisa langsung menulis rincian berikutnya. "Selesai" menutup form.
 * Foto ditambahkan dari detail rincian; di mode ubah foto bisa diganti atau dihapus di sini.
 */
export function ItemForm({ initial, remainingBefore, onSubmit, uploadPhoto, onCancel, autoFocus }: ItemFormProps) {
  const isEdit = Boolean(initial)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [amount, setAmount] = useState<number | null>(initial ? initial.amount : null)
  const isPaid = initial?.status === 'paid'
  const [actual, setActual] = useState<number | null>(isPaid ? (initial?.actual_amount ?? initial?.amount ?? null) : null)
  const [paidDate, setPaidDate] = useState(initial?.expense_date ?? '')
  const [link, setLink] = useState(initial?.link_url ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [photo, setPhoto] = useState<File | null>(null)
  const [photoRemoved, setPhotoRemoved] = useState(false)
  const [showExtra, setShowExtra] = useState(Boolean(initial?.link_url || initial?.notes))
  const [errors, setErrors] = useState<{ title?: string; link?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const extraId = useId()

  const after = remainingBefore - (amount ?? 0)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const cleanTitle = title.trim()
    const parsedLink = normalizeLink(link)
    const nextErrors: typeof errors = {}
    if (!cleanTitle) nextErrors.title = 'Tulis nama barang atau keperluannya.'
    if (!parsedLink.ok) {
      nextErrors.link = 'Tempel alamat web lengkap, misalnya shopee.co.id/nama-produk.'
      setShowExtra(true)
    }
    setErrors(nextErrors)
    if (nextErrors.title || nextErrors.link || !parsedLink.ok) return

    setBusy(true)
    try {
      let proof_path: string | null | undefined
      if (photo) proof_path = await uploadPhoto(photo)
      else if (photoRemoved) proof_path = null
      await onSubmit({
        title: cleanTitle,
        amount: amount ?? 0,
        link_url: parsedLink.url,
        notes: notes.trim() || null,
        ...(proof_path !== undefined && { proof_path }),
        ...(isPaid && initial && { ...actualPatch(initial, amount ?? 0, actual), ...(paidDate && { expense_date: paidDate }) }),
      })
      if (!isEdit) {
        setSaved(`${cleanTitle}${amount ? ` ${formatRupiah(amount)}` : ''} tersimpan.`)
        setTitle('')
        setAmount(null)
        setLink('')
        setNotes('')
        setPhoto(null)
        titleRef.current?.focus()
      }
    } catch (err) {
      const message = err instanceof Error && err.message.startsWith('Ukuran') ? err.message : 'Gagal menyimpan. Periksa koneksi lalu coba lagi.'
      setErrors({ form: message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label={isEdit ? `Ubah ${initial?.title}` : 'Tambah rincian'}
      className="animate-fade-up space-y-3 rounded-xl bg-surface-muted/70 p-3 sm:p-4"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <TextField
          ref={titleRef}
          label="Nama barang"
          placeholder="Contoh: Souvenir pouch"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={errors.title}
          autoFocus={autoFocus}
          maxLength={120}
        />
        <MoneyField label="Harga" placeholder="Isi harga" value={amount} onChange={setAmount} />
      </div>

      {isPaid && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
          <MoneyField label="Dibayar" hint="Nominal yang benar-benar keluar." value={actual} onChange={setActual} />
          <TextField label="Tanggal bayar" type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
        </div>
      )}

      {!isPaid && amount != null && amount > 0 && (
        <p className={cn('text-meta tabular', after < 0 ? 'font-semibold text-danger' : 'text-ink-muted')}>
          {after < 0 ? `Kebutuhan ini akan lebih ${formatRupiah(-after)}` : `Sisa kebutuhan setelah ini: ${formatRupiah(after)}`}
        </p>
      )}

      {isEdit && (
        <PhotoPicker
          current={initial?.proof_path ?? null}
          file={photo}
          removed={photoRemoved}
          onPick={(f) => {
            setPhoto(f)
            setPhotoRemoved(false)
          }}
          onRemove={() => {
            setPhoto(null)
            setPhotoRemoved(true)
          }}
        />
      )}

      <div>
        <button
          type="button"
          onClick={() => setShowExtra((v) => !v)}
          aria-expanded={showExtra}
          aria-controls={extraId}
          className="-ml-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-primary hover:underline"
        >
          Tambah link toko atau catatan
          <ChevronDown className={cn('size-4 transition-transform', showExtra && 'rotate-180')} aria-hidden />
        </button>

        <div id={extraId} hidden={!showExtra} className="mt-1 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label="Link toko"
            optional
            inputMode="url"
            placeholder="Tempel link Shopee / Tokopedia"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            error={errors.link}
          />
          <TextField
            label="Catatan"
            optional
            placeholder="Contoh: warna sage, ukuran 38"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={2000}
          />
        </div>
      </div>

      {errors.form && (
        <p role="alert" className="text-meta text-danger">
          {errors.form}
        </p>
      )}

      {saved && <InlineSuccess message={saved} onDone={() => setSaved(null)} />}

      <div className="flex items-center justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
          {isEdit ? 'Batal' : 'Selesai'}
        </Button>
        <Button type="submit" loading={busy}>
          Simpan
        </Button>
      </div>
    </form>
  )
}
