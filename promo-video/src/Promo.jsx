import React from 'react'
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  interpolateColors,
  random,
  staticFile,
  useCurrentFrame,
} from 'remotion'
import { TransitionSeries, linearTiming } from '@remotion/transitions'
import { slide } from '@remotion/transitions/slide'
import { loadFont } from '@remotion/fonts'
import { PROJECTS } from '../../src/components/Portfolio/projects.js'
import music from './music.wav'

// Same tokens/fonts as the portfolio (src/index.css). Images come straight
// from the portfolio's public/ (see --public-dir in package.json).
const C = { bg: '#020202', fg: '#f5f5f0', accent: '#6dffb8', blue: '#27aef3' }
const SANS = 'Pretendard'
const DISPLAY = 'HiKR'
loadFont({
  family: SANS,
  url: 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/woff2/PretendardVariable.woff2',
  weight: '45 920',
})
loadFont({
  family: DISPLAY,
  url: 'https://cdn.jsdelivr.net/gh/Project-Noonnu/2607101609@hikr-extrabold/hikr-extrabold/HiKR-ExtraBold.woff2',
  weight: '700',
})

// 30fps, 120 BPM: one bar = 60 frames. Every scene but the last runs whole
// bars + one transition (T), so each cut lands on a downbeat of music.wav.
const T = 15
const BAR = 60
const WORKS_END = 6 + PROJECTS.length // one bar per project; music.mjs derives the same number
export const DURATION = (WORKS_END + 4) * BAR

const expo = Easing.bezier(0.16, 1, 0.3, 1)
const io = (f, [a, b], [c, d], easing = expo) =>
  interpolate(f, [a, b], [c, d], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing })

const glass = {
  background: 'linear-gradient(135deg, rgba(255,255,255,0.14), rgba(255,255,255,0.03))',
  border: '1px solid rgba(255,255,255,0.18)',
  backdropFilter: 'blur(28px) saturate(150%)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28), 0 40px 100px rgba(0,0,0,0.5)',
  borderRadius: 32,
  overflow: 'hidden',
}

// ---------- building blocks ----------

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
// Frame-seeded port of the site's useScramble: every glyph glitches until
// its own random moment inside [at, at + dur], then locks in.
function Scramble({ text, at, dur = 10, style }) {
  const f = useCurrentFrame()
  const t = (f - at) / dur
  if (t <= 0) return <span style={{ ...style, visibility: 'hidden' }}>{text}</span>
  const out = [...text]
    .map((ch, i) => {
      if (ch === ' ' || t >= 1 || random(`${text}${i}`) < t) return ch
      const g = UPPER[Math.floor(random(`${text}${i}${f}`) * 26)]
      return ch === ch.toLowerCase() && ch !== ch.toUpperCase() ? g.toLowerCase() : g
    })
    .join('')
  return <span style={style}>{out}</span>
}

// Masked line that rises into place.
function Rise({ at, children, style }) {
  const f = useCurrentFrame()
  return (
    <div style={{ overflow: 'hidden', paddingBottom: 4, ...style }}>
      <div style={{ transform: `translateY(${io(f, [at, at + 18], [110, 0])}%)` }}>{children}</div>
    </div>
  )
}

function Line({ at, dur = 22, style, vertical, origin = vertical ? 'top' : 'left' }) {
  const f = useCurrentFrame()
  const p = io(f, [at, at + dur], [0, 1])
  return (
    <div
      style={{
        position: 'absolute',
        background: 'rgba(255,255,255,0.28)',
        transformOrigin: origin,
        transform: vertical ? `scaleY(${p})` : `scaleX(${p})`,
        ...(vertical ? { width: 1 } : { height: 1 }),
        ...style,
      }}
    />
  )
}

function Label({ at, x, y, n, text }) {
  const f = useCurrentFrame()
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        display: 'flex',
        alignItems: 'center',
        gap: 18,
        fontSize: 18,
        fontWeight: 600,
        letterSpacing: '0.24em',
        color: C.accent,
        opacity: io(f, [at, at + 8], [0, 1]),
      }}
    >
      <span>{n}</span>
      <div style={{ width: 80, height: 1, background: C.accent, transformOrigin: 'left', transform: `scaleX(${io(f, [at, at + 18], [0, 1])})` }} />
      <Scramble text={text} at={at + 4} dur={10} />
    </div>
  )
}

