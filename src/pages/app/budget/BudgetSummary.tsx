import { Link } from 'react-router'
import { ArrowRight, PiggyBank } from 'lucide-react'
import { StackBar } from '@/components/ui/PageKit'
import { StatPill } from '@/components/ui/Dream'
import { cn } from '@/lib/cn'
import { formatRupiah, formatRupiahShort } from '@/lib/format'
import type { FinanceSummary } from '@/lib/finance'
import { FIN, moneyLines, shortfallSentence } from '@/lib/financeLabels'

function Dot({ className }: { className: string }) {
  return <span className={cn('mr-1.5 inline-block size-1.5 rounded-full align-middle', className)} aria-hidden />
}

/**
 * Angka jawaban halaman Anggaran di dalam PageHero: Sisa anggaran besar (sama dengan kartu uang di Beranda),
 * garis pemakaian, dan angka Sudah dibayar / Belum dibayar / Tagihan di luar kebutuhan.
 * Semua angka dari calculateFinance lewat moneyLines; tidak dihitung ulang di sini.
 */
export function BudgetSummary({ fin }: { fin: FinanceSummary }) {
  const money = moneyLines(fin)

  return (
    <section aria-label="Ringkasan anggaran" className="space-y-4">
      <div>
        <p className={cn('eyebrow', money.over && '!text-danger')}>{money.over ? FIN.melebihi : FIN.sisaAnggaran}</p>
        <p
          className={cn(
            'mt-2 break-words font-num text-[2.25rem] font-medium leading-none sm:text-[2.75rem] lg:text-[3.25rem]',
            money.over ? 'text-danger' : 'text-ink',
          )}
        >
          {money.over ? `Lebih ${formatRupiah(-money.sisa)}` : formatRupiah(money.sisa)}
        </p>
        <p className="mt-2 text-meta text-ink-muted tabular">dari anggaran {formatRupiah(money.anggaran)}</p>
      </div>

      <StackBar
        className="max-w-xl"
        segments={[
          { value: money.sudahDibayar, tone: 'primary', label: FIN.sudahDibayar },
          { value: money.belumDibayar, tone: 'gold', label: FIN.belumDibayar },
        ]}
        total={money.anggaran}
        label="Pemakaian anggaran"
      />

      <div className={cn('grid max-w-xl grid-cols-2 gap-x-4 gap-y-3', money.diLuarKebutuhan > 0 && 'sm:grid-cols-3')}>
        <StatPill
          size="sm"
          label={
            <>
              <Dot className="bg-primary" />
              {FIN.sudahDibayar}
            </>
          }
          value={formatRupiahShort(money.sudahDibayar)}
        />
        <StatPill
          size="sm"
          label={
            <>
              <Dot className="bg-gold" />
              {FIN.belumDibayar}
            </>
          }
          value={formatRupiahShort(money.belumDibayar)}
        />
        {money.diLuarKebutuhan > 0 && (
          <StatPill size="sm" label={FIN.diLuarKebutuhan} value={formatRupiahShort(money.diLuarKebutuhan)} className="col-span-2 sm:col-span-1" />
        )}
      </div>

      {money.tabunganKurang != null && (
        <p className="flex max-w-xl flex-wrap items-center gap-x-2 border-t border-border pt-3 text-meta text-ink sm:pt-2">
          <PiggyBank className="size-4 shrink-0 text-gold-text" aria-hidden />
          <span className="min-w-0 flex-1">{shortfallSentence(money.tabunganKurang)}</span>
          <Link
            to="/app/tabungan"
            className="inline-flex min-h-11 basis-full items-center gap-1 pl-6 font-semibold sm:basis-auto sm:pl-0 text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            Lihat tabungan
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </p>
      )}
    </section>
  )
}
