/**
 * Kosakata uang yang sama di semua layar (lihat MASTER.md "Glosarium"). Satu kata = satu rumus dari
 * `calculateFinance`. Halaman tidak boleh menghitung ulang atau memberi nama lain untuk angka yang sama.
 */
import type { FinanceSummary } from './finance'
import type { Payment, WeddingVendorStatus } from './database.types'
import { formatRupiah, formatRupiahShort } from './format'

export const FIN = {
  anggaran: 'Anggaran',
  sudahDibayar: 'Sudah dibayar',
  belumDibayar: 'Belum dibayar',
  sisaAnggaran: 'Sisa anggaran',
  melebihi: 'Melebihi anggaran',
  uangTerkumpul: 'Uang terkumpul',
  sisaTabungan: 'Sisa tabungan',
  targetTabungan: 'Target tabungan',
  kontrakVendor: 'Kontrak vendor',
  diLuarKebutuhan: 'Tagihan di luar kebutuhan',
} as const

export type MoneyLines = {
  /** Total anggaran semua kebutuhan aktif. */
  anggaran: number
  /** Uang yang sudah keluar (rincian lunas + pembayaran vendor lunas). */
  sudahDibayar: number
  /** Sisa tagihan vendor + rincian yang belum dibayar. */
  belumDibayar: number
  /** Sisa anggaran = anggaran − sudah dibayar − belum dibayar. Negatif = melebihi anggaran. */
  sisa: number
  over: boolean
  /** Belum dibayar yang tidak masuk kebutuhan mana pun (tampilkan hanya bila > 0). */
  diLuarKebutuhan: number
  /** Uang terkumpul − sudah dibayar. */
  sisaTabungan: number
  /** Kekurangan tabungan untuk melunasi semua tagihan; null bila cukup. */
  tabunganKurang: number | null
}

export function moneyLines(s: FinanceSummary): MoneyLines {
  return {
    anggaran: s.totalBudget,
    sudahDibayar: s.actualSpent,
    belumDibayar: s.unpaid,
    sisa: s.freeBudget,
    over: s.freeBudget < 0,
    diLuarKebutuhan: s.uncategorizedUnpaid,
    sisaTabungan: s.cashOnHand,
    tabunganKurang: s.unallocatedFunds < 0 ? -s.unallocatedFunds : null,
  }
}

/** Satu-satunya kalimat kekurangan dana. */
export function shortfallSentence(amount: number): string {
  return `Tabungan kurang ${formatRupiah(amount)} untuk melunasi semuanya.`
}

export const ENOUGH_SENTENCE = 'Tabungan cukup untuk melunasi semuanya.'

/** "sisa Rp 6,5 jt" atau "lebih Rp 15 jt" untuk baris daftar (format singkat). */
export function leftText(left: number): string {
  return left < 0 ? `lebih ${formatRupiahShort(-left)}` : `sisa ${formatRupiahShort(left)}`
}

export const PAYMENT_TYPE_LABEL: Record<Payment['payment_type'], string> = {
  dp: 'DP',
  termin: 'Cicilan',
  pelunasan: 'Pelunasan',
  lainnya: 'Lainnya',
}

/** Tahap vendor di UI (enum database tetap). */
export const VENDOR_STAGE_LABEL: Record<WeddingVendorStatus, string> = {
  kandidat: 'Dilirik',
  dihubungi: 'Dihubungi',
  dipertimbangkan: 'Nego',
  dipilih: 'Deal',
  dibatalkan: 'Batal',
}

/** Jarak ke tanggal jatuh tempo: "terlewat 18 hari", "hari ini", "besok", "12 hari lagi". */
export function lateText(daysLeft: number): string {
  if (daysLeft < 0) return `terlewat ${-daysLeft} hari`
  if (daysLeft === 0) return 'hari ini'
  if (daysLeft === 1) return 'besok'
  return `${daysLeft} hari lagi`
}

/** Judul baris pembayaran: "Pelunasan · Puri Suryalaya" (tanpa vendor: jenisnya saja). */
export function paymentTitle(p: Pick<Payment, 'payment_type'>, vendorName?: string | null): string {
  const type = PAYMENT_TYPE_LABEL[p.payment_type] ?? PAYMENT_TYPE_LABEL.lainnya
  const name = vendorName?.trim()
  return name ? `${type} · ${name}` : type
}
