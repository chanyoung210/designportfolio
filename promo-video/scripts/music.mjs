// Synthesizes an original 120 BPM track (no samples, so no licensing)
// into src/music.wav. Sections follow the video's scene cuts: one bar = 2s.
//   bars 0-1 intro pad · 2-5 beat · 6 to END-1 drop (one bar per project) · 2 bars breakdown · 2 bars outro
// Re-run (npm run music) whenever a project is added or removed.
// To use your own track instead, drop it in as src/music.wav (or change the import in Promo.jsx).
import { writeFileSync } from 'node:fs'
import { PROJECTS } from '../../src/components/Portfolio/projects.js'

const SR = 44100
const BEAT = 0.5
const BAR = 2
const END = 6 + PROJECTS.length // first bar after the projects
const BARS = END + 4
const N = BARS * BAR * SR
const mix = [new Float32Array(N), new Float32Array(N)] // drums, fx
const duckedMix = [new Float32Array(N), new Float32Array(N)] // pad, bass: sidechained to the kick
const duck = new Float32Array(N).fill(1)

let seed = 7
const noise = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12)
const lpK = (cut) => 1 - Math.exp((-2 * Math.PI * cut) / SR)
const add = (buf, i, l, r = l) => {
  if (i < 0 || i >= N) return
  buf[0][i] += l
  buf[1][i] += r
}

// Am F C G
const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [55, 60, 64],
  [55, 59, 62],
]
const ROOTS = [45, 41, 48, 43]

function kick(t0, g = 1) {
  const s = Math.round(t0 * SR)
  let ph = 0
  for (let i = 0; i < 0.45 * SR; i++) {
    const t = i / SR
    ph += (2 * Math.PI * (48 + 130 * Math.exp(-t * 32))) / SR
    add(mix, s + i, Math.sin(ph) * Math.exp(-t * 6.5) * g * 0.9)
    if (s + i < N) duck[s + i] = Math.min(duck[s + i], 1 - 0.6 * Math.exp(-t * 9))
  }
}

function hat(t0, g = 1) {
  const s = Math.round(t0 * SR)
  let prev = 0
  for (let i = 0; i < 0.07 * SR; i++) {
    const n = noise()
    const v = (n - prev) * Math.exp((-i / SR) * 65) * g * 0.1
    prev = n
    add(mix, s + i, v * 0.7, v)
  }
}

function clap(t0, g = 1) {
  const s = Math.round(t0 * SR)
  let lp = 0
  for (let i = 0; i < 0.3 * SR; i++) {
    const t = i / SR
    const n = noise()
    lp += 0.3 * (n - lp)
    const flutter = t < 0.025 && Math.floor(t * 320) % 2 ? 0.5 : 1
    add(mix, s + i, (n - lp) * Math.exp(-t * 16) * flutter * g * 0.3)
  }
}

function tone(buf, t0, dur, midi, { g = 0.1, wave = 'saw', cut = 2000, a = 0.01, r = 0.1, pan = 0, decay = 0, cents = 0 }) {
  const s = Math.round(t0 * SR)
  const f = hz(midi) * 2 ** (cents / 1200)
  const k = lpK(cut)
  let ph = (noise() + 1) / 2
  let y = 0
  for (let i = 0; i < (dur + r) * SR; i++) {
    const t = i / SR
    ph = (ph + f / SR) % 1
    const x = wave === 'saw' ? 2 * ph - 1 : wave === 'sq' ? (ph < 0.5 ? 0.8 : -0.8) : Math.sin(2 * Math.PI * ph)
    y += k * (x - y)
    let env = Math.min(1, t / a) * (t > dur ? Math.max(0, 1 - (t - dur) / r) : 1)
    if (decay) env *= Math.exp(-t * decay)
    add(buf, s + i, y * env * g * (1 - pan), y * env * g * (1 + pan))
  }
}

// Filtered noise swept upward; `peak` is where it's loudest (the cut).
function sweep(tStart, peak, tail, g) {
  const s = Math.round(tStart * SR)
  const up = peak - tStart
  let y = 0
  for (let i = 0; i < (up + tail) * SR; i++) {
    const t = i / SR
    const p = Math.min(1, t / up)
    y += lpK(300 + 7000 * p * p) * (noise() - y)
    const env = t < up ? p * p : Math.exp(-(t - up) * 9)
    add(mix, s + i, y * env * g * (1.2 - p), y * env * g * (0.8 + p * 0.4))
  }
}

