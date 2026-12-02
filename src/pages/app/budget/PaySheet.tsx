import { useId, useRef, useState, type RefObject } from 'react'
import { Link } from 'react-router'
import { Sheet } from '@/components/ui/Sheet'
import { Button, buttonClass } from '@/components/ui/Button'
import { MoneyField, TextField } from '@/components/ui/Field'
import { cn } from '@/lib/cn'
import { daysBetween, formatDateShort, formatRupiah, parseDateOnly, toDateOnly } from '@/lib/format'
import { lateText, paymentTitle } from '@/lib/financeLabels'
import type { Payment } from '@/lib/database.types'

/** "15 Des" untuk tahun ini, "15 Des 2027" untuk tahun lain. */
export function shortDate(value: string, today: Date = new Date()): string {
  const full = formatDateShort(value)
  return parseDateOnly(value).getFullYear() === today.getFullYear() ? full.replace(/ \d{4}$/, '') : full
}

/** Sisa hari ke jatuh tempo (negatif = terlewat); null bila tanpa tanggal. */
export function daysUntil(due: string | null, today: Date = new Date()): number | null {
  return due ? daysBetween(today, parseDateOnly(due)) : null
}

type PayFormProps = {
  /** Nominal awal (harga rincian atau nominal jadwal bayar). */
  initialAmount: number
  onSubmit: (amount: number, date: string) => Promise<void>
  onCancel?: () => void
  /** Tombol simpan, agar bisa difokuskan saat panel dibuka (tanpa memunculkan keyboard). */
  submitRef?: RefObject<HTMLButtonElement | null>
  /** Nominal wajib > 0 (jadwal bayar vendor: constraint payments.amount > 0). */
  requirePositive?: boolean
  className?: string
}

/**
 * Form bayar bersama: nominal "Dibayar" terisi, tanggal hari ini (bisa diganti), satu tombol
 * "Simpan, lunas Rp X". Nominal sama = cukup satu ketukan.
 */
export function PayForm({ initialAmount, onSubmit, onCancel, submitRef, requirePositive = false, className }: PayFormProps) {
  const today = toDateOnly(new Date())
  const [amount, setAmount] = useState<number | null>(initialAmount)
  const [date, setDate] = useState(today)
  const [pickDate, setPickDate] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dateId = useId()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (amount == null || (requirePositive && amount <= 0)) {
      setError('Isi nominal yang dibayar.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onSubmit(amount, date || today)
    } catch {
      setError('Gagal menyimpan. Periksa koneksi lalu coba lagi.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={cn('space-y-2', className)}>
      <MoneyField label="Dibayar" value={amount} onChange={setAmount} error={error ?? undefined} />
      {pickDate ? (
        <TextField id={dateId} label="Tanggal bayar" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} autoFocus />
      ) : (
        <div className="flex items-center justify-between gap-3 text-meta text-ink-muted">
          <span>
            Tanggal: <span className="font-medium text-ink">{date === today ? 'hari ini' : formatDateShort(date)}</span>
          </span>
          <button
            type="button"
            onClick={() => setPickDate(true)}
            className="-mr-2 min-h-11 cursor-pointer rounded-lg px-2 font-semibold text-primary hover:underline"
          >
            Ganti
          </button>
        </div>
      )}
      {/* Layar sempit: tombol simpan penuh lebar dan "Batal" turun ke baris berikutnya (nominal tidak terpotong). */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
        <Button ref={submitRef} type="submit" loading={busy} disabled={amount == null} className="grow basis-60">
          Simpan, lunas {formatRupiah(amount ?? 0)}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            Batal
          </Button>
        )}
      </div>
    </form>
  )
}

type PaySheetProps = {
  /** Jadwal bayar yang dibayar; null = lembar tertutup. */
  payment: Payment | null
  vendorName: string | null
  onClose: () => void
  onPay: (payment: Payment, opts: { amount?: number; payment_date: string }) => Promise<void>
}

/** Lembar "Bayar" untuk jadwal bayar vendor (dari Perlu dibayar atau Jadwal bayar vendor). */
export function PaySheet({ payment, vendorName, onClose, onPay }: PaySheetProps) {
  const submitRef = useRef<HTMLButtonElement>(null)
  if (!payment) return null
  const days = daysUntil(payment.due_date)
  const late = days != null && days < 0

  return (
    <Sheet
      open
      onClose={onClose}
      title={paymentTitle(payment, vendorName)}
      description={
        payment.due_date ? (
          <>
            Bayar sebelum {formatDateShort(payment.due_date)} ·{' '}
            <span className={cn(late && 'font-medium text-danger')}>{lateText(days ?? 0)}</span>
          </>
        ) : (
          'Belum ada tanggal bayar'
        )
      }
      initialFocusRef={submitRef}
    >
      <PayForm
        initialAmount={payment.amount}
        submitRef={submitRef}
        requirePositive
        onSubmit={async (amount, date) => {
          await onPay(payment, { ...(amount !== payment.amount && { amount }), payment_date: date })
        }}
      />
      {payment.wedding_vendor_id && (
        <Link to={`/app/vendors#vendor-${payment.wedding_vendor_id}`} className={buttonClass('link', 'md')}>
          Buka vendor
        </Link>
      )}
    </Sheet>
  )
}
