/**
 * Template awal rundown: susunan acara akad & resepsi di hari yang sama (jam WIB).
 * Dipasang lewat createRundownItem yang sama dengan lembar "Tambah sesi".
 */
export type RundownTemplateItem = {
  title: string
  start: string
  end: string
  location?: string
  pic?: string
}

export const RUNDOWN_TEMPLATE: RundownTemplateItem[] = [
  { title: 'Rias pengantin & keluarga inti', start: '06:30', end: '08:00', location: 'Ruang rias', pic: 'MUA' },
  { title: 'Penjemputan & penyambutan rombongan pria', start: '08:00', end: '08:30', location: 'Pintu masuk', pic: 'Keluarga CPW & among tamu' },
  { title: 'Akad nikah (ijab kabul)', start: '08:30', end: '09:00', location: 'Ruang akad', pic: 'Penghulu KUA & wali' },
  { title: 'Tanda tangan buku nikah & serah mahar', start: '09:00', end: '09:15', location: 'Ruang akad', pic: 'Penghulu KUA' },
  { title: 'Sungkeman kepada orang tua', start: '09:15', end: '09:45', location: 'Ruang akad', pic: 'MC & keluarga inti' },
  { title: 'Foto keluarga & ganti busana resepsi', start: '09:45', end: '10:45', location: 'Ruang rias', pic: 'Fotografer & MUA' },
  { title: 'Tamu resepsi berdatangan', start: '10:45', end: '11:00', location: 'Meja penerima tamu', pic: 'Among tamu' },
  { title: 'Kirab, prosesi masuk pengantin', start: '11:00', end: '11:15', location: 'Ballroom', pic: 'MC & tim WO' },
  { title: 'Sambutan keluarga', start: '11:15', end: '11:30', location: 'Panggung', pic: 'MC' },
  { title: 'Doa bersama', start: '11:30', end: '11:40', location: 'Panggung', pic: 'Ustaz' },
  { title: 'Ramah tamah, makan & hiburan', start: '11:40', end: '13:00', location: 'Ballroom', pic: 'Katering & band akustik' },
  { title: 'Foto bersama tamu & keluarga besar', start: '13:00', end: '13:40', location: 'Pelaminan', pic: 'Fotografer' },
  { title: 'Penutupan & salam perpisahan', start: '13:40', end: '14:00', location: 'Pelaminan', pic: 'MC' },
]

/** Input createRundownItem untuk satu tanggal (YYYY-MM-DD), waktu WIB seperti di RundownSheet. */
export function templateInputs(date: string) {
  return RUNDOWN_TEMPLATE.map((it) => ({
    title: it.title,
    starts_at: `${date}T${it.start}:00+07:00`,
    ends_at: `${date}T${it.end}:00+07:00`,
    location: it.location ?? null,
    person_in_charge: it.pic ?? null,
    notes: null,
  }))
}
