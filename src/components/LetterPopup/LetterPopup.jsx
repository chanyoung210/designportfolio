import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import s from './LetterPopup.module.css'

// Wax seal outline: a slightly lumpy circle in a 48x48 box.
const WAX =
  'M' +
  Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2
    const r = 21 + 1.3 * Math.sin(a * 5 + 0.6) + 0.8 * Math.sin(a * 11)
    return `${(24 + Math.cos(a) * r).toFixed(2)} ${(24 + Math.sin(a) * r).toFixed(2)}`
  }).join('L') +
  'Z'
const SPARKLE = 'M24 14c.9 7 3 9.1 10 10-7 .9-9.1 3-10 10-.9-7-3-9.1-10-10 7-.9 9.1-3 10-10z'

// The original bunny (not a licensed character): mochi body, red scarf. Drawn twice: in the letter, and
// tucked behind the envelope. Its part classes are GSAP targets, so look them up inside a given bunny.
function BunnyArt({ className }) {
  return (
    <svg className={className} viewBox="0 0 60 64" aria-hidden="true">
      <g className={s.bunBody}>
        <g className={s.earL}>
          <ellipse cx="21" cy="15" rx="5.5" ry="13" transform="rotate(-12 21 15)" fill="#f5f5f0" />
          <ellipse cx="21" cy="16" rx="2.3" ry="8.5" transform="rotate(-12 21 15)" fill="#ffc9d6" />
        </g>
        <g className={s.earR}>
          <g className={s.twitch}>
            <ellipse cx="39" cy="15" rx="5.5" ry="13" transform="rotate(12 39 15)" fill="#f5f5f0" />
            <ellipse cx="39" cy="16" rx="2.3" ry="8.5" transform="rotate(12 39 15)" fill="#ffc9d6" />
          </g>
        </g>
        <path d="M8 45C8 31 18 25 30 25s22 6 22 20c0 10-8 15-22 15S8 55 8 45z" fill="#f5f5f0" />
        <path d="M12 47q18 8 36 0v5q-18 8-36 0z" fill="#e5484d" />
        <path d="M38 52l3 9 5-2-2-8z" fill="#c4363b" />
        <g className={s.look}>
          <g className={s.eyes} fill="#1c1c1c">
            <ellipse cx="23" cy="38" rx="1.9" ry="2.3" />
            <ellipse cx="37" cy="38" rx="1.9" ry="2.3" />
          </g>
          <g className={s.eyesClosed} fill="none" stroke="#1c1c1c" strokeWidth="1.3" strokeLinecap="round">
            <path d="M20.6 38q2.4 2.2 4.8 0" />
            <path d="M34.6 38q2.4 2.2 4.8 0" />
          </g>
        </g>
        <g className={s.cheeks} fill="#ffb3c7">
          <ellipse cx="18.5" cy="42" rx="3" ry="1.7" />
          <ellipse cx="41.5" cy="42" rx="3" ry="1.7" />
        </g>
        <path d="M28 41.6q2 1.6 4 0" fill="none" stroke="#1c1c1c" strokeWidth="1.2" strokeLinecap="round" />
        <g fill="#f0f0ea" stroke="#c9c9bf" strokeWidth=".9">
          <ellipse className={s.armL} cx="8" cy="48" rx="4.6" ry="3.2" />
          <ellipse className={s.armR} cx="52" cy="48" rx="4.6" ry="3.2" />
        </g>
        <ellipse cx="23" cy="60" rx="5" ry="2.6" fill="#e4e4dc" />
        <ellipse cx="37" cy="60" rx="5" ry="2.6" fill="#e4e4dc" />
      </g>
    </svg>
  )
}

