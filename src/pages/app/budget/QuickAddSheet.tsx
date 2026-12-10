import { useId, useRef, useState } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { MoneyField, SelectField, TextField } from '@/components/ui/Field'
import { InlineSuccess, ScrollChips } from '@/components/ui/PageKit'
import { cn } from '@/lib/cn'
import { formatRupiah, toDateOnly } from '@/lib/format'
import type { CategorySummary } from '@/lib/finance'
import { leftText } from '@/lib/financeLabels'
import { POS_SUGGESTIONS, POS_SUGGESTIONS_DEFAULT } from '@/lib/budgetIcons'
import type { BudgetCategory, BudgetEvent } from '@/lib/database.types'
import type { CategoryInput, ExpenseInput } from '@/hooks/usePlanningData'

const NEW = 'baru'
const MAX_SUGGESTIONS = 6

type QuickAddSheetProps = {
  open: boolean
  onClose: () => void
  events: BudgetEvent[]
  /** Kebutuhan aktif (tidak diarsipkan). */
  categories: BudgetCategory[]
  summaries: Map<string, CategorySummary>
  /** Acara terpilih saat lembar dibuka (null = tanpa acara / fitur acara belum aktif). */
  defaultEventId: string | null
  createCategory: (input: CategoryInput) => Promise<string>
  createExpense: (input: ExpenseInput & { category_id: string }) => Promise<void>
}

/**
 * Lembar "Catat": satu tempat untuk menambah kebutuhan atau mencatat biaya.
 * Nama yang sama dengan kebutuhan di acara terpilih (tanpa beda huruf besar/kecil) masuk ke kebutuhan itu;
 * selain itu menjadi kebutuhan baru dengan anggaran sebesar nominalnya. Lembar tetap terbuka setelah menyimpan.
 */