// Specular highlight sweeping across a glass panel.
function Sheen({ at }) {
  const f = useCurrentFrame()
  const x = io(f, [at, at + 36], [-40, 140], Easing.inOut(Easing.cubic))
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: `linear-gradient(110deg, transparent ${x - 18}%, rgba(255,255,255,0.22) ${x}%, transparent ${x + 18}%)`,
      }}
    />
  )
}

function Stars({ at, size }) {
  const f = useCurrentFrame()
  const s = io(f, [at, at + 14], [0, 1], Easing.out(Easing.back(2)))
  const r = io(f, [at, at + 30], [-180, 0])
  const star = (deg) => (
    <Img src={staticFile('common/ico_star.svg')} style={{ width: size, height: size, transform: `scale(${s}) rotate(${r + deg}deg)` }} />
  )
  return (
    <div style={{ display: 'flex', gap: size / 10 }}>
      {star(-45)}
      {star(0)}
    </div>
  )
}

// ---------- persistent layers ----------

function Backdrop() {
  const f = useCurrentFrame()
  const orb = (color, x, y, r, speed, phase) => ({
    position: 'absolute',
    left: x + Math.sin(f / speed + phase) * 140 - r,
    top: y + Math.cos(f / (speed * 1.3) + phase) * 100 - r,
    width: r * 2,
    height: r * 2,
    borderRadius: '50%',
    background: `radial-gradient(circle, ${color} 0%, transparent 65%)`,
  })
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: 'hidden' }}>
      <div style={orb('rgba(109,255,184,0.30)', 1500, 240, 640, 70, 0)} />
      <div style={orb('rgba(39,174,243,0.34)', 380, 860, 700, 90, 2)} />
      <div style={orb('rgba(245,245,240,0.10)', 980, 540, 520, 55, 4)} />
      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
          backgroundSize: '120px 120px',
          backgroundPosition: `${-f * 0.5}px 0`,
        }}
      />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.7) 100%)' }} />
    </AbsoluteFill>
  )
}

const SECTIONS = [
  [0, 'INTRO'],
  [2 * BAR, 'ABOUT'],
  [4 * BAR, 'FOCUS'],
  [6 * BAR, 'SELECTED WORKS'],
  [WORKS_END * BAR, 'GOAL'],
  [(WORKS_END + 2) * BAR, 'CONTACT'],
]

function Hud() {
  const f = useCurrentFrame()
  const [start, section] = SECTIONS.findLast(([s]) => f >= s)
  const sec = String(Math.floor(f / 30)).padStart(2, '0')
  const text = { position: 'absolute', fontSize: 15, fontWeight: 500, letterSpacing: '0.24em', color: 'rgba(245,245,240,0.55)' }
  const corner = (pos) => <div style={{ position: 'absolute', width: 34, height: 34, borderColor: 'rgba(255,255,255,0.5)', borderStyle: 'solid', borderWidth: 0, ...pos }} />
  return (
    <AbsoluteFill style={{ opacity: io(f, [0, 20], [0, 1]) * io(f, [DURATION - 30, DURATION - 8], [1, 0]) }}>
      {corner({ left: 60, top: 60, borderLeftWidth: 1, borderTopWidth: 1 })}
      {corner({ right: 60, top: 60, borderRightWidth: 1, borderTopWidth: 1 })}
      {corner({ left: 60, bottom: 60, borderLeftWidth: 1, borderBottomWidth: 1 })}
      {corner({ right: 60, bottom: 60, borderRightWidth: 1, borderBottomWidth: 1 })}
      <div style={{ ...text, left: 120, top: 66 }}>AHN CHANYOUNG — DESIGN PORTFOLIO</div>
      <div style={{ ...text, right: 120, top: 66, color: C.accent }}>
        <Scramble key={section} text={section} at={start} dur={10} />
      </div>
      <div style={{ ...text, left: 120, bottom: 66 }}>CHANYOUNG210.GITHUB.IO/DESIGNPORTFOLIO</div>
      <div style={{ ...text, right: 120, bottom: 66 }}>00:{sec} / 00:{DURATION / 30}</div>
    </AbsoluteFill>
  )
}

// ---------- scenes ----------