// Year-end letter. An envelope lands bottom-right after the hero intro and wiggles. Opening it grows
// the letter into a card: a particle tree builds top → down, an original bunny hops in and tosses the
// star onto the tip, then waves. Hovering its head pets it; afterwards it reaches for the pointer.
// Closing marks `storageKey` so it only greets a visitor once.
export function LetterPopup({ storageKey }) {
  const root = useRef(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const el = root.current
    const $ = (k) => el.querySelector('.' + s[k])
    const ac = new AbortController()
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: ac.signal })
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const anims = [] // timelines we start; reduced motion plays them near-instantly
    const track = (a) => (anims.push(a.timeScale(reduce ? 20 : 1)), a)

    const env = $('env'), flap = $('envFlap'), seal = $('envSeal'), letter = $('envLetter')
    const backdrop = $('backdrop'), wrap = $('dialogWrap'), card = $('card'), closeBtn = $('close')
    const scene = $('scene'), canvas = scene.querySelector('canvas'), ctx = canvas.getContext('2d')
    const topStar = $('topStar'), bunny = $('bunny')
    const part = (k, root = bunny) => root.querySelector('.' + s[k]) // bunny parts exist twice (letter + envelope)
    const body = part('bunBody'), look = part('look')
    const earL = part('earL'), earR = part('earR'), armL = part('armL'), armR = part('armR')

    /* ---------- tree particles (cone of glowing dots, additive blend so no depth sort) ---------- */
    const MINT = '109,255,184', WHITE = '245,245,240', RED = '240,78,84', GOLD = '255,204,102', PINK = '255,150,190'
    const TAU = Math.PI * 2, TILT = 0.18, rnd = Math.random
    const sprites = {}
    for (const c of [MINT, WHITE, RED, GOLD, PINK]) {
      const cv = document.createElement('canvas')
      cv.width = cv.height = 64
      const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
      gr.addColorStop(0, `rgba(${c},1)`)
      gr.addColorStop(0.18, `rgba(${c},.85)`)
      gr.addColorStop(0.4, `rgba(${c},.22)`)
      gr.addColorStop(1, `rgba(${c},0)`)
      g.fillStyle = gr
      g.fillRect(0, 0, 64, 64)
      sprites[c] = cv
    }
    // h: 0 base → 1 tip, r: 0..1 of base radius, a: angle
    const pts = []
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 260; i++) { // two garland spirals
        const h = i / 260
        pts.push({ h, r: (1 - h) * (0.97 + rnd() * 0.06), a: h * 5.5 * TAU + k * Math.PI, s: 9, c: k ? WHITE : MINT, o: 1 })
      }
    for (let i = 0; i < 650; i++) { // body, denser near the base
      const h = 1 - Math.sqrt(rnd())
      pts.push({ h, r: (1 - h) * (0.55 + 0.45 * rnd()), a: rnd() * TAU, s: 4 + rnd() * 3, c: rnd() < 0.7 ? MINT : WHITE, o: 0.55 })
    }
    for (let i = 0; i < 40; i++) { // twinkling lights
      const h = rnd() * 0.85
      pts.push({ h, r: (1 - h) * 0.95, a: rnd() * TAU, s: 13, c: WHITE, o: 1, tw: rnd() * TAU })
    }
    for (let i = 0; i < 120; i++) pts.push({ h: 0, r: 1.05 + rnd() * 0.35, a: rnd() * TAU, s: 4, c: WHITE, o: 0.35 }) // floor ring
    const baubles = Array.from({ length: 22 }, (_, i) => { // solid ornaments on the surface
      const h = 0.08 + (i / 22) * 0.78
      return { h, r: (1 - h) * 1.02, a: i * 2.4, c: i % 3 ? RED : GOLD }
    })
    const snow = Array.from({ length: 45 }, () => ({ x: rnd(), y: rnd(), v: 0.03 + rnd() * 0.05, s: 3 + rnd() * 3, ph: rnd() * TAU }))
    // backdrop snow: bigger flakes fall faster, for a little depth (v = screen heights per second)
    const bgSnow = Array.from({ length: 140 }, () => {
      const s = 3 + rnd() * 6
      return { x: rnd(), y: rnd(), s, v: 0.015 + s * 0.006, ph: rnd() * TAU, o: 0.2 + rnd() * 0.35 }
    })
    const sparks = []
    const tree = { p: 0, star: 0 } // tweened by GSAP
    const S = {}

    function layoutScene() {
      S.w = scene.clientWidth
      S.h = scene.clientHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = S.w * dpr
      canvas.height = S.h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalCompositeOperation = 'lighter'
      S.cx = S.w * 0.42; S.baseY = S.h * 0.86; S.TH = S.h * 0.68; S.R = S.TH * 0.4; S.topY = S.baseY - S.TH
      S.bx = S.cx + S.R * 0.8; S.by = S.baseY - 58
      gsap.set(topStar, { left: S.cx - 14, top: S.topY - 14 })
      gsap.set(bunny, { left: S.bx, top: S.by })
    }

    function sprite(c, x, y, size, alpha, g = ctx) {
      g.globalAlpha = alpha
      g.drawImage(sprites[c], x - size / 2, y - size / 2, size, size)
    }

    let raf = 0, last = 0, rot = 0
    // top → bottom build: the tip shows first, the floor ring last; points drop into place
    function place(p, g) {
      p.v = Math.min(1, (g * 1.3 - (1 - p.h)) / 0.3)
      if (p.v <= 0) return false
      const a = p.a + rot, z = Math.sin(a)
      p.d = (z + 1) / 2 // 0 back, 1 front
      p.x = S.cx + Math.cos(a) * p.r * S.R
      p.y = S.baseY - p.h * S.TH + z * p.r * S.R * TILT - (1 - p.v) * 10
      return true
    }
    function loop(t) {
      const dt = reduce ? 0 : Math.min(0.05, (t - (last || t)) / 1000)
      last = t
      rot += dt * 0.5
      const g = tree.p
      ctx.clearRect(0, 0, S.w, S.h)
      sky.draw(t, dt) // first, so the tree and its solid baubles sit in front
      sprite(MINT, S.cx, S.baseY - S.TH * 0.45, S.TH * 1.7, 0.12 * g)
      for (const p of pts) {
        if (!place(p, g)) continue
        const tw = p.tw === undefined ? 1 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.003 + p.tw))
        sprite(p.c, p.x, p.y, p.s * (0.6 + 0.7 * p.d), p.o * p.v * (0.2 + 0.8 * p.d) * tw)
      }
      const shown = baubles.filter((p) => place(p, g))
      for (const p of shown) sprite(p.c, p.x, p.y, 22 * (0.6 + 0.6 * p.d), 0.5 * p.v * (0.15 + 0.85 * p.d))
      ctx.globalCompositeOperation = 'source-over' // solid bead + highlight over the glow
      for (const p of shown) {
        const k = 0.7 + 0.5 * p.d
        ctx.globalAlpha = p.v * (0.25 + 0.75 * p.d)
        ctx.fillStyle = `rgb(${p.c})`
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.8 * k, 0, TAU); ctx.fill()
        ctx.fillStyle = '#fff'
        ctx.beginPath(); ctx.arc(p.x - k, p.y - k, 0.9 * k, 0, TAU); ctx.fill()
      }
      ctx.globalCompositeOperation = 'lighter'
      if (tree.star) sprite(MINT, S.cx, S.topY, 90, 0.5 * tree.star * (0.85 + 0.15 * Math.sin(t * 0.004)))
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]
        p.vy += 120 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.2
        if (p.life <= 0) { sparks.splice(i, 1); continue }
        sprite(p.c, p.x, p.y, 3 + 6 * p.life, p.life)
      }
      for (const f of snow) {
        f.y += f.v * dt
        if (f.y > 1.05) f.y = -0.05
        sprite(WHITE, f.x * S.w + Math.sin(t * 0.0008 + f.ph) * 8, f.y * S.h, f.s, 0.35 * Math.min(1, g * 2))
      }
      fctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
      for (const f of bgSnow) { // backdrop snow behind the card
        f.y += f.v * dt
        if (f.y > 1.03) { f.y = -0.03; f.x = rnd() }
        sprite(WHITE, f.x * window.innerWidth + Math.sin(t * 0.0006 + f.ph) * 14, f.y * window.innerHeight, f.s, f.o, fctx)
      }
      bg.draw(t, dt)
      if (state === 'open' && t >= nextBg) { bg.launch(); nextBg = t + 1400 + rnd() * 2200 }
      if (state === 'open' && t >= nextSky) { sky.launch(); nextSky = t + 1100 + rnd() * 1700 }
      raf = requestAnimationFrame(loop)
    }

    /* ---------- fireworks (none for reduced motion): a big show on the backdrop around the card,
       a small one in the tree's night sky ---------- */
    const fw = backdrop.querySelector('canvas'), fctx = fw.getContext('2d')
    const SHELLS = [MINT, RED, GOLD, WHITE]
    function sizeFireworks() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5) // full-screen canvas: cap the pixel count
      fw.width = window.innerWidth * dpr
      fw.height = window.innerHeight * dpr
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      fctx.globalCompositeOperation = 'lighter'
    }
    // Shaped bursts: unit-size outlines (y down). Each spark flies out to one point; with drag it stops
    // right on the outline, and low gravity holds the shape a moment before it droops.
    const outline = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU))
    const tag = (role) => (p) => [...p, role]
    const arc = (m, f) => Array.from({ length: m }, (_, i) => f(i / (m - 1)))
    const dot = (cx, cy, r, m, role) => Array.from({ length: m }, (_, i) => { // small filled blob (sunflower spiral)
      const a = i * 2.4, d = r * Math.sqrt(i / m)
      return [cx + Math.cos(a) * d, cy + Math.sin(a) * d, role]
    })
    const heartAt = (k) => (t) => [ // classic heart curve, roughly centred, scaled by k
      k * Math.sin(t) ** 3,
      k * (-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 - 0.15),
    ]
    // Third value of a point is its role (see ROLE); none = plain outline in the shell colour.
    // Heart and bunny are the rich ones; star, ring and peony stay plain on purpose.
    const SHAPES = {
      heart: (n) => [ // double edge, a white heart inside, gold glitter filling it
        ...outline(n, heartAt(1)).map(tag('line')),
        ...outline(Math.round(n * 0.6), heartAt(0.9)).map(tag('line')),
        ...outline(Math.round(n * 0.5), heartAt(0.55)).map(tag('inner')),
        ...Array.from({ length: Math.round(n * 0.5) }, () => [...heartAt(0.85 * Math.sqrt(rnd()))(rnd() * TAU), 'glitter']),
      ],
      star: (n) => Array.from({ length: n }, (_, i) => { // 5 points, edges sampled evenly
        const s = (i / n) * 10, k = s | 0, f = s - k
        const v = (j) => { const a = -Math.PI / 2 + (j * Math.PI) / 5, r = j % 2 ? 0.42 : 1; return [Math.cos(a) * r, Math.sin(a) * r] }
        const [x0, y0] = v(k), [x1, y1] = v(k + 1)
        return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]
      }),
      bunny: (n) => { // the letter's bunny: mochi face, tall tilted ears with pink insides, eyes, cheeks, smile, red scarf
        const inFace = ([x, y]) => (x / 0.66) ** 2 + ((y - 0.3) / 0.5) ** 2 < 1
        const ear = (sd, rx, ry) => (t) => { // ellipse leaning outward
          const a = sd * 0.18, x = Math.cos(t) * rx, y = Math.sin(t) * ry
          return [sd * 0.27 + x * Math.cos(a) - y * Math.sin(a), -0.5 + x * Math.sin(a) + y * Math.cos(a)]
        }
        return [
          ...outline(Math.round(n * 0.6), (t) => [Math.cos(t) * 0.66, 0.3 + Math.sin(t) * 0.5]).map(tag('line')),
          ...[-1, 1].flatMap((sd) => outline(Math.round(n * 0.3), ear(sd, 0.15, 0.5)).filter((p) => !inFace(p)).map(tag('line'))),
          ...[-1, 1].flatMap((sd) => outline(Math.round(n * 0.14), ear(sd, 0.06, 0.32)).filter((p) => !inFace(p)).map(tag('pink'))),
          ...[-1, 1].flatMap((sd) => dot(sd * 0.25, 0.2, 0.05, 7, 'eye')),
          ...[-1, 1].flatMap((sd) => dot(sd * 0.43, 0.42, 0.08, 9, 'pink')), // cheeks
          ...arc(7, (u) => [(u - 0.5) * 0.16, 0.38 + Math.sin(u * Math.PI) * 0.05, 'line']), // smile
          ...[0, 0.08].flatMap((dy) => arc(Math.round(n * 0.18), (u) => { // scarf hugging the chin
            const a = Math.PI * (0.1 + 0.8 * u)
            return [Math.cos(a) * 0.62, 0.7 + dy + Math.sin(a) * 0.22, 'red']
          })),
          ...arc(6, (u) => [0.34 + u * 0.1, 0.92 + u * 0.24, 'red']), // scarf tail
          ...Array.from({ length: Math.round(n * 0.15) }, () => { // a little glitter inside the face
            const a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.85
            return [Math.cos(a) * 0.66 * d, 0.3 + Math.sin(a) * 0.5 * d, 'glitter']
          }),
        ]
      },
    }
    const ROLE = { // role → [colour (null = the shell's), size ×, twinkle chance]
      line: [null, 1, 0.15], inner: [WHITE, 0.9, 0.3], glitter: [GOLD, 0.55, 0.8],
      eye: [MINT, 1.6, 0], pink: [PINK, 1.1, 0.2], red: [RED, 1.15, 0.1],
    }
    const BURSTS = [ // [weight, type, colour (else a random shell colour)]
      [0.3, 'peony'], [0.16, 'ring'], [0.2, 'heart', RED], [0.18, 'bunny', WHITE], [0.16, 'star', GOLD],
    ]
    const pickBurst = () => {
      let x = rnd()
      for (const b of BURSTS) if ((x -= b[0]) < 0) return b
      return BURSTS[0]
    }

    // one show per canvas: rockets climb from the bottom edge and burst into sparks that drag, fall and fade
    function fireworks(g, size, o) {
      const rockets = [], embers = []
      function burst(r) {
        const [W, H] = size()
        // initial speed / drag ≈ final burst radius
        const sp = Math.min(W, H) * o.power * (1 + rnd() * 0.33)
        embers.push({ x: r.x1, y: r.y1, vx: 0, vy: 0, life: 1, span: 0.4, s: o.flash, c: r.c, o: 0.45 }) // flash
        if (SHAPES[r.type]) {
          const tilt = (rnd() - 0.5) * 0.3, cs = Math.cos(tilt), sn = Math.sin(tilt)
          for (const [px, py, role = 'line'] of SHAPES[r.type](Math.round(o.count * 1.2))) {
            const [rc, rs, rt] = ROLE[role], v = sp * (0.97 + rnd() * 0.06)
            embers.push({ x: r.x1, y: r.y1, vx: (px * cs - py * sn) * v, vy: (px * sn + py * cs) * v, gf: 0.2, life: 1,
                          span: 2 + rnd() * 0.6, s: o.spark * rs * (1 + rnd() * 0.3),
                          c: rc || (rnd() < 0.15 ? WHITE : r.c), o: 1, tw: rnd() < rt ? rnd() * TAU : undefined })
          }
          return
        }
        const ring = r.type === 'ring'
        for (let i = 0; i < o.count; i++) {
          const a = (i / o.count) * TAU + rnd() * 0.08, v = sp * (ring ? 1 : 0.3 + 0.7 * Math.sqrt(rnd()))
          embers.push({ x: r.x1, y: r.y1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, span: 1.4 + rnd() * 0.8,
                        s: o.spark * (1 + rnd() * 0.5), c: rnd() < 0.25 ? WHITE : r.c, o: 1, tw: rnd() < 0.3 ? rnd() * TAU : undefined })
        }
      }
      return {
        launch(delay = 0) {
          if (reduce) return
          const [W, H] = size(), x = W * o.x(), [, type, c] = pickBurst()
          rockets.push({ x0: x, y0: H + 10, x1: x + (rnd() - 0.5) * W * 0.08, y1: H * (o.top + rnd() * o.band),
                         t: -delay, dur: o.dur + rnd() * 0.4, type, c: c || SHELLS[(rnd() * SHELLS.length) | 0] })
        },
        draw(t, dt) {
          for (let i = rockets.length - 1; i >= 0; i--) {
            const r = rockets[i]
            r.t += dt
            if (r.t < 0) continue // staggered volley
            const k = Math.min(1, r.t / r.dur)
            for (let j = 0; j < 6; j++) { // head + short trail on an ease-out climb
              const e = 1 - Math.pow(1 - Math.max(0, k - j * 0.03), 3)
              sprite(r.c, r.x0 + (r.x1 - r.x0) * e, r.y0 + (r.y1 - r.y0) * e, ((7 - j) * o.spark) / 8, 0.9 * (1 - j / 6), g)
            }
            if (k === 1) { burst(r); rockets.splice(i, 1) }
          }
          for (let i = embers.length - 1; i >= 0; i--) {
            const e = embers[i], drag = 1 - 1.2 * dt
            e.vx *= drag
            e.vy = e.vy * drag + o.gravity * (e.gf ?? 1) * dt // shaped sparks fall slower so the shape reads
            e.x += e.vx * dt
            e.y += e.vy * dt
            e.life -= dt / e.span
            if (e.life <= 0) { embers.splice(i, 1); continue }
            const tw = e.tw === undefined ? 1 : 0.5 + 0.5 * Math.sin(t * 0.03 + e.tw)
            const a = e.o * Math.pow(e.life, 1.6) * tw
            sprite(e.c, e.x, e.y, e.s, a, g)
            for (let j = 1; j <= 2; j++) // short streak behind each spark
              sprite(e.c, e.x - e.vx * 0.025 * j, e.y - e.vy * 0.025 * j, e.s * (1 - j * 0.25), a * (0.5 - j * 0.15), g)
          }
        },
      }
    }
    const bg = fireworks(fctx, () => [window.innerWidth, window.innerHeight],
      { x: () => 0.06 + rnd() * 0.88, top: 0.1, band: 0.35, dur: 0.9, power: 0.42, count: 90, spark: 8, flash: 220, gravity: 70 })
    // tree sky: bursts either side of the tip so the star stays clear
    const sky = fireworks(ctx, () => [S.w, S.h],
      { x: () => (rnd() < 0.5 ? 0.06 + rnd() * 0.22 : 0.64 + rnd() * 0.28), top: 0.08, band: 0.22, dur: 0.7, power: 0.24, count: 56, spark: 5, flash: 110, gravity: 40 })
    let nextBg = Infinity, nextSky = Infinity // RAF times of the next random launches; armed when the star lights up

    function lightUp() {
      if (!reduce)
        for (let i = 0; i < 40; i++) {
          const a = rnd() * TAU, v = 30 + rnd() * 90
          sparks.push({ x: S.cx, y: S.topY, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 1, c: i % 3 ? MINT : WHITE })
        }
      gsap.to(tree, { star: 1, duration: 0.8 })
      gsap.fromTo(topStar, { scale: 1.5 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' })
      bg.launch(0.15); bg.launch(0.4); bg.launch(0.65) // celebration volleys, then random launches while open
      sky.launch(0); sky.launch(0.35)
      nextBg = performance.now() + 2800
      nextSky = performance.now() + 1800
    }

    let state = 'idle' // idle → opening → open → closing
    let wave, sway // bunny's endless wave; its rocking while petted

    // hops in, pulls out the star, winds up and tosses it onto the tip, then keeps waving
    function bunnyScene() {
      const hx = S.bx + 7 - S.cx, hy = S.by + 32 - S.topY // raised paw, relative to the tip
      const L = '11 48', B = '30 61' // left shoulder, feet
      return gsap.timeline()
        .fromTo(bunny, { x: 90, opacity: 0 }, { x: 0, opacity: 1, duration: 1.08, ease: 'none' })
        .to(body, { y: -14, duration: 0.18, ease: 'power1.out', yoyo: true, repeat: 5 }, 0)
        // pull the star out
        .to(armL, { rotation: 75, svgOrigin: L, duration: 0.3, ease: 'back.out(2)' }, 1.2)
        .fromTo(topStar, { x: hx, y: hy, scale: 0, opacity: 0 }, { scale: 0.8, opacity: 1, duration: 0.35, ease: 'back.out(3)' }, 1.3)
        // wind-up: lean back and squash, paw cocks behind the head, star rides along
        .to(body, { rotation: 8, scaleX: 1.04, scaleY: 0.94, svgOrigin: B, duration: 0.35, ease: 'sine.inOut' }, 1.75)
        .to(armL, { rotation: 125, svgOrigin: L, duration: 0.35, ease: 'sine.inOut' }, 1.75)
        .to(topStar, { x: hx + 6, y: hy + 1, duration: 0.35, ease: 'sine.inOut' }, 1.75)
        // throw: snap forward and stretch up, arm follows through past, then everything wobbles to rest
        .to(body, { rotation: -10, scaleX: 0.96, scaleY: 1.06, y: -5, svgOrigin: B, duration: 0.18, ease: 'power2.in' }, 2.1)
        .to(armL, { rotation: 25, svgOrigin: L, duration: 0.18, ease: 'power2.in' }, 2.1)
        .to(armL, { rotation: -30, svgOrigin: L, duration: 0.22, ease: 'power2.out' }, 2.28)
        .to(armL, { rotation: 0, svgOrigin: L, duration: 0.7, ease: 'elastic.out(1, .45)' }, 2.5)
        .to(body, { rotation: 0, scaleX: 1, scaleY: 1, y: 0, svgOrigin: B, duration: 0.8, ease: 'elastic.out(1, .5)' }, 2.3)
        // star flight, released at the top of the swing
        .to(topStar, { x: 0, rotation: 360, duration: 0.85, ease: 'none' }, 2.25)
        .to(topStar, { y: -40, duration: 0.5, ease: 'power2.out' }, 2.25)
        .to(topStar, { y: 0, scale: 1, duration: 0.35, ease: 'power2.in' }, 2.75)
        .add(lightUp, 3.1)
        .to(body, { y: -10, duration: 0.15, ease: 'power1.out', yoyo: true, repeat: 1 }, 3.2)
        .add(() => { // keeps waving: raise, two flaps, lower, short rest
          bunny.classList.add(s.isReady)
          wave = gsap.timeline({ repeat: -1, repeatDelay: 0.8 })
            .to(armR, { rotation: -75, svgOrigin: '49 48', duration: 0.25, ease: 'power2.out' })
            .to(armR, { rotation: -25, svgOrigin: '49 48', duration: 0.2, ease: 'sine.inOut', yoyo: true, repeat: 3 })
            .to(armR, { rotation: 0, svgOrigin: '49 48', duration: 0.3, ease: 'power2.inOut' })
        }, 3.55)
    }

    /* ---------- envelope: arrives in the corner, wiggles ---------- */
    const CORNER = 0.3
    const corner = () => {
      const m = window.innerWidth < 768 ? 16 : 32
      return { x: window.innerWidth / 2 - m - 150 * CORNER, y: window.innerHeight / 2 - m - 98 * CORNER, scale: CORNER }
    }
    // opacity reset too: StrictMode re-runs this effect after the first run's from() already zeroed it
    gsap.set(env, { ...corner(), opacity: 1, visibility: 'visible' })
    track(gsap.from(env, { delay: 0.8, y: '+=60', opacity: 0, duration: 0.7, ease: 'back.out(1.6)', onComplete: () => env.classList.add(s.isIdle) }))
    on(window, 'resize', () => {
      if (state === 'idle') return gsap.set(env, corner())
      layoutScene()
      sizeFireworks()
    })

    /* ---------- envelope hover: the bunny pops up from behind it and pats the edge, "open me!" ---------- */
    const peek = $('peekBunny'), pBody = part('bunBody', peek), pArmL = part('armL', peek), pArmR = part('armR', peek)
    const HIDE = 115 // envelope px: slid down fully behind the paper
    gsap.set(peek, { y: HIDE })
    gsap.set(pBody, { svgOrigin: '30 61' })
    gsap.set(pArmL, { svgOrigin: '11 48' })
    gsap.set(pArmR, { svgOrigin: '49 48' })
    let peekTl
    const duck = () => {
      peekTl?.kill()
      peekTl = gsap.timeline()
        .to([pArmL, pArmR], { rotation: 0, duration: 0.15 }, 0)
        .to(pBody, { y: 0, scaleX: 1, scaleY: 1, duration: 0.15 }, 0)
        .to(peek, { y: HIDE, duration: 0.25, ease: 'power2.in' }, 0)
    }
    on(env, 'pointerenter', (e) => {
      if (state !== 'idle' || e.pointerType === 'touch') return // a tap just opens it
      peekTl?.kill()
      const pat = gsap.timeline({ repeat: -1, repeatDelay: 0.45 }) // paws tap the edge: left, right, left, right
      for (const [arm, r] of [[pArmL, 35], [pArmR, -35], [pArmL, 35], [pArmR, -35]])
        pat.to(arm, { rotation: r, duration: 0.11, ease: 'power2.out', yoyo: true, repeat: 1 })
      pat.to(pBody, { y: -4, duration: 0.18, ease: 'sine.out', yoyo: true, repeat: 1 }, 0)
      peekTl = gsap.timeline()
        .to(peek, { y: -12, duration: 0.45, ease: 'back.out(2.4)' }) // paws + red scarf just above the edge
        .fromTo(pBody, { scaleX: 1.15, scaleY: 0.82 }, { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1, .4)' }, 0) // boing
        .add(pat, 0.4)
    })
    on(env, 'pointerleave', () => state === 'idle' && duck())

    // same page lock as ProjectModal: <html> only, pad back the scrollbar width
    const lock = () => {
      const sw = window.innerWidth - document.documentElement.clientWidth
      document.documentElement.style.overflow = 'hidden'
      if (sw > 0) document.body.style.paddingRight = `${sw}px`
    }
    const unlock = () => {
      document.documentElement.style.overflow = ''
      document.body.style.paddingRight = ''
    }

    on(env, 'click', () => {
      if (state !== 'idle') return
      state = 'opening'
      duck()
      env.classList.remove(s.isIdle)
      lock()
      layoutScene()
      sizeFireworks()
      raf = requestAnimationFrame(loop)
      track(gsap.timeline()
        .to(backdrop, { autoAlpha: 1, duration: 0.5 }, 0)
        // scale so the letter is exactly card-wide: the card then only grows downward, never sideways
        .to(env, { x: 0, y: 0, scale: card.offsetWidth / letter.offsetWidth, opacity: 1, duration: 0.8, ease: 'power3.inOut' }, 0)
        .to(seal, { scale: 0, opacity: 0, duration: 0.25, ease: 'back.in(2)' }, 0.75)
        .to(flap, { rotateX: 180, transformPerspective: 900, duration: 0.55, ease: 'power2.inOut' }, 0.9)
        .set(flap, { zIndex: -1 }, 1.17) // edge-on: tuck behind the letter
        .to(letter, { y: -120, duration: 0.55, ease: 'power2.out' }, 1.25)
        .add(reveal, 1.85))
    })

    // the risen letter grows into the card (FLIP), envelope falls away
    function reveal() {
      const a = letter.getBoundingClientRect()
      wrap.style.visibility = 'visible'
      const b = card.getBoundingClientRect()
      gsap.set(letter, { opacity: 0 })
      track(gsap.timeline()
        .fromTo(card, { x: a.left - b.left, y: a.top - b.top, scaleX: a.width / b.width, scaleY: a.height / b.height, transformOrigin: '0 0' },
                      { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.75, ease: 'power3.inOut' }, 0)
        .to(env, { y: '+=' + window.innerHeight * 0.5, autoAlpha: 0, duration: 0.55, ease: 'power2.in' }, 0)
        .to(tree, { p: 1, duration: 2.4, ease: 'power1.inOut' }, 0.5)
        .from([...$('letterBody').children], { opacity: 0, y: 14, duration: 0.6, stagger: 0.08, ease: 'power2.out' }, 0.8)
        .add(() => { state = 'open'; closeBtn.focus({ preventScroll: true }) }, 0.9)
        .add(bunnyScene(), 2.6))
    }

    function close() {
      if (state !== 'open') return
      state = 'closing'
      track(gsap.timeline({
        onComplete: () => {
          unlock()
          try { localStorage.setItem(storageKey, '1') } catch { /* storage blocked: it just greets again next visit */ }
          setDone(true)
        },
      })
        .to(card, { y: 24, scale: 0.96, opacity: 0, transformOrigin: '50% 50%', duration: 0.45, ease: 'power2.in' })
        .to(backdrop, { autoAlpha: 0, duration: 0.45 }, 0.1))
    }
    on(closeBtn, 'click', close)
    on(backdrop, 'click', close)
    on(window, 'keydown', (e) => {
      if (state !== 'open') return
      if (e.key === 'Escape') close()
      else if (e.key === 'Tab') { e.preventDefault(); closeBtn.focus() } // only focusable thing in the dialog
    })

    /* ---------- bunny: eyes follow the pointer; hover its head to pet it; afterwards it begs for more ---------- */
    const clamp = (v, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, v))
    gsap.set(body, { svgOrigin: '30 61' }) // tilt / squish around the feet
    gsap.set(armL, { svgOrigin: '11 48' })
    gsap.set(armR, { svgOrigin: '49 48' })
    const qx = gsap.quickTo(look, 'x', { duration: 0.35, ease: 'power3' })
    const qy = gsap.quickTo(look, 'y', { duration: 0.35, ease: 'power3' })
    const qr = gsap.quickTo(body, 'rotation', { duration: 0.5, ease: 'power3' })
    const gaze = (dx, dy) => { qx(clamp(dx / 50) * 1.8); qy(clamp(dy / 50) * 1.4); qr(clamp(dx / 80) * 6) }
    let mode = 'idle', px = 30, py = 40, dwell = 0, begEnd = 0 // mode: idle | pet | beg
    const arms = { l: 0, r: 0 }

    // "more please": both paws reach toward the pointer with grabby flaps, eager tiptoe bounce
    function begTick(time) {
      const dx = px - 30, dy = py - 40
      const a = dy < 0 ? (Math.atan2(dy, dx) * 180) / Math.PI : dx > 0 ? 0 : -180 // upper half: -180 left … 0 right
      const grab = Math.sin(time * 14) * 12
      arms.l += (clamp(180 + a, 20, 150) + grab - arms.l) * 0.25
      arms.r += (clamp(a, -150, -20) - grab - arms.r) * 0.25
      gsap.set(armL, { rotation: arms.l })
      gsap.set(armR, { rotation: arms.r })
      gsap.set(body, { y: -Math.abs(Math.sin(time * 9)) * 3 })
      gaze(dx, dy)
    }

    function setMode(m) {
      if (m === mode) return
      mode = m
      clearTimeout(dwell); dwell = 0; clearTimeout(begEnd)
      const pet = m === 'pet', d = pet ? 0.5 : 0.45, ease = pet ? 'power2.out' : 'back.out(2.5)'
      bunny.classList.toggle(s.isPetted, pet) // eyes close, cheeks blush (CSS)
      gsap.to(earL, { rotation: pet ? -105 : 0, svgOrigin: '24 27', duration: d, ease }) // ears flop down
      gsap.to(earR, { rotation: pet ? 105 : 0, svgOrigin: '36 27', duration: d, ease })
      gsap.to(body, { scaleX: pet ? 1.04 : 1, scaleY: pet ? 0.94 : 1, duration: d, ease })
      sway?.kill()
      gsap.ticker.remove(begTick)
      gsap.to([armL, armR], { scaleX: m === 'beg' ? 1.4 : 1, duration: 0.25 }) // longer arms while reaching, so it reads
      if (pet) { // melt and rock gently
        wave?.pause()
        gsap.to(armL, { rotation: 0, duration: 0.3 })
        gsap.to(armR, { rotation: 0, duration: 0.3 })
        qx(0); qy(0); qr(0)
        sway = gsap.timeline()
          .to(bunny, { rotation: -3, transformOrigin: '50% 95%', duration: 0.45, ease: 'sine.out' })
          .to(bunny, { rotation: 3, duration: 0.9, ease: 'sine.inOut', yoyo: true, repeat: -1 })
        return
      }
      gsap.to(bunny, { rotation: 0, duration: 0.35 })
      if (m === 'beg') {
        arms.l = gsap.getProperty(armL, 'rotation')
        arms.r = gsap.getProperty(armR, 'rotation')
        gsap.ticker.add(begTick)
        begEnd = setTimeout(() => setMode('idle'), 3500) // gives up after a while
      } else { // idle: paws down, back to waving
        gsap.to(body, { y: 0, duration: 0.3 })
        gsap.to(armL, { rotation: 0, duration: 0.4, ease: 'power2.out' })
        gsap.to(armR, { rotation: 0, duration: 0.4, ease: 'power2.out', onComplete: () => mode === 'idle' && wave?.restart() })
        qx(0); qy(0); qr(0)
      }
    }

    on(scene, 'pointermove', (e) => {
      if (!bunny.classList.contains(s.isReady)) return
      const r = bunny.getBoundingClientRect()
      px = ((e.clientX - r.left) / r.width) * 60 // SVG units
      py = ((e.clientY - r.top) / r.height) * 64
      if (px > 4 && px < 56 && py > -6 && py < 46) { // over ears + head: a short dwell, then petting
        if (mode !== 'pet' && !dwell) dwell = setTimeout(() => setMode('pet'), 120)
      } else {
        clearTimeout(dwell); dwell = 0
        if (mode === 'pet') setMode('beg')
        else if (mode === 'beg' && Math.hypot(px - 30, py - 40) > 200) setMode('idle')
      }
      if (mode === 'idle') Math.hypot(px - 30, py - 38) < 150 ? gaze(px - 30, py - 38) : gaze(0, 0)
    })
    on(scene, 'pointerleave', () => { // left the tree area (e.g. down into the letter): straight back to waving
      clearTimeout(dwell); dwell = 0
      setMode('idle')
      gaze(0, 0)
    })

    return () => {
      ac.abort()
      cancelAnimationFrame(raf)
      gsap.ticker.remove(begTick)
      clearTimeout(dwell)
      clearTimeout(begEnd)
      anims.forEach((a) => a.kill())
      peekTl?.kill()
      wave?.kill()
      sway?.kill()
      gsap.killTweensOf([...el.querySelectorAll('*'), tree])
      if (state !== 'idle') unlock()
    }
  }, [storageKey])

  if (done) return null

  return (
    <div ref={root}>
      <button className={s.env} type="button" aria-label="연말 편지 열기">
        <span className={s.envIn}>
          <BunnyArt className={s.peekBunny} /> {/* first child: sits behind the envelope until hover */}
          <svg className={s.envBack} viewBox="0 0 300 196" aria-hidden="true">
            <rect x=".5" y=".5" width="299" height="195" rx="12" />
          </svg>
          <span className={s.envLetter} />
          <svg className={s.envFront} viewBox="0 0 300 196" aria-hidden="true">
            <path d="M.5 8 L150 112 L299.5 8 V184 A11.5 11.5 0 0 1 288 195.5 H12 A11.5 11.5 0 0 1 .5 184 Z" />
          </svg>
          <span className={s.envFlap}>
            <svg className={s.envFlapShape} viewBox="0 0 300 196" aria-hidden="true">
              <path d="M.5 12 A11.5 11.5 0 0 1 12 .5 H288 A11.5 11.5 0 0 1 299.5 12 L156 113 Q150 117 144 113 Z" />
            </svg>
            {/* red wax seal: lumpy blob, stamped ring + sparkle pressed in */}
            <svg className={s.envSeal} viewBox="0 0 48 48" aria-hidden="true">
              <defs>
                <radialGradient id="letter-wax" cx=".38" cy=".32" r=".75">
                  <stop offset="0" stopColor="#ff6f6f" />
                  <stop offset=".55" stopColor="#d9363d" />
                  <stop offset="1" stopColor="#97161f" />
                </radialGradient>
              </defs>
              <path d={WAX} fill="url(#letter-wax)" />
              <circle cx="24.6" cy="24.6" r="13.5" fill="none" stroke="#ff8f8f" strokeOpacity=".55" />
              <circle cx="24" cy="24" r="13.5" fill="none" stroke="#8f1219" strokeOpacity=".8" strokeWidth="1.4" />
              <path d={SPARKLE} fill="#ff8f8f" fillOpacity=".55" transform="translate(.7 .7)" />
              <path d={SPARKLE} fill="#8f1219" />
              <ellipse cx="16" cy="13.5" rx="5" ry="2.6" fill="#fff" opacity=".28" transform="rotate(-35 16 13.5)" />
            </svg>
          </span>
        </span>
      </button>

      <div className={s.backdrop}>
        <canvas aria-hidden="true" />
      </div>
      <div className={s.dialogWrap}>
        <section className={s.card} role="dialog" aria-modal="true" aria-labelledby="letter-title">
          <div className={s.scene}>
            <canvas aria-hidden="true" />
            <img className={s.topStar} src="common/ico_star.svg" alt="" />
            <BunnyArt className={s.bunny} />
          </div>
          <div className={s.letterBody}>
            <h2 id="letter-title" lang="en">
              Merry Christmas
              <br />
              <span>&amp;</span> Happy New Year
            </h2>
            <p>안녕하세요.</p>
            <p>
              바쁘신 와중에 시간 내어 제 작업을 봐주셔서 감사합니다.
              <br />올 한 해도 정말 고생 많으셨습니다.
            </p>
            <p>
              날씨가 정말… 들쑥날쑥합니다.
              <br />감기 조심하시고(특히 독감 ㅠ_ㅜ),
              <br />남은 한 해 행복한 일만 가득하시길 바랍니다.
            </p>
            <p className={s.sign}>2026년 겨울, 안찬영 드림</p>
            <button className={s.close} type="button">닫기</button>
          </div>
        </section>
      </div>
    </div>
  )
}
