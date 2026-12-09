import { Briefcase, Crown, HeartHandshake, House, Smile, Sparkles, Tag, UsersRound, type LucideIcon } from 'lucide-react'
import type { Tone } from '@/components/ui/Dream'

/** Warna pastel + ikon per kategori tamu, supaya daftar panjang tetap gampang dibedakan sekilas. */
const STYLE: Record<string, { tone: Tone; icon: LucideIcon }> = {
  Saudara: { tone: 'blush', icon: HeartHandshake },
  'Teman/Sahabat': { tone: 'lilac', icon: Smile },
  'Rekan kerja': { tone: 'sky', icon: Briefcase },
  Tetangga: { tone: 'mint', icon: House },
  'Kenalan orang tua': { tone: 'peach', icon: UsersRound },
  'Tokoh/VIP': { tone: 'butter', icon: Crown },
  Lainnya: { tone: 'lilac', icon: Sparkles },
}

const CYCLE: Tone[] = ['peach', 'mint', 'sky', 'blush', 'butter', 'lilac']

/** Kategori buatan sendiri mendapat warna tetap dari namanya. */
export function categoryStyle(category: string): { tone: Tone; icon: LucideIcon } {
  const known = STYLE[category]
  if (known) return known
  let h = 0
  for (const ch of category) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return { tone: CYCLE[h % CYCLE.length] ?? 'lilac', icon: Tag }
}
