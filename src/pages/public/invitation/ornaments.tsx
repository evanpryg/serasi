/**
 * Ornamen SVG tema "vintage Jawa" untuk undangan digital:
 * pemandangan bergaya gravur (gunung, pohon palem, atap joglo), pepohonan
 * hijau tua di tepi, mawar merah, dan buket bunga. Semua digambar sendiri —
 * meniru nuansa contoh, bukan menyalin asetnya.
 */

const INK = '#8a7355'
const INK_SOFT = '#b5a183'
const GREEN = '#36422e'
const GREEN_SOFT = '#4c5a40'
const ROSE = '#9c2733'
const ROSE_DARK = '#6d1722'
const CREAM = '#f1e4c6'
const GOLD = '#b08d57'

/** Bunga mawar kecil (spiral). */
export function Rose({ size = 36, className = '', tone = ROSE }: { size?: number; className?: string; tone?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="15" fill={tone} />
      <path
        d="M24 24c3-4-3-8-6-3s1 9 6 8 8-6 4-11-11-4-14 1-2 12 4 15 14 1 17-5-1-14-8-15"
        fill="none"
        stroke={ROSE_DARK}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Bunga krem lima kelopak. */
export function Blossom({ size = 30, className = '', tone = CREAM }: { size?: number; className?: string; tone?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden>
      {[0, 72, 144, 216, 288].map((r) => (
        <ellipse key={r} cx="20" cy="11" rx="6" ry="9" fill={tone} stroke="#d8c49a" strokeWidth="1" transform={`rotate(${r} 20 20)`} />
      ))}
      <circle cx="20" cy="20" r="4.5" fill="#c99a3f" />
    </svg>
  )
}

/** Daun hijau sederhana. */
function Leaf({ x, y, rotate = 0, scale = 1, tone = GREEN_SOFT }: { x: number; y: number; rotate?: number; scale?: number; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
      <path d="M0 0c10-14 26-16 36-10C30 2 14 8 0 0Z" fill={tone} />
      <path d="M2 -1c10-8 22-11 32-8" fill="none" stroke="#2c3725" strokeWidth="1.4" />
    </g>
  )
}

/** Buket bunga: mawar merah + bunga krem + daun. Dipakai di atas kartu & judul. */
export function Bouquet({ width = 150, className = '' }: { width?: number; className?: string }) {
  return (
    <svg width={width} viewBox="0 0 180 110" className={className} aria-hidden>
      <Leaf x={28} y={62} rotate={-30} />
      <Leaf x={120} y={40} rotate={12} />
      <Leaf x={116} y={78} rotate={38} tone={GREEN} />
      <Leaf x={40} y={86} rotate={200} tone={GREEN} />
      {/* ranting titik-titik (baby's breath) */}
      {[
        [16, 38], [26, 24], [40, 16], [148, 30], [160, 46], [154, 64], [90, 8], [112, 14],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="3" fill="#efe3c2" stroke="#cdb98c" strokeWidth="1" />
      ))}
      <g transform="translate(36 30)">
        <Rose size={44} tone="#b24a37" />
      </g>
      <g transform="translate(96 44)">
        <Rose size={40} />
      </g>
      <g transform="translate(66 10)">
        <Blossom size={40} />
      </g>
      <g transform="translate(118 20)">
        <Blossom size={30} tone="#f7f0dd" />
      </g>
      <g transform="translate(58 58)">
        <Blossom size={26} tone="#e8d5e2" />
      </g>
    </svg>
  )
}

/** Gerumbul mawar untuk sudut bawah layar / kartu. */
export function RoseCluster({ width = 170, className = '', flip = false }: { width?: number; className?: string; flip?: boolean }) {
  return (
    <svg width={width} viewBox="0 0 200 120" className={className} style={flip ? { transform: 'scaleX(-1)' } : undefined} aria-hidden>
      <Leaf x={30} y={84} rotate={-18} scale={1.2} tone={GREEN} />
      <Leaf x={120} y={96} rotate={16} scale={1.1} />
      <Leaf x={70} y={104} rotate={190} scale={0.9} tone={GREEN} />
      <g transform="translate(18 44)"><Rose size={52} /></g>
      <g transform="translate(66 62)"><Rose size={62} tone="#8f1f2c" /></g>
      <g transform="translate(126 52)"><Rose size={46} tone="#b24a37" /></g>
      <g transform="translate(104 24)"><Blossom size={36} /></g>
      <g transform="translate(160 76)"><Blossom size={30} tone="#f7f0dd" /></g>
    </svg>
  )
}

/** Pohon rindang gaya gravur (hijau tua) untuk tepi halaman. */
export function EtchTree({ width = 130, className = '', tone = GREEN }: { width?: number; className?: string; tone?: string }) {
  return (
    <svg width={width} viewBox="0 0 140 220" className={className} aria-hidden>
      <path d="M66 218V120l-10-24m10 40-16-18m16 2 14-20" stroke="#273020" strokeWidth="5" fill="none" strokeLinecap="round" />
      {(
        [
          [48, 60, 34], [86, 48, 30], [66, 30, 28], [36, 92, 26], [100, 84, 28], [66, 74, 32],
        ] as [number, number, number][]
      ).map(([cx, cy, r], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r={r} fill={tone} />
          <path
            d={`M${cx - r * 0.7} ${cy} q ${r * 0.35} ${-r * 0.5} ${r * 0.8} ${-r * 0.2} q ${r * 0.5} ${r * 0.25} ${r * 0.6} ${r * 0.55}`}
            fill="none"
            stroke="#22291b"
            strokeWidth="1.6"
            opacity="0.7"
          />
        </g>
      ))}
    </svg>
  )
}

/** Pohon palem siluet sepia. */
export function Palm({ width = 90, className = '', tone = '#5d6b50' }: { width?: number; className?: string; tone?: string }) {
  return (
    <svg width={width} viewBox="0 0 120 160" className={className} aria-hidden>
      <path d="M60 158c2-40 0-78-6-104" stroke="#4a3b2a" strokeWidth="5" fill="none" strokeLinecap="round" />
      <g fill="none" stroke={tone} strokeWidth="5" strokeLinecap="round">
        <path d="M54 54C36 44 18 44 6 52" />
        <path d="M54 52C44 36 30 28 14 26" />
        <path d="M55 50C52 32 58 16 70 6" />
        <path d="M56 52C66 38 82 30 100 30" />
        <path d="M56 54C74 46 94 48 108 58" />
        <path d="M55 56C70 60 84 70 90 84" />
        <path d="M54 56C40 60 28 70 22 84" />
      </g>
    </svg>
  )
}

/**
 * Pemandangan gravur: langit, gunung, sawah, palem & atap joglo.
 * Dipakai sebagai latar lembut di belakang isi undangan.
 */
export function EtchScene({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 800 520" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden>
      {/* garis-garis langit */}
      <g stroke={INK_SOFT} strokeWidth="1" opacity="0.35">
        {[40, 58, 76, 94, 112].map((y) => (
          <path key={y} d={`M80 ${y} H 720`} strokeDasharray="90 26 40 30" />
        ))}
      </g>
      {/* awan */}
      <g fill="none" stroke={INK_SOFT} strokeWidth="2" opacity="0.5">
        <path d="M170 90c10-18 38-20 48-6 14-10 36-2 36 12H160" />
        <path d="M560 60c8-14 30-16 38-5 11-8 29-1 29 10H552" />
      </g>
      {/* gunung jauh */}
      <path d="M0 240 L170 130 L300 230 L430 110 L560 225 L690 150 L800 235 V300 H0 Z" fill="#cdb995" opacity="0.55" />
      <g stroke={INK} strokeWidth="1.4" opacity="0.5" fill="none">
        <path d="M430 110 L380 190 M430 110 L470 185 M170 130 L130 190 M170 130 L215 195 M690 150 L655 200 M690 150 L725 200" />
      </g>
      {/* bukit tengah dengan arsir */}
      <path d="M0 320 Q 200 250 400 310 T 800 305 V 380 H 0 Z" fill="#c2ab83" opacity="0.6" />
      <g stroke={INK} strokeWidth="1" opacity="0.45">
        {[322, 334, 346, 358].map((y) => (
          <path key={y} d={`M0 ${y} Q 200 ${y - 44} 400 ${y - 6} T 800 ${y - 10}`} fill="none" />
        ))}
      </g>
      {/* sawah / lembah */}
      <g stroke={INK} strokeWidth="1.1" opacity="0.4">
        {[392, 406, 420, 434, 448].map((y, i) => (
          <path key={y} d={`M${40 + i * 30} ${y} H ${760 - i * 30}`} strokeDasharray="26 10" />
        ))}
      </g>
      {/* palem kiri-kanan */}
      <g opacity="0.9">
        <g transform="translate(60 300) scale(1.05)"><PalmPaths /></g>
        <g transform="translate(600 290) scale(1.15)"><PalmPaths /></g>
      </g>
      {/* atap joglo */}
      <g transform="translate(400 520)">
        <path d="M-210 0 L-170 -86 Q 0 -128 170 -86 L210 0 Z" fill="#8a6f4e" />
        <path d="M-170 -86 Q 0 -128 170 -86" fill="none" stroke="#5f4a31" strokeWidth="4" />
        <g stroke="#6d5637" strokeWidth="1.6" opacity="0.8">
          {[-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150].map((x) => (
            <path key={x} d={`M${x * 0.82} -88 L ${x} 0`} fill="none" />
          ))}
          {[-66, -44, -22].map((y) => (
            <path key={y} d={`M${-210 + (-y / 86) * -40 - 40} ${y} H ${210 - (-y / 86) * -40 + 40}`} fill="none" opacity="0.6" />
          ))}
        </g>
      </g>
    </svg>
  )
}

/** Path palem mentah untuk dipakai di dalam EtchScene. */
function PalmPaths() {
  return (
    <g>
      <path d="M60 220c2-50 0-98-6-130" stroke="#4a3b2a" strokeWidth="6" fill="none" strokeLinecap="round" />
      <g fill="none" stroke="#5d6b50" strokeWidth="6" strokeLinecap="round">
        <path d="M54 88C36 78 18 78 6 86" />
        <path d="M54 86C44 70 30 62 14 60" />
        <path d="M55 84C52 66 58 50 70 40" />
        <path d="M56 86C66 72 82 64 100 64" />
        <path d="M56 88C74 80 94 82 108 92" />
        <path d="M55 90C70 94 84 104 90 118" />
        <path d="M54 90C40 94 28 104 22 118" />
      </g>
    </g>
  )
}

/** Sudut pigura emas berukir untuk sampul. */
export function OrnateCorner({ size = 110, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-hidden>
      <g fill="none" stroke={GOLD} strokeWidth="5" strokeLinecap="round">
        <path d="M8 116V34Q8 8 34 8H116" />
        <path d="M22 116V44Q22 22 44 22H116" strokeWidth="2.5" />
      </g>
      <g fill="none" stroke={GOLD} strokeWidth="3" strokeLinecap="round">
        <path d="M34 36c-8 10-2 22 8 22s16-10 10-18-16-6-18 4" />
        <path d="M60 22c6 8 16 8 22 2M22 60c8 6 8 16 2 22" />
      </g>
      <circle cx="36" cy="36" r="4" fill={GOLD} />
    </svg>
  )
}

/** Pembatas bunga kecil (judul bagian). */
export function FloralDivider({ className = '' }: { className?: string }) {
  return (
    <svg width="180" height="26" viewBox="0 0 180 26" className={className} aria-hidden>
      <g stroke="#b08d57" strokeWidth="1.6" fill="none" strokeLinecap="round">
        <path d="M6 13h56M118 13h56" />
        <path d="M62 13c6-6 12-6 16 0M102 13c-6 6-12 6-16 0" opacity="0.8" />
      </g>
      <g transform="translate(78 1)">
        <Blossom size={24} />
      </g>
    </svg>
  )
}