function Intro() {
  const f = useCurrentFrame()
  const photo = io(f, [60, 84], [0, 1])
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Line at={0} vertical style={{ left: 240, top: 0, height: 1080 }} />
      <Line at={4} vertical origin="bottom" style={{ left: 1680, top: 0, height: 1080 }} />
      <Line at={8} origin="right" style={{ left: 0, top: 940, width: 1920, background: '#777' }} />
      <div style={{ position: 'relative', transform: `scale(${io(f, [0, 135], [0.96, 1.02], Easing.linear)})` }}>
        {/* the hero's photo-behind-type composition, at 1.5x */}
        <Img
          src={staticFile('hero/img_hero_profile.png')}
          style={{
            position: 'absolute',
            top: -26,
            right: 327,
            width: 513,
            height: 582,
            objectFit: 'cover',
            opacity: photo,
            filter: `blur(${(1 - photo) * 10}px)`,
            transform: `translateY(${(1 - photo) * 30}px)`,
            maskImage: 'linear-gradient(to bottom, black 70%, transparent)',
          }}
        />
        <div
          lang="en"
          style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', fontFamily: DISPLAY, color: C.fg, lineHeight: 1.15 }}
        >
          <div style={{ marginBottom: 12 }}>
            <Stars at={4} size={36} />
          </div>
          {['PLAYING', 'WITH', 'THE'].map((w, i) => (
            <Scramble key={w} text={w} at={10 + i * 8} dur={8} style={{ fontSize: 155 }} />
          ))}
          <Scramble text="DESIGN" at={34} dur={12} style={{ fontSize: 237 }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 33 }}>
            <Scramble text="_Design, and Design Again" at={48} dur={14} />
            <Img src={staticFile('hero/img_hero_horse.png')} style={{ width: 36, height: 36, opacity: io(f, [60, 70], [0, 1]) }} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  )
}

const INFO = [
  ['Profile', '안찬영', 'chanyoung210@gmail.com'],
  ['Works', '(주)지피티코리아', '2024. 07 ~ 2026. 05'],
  ['Education', '한양사이버대학교', '2027년도 졸업예정'],
]

function About() {
  const f = useCurrentFrame()
  const card = io(f, [0, 26], [0, 1])
  return (
    <AbsoluteFill>
      <div
        style={{
          ...glass,
          position: 'absolute',
          left: 200,
          top: 170,
          width: 500,
          height: 720,
          opacity: card,
          transform: `translateY(${(1 - card) * 90}px) rotate(${(1 - card) * -5}deg)`,
        }}
      >
        <Img
          src={staticFile('hero/img_hero_profile.png')}
          style={{ position: 'absolute', bottom: 0, left: 10, width: 480, filter: `blur(${io(f, [8, 30], [14, 0])}px)` }}
        />
        <div style={{ position: 'absolute', left: 32, top: 30, right: 32, display: 'flex', justifyContent: 'space-between', fontSize: 16, letterSpacing: '0.24em', color: 'rgba(245,245,240,0.7)' }}>
          <span>PROFILE</span>
          <span>DESIGN RUNNER</span>
        </div>
        <Sheen at={22} />
      </div>

      <Label at={10} x={820} y={190} n="01" text="ABOUT ME" />
      <div style={{ position: 'absolute', left: 820, top: 250, width: 900, color: C.fg, fontWeight: 700, fontSize: 76, lineHeight: 1.22, letterSpacing: '-0.02em' }}>
        <Scramble text="안녕하세요." at={14} dur={10} />
        <br />
        <Scramble text="디자인러너 안찬영입니다." at={22} dur={12} />
      </div>
      <div style={{ position: 'absolute', left: 820, top: 470, width: 900, fontSize: 31, lineHeight: 1.6, color: 'rgba(245,245,240,0.62)' }}>
        <Rise at={36}>디자인은 다양한 형태로 분류되어 있지만 궁극적으론</Rise>
        <Rise at={42}>
          <span style={{ color: C.blue, fontWeight: 600 }}>사용자와 만나는 지점</span>으로 하나의 흐름이 된다고 생각합니다.
        </Rise>
      </div>

      <Line at={50} style={{ left: 820, top: 650, width: 900 }} />
      {INFO.map(([title, main, sub], i) => {
        const p = io(f, [56 + i * 6, 74 + i * 6], [0, 1])
        return (
          <div key={title} style={{ position: 'absolute', left: 820 + i * 310, top: 690, opacity: p, transform: `translateY(${(1 - p) * 24}px)` }}>
            <div style={{ fontSize: 17, letterSpacing: '0.18em', color: C.accent, marginBottom: 14 }}>{title.toUpperCase()}</div>
            <div style={{ fontSize: 27, fontWeight: 600, color: C.fg }}>{main}</div>
            <div style={{ fontSize: 19, color: 'rgba(245,245,240,0.5)', marginTop: 6 }}>{sub}</div>
          </div>
        )
      })}
    </AbsoluteFill>
  )
}

