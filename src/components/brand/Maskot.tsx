/**
 * Maskot Serasi: kelinci (CPW) dan beruang (CPP), animasi Rive. Disentuh: melompat dan melepas hati.
 * Berkasnya dibuat oleh scripts/build-maskot.mjs (npm run build:maskot).
 */
import type { MemberSide } from '@/lib/database.types'
import riv from '@/assets/maskot/maskot.riv?url'
import berdua from '@/assets/maskot/berdua.svg?url'
import beruangHati from '@/assets/maskot/beruang-hati.svg?url'
import beruangPesan from '@/assets/maskot/beruang-pesan.svg?url'
import kelinciHati from '@/assets/maskot/kelinci-hati.svg?url'
import kelinciPesan from '@/assets/maskot/kelinci-pesan.svg?url'
import { RiveArt } from './RiveArt'

const SCENES = {
  berdua: { src: berdua, w: 240, h: 170 },
  'beruang-hati': { src: beruangHati, w: 200, h: 200 },
  'beruang-pesan': { src: beruangPesan, w: 200, h: 130 },
  'kelinci-hati': { src: kelinciHati, w: 200, h: 200 },
  'kelinci-pesan': { src: kelinciPesan, w: 200, h: 150 },
} as const

export type MaskotScene = keyof typeof SCENES

/** Maskot milik peran ini: pria beruang, wanita kelinci. */
export function maskotFor(side: MemberSide, pose: 'hati' | 'pesan' = 'hati'): MaskotScene {
  return `${side === 'cpw' ? 'kelinci' : 'beruang'}-${pose}`
}

export function Maskot({ scene, className }: { scene: MaskotScene; className?: string }) {
  return <RiveArt file={riv} artboard={scene} {...SCENES[scene]} className={className} />
}
