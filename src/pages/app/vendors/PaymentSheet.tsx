/**
 * Lembar "Catat pembayaran" / "Ubah pembayaran" untuk jadwal bayar satu vendor (tabel `payments`).
 * Lunas wajib bertanggal (constraint payments_paid_has_date); jatuh tempo boleh kosong.
 */
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { MoneyField, TextField } from '@/components/ui/Field'
import { ChipGroup, ConfirmDialog, Segmented } from '@/components/ui/PageKit'
import { Sheet } from '@/components/ui/Sheet'
import type { PaymentInput } from '@/hooks/usePlanningData'
import type { Payment, PaymentType } from '@/lib/database.types'
import { PAYMENT_TYPE_LABEL } from '@/lib/financeLabels'
import { formatRupiah, toDateOnly } from '@/lib/format'

type PayState = 'paid' | 'scheduled'

const TYPE_OPTIONS = (['dp', 'termin', 'pelunasan', 'lainnya'] as const).map((t) => ({ value: t, label: PAYMENT_TYPE_LABEL[t] }))

export type PaymentSheetProps = {
  open: boolean
  onClose: () => void
  vendorId: string
  vendorName: string
  /** null = catat pembayaran baru. */
  payment: Payment | null
  defaultType?: PaymentType
  createPayment: (input: PaymentInput) => Promise<void>
  updatePayment: (id: string, input: Partial<PaymentInput>) => Promise<void>
  deletePayment: (id: string) => Promise<void>
  /** Dipanggil setelah simpan/hapus berhasil, dengan pesan singkat untuk ditampilkan pemanggil. */
  onSaved: (message: string) => void
}

export function PaymentSheet({
  open,
  onClose,
  vendorId,
  vendorName,
  payment,
  defaultType = 'dp',
  createPayment,
  updatePayment,
  deletePayment,
  onSaved,
}: PaymentSheetProps) {
  const isEdit = payment != null
  const [type, setType] = useState<PaymentType>(payment?.payment_type ?? defaultType)
  const [amount, setAmount] = useState<number | null>(payment?.amount ?? null)
  const [status, setStatus] = useState<PayState>(payment?.status === 'scheduled' ? 'scheduled' : 'paid')
  const [paidDate, setPaidDate] = useState(payment?.payment_date ?? toDateOnly(new Date()))
  const [dueDate, setDueDate] = useState(payment?.due_date ?? '')
  const [notes, setNotes] = useState(payment?.notes ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [amountError, setAmountError] = useState<string | undefined>()
  const [dateError, setDateError] = useState<string | undefined>()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const formId = `payment-form-${payment?.id ?? 'baru'}`

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const amountOk = amount != null && amount > 0
    const dateOk = status === 'scheduled' || Boolean(paidDate)
    setAmountError(amountOk ? undefined : 'Isi nominalnya dulu.')
    setDateError(dateOk ? undefined : 'Pembayaran lunas perlu tanggal bayar.')
    if (!amountOk || !dateOk || amount == null) return

    const input: PaymentInput = {
      wedding_vendor_id: vendorId,
      payment_type: type,
      amount,
      status,
      due_date: status === 'scheduled' ? dueDate || null : (payment?.due_date ?? null),
      payment_date: status === 'paid' ? paidDate : null,
      notes: notes.trim() || null,
    }
    setBusy(true)
    try {
      if (payment) {
        await updatePayment(payment.id, {
          payment_type: input.payment_type,
          amount: input.amount,
          status: input.status,
          due_date: input.due_date,
          payment_date: input.payment_date,
          notes: input.notes,
        })
      } else {
        await createPayment(input)
      }
      onSaved(`${PAYMENT_TYPE_LABEL[type]} ${formatRupiah(amount)} tersimpan.`)
      onClose()
    } catch {
      setError('Pembayaran gagal disimpan. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={isEdit ? 'Ubah pembayaran' : 'Catat pembayaran'}
        description={vendorName}
        footer={
          <div className="flex items-center gap-2">
            {isEdit && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                disabled={busy}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center rounded-xl px-4 text-sm font-semibold text-danger transition-colors hover:bg-danger-soft disabled:opacity-55"
              >
                Hapus
              </button>
            )}
            <Button type="submit" form={formId} loading={busy} className="flex-1">
              Simpan pembayaran
            </Button>
          </div>
        }
      >
        <form id={formId} onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <p className="text-meta font-semibold text-ink">Jenis</p>
            <ChipGroup<PaymentType> label="Jenis pembayaran" options={TYPE_OPTIONS} value={type} onChange={setType} />
          </div>

          <MoneyField label="Nominal" value={amount} onChange={setAmount} autoFocus={!isEdit} error={amountError} />

          <Segmented<PayState>
            label="Status pembayaran"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'paid', label: 'Sudah dibayar' },
              { value: 'scheduled', label: 'Belum, jatuh tempo' },
            ]}
          />

          {status === 'paid' ? (
            <TextField label="Tanggal bayar" type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} error={dateError} />
          ) : (
            <TextField label="Jatuh tempo" type="date" optional value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          )}

          <TextField label="Catatan" optional value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contoh: transfer ke rekening BCA" maxLength={2000} />

          {error && (
            <p role="alert" className="text-meta text-danger">
              {error}
            </p>
          )}
        </form>
      </Sheet>

      <ConfirmDialog
        open={confirmDelete}
        title="Hapus pembayaran ini?"
        message={
          payment ? (
            <>
              {PAYMENT_TYPE_LABEL[payment.payment_type]} <strong className="text-ink">{formatRupiah(payment.amount)}</strong> akan dihapus dari jadwal bayar{' '}
              {vendorName}.
            </>
          ) : (
            ''
          )
        }
        onConfirm={async () => {
          if (!payment) return
          try {
            await deletePayment(payment.id)
            onSaved('Pembayaran dihapus.')
            onClose()
          } catch {
            setError('Pembayaran gagal dihapus. Coba lagi.')
          }
        }}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  )
}
