import type { InvitationFormInput } from '@/lib/invitation'

/** Contoh love story tiga babak. Pengguna tinggal mengganti judul dan ceritanya. */
export const STORY_TEMPLATE: InvitationFormInput['story'] = [
  {
    title: 'Awal bertemu',
    text: 'Kami pertama kali bertemu di bangku kuliah. Dari satu kelompok tugas yang sama, obrolan kecil berubah jadi cerita panjang.',
  },
  {
    title: 'Lamaran',
    text: 'Dengan restu kedua keluarga, kami melangkah ke jenjang lamaran. Hari sederhana yang penuh haru dan doa.',
  },
  {
    title: 'Menuju hari bahagia',
    text: 'Kini kami bersiap mengikat janji suci. Terima kasih sudah menjadi bagian dari perjalanan kami.',
  },
]

/** Susunan acara yang paling umum: akad pagi lalu resepsi siang. */
export function eventTemplate(date: string): InvitationFormInput['events'] {
  return [
    { name: 'Akad Nikah', date, time_start: '08:00', time_end: '10:00', venue: '', address: '', maps_url: '' },
    { name: 'Resepsi', date, time_start: '11:00', time_end: '14:00', venue: '', address: '', maps_url: '' },
  ]
}
