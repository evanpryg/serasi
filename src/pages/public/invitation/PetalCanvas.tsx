/**
 * Latar 3D undangan digital (three.js): kelopak mawar berjatuhan + bokeh emas.
 * Komponen ini berada di chunk halaman undangan saja sehingga three.js tidak
 * membebani halaman lain. Menghormati preferensi "kurangi gerakan".
 */
import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const PETAL_COUNT = 140
const BOKEH_COUNT = 90

/** Tekstur kelopak: gradasi lembut bentuk tetes/elips digambar di canvas (tanpa file aset). */
function petalTexture(): THREE.CanvasTexture {
  const size = 128
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(size * 0.5, size * 0.42, size * 0.05, size * 0.5, size * 0.5, size * 0.5)
  g.addColorStop(0, 'rgba(255, 214, 227, 0.95)')
  g.addColorStop(0.55, 'rgba(240, 168, 192, 0.85)')
  g.addColorStop(1, 'rgba(214, 120, 152, 0)')
  ctx.fillStyle = g
  // Bentuk kelopak: dua kurva bezier membentuk tetes
  ctx.beginPath()
  ctx.moveTo(size * 0.5, size * 0.06)
  ctx.bezierCurveTo(size * 0.95, size * 0.3, size * 0.88, size * 0.85, size * 0.5, size * 0.96)
  ctx.bezierCurveTo(size * 0.12, size * 0.85, size * 0.05, size * 0.3, size * 0.5, size * 0.06)
  ctx.fill()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Tekstur titik cahaya (bokeh) emas. */
function bokehTexture(): THREE.CanvasTexture {
  const size = 64
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(236, 204, 144, 0.9)')
  g.addColorStop(0.4, 'rgba(226, 185, 120, 0.35)')
  g.addColorStop(1, 'rgba(226, 185, 120, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

type Petal = {
  pos: THREE.Vector3
  rot: THREE.Euler
  rotSpeed: THREE.Vector3
  fall: number
  sway: number
  phase: number
  scale: number
}

const AREA = { x: 16, y: 13, z: 7 }

export function PetalCanvas({ className }: { className?: string }) {
  const mountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100)
    camera.position.set(0, 0, 18)

    // --- Kelopak (InstancedMesh agar murah) -------------------------------
    const petalGeo = new THREE.PlaneGeometry(0.55, 0.72)
    const petalTex = petalTexture()
    const petalMat = new THREE.MeshBasicMaterial({
      map: petalTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      opacity: 0.9,
    })
    const petals = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT)
    petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(petals)

    const rand = (min: number, max: number) => min + Math.random() * (max - min)
    const items: Petal[] = Array.from({ length: PETAL_COUNT }, () => ({
      pos: new THREE.Vector3(rand(-AREA.x, AREA.x), rand(-AREA.y, AREA.y), rand(-AREA.z, AREA.z)),
      rot: new THREE.Euler(rand(0, Math.PI * 2), rand(0, Math.PI * 2), rand(0, Math.PI * 2)),
      rotSpeed: new THREE.Vector3(rand(0.3, 1.2), rand(0.3, 1.2), rand(0.2, 0.8)),
      fall: rand(0.55, 1.5),
      sway: rand(0.4, 1.3),
      phase: rand(0, Math.PI * 2),
      scale: rand(0.5, 1.15),
    }))

    const dummy = new THREE.Object3D()
    function placePetals(t: number) {
      for (let i = 0; i < items.length; i++) {
        const p = items[i]!
        dummy.position.set(p.pos.x + Math.sin(t * p.sway + p.phase) * 1.1, p.pos.y, p.pos.z)
        dummy.rotation.set(p.rot.x + t * p.rotSpeed.x, p.rot.y + t * p.rotSpeed.y, p.rot.z + t * p.rotSpeed.z)
        dummy.scale.setScalar(p.scale)
        dummy.updateMatrix()
        petals.setMatrixAt(i, dummy.matrix)
      }
      petals.instanceMatrix.needsUpdate = true
    }

    // --- Bokeh emas (Points) ----------------------------------------------
    const bokehGeo = new THREE.BufferGeometry()
    const positions = new Float32Array(BOKEH_COUNT * 3)
    for (let i = 0; i < BOKEH_COUNT; i++) {
      positions[i * 3] = rand(-AREA.x, AREA.x)
      positions[i * 3 + 1] = rand(-AREA.y, AREA.y)
      positions[i * 3 + 2] = rand(-AREA.z - 3, AREA.z)
    }
    bokehGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const bokehTex = bokehTexture()
    const bokehMat = new THREE.PointsMaterial({
      map: bokehTex,
      size: 0.8,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.8,
      sizeAttenuation: true,
    })
    const bokeh = new THREE.Points(bokehGeo, bokehMat)
    scene.add(bokeh)

    // --- Parallax halus mengikuti kursor/sentuhan --------------------------
    const target = { x: 0, y: 0 }
    function onPointer(e: PointerEvent) {
      target.x = (e.clientX / window.innerWidth - 0.5) * 1.6
      target.y = (e.clientY / window.innerHeight - 0.5) * 1.1
    }
    window.addEventListener('pointermove', onPointer, { passive: true })

    function resize() {
      const w = mount!.clientWidth
      const h = mount!.clientHeight
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(mount)

    const clock = new THREE.Clock()
    let frame = 0
    let disposed = false

    function tick() {
      if (disposed) return
      const t = clock.getElapsedTime()
      const dt = Math.min(clock.getDelta() + 0.016, 0.05)

      for (const p of items) {
        p.pos.y -= p.fall * dt
        if (p.pos.y < -AREA.y) {
          p.pos.y = AREA.y
          p.pos.x = rand(-AREA.x, AREA.x)
        }
      }
      placePetals(t)
      bokeh.rotation.y = t * 0.02

      camera.position.x += (target.x - camera.position.x) * 0.03
      camera.position.y += (-target.y - camera.position.y) * 0.03
      camera.lookAt(0, 0, 0)

      renderer.render(scene, camera)
      frame = requestAnimationFrame(tick)
    }

    if (reduce) {
      // Tanpa animasi: render satu kali sebagai latar statis.
      placePetals(0)
      renderer.render(scene, camera)
    } else {
      frame = requestAnimationFrame(tick)
    }

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      ro.disconnect()
      window.removeEventListener('pointermove', onPointer)
      petalGeo.dispose()
      petalMat.dispose()
      petalTex.dispose()
      bokehGeo.dispose()
      bokehMat.dispose()
      bokehTex.dispose()
      renderer.dispose()
      mount.removeChild(renderer.domElement)
    }
  }, [])

  return <div ref={mountRef} aria-hidden className={className} style={{ position: 'fixed', inset: 0, pointerEvents: 'none' }} />
}