const FOCUS = ['User Experience', 'User Information', 'Content Design', 'Vibe Web Publishing']
const FOCUS_IMG = ['focus/img_focus_ux.jpg', 'focus/img_focus_ui.png', 'focus/img_focus_content.png', 'focus/img_focus_publishing.png']

function Focus() {
  const f = useCurrentFrame()
  const ROW = 160
  const TOP = 250
  // Continuous row position 0..3: the preview card glides row to row on the beat.
  const pos = [1, 2, 3].reduce((acc, k) => acc + io(f, [38 + k * 22, 48 + k * 22], [0, 1]), 0)
  const show = io(f, [30, 46], [0, 1])
  return (
    <AbsoluteFill>
      <Label at={4} x={200} y={175} n="02" text="WHAT I FOCUS ON" />
      {FOCUS.map((t, i) => {
        const lit = f >= 34 && i === Math.round(pos)
        return (
          <div key={t} style={{ position: 'absolute', left: 200, right: 200, top: TOP + i * ROW, height: ROW, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Scramble
              text={t}
              at={6 + i * 6}
              dur={10}
              style={{ fontSize: 92, fontWeight: 600, letterSpacing: '-0.02em', color: lit ? C.fg : 'rgba(245,245,240,0.26)' }}
            />
            <span style={{ fontSize: 20, letterSpacing: '0.2em', color: lit ? C.accent : 'rgba(245,245,240,0.3)' }}>0{i + 1}</span>
            <Line at={i * 4} dur={26} style={{ left: 0, right: 0, bottom: 0 }} />
          </div>
        )
      })}
      <div
        style={{
          ...glass,
          position: 'absolute',
          left: 1190,
          top: TOP + pos * ROW + ROW / 2 - 165,
          width: 260,
          height: 330,
          padding: 10,
          borderRadius: 26,
          opacity: show,
          transform: `scale(${0.8 + 0.2 * show}) rotate(${(1 - show) * -8 + Math.sin(f / 14) * 1.5}deg)`,
        }}
      >
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 18, overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: 0, transform: `translateY(${-pos * 100}%)` }}>
            {FOCUS_IMG.map((src, i) => (
              <Img key={src} src={staticFile(src)} style={{ position: 'absolute', left: 0, top: `${i * 100}%`, width: '100%', height: '100%', objectFit: 'cover' }} />
            ))}
          </div>
        </div>
        <Sheen at={34} />
      </div>
    </AbsoluteFill>
  )
}

