import { useEffect, useRef } from 'react'

// Port of sphere-orbit-test.html: dotted great circles with the haze keywords
// riding them while the whole sphere turns. Only animates while on screen.
// x right, y up, z toward viewer. speed = deg/s about the normal; label value = start angle in deg.
// All speeds are multiples of 8°/s, so the motion repeats every 45 s.
const RINGS = [
  { n: [-0.15, -0.96, 0.25], speed: 16, labels: { Idea: 131, Experience: 76, 'Design Rules': 257 } },
  { n: [0.37, -0.855, -0.37], speed: 16, labels: { 'UI Design': 323, Prototype: 201, 'AI-assisted': 21 } },
  { n: [0.96, 0.19, 0.2], speed: -8, labels: { 'Claude Design': 349, 'Color Haze': 170 } },
  { n: [0.6, 0.3, 0.74], speed: 8, labels: { 'Your Color': 161, '48 Hours': 341 } },
]
const START = 38 // s into the cycle: nothing overlaps for the first few seconds on screen
const SPIN = { axis: [0.3, 0.92, 0.2], speed: -8 } // the sphere itself, deg/s
const DOTS = 480 // per ring
const BACK = [182, 189, 193]
const FRONT = [17, 17, 19] // label colors on #F5F7F8

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => {
  const l = Math.hypot(...a)
  return a.map((v) => v / l)
}
const along = (a, b, c, s) => a.map((v, i) => v * c + b[i] * s) // a·cos + b·sin
const rad = (deg) => (deg * Math.PI) / 180
const AXIS = unit(SPIN.axis)
function spin(p, a) {
  // rotate p about AXIS by a (Rodrigues)
  const c = Math.cos(a)
  const s = Math.sin(a)
  const k = dot(AXIS, p) * (1 - c)
  const x = cross(AXIS, p)
  return p.map((v, i) => v * c + x[i] * s + AXIS[i] * k)
}
const COS = Array.from({ length: DOTS }, (_, i) => Math.cos((i / DOTS) * 2 * Math.PI))
const SIN = Array.from({ length: DOTS }, (_, i) => Math.sin((i / DOTS) * 2 * Math.PI))

const rings = RINGS.map(({ n, speed, labels }) => {
  n = unit(n)
  const u = unit(cross(n, Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]))
  return {
    u,
    v: cross(n, u),
    speed: rad(speed),
    labels: Object.entries(labels).map(([name, deg]) => ({ name, phase: rad(deg) })),
  }
})
const basesAt = (t) => rings.map((r) => [spin(r.u, rad(SPIN.speed) * t), spin(r.v, rad(SPIN.speed) * t)])
const labelsAt = (t) => {
  const B = basesAt(t)
  return rings.flatMap((r, k) =>
    r.labels.map((l) => {
      const a = l.phase + r.speed * t
      return { name: l.name, p: along(B[k][0], B[k][1], Math.cos(a), Math.sin(a)) }
    })
  )
}

export function HazeSphere({ className }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const cv = canvasRef.current
    const ctx = cv.getContext('2d')
    let S, C, R

    function resize() {
      const d = devicePixelRatio || 1
      S = cv.getBoundingClientRect().width
      C = S / 2
      R = (S / 1.3) * 0.46 // canvas is 130% of the orb
      cv.width = cv.height = Math.round(S * d)
      ctx.setTransform(d, 0, 0, d, 0, 0)
    }

    function draw(t) {
      ctx.clearRect(0, 0, S, S)
      ctx.fillStyle = '#000'
      ctx.globalAlpha = 0.35 // silhouette outline: a true circle that never tilts
      for (let i = 0; i < DOTS; i++) ctx.fillRect(C + COS[i] * R - 0.6, C + SIN[i] * R - 0.6, 1.2, 1.2)
      for (const [u, v] of basesAt(t))
        for (let i = 0; i < DOTS; i++) {
          const p = along(u, v, COS[i], SIN[i])
          ctx.globalAlpha = 0.1 + 0.55 * ((p[2] + 1) / 2) // back faint, front dark
          ctx.fillRect(C + p[0] * R - 0.6, C - p[1] * R - 0.6, 1.2, 1.2)
        }
      ctx.globalAlpha = 1
      ctx.font = `600 ${Math.round(R * 0.05)}px 'Pretendard Variable', sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      labelsAt(t)
        .sort((a, b) => a.p[2] - b.p[2]) // back labels first
        .forEach(({ name, p }) => {
          const k = Math.min(1, Math.max(0, (p[2] + 0.2) / 0.4)) // cool gray (back) → near-black (front)
          ctx.fillStyle = `rgb(${BACK.map((c, i) => Math.round(c + (FRONT[i] - c) * k)).join(' ')})`
          ctx.fillText(name, C + p[0] * R, C - p[1] * R)
        })
    }

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let elapsed = 0 // only counts time on screen, so it picks up where it left off
    let last = null
    let raf = 0
    const frame = (now) => {
      if (last !== null) elapsed += (now - last) / 1000
      last = now
      draw(START + elapsed)
      raf = requestAnimationFrame(frame)
    }

    const ro = new ResizeObserver(() => {
      resize()
      draw(START + elapsed)
    })
    ro.observe(cv)
    document.fonts.ready.then(() => draw(START + elapsed))

    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf)
      last = null
      if (entry.isIntersecting && !still) raf = requestAnimationFrame(frame)
    })
    io.observe(cv)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
    }
  }, [])

  return (
    <div className={className}>
      <canvas ref={canvasRef} />
    </div>
  )
}