function impact(t0, g = 1) {
  kick(t0, 1.3 * g)
  tone(mix, t0, 0.01, 28, { wave: 'sine', g: 0.5 * g, r: 0.01, decay: 1.4, a: 0.005 })
  const s = Math.round(t0 * SR)
  let y = 0
  for (let i = 0; i < 2 * SR; i++) {
    y += lpK(2500) * (noise() - y)
    add(mix, s + i, y * Math.exp((-i / SR) * 2.5) * 0.35 * g)
  }
}

for (let bar = 0; bar < BARS; bar++) {
  const t = bar * BAR
  const chord = CHORDS[bar % 4]
  const root = ROOTS[bar % 4]
  const intro = bar < 2
  const drop = bar >= 6 && bar < END
  const breakdown = bar === END || bar === END + 1
  const beat = (bar >= 2 && bar < END) || bar === END + 2

  const last = bar === BARS - 1
  const padCut = intro ? 500 + bar * 600 : breakdown ? 1100 : drop ? 2600 : 1800
  for (const n of chord) {
    for (const [cents, pan] of [[-9, -0.6], [9, 0.6]]) {
      tone(duckedMix, t, BAR, n, { g: 0.055, cut: padCut, a: intro ? 0.8 : 0.15, r: last ? 1.6 : 0.4, pan, cents })
    }
  }

  if (beat) {
    for (let b = 0; b < 4; b++) {
      kick(t + b * BEAT)
      hat(t + b * BEAT + BEAT / 2, 1)
      if (drop) {
        hat(t + b * BEAT + BEAT / 4, 0.45)
        hat(t + b * BEAT + (BEAT * 3) / 4, 0.45)
      }
      tone(duckedMix, t + b * BEAT + BEAT / 2, 0.2, root, { g: 0.2, cut: drop ? 900 : 600, r: 0.05 })
    }
    if (drop || bar === END + 2) {
      clap(t + BEAT)
      clap(t + 3 * BEAT)
    }
  }

  if (drop || breakdown || bar === END + 2) {
    const pattern = [0, 1, 2, 1, 2, 0, 1, 2]
    for (let i = 0; i < 16; i++) {
      const n = chord[pattern[i % 8]] + 12 + (i % 8 >= 4 ? 12 : 0)
      tone(mix, t + i * (BEAT / 4), 0.1, n, { wave: 'sq', g: breakdown ? 0.07 : 0.035, cut: 3200, decay: 14, pan: i % 2 ? 0.4 : -0.4 })
    }
  }
}

// Risers into the big moments, whooshes on every scene cut.
sweep(2, 4, 0.4, 0.22)
sweep(10, 12, 0.5, 0.28)
sweep((END + 1) * BAR, (END + 2) * BAR, 0.5, 0.28)
for (const cut of [8, ...PROJECTS.map((_, i) => (7 + i) * BAR)]) sweep(cut - 0.5, cut + 0.15, 0.3, 0.16)
impact(12, 0.8)
impact((END + 2) * BAR, 0.8)
impact((END + 3) * BAR, 1)

const out = Buffer.alloc(44 + N * 4)
out.write('RIFF', 0)
out.writeUInt32LE(36 + N * 4, 4)
out.write('WAVEfmt ', 8)
out.writeUInt32LE(16, 16)
out.writeUInt16LE(1, 20) // PCM
out.writeUInt16LE(2, 22) // stereo
out.writeUInt32LE(SR, 24)
out.writeUInt32LE(SR * 4, 28)
out.writeUInt16LE(4, 32)
out.writeUInt16LE(16, 34)
out.write('data', 36)
out.writeUInt32LE(N * 4, 40)

const master = (c, i) => Math.tanh((mix[c][i] + duckedMix[c][i] * duck[i]) * 0.6)
let peak = 0
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(master(0, i)), Math.abs(master(1, i)))
for (let i = 0; i < N; i++) {
  const fade = Math.min(1, i / (0.05 * SR), (N - i) / (1.5 * SR))
  for (let c = 0; c < 2; c++) out.writeInt16LE(Math.round((master(c, i) / peak) * 0.89 * fade * 32767), 44 + i * 4 + c * 2)
}
writeFileSync(new URL('../src/music.wav', import.meta.url), out)
console.log(`src/music.wav: ${N / SR}s, peak ${peak.toFixed(2)}`)