function Project({ i }) {
  const f = useCurrentFrame()
  const p = PROJECTS[i]
  const role = Object.values(p.caseStudy).find((v) => v?.meta)?.meta.find((m) => m.label === 'Role')?.value
  const card = io(f, [0, 30], [0, 1])
  return (
    <AbsoluteFill>
      {/* colour wash taken from the thumbnail itself, so the glass has something to refract */}
      <Img
        src={staticFile(p.image)}
        style={{ position: 'absolute', left: 1000, top: 40, width: 900, height: 1000, objectFit: 'cover', filter: 'blur(110px) saturate(1.6)', opacity: 0.55 }}
      />
      <div
        style={{
          position: 'absolute',
          left: 180,
          top: 90,
          fontFamily: DISPLAY,
          fontSize: 330,
          lineHeight: 1,
          color: 'transparent',
          WebkitTextStroke: '2px rgba(245,245,240,0.22)',
          transform: `translateX(${(1 - card) * -80}px)`,
        }}
      >
        {String(i + 1).padStart(2, '0')}
      </div>
      <Label at={6} x={200} y={480} n={`${i + 1} / ${PROJECTS.length}`} text="SELECTED WORKS" />
      <div style={{ position: 'absolute', left: 200, top: 530, width: 860, fontSize: 70, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.02em', color: C.fg }}>
        <Scramble text={p.title} at={10} dur={12} />
      </div>
      {role && (
        <Rise at={20} style={{ position: 'absolute', left: 200, top: 640, width: 860, fontSize: 26, color: 'rgba(245,245,240,0.6)' }}>
          {role}
        </Rise>
      )}
      <div style={{ position: 'absolute', left: 200, top: 712, display: 'flex', gap: 12 }}>
        {p.tags.map((tag, k) => {
          const t = io(f, [22 + k * 4, 36 + k * 4], [0, 1])
          return (
            <div key={tag} style={{ ...glass, borderRadius: 999, padding: '12px 26px', fontSize: 22, color: C.fg, opacity: t, transform: `translateY(${(1 - t) * 20}px)` }}>
              {tag}
            </div>
          )
        })}
      </div>
      {/* progress: one segment per project */}
      <div style={{ position: 'absolute', left: 200, top: 880, display: 'flex', gap: 14 }}>
        {PROJECTS.map((_, k) => (
          <div key={k} style={{ width: 96, height: 3, background: 'rgba(255,255,255,0.15)' }}>
            <div
              style={{
                height: '100%',
                background: k === i ? C.accent : 'rgba(255,255,255,0.6)',
                transformOrigin: 'left',
                transform: `scaleX(${k < i ? 1 : k === i ? io(f, [0, 75], [0, 1], Easing.linear) : 0})`,
              }}
            />
          </div>
        ))}
      </div>
      <div
        style={{
          ...glass,
          position: 'absolute',
          left: 1150,
          top: 110,
          width: 540,
          height: 850,
          padding: 14,
          opacity: card,
          transform: `perspective(1800px) rotateY(${-22 + 16 * card}deg) translateY(${(1 - card) * 60 + Math.sin(f / 12) * 6}px)`,
        }}
      >
        <Img src={staticFile(p.image)} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 20 }} />
        <Sheen at={12} />
      </div>
    </AbsoluteFill>
  )
}

const GOAL = [
  ['A', 'BLOCK-SHAPED', 'DESIGNER'],
  ['ACROSS', 'DESIGN,', 'PROTOTYPING,'],
  ['AND', 'DEPLOYMENT.'],
]

function Goal() {
  const f = useCurrentFrame()
  let k = 0
  return (
    <AbsoluteFill>
      <Label at={4} x={200} y={250} n="03" text="MY GOAL" />
      <div lang="en" style={{ position: 'absolute', left: 200, top: 320, fontFamily: DISPLAY, fontSize: 90, lineHeight: 1.18 }}>
        {GOAL.map((words, li) => (
          <div key={li} style={{ display: 'flex', gap: 26 }}>
            {words.map((w) => {
              const d = 8 + k++ * 5
              const p = io(f, [d, d + 12], [0, 1])
              // the site's grey-to-white scroll scrub, played on time instead
              const color = interpolateColors(io(f, [d + 10, d + 30], [0, 1], Easing.linear), [0, 1], ['#3a3a3a', C.fg])
              return (
                <span key={w} style={{ color, opacity: p, transform: `translateY(${(1 - p) * 40}px)` }}>
                  {w}
                </span>
              )
            })}
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 200, top: 700, display: 'flex', alignItems: 'center', gap: 24 }}>
        <div style={{ width: 60, height: 2, background: C.accent, transformOrigin: 'left', transform: `scaleX(${io(f, [70, 86], [0, 1])})` }} />
        <Rise at={76} style={{ fontSize: 34, color: 'rgba(245,245,240,0.8)' }}>
          경계를 넘나들며, 두루 해낼 수 있는 디자이너가 되고자 합니다.
        </Rise>
      </div>
    </AbsoluteFill>
  )
}

function Outro() {
  const f = useCurrentFrame()
  const card = io(f, [6, 32], [0, 1])
  const W = 1100
  const H = 560
  const x = (1920 - W) / 2
  const y = (1080 - H) / 2
  return (
    <AbsoluteFill>
      {/* frame lines converge on the card */}
      <Line at={0} style={{ left: 0, top: y - 40, width: 1920 }} />
      <Line at={2} origin="right" style={{ left: 0, top: y + H + 40, width: 1920 }} />
      <Line at={4} vertical style={{ left: x - 40, top: 0, height: 1080 }} />
      <Line at={6} vertical origin="bottom" style={{ left: x + W + 40, top: 0, height: 1080 }} />
      <div
        style={{
          ...glass,
          position: 'absolute',
          left: x,
          top: y,
          width: W,
          height: H,
          padding: '64px 80px',
          opacity: card,
          transform: `scale(${0.9 + 0.1 * card})`,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: DISPLAY, fontSize: 26, letterSpacing: '0.04em', color: C.fg }}>
            <Scramble text="PLAYING WITH THE DESIGN" at={14} dur={12} />
          </span>
          <Stars at={20} size={30} />
        </div>
        <div style={{ marginTop: 40, fontSize: 132, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1, color: C.fg }}>
          <Scramble text="안찬영" at={18} dur={14} />
        </div>
        <Rise at={30} style={{ marginTop: 18, fontSize: 30, color: 'rgba(245,245,240,0.65)' }}>
          Design Runner · UX/UI · Design System · Web Publishing
        </Rise>
        <div style={{ flex: 1 }} />
        <div style={{ position: 'relative', height: 1, marginBottom: 28 }}>
          <Line at={36} style={{ left: 0, right: 0, top: 0 }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, opacity: io(f, [42, 56], [0, 1]) }}>
          <span style={{ color: C.accent }}>chanyoung210@gmail.com</span>
          <span style={{ color: 'rgba(245,245,240,0.75)' }}>chanyoung210.github.io/designportfolio</span>
        </div>
        <Sheen at={60} />
      </div>
    </AbsoluteFill>
  )
}

