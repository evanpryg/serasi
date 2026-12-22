/**
 * Alat gambar + gerak bersama untuk aset Rive Serasi (maskot dan bunga undangan).
 * Satu daftar bentuk menghasilkan dua keluaran: artboard .riv (state machine "Gerak", trigger "sapa")
 * dan gambar .svg diam yang sama persis.
 *
 * Nomor type/property mengikuti format biner Rive v7 (rive-runtime: include/rive/generated).
 */
const FPS = 60
const rad = (deg) => (deg * Math.PI) / 180

/** Grup dengan titik putar di (x, y); koordinat anak relatif ke titik itu. */
export const g = (name, x, y, children, { rot = 0, sx = 1, sy = 1, op = 1 } = {}) => ({ t: 'g', name, x, y, rot, sx, sy, op, children: children.flat() })
export const path = (d, fill, stroke = null, sw = 3) => ({ t: 'path', d, fill, stroke, sw })
export const ell = (cx, cy, rx, ry, fill, stroke = null, sw = 3) => ({ t: 'ell', cx, cy, rx, ry, fill, stroke, sw })

/** Gerak: rot dalam derajat (menggantikan), x/y = geseran dari posisi dasar, sx/sy/op = nilai mutlak. */
export const track = (target, prop, keys) => ({ target, prop, keys })
// ---------------------------------------------------------------------------
// Jalur SVG (M L C Z, absolut) -> titik kubik
// ---------------------------------------------------------------------------

function parsePath(d) {
  const tok = d.match(/[MLCZ]|-?\d+(?:\.\d+)?/g)
  const pts = []
  let closed = false
  let i = 0
  let cmd = ''
  const num = () => Number(tok[i++])
  while (i < tok.length) {
    if (/[A-Z]/.test(tok[i])) cmd = tok[i++]
    if (cmd === 'Z') closed = true
    else if (cmd === 'M' || cmd === 'L') pts.push({ x: num(), y: num() })
    else if (cmd === 'C') {
      const prev = pts[pts.length - 1]
      prev.out = [num(), num()]
      const inn = [num(), num()]
      pts.push({ x: num(), y: num(), in: inn })
    }
  }
  const first = pts[0]
  const last = pts[pts.length - 1]
  if (closed && pts.length > 1 && first.x === last.x && first.y === last.y) {
    first.in = last.in
    pts.pop()
  }
  return { pts, closed }
}

// ---------------------------------------------------------------------------
// Keluaran SVG
// ---------------------------------------------------------------------------

const f = (n) => String(Math.round(n * 100) / 100)
const paint = (s) => `fill="${s.fill ?? 'none'}"${s.stroke ? ` stroke="${s.stroke}" stroke-width="${f(s.sw)}" stroke-linecap="round" stroke-linejoin="round"` : ''}`
function svgNode(n) {
  if (n.t === 'path') return `<path d="${n.d}" ${paint(n)}/>`
  if (n.t === 'ell') return `<ellipse cx="${f(n.cx)}" cy="${f(n.cy)}" rx="${n.rx}" ry="${n.ry}" ${paint(n)}/>`
  if (n.op === 0) return ''
  const tf = [`translate(${f(n.x)} ${f(n.y)})`, n.rot ? `rotate(${n.rot})` : '', n.sx !== 1 || n.sy !== 1 ? `scale(${n.sx} ${n.sy})` : ''].filter(Boolean).join(' ')
  return `<g transform="${tf}">${n.children.map(svgNode).join('')}</g>`
}
export const toSvg = (s) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s.w} ${s.h}">${s.nodes.flat().map(svgNode).join('')}</svg>\n`

// ---------------------------------------------------------------------------
// Keluaran .riv
// ---------------------------------------------------------------------------

class Writer {
  bytes = []
  uint(v) {
    let n = v >>> 0
    do {
      const b = n & 0x7f
      n >>>= 7
      this.bytes.push(n ? b | 0x80 : b)
    } while (n)
  }
  raw(buf) {
    this.bytes.push(...buf)
  }
  float(v) {
    const b = Buffer.alloc(4)
    b.writeFloatLE(v)
    this.raw(b)
  }
  str(s) {
    const b = Buffer.from(s, 'utf8')
    this.uint(b.length)
    this.raw(b)
  }
  color(hex) {
    const b = Buffer.alloc(4)
    b.writeUInt32LE((0xff000000 | parseInt(hex.slice(1), 16)) >>> 0)
    this.raw(b)
  }
  /** props: [kunci, jenis, nilai][] */
  object(type, props = []) {
    this.uint(type)
    for (const [key, kind, value] of props) {
      this.uint(key)
      if (kind === 'bool') this.bytes.push(value ? 1 : 0)
      else this[kind](value)
    }
    this.uint(0)
  }
}

const T = {
  backboard: 23, artboard: 1, node: 2, shape: 3, ellipse: 4, straight: 5, cubic: 6, pointsPath: 16, solid: 18, fill: 20, stroke: 24,
  ease: 28, linearAnim: 31, keyedObject: 25, keyedProperty: 26, keyDouble: 30,
  machine: 53, trigger: 58, layer: 57, animState: 61, anyState: 62, entryState: 63, exitState: 64, transition: 65, triggerCondition: 68,
}
const PROP = { x: 13, y: 14, rot: 15, sx: 16, sy: 17, op: 18 }

