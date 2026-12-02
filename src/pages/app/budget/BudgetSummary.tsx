import { Link } from 'react-router'
import { SummaryCard, type SummaryRow } from '@/components/ui/PageKit'
import { formatRupiah } from '@/lib/format'
import type { FinanceSummary } from '@/lib/finance'
import { FIN, moneyLines, shortfallSentence } from '@/lib/financeLabels'

/**
 * Angka jawaban halaman Anggaran: Sisa anggaran (sama dengan kartu uang di Beranda).
 * Semua angka dari calculateFinance lewat moneyLines; tidak dihitung ulang di sini.
 */
export function BudgetSummary({ fin }: { fin: FinanceSummary }) {
  const money = moneyLines(fin)
  const rows: SummaryRow[] = [
    { label: FIN.sudahDibayar, value: formatRupiah(money.sudahDibayar), dot: 'primary' },
    { label: FIN.belumDibayar, value: formatRupiah(money.belumDibayar), dot: 'gold' },
  ]
  if (money.diLuarKebutuhan > 0) rows.push({ label: FIN.diLuarKebutuhan, value: formatRupiah(money.diLuarKebutuhan), tone: 'muted' })

  return (
    <section aria-label="Ringkasan anggaran">
      <SummaryCard
        label={money.over ? FIN.melebihi : FIN.sisaAnggaran}
        value={money.over ? `Lebih ${formatRupiah(-money.sisa)}` : formatRupiah(money.sisa)}
        tone={money.over ? 'danger' : 'ink'}
        sub={`dari anggaran ${formatRupiah(money.anggaran)}`}
        bar={{
          segments: [
            { value: money.sudahDibayar, tone: 'primary', label: FIN.sudahDibayar },
            { value: money.belumDibayar, tone: 'gold', label: FIN.belumDibayar },
          ],
          total: money.anggaran,
          label: 'Pemakaian anggaran',
        }}
        rows={rows}
        note={
          money.tabunganKurang != null ? (
            <p>
              {shortfallSentence(money.tabunganKurang)}{' '}
              <Link to="/app/tabungan" className="-my-2.5 inline-flex min-h-11 items-center font-semibold text-primary underline-offset-2 hover:underline">
                Lihat tabungan
              </Link>
            </p>
          ) : undefined
        }
      />
    </section>
  )
}
