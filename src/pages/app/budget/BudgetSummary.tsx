import { Link } from 'react-router'
import { ArrowRight, PiggyBank } from 'lucide-react'
import { StackBar } from '@/components/ui/PageKit'
import { cn } from '@/lib/cn'
import { formatRupiah } from '@/lib/format'
import type { FinanceSummary } from '@/lib/finance'
import { FIN, moneyLines, shortfallSentence } from '@/lib/financeLabels'

function Dot({ className }: { className: string }) {
  return <span className={cn('inline-block size-2 shrink-0 rounded-full', className)} aria-hidden />
}

/**
 * Strip angka halaman Anggaran (satu panel, sel dipisah garis 1px):
 * Sisa anggaran (angka jawaban, sama dengan Beranda) + garis pemakaian | Sudah dibayar | Belum dibayar,
 * lalu satu baris catatan tabungan bila kurang. Semua angka dari calculateFinance lewat moneyLines.
 */
export function BudgetSummary({ fin, className }: { fin: FinanceSummary; className?: string }) {
  const money = moneyLines(fin)
  const pct = (v: number) => (money.anggaran > 0 ? `${Math.round((Math.max(v, 0) / money.anggaran) * 100)}% dari anggaran` : 'belum ada anggaran')

  return (
    <section aria-label="Ringkasan anggaran" className={cn('rounded-card border border-border bg-surface', className)}>
      <div className="grid grid-cols-2 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="col-span-2 border-b border-border p-4 sm:col-span-1 sm:border-b-0 sm:border-r lg:p-5">
          <p className={cn('text-meta text-ink-muted', money.over && 'font-semibold text-danger')}>{money.over ? FIN.melebihi : FIN.sisaAnggaran}</p>
          <p className={cn('mt-1 break-words font-num text-money font-semibold lg:text-money-lg', money.over ? 'text-danger' : 'text-ink')}>
            {money.over ? `Lebih ${formatRupiah(-money.sisa)}` : formatRupiah(money.sisa)}
          </p>
          <p className="mt-1 text-meta text-ink-muted tabular">dari anggaran {formatRupiah(money.anggaran)}</p>
          <StackBar
            className="mt-3"
            segments={[
              { value: money.sudahDibayar, tone: 'primary', label: FIN.sudahDibayar },
              { value: money.belumDibayar, tone: 'gold', label: FIN.belumDibayar },
            ]}
            total={money.anggaran}
            label="Pemakaian anggaran"
          />
        </div>
        <div className="border-r border-border p-4 lg:p-5">
          <p className="flex items-center gap-2 text-meta text-ink-muted">
            <Dot className="bg-primary" />
            {FIN.sudahDibayar}
          </p>
          <p className="mt-1 font-num text-lg font-semibold text-ink lg:text-xl">{formatRupiah(money.sudahDibayar)}</p>
          <p className="mt-0.5 text-xs text-ink-muted tabular">{pct(money.sudahDibayar)}</p>
        </div>
        <div className="p-4 lg:p-5">
          <p className="flex items-center gap-2 text-meta text-ink-muted">
            <Dot className="bg-gold" />
            {FIN.belumDibayar}
          </p>
          <p className="mt-1 font-num text-lg font-semibold text-ink lg:text-xl">{formatRupiah(money.belumDibayar)}</p>
          <p className="mt-0.5 text-xs text-ink-muted tabular">
            {money.diLuarKebutuhan > 0 ? `${FIN.diLuarKebutuhan} ${formatRupiah(money.diLuarKebutuhan)}` : pct(money.belumDibayar)}
          </p>
        </div>
      </div>

      {money.tabunganKurang != null && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border px-4 py-2 text-meta text-ink lg:px-5">
          <PiggyBank className="size-4 shrink-0 text-gold-text" aria-hidden />
          <span className="min-w-0 flex-1">{shortfallSentence(money.tabunganKurang)}</span>
          <Link
            to="/app/tabungan"
            className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            Lihat tabungan
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      )}
    </section>
  )
}