function writeArtboard(w, scene) {
  w.object(T.artboard, [[4, 'str', scene.name], [7, 'float', scene.w], [8, 'float', scene.h], [236, 'uint', 0]])
  let nextId = 1 // 0 = artboard
  const ids = new Map()
  const add = (type, parent, props = []) => {
    w.object(type, [[5, 'uint', parent], ...props])
    return nextId++
  }

  const addPaint = (shape, n) => {
    if (n.fill) add(T.solid, add(T.fill, shape), [[37, 'color', n.fill]])
    if (n.stroke) add(T.solid, add(T.stroke, shape, [[47, 'float', n.sw], [48, 'uint', 1], [49, 'uint', 1]]), [[37, 'color', n.stroke]])
  }

  const emit = (n, parent) => {
    if (n.t === 'g') {
      const id = add(T.node, parent, [
        [4, 'str', n.name || 'grup'], [PROP.x, 'float', n.x], [PROP.y, 'float', n.y], [PROP.rot, 'float', rad(n.rot)],
        [PROP.sx, 'float', n.sx], [PROP.sy, 'float', n.sy], [PROP.op, 'float', n.op],
      ])
      if (n.name) {
        if (ids.has(n.name)) throw new Error(`${scene.name}: nama ganda "${n.name}"`)
        ids.set(n.name, { id, n })
      }
      // Rive menggambar objek terakhir paling belakang, kebalikan SVG.
      for (const c of [...n.children].reverse()) emit(c, id)
      return
    }
    if (n.t === 'ell') {
      const shape = add(T.shape, parent, [[PROP.x, 'float', n.cx], [PROP.y, 'float', n.cy]])
      add(T.ellipse, shape, [[20, 'float', n.rx * 2], [21, 'float', n.ry * 2]])
      addPaint(shape, n)
      return
    }
    const shape = add(T.shape, parent)
    const { pts, closed } = parsePath(n.d)
    const p = add(T.pointsPath, shape, [[32, 'bool', closed]])
    for (const v of pts) {
      if (!v.in && !v.out) {
        add(T.straight, p, [[24, 'float', v.x], [25, 'float', v.y]])
        continue
      }
      const polar = (c) => (c ? [Math.atan2(c[1] - v.y, c[0] - v.x), Math.hypot(c[0] - v.x, c[1] - v.y)] : [0, 0])
      const [ir, id] = polar(v.in)
      const [or, od] = polar(v.out)
      add(T.cubic, p, [[24, 'float', v.x], [25, 'float', v.y], [84, 'float', ir], [85, 'float', id], [86, 'float', or], [87, 'float', od]])
    }
    addPaint(shape, n)
  }
  for (const n of scene.nodes.flat().reverse()) emit(n, 0)

  // Kurva halus bersama (ease in-out)
  w.object(T.ease, [[63, 'float', 0.42], [64, 'float', 0], [65, 'float', 0.58], [66, 'float', 1]])
  const easeId = nextId++

  const writeAnim = (name, seconds, loop, tracks) => {
    w.object(T.linearAnim, [[55, 'str', name], [56, 'uint', FPS], [57, 'uint', Math.round(seconds * FPS)], [59, 'uint', loop ? 1 : 0]])
    const byTarget = Map.groupBy(tracks.flat(3), (t) => t.target)
    for (const [target, list] of byTarget) {
      const hit = ids.get(target)
      if (!hit) throw new Error(`${scene.name}/${name}: "${target}" tidak ada`)
      w.object(T.keyedObject, [[51, 'uint', hit.id]])
      for (const tr of list) {
        w.object(T.keyedProperty, [[53, 'uint', PROP[tr.prop]]])
        for (const [t, v] of tr.keys) {
          const value = tr.prop === 'rot' ? rad(v) : tr.prop === 'x' || tr.prop === 'y' ? hit.n[tr.prop] + v : v
          w.object(T.keyDouble, [[67, 'uint', Math.round(t * FPS)], [68, 'uint', 2], [69, 'uint', easeId], [70, 'float', value]])
        }
      }
    }
  }
  writeAnim('diam', scene.loop ?? 4, true, scene.idle)
  writeAnim('sapa', scene.hop ?? 1.1, false, scene.sapa)

  // State machine: lapisan 1 = gerak diam berulang; lapisan 2 = menunggu trigger, lompat, lalu menunggu lagi.
  w.object(T.machine, [[55, 'str', 'Gerak']])
  w.object(T.trigger, [[138, 'str', 'sapa']])
  const states = () => [T.anyState, T.entryState, T.exitState]
  w.object(T.layer, [[138, 'str', 'Diam']])
  for (const s of states()) {
    w.object(s)
    if (s === T.entryState) w.object(T.transition, [[151, 'uint', 3]])
  }
  w.object(T.animState, [[149, 'uint', 0]])

  w.object(T.layer, [[138, 'str', 'Sapa']])
  for (const s of states()) {
    w.object(s)
    if (s === T.entryState) {
      w.object(T.transition, [[151, 'uint', 3]])
      w.object(T.triggerCondition, [[155, 'uint', 0]])
    }
  }
  w.object(T.animState, [[149, 'uint', 1]])
  // Selama/selesai melompat: trigger berikutnya mengulang lewat keadaan kembar.
  w.object(T.transition, [[151, 'uint', 4]])
  w.object(T.triggerCondition, [[155, 'uint', 0]])
  w.object(T.animState, [[149, 'uint', 1]])
  w.object(T.transition, [[151, 'uint', 3]])
  w.object(T.triggerCondition, [[155, 'uint', 0]])
}

/** Semua adegan menjadi satu berkas .riv (Buffer). */
export function toRiv(scenes) {
  const w = new Writer()
  w.raw(Buffer.from('RIVE'))
  w.uint(7) // versi mayor
  w.uint(0) // versi minor
  w.uint(0) // id berkas
  w.uint(0) // daftar isi properti kosong: semua properti dikenal runtime v7
  w.object(T.backboard)
  for (const s of scenes) writeArtboard(w, s)
  return Buffer.from(w.bytes)
}
