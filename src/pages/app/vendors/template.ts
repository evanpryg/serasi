/**
 * Template vendor untuk halaman Vendor yang masih kosong: slot vendor yang lazim dibutuhkan
 * pernikahan di Indonesia. Disimpan sebagai vendor tahap "Dilirik" tanpa harga, jadi tidak
 * memengaruhi Anggaran. User tinggal mengganti nama, mengisi harga, atau menghapusnya.
 */
export type VendorTemplateItem = {
  custom_name: string
  /** Kunci dari VENDOR_CATEGORIES. */
  vendor_category: string
  /** Hal yang perlu ditanyakan ke vendor (masuk ke Catatan). */
  notes: string
}

export const VENDOR_TEMPLATE: VendorTemplateItem[] = [
  { custom_name: 'Venue / gedung', vendor_category: 'venue', notes: 'Tanya kapasitas, jam sewa, dan apakah sudah termasuk kursi & AC.' },
  { custom_name: 'Katering', vendor_category: 'katering', notes: 'Tanya harga per porsi, minimal pesanan, dan jadwal tes rasa.' },
  { custom_name: 'Dekorasi', vendor_category: 'dekorasi', notes: 'Kirim contoh tema, tanya ukuran pelaminan dan bunga segar atau artifisial.' },
  { custom_name: 'MUA & busana', vendor_category: 'mua', notes: 'Tanya jumlah ganti baju, termasuk ibu-ibu atau tidak, dan jadwal fitting.' },
  { custom_name: 'Dokumentasi foto & video', vendor_category: 'foto_video', notes: 'Tanya jumlah fotografer, durasi, album cetak, dan lama hasil jadi.' },
  { custom_name: 'Hiburan & MC', vendor_category: 'hiburan', notes: 'Tanya jumlah lagu, durasi tampil, dan sound system.' },
  { custom_name: 'Undangan & souvenir', vendor_category: 'undangan', notes: 'Tanya minimal cetak, lama produksi, dan contoh bahan.' },
  { custom_name: 'Wedding organizer', vendor_category: 'wedding_organizer', notes: 'Tanya jumlah kru di hari H dan berapa kali rapat teknis.' },
]