// ---------- transitions ----------

// A glowing accent line sweeps left to right, revealing the next scene behind it.
function LineWipe({ children, presentationDirection, presentationProgress: p }) {
  const entering = presentationDirection === 'entering'
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: entering ? `inset(0 ${100 - p * 100}% 0 0)` : `inset(0 0 0 ${p * 100}%)` }}>{children}</AbsoluteFill>
      {entering && (
        <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${p * 100}%`, width: 2, marginLeft: -1, background: C.accent, boxShadow: `0 0 30px 6px ${C.accent}` }} />
      )}
    </AbsoluteFill>
  )
}

// Old scene recedes into blur, new one pushes in from slightly too close.
function BlurZoom({ children, presentationDirection, presentationProgress: p }) {
  const entering = presentationDirection === 'entering'
  const q = entering ? 1 - p : p
  return (
    <AbsoluteFill style={{ opacity: 1 - q, filter: `blur(${q * 24}px)`, transform: `scale(${entering ? 1 + q * 0.08 : 1 - q * 0.06})` }}>
      {children}
    </AbsoluteFill>
  )
}

const lineWipe = { component: LineWipe, props: {} }
const blurZoom = { component: BlurZoom, props: {} }
const timing = linearTiming({ durationInFrames: T, easing: Easing.inOut(Easing.cubic) })

const SCENES = [
  [<Intro />, 2 * BAR + T, lineWipe],
  [<About />, 2 * BAR + T, blurZoom],
  [<Focus />, 2 * BAR + T, lineWipe],
  ...PROJECTS.map((_, i) => [<Project i={i} />, BAR + T, i < PROJECTS.length - 1 ? slide({ direction: 'from-right' }) : blurZoom]),
  [<Goal />, 2 * BAR + T, lineWipe],
  [<Outro />, 2 * BAR],
]

export function Promo() {
  const f = useCurrentFrame()
  return (
    <AbsoluteFill style={{ fontFamily: SANS, color: C.fg }}>
      <Backdrop />
      <TransitionSeries>
        {SCENES.flatMap(([scene, frames, next], i) => [
          <TransitionSeries.Sequence key={`s${i}`} durationInFrames={frames}>
            {scene}
          </TransitionSeries.Sequence>,
          next && <TransitionSeries.Transition key={`t${i}`} presentation={next} timing={timing} />,
        ]).filter(Boolean)}
      </TransitionSeries>
      <Hud />
      <AbsoluteFill style={{ background: '#000', opacity: io(f, [DURATION - 20, DURATION - 1], [0, 1], Easing.linear) }} />
      <Audio src={music} />
    </AbsoluteFill>
  )
}
