import type { GuestDraft } from '@/hooks/usePlanningData'

/**
 * Daftar tamu contoh untuk pengguna baru. Namanya sengaja ditandai "(contoh)" supaya jelas harus
 * diganti; strukturnya (pihak, kategori, jumlah orang) menunjukkan cara mencatat satu undangan per keluarga.
 */
export const GUEST_TEMPLATE: GuestDraft[] = [
  { name: 'Keluarga inti pria (contoh)', side: 'cpp', group_name: 'Saudara', guest_count: 4, notes: 'Ganti dengan nama, mis. Bpk. Hadi & keluarga' },
  { name: 'Keluarga inti wanita (contoh)', side: 'cpw', group_name: 'Saudara', guest_count: 4, notes: 'Ganti dengan nama, mis. Ibu Siti & keluarga' },
  { name: 'Sahabat kuliah (contoh)', side: 'cpp', group_name: 'Teman/Sahabat', guest_count: 2, notes: null },
  { name: 'Teman SMA (contoh)', side: 'cpw', group_name: 'Teman/Sahabat', guest_count: 2, notes: null },
  { name: 'Rekan kerja (contoh)', side: 'cpw', group_name: 'Rekan kerja', guest_count: 2, notes: null },
  { name: 'Tetangga rumah (contoh)', side: 'cpp', group_name: 'Tetangga', guest_count: 2, notes: null },
  { name: 'Kenalan bapak dan ibu (contoh)', side: 'cpw', group_name: 'Kenalan orang tua', guest_count: 2, notes: null },
  { name: 'Ketua RT setempat (contoh)', side: 'cpp', group_name: 'Tokoh/VIP', guest_count: 2, notes: 'Meja depan' },
]