export function QuickAddSheet({ open, onClose, events, categories, summaries, defaultEventId, createCategory, createExpense }: QuickAddSheetProps) {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState<number | null>(null)
  const [eventId, setEventId] = useState<string | null>(defaultEventId)
  const [paid, setPaid] = useState(false)
  /** Pilihan manual tujuan: id kebutuhan, NEW, atau null = otomatis dari nama. */
  const [target, setTarget] = useState<string | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const amountRef = useRef<HTMLInputElement>(null)
  const formId = useId()
  const switchId = useId()

  const hasEvents = events.length > 0
  const event = events.find((e) => e.id === eventId)
  const inEvent = categories.filter((c) => (hasEvents ? c.event_id === eventId : true))
  const clean = name.trim()
  const match = clean ? inEvent.find((c) => c.name.trim().toLowerCase() === clean.toLowerCase()) : undefined
  const manual = target === NEW ? NEW : inEvent.find((c) => c.id === target)
  const destination: BudgetCategory | typeof NEW = manual ?? match ?? NEW
  const ready = Boolean(clean) && amount != null && amount > 0

  const taken = new Set<string>()
  const suggestions: string[] = []
  for (const s of [...inEvent.map((c) => c.name), ...((event?.template_key && POS_SUGGESTIONS[event.template_key]) || POS_SUGGESTIONS_DEFAULT)]) {
    const key = s.trim().toLowerCase()
    if (taken.has(key)) continue
    taken.add(key)
    suggestions.push(s)
    if (suggestions.length >= MAX_SUGGESTIONS) break
  }

  function chooseEvent(id: string) {
    setEventId(id)
    setTarget(null)
    setChoosing(false)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!ready || amount == null) {
      setError(!clean ? 'Tulis untuk apa uang ini.' : 'Isi nominalnya.')
      return
    }
    setBusy(true)
    setError(null)
    const today = toDateOnly(new Date())
    try {
      if (destination === NEW) {
        const id = await createCategory({ name: clean, planned_amount: amount, ...(hasEvents && { event_id: eventId }) })
        if (paid) await createExpense({ category_id: id, title: clean, amount, status: 'paid', expense_date: today })
      } else {
        await createExpense({
          category_id: destination.id,
          title: clean,
          amount,
          status: paid ? 'paid' : 'planned',
          expense_date: paid ? today : null,
        })
      }
      setSaved(`${clean} ${formatRupiah(amount)} tersimpan.`)
      setName('')
      setAmount(null)
      setPaid(false)
      setTarget(null)
      setChoosing(false)
      nameRef.current?.focus()
    } catch {
      setError('Gagal menyimpan. Periksa koneksi lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Catat"
      initialFocusRef={nameRef}
      footer={
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onClose}>
            Selesai
          </Button>
          <Button type="submit" form={formId} loading={busy} disabled={!ready} className="flex-1">
            {amount != null && amount > 0 ? `Simpan ${formatRupiah(amount)}` : 'Simpan'}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-2">
          <TextField
            ref={nameRef}
            label="Untuk apa?"
            placeholder="Contoh: Make up"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            maxLength={80}
            autoComplete="off"
          />
          {suggestions.length > 0 && (
            <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {suggestions.map((s) => {
                const active = clean.toLowerCase() === s.toLowerCase()
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setName(s)
                      setError(null)
                      amountRef.current?.focus()
                    }}
                    className="group flex min-h-11 shrink-0 cursor-pointer items-center focus-visible:outline-none"
                  >
                    <span
                      className={cn(
                        'flex h-8 items-center whitespace-nowrap rounded-full border px-3 text-meta font-medium transition-colors',
                        'group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary',
                        active ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-surface text-ink-muted group-hover:text-ink',
                      )}
                    >
                      {s}
                    </span>
                  </button>
                )
              })}
              <span className="w-3 shrink-0" aria-hidden />
            </div>
          )}
        </div>

        <MoneyField label="Berapa?" inputRef={amountRef} value={amount} onChange={setAmount} placeholder="Isi nominal" />

        {hasEvents && (
          <div>
            <p className="text-meta font-semibold text-ink">Acara</p>
            <ScrollChips
              inSheet
              label="Acara"
              options={events.map((ev) => ({ value: ev.id, label: ev.name }))}
              value={eventId ?? ''}
              onChange={chooseEvent}
            />
          </div>
        )}

        <div className="space-y-2">
          <div className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-surface-muted/70 px-3.5 py-2 text-meta text-ink-muted">
            <span className="min-w-0">
              {destination === NEW ? (
                <>
                  Jadi kebutuhan baru
                  {amount != null && amount > 0 && (
                    <>
                      {' '}
                      dengan anggaran <span className="font-medium text-ink tabular">{formatRupiah(amount)}</span>
                    </>
                  )}
                </>
              ) : (
                <>
                  Masuk ke <span className="font-medium text-ink">{destination.name}</span>{' '}
                  <span className="tabular">({leftText(summaries.get(destination.id)?.left ?? destination.planned_amount)})</span>
                </>
              )}
            </span>
            {inEvent.length > 0 && (
              <button
                type="button"
                onClick={() => setChoosing((v) => !v)}
                aria-expanded={choosing}
                className="-mr-1.5 min-h-11 shrink-0 cursor-pointer rounded-lg px-1.5 font-semibold text-primary hover:underline"
              >
                Ganti
              </button>
            )}
          </div>
          {choosing && (
            <SelectField
              label="Masuk ke"
              value={destination === NEW ? NEW : destination.id}
              onChange={(e) => setTarget(e.target.value)}
              options={[...inEvent.map((c) => ({ value: c.id, label: c.name })), { value: NEW, label: 'Kebutuhan baru' }]}
            />
          )}
        </div>

        <label htmlFor={switchId} className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
          <span className="text-body text-ink">Sudah dibayar</span>
          <button
            id={switchId}
            type="button"
            role="switch"
            aria-checked={paid}
            onClick={() => setPaid((v) => !v)}
            className={cn(
              'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              paid ? 'bg-primary' : 'bg-border-strong',
            )}
          >
            <span className={cn('inline-block size-5 rounded-full bg-surface shadow-sm transition-transform', paid ? 'translate-x-6' : 'translate-x-1')} aria-hidden />
          </button>
        </label>

        {error && (
          <p role="alert" className="text-meta text-danger">
            {error}
          </p>
        )}
        {saved && <InlineSuccess message={saved} onDone={() => setSaved(null)} />}
      </form>
    </Sheet>
  )
}
