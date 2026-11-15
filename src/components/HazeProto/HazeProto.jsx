import { createElement, Fragment, useEffect, useRef, useState } from 'react'

// Runs the haze prototype exported from Claude Design (Proto.dc.html) as-is, so a re-export
// from the canvas only means replacing that file. Implements the slice of the .dc.html format
// the prototype uses: {{holes}}, <sc-for>, <sc-if>, onClick, and a DCLogic class with setState.
// ponytail: no <dc-import>, refs or lifecycle hooks; add them if a later export uses them.

const DIR = `${import.meta.env.BASE_URL}portfolio/haze/proto/`

function prep(src) {
  return src
    .replace(/@font-face\{font-family:'Pretendard';[^}]*\}/, '') // reuse the site's Pretendard Variable (index.html)
    .replace(/Pretendard(?=\\?')/g, 'Pretendard Variable')
    .replace(/body\{[^}]*\}/, '') // don't restyle the host page
    .replace(/\/_blob\/([a-f0-9]{32})/g, `${DIR}$1.jpg`)
}

class DCLogic {
  constructor(props) { this.props = props; this.state = {} }
  setState(patch) { this.state = { ...this.state, ...patch }; this.update() }
  forceUpdate() { this.update() }
}

const ONE = /^\{\{\s*([^}]+?)\s*\}\}$/
const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g
function look(path, scope) {
  if (path === 'true' || path === 'false') return path === 'true'
  if (/^-?\d+(\.\d+)?$/.test(path)) return +path
  return path.split('.').reduce((o, k) => (o == null ? o : o[k]), scope)
}
function fill(raw, scope) {
  const m = raw.match(ONE)
  return m ? look(m[1], scope) : raw.replace(HOLE, (_, p) => look(p, scope) ?? '')
}

const camel = (s) => s.replace(/[-:]([a-z])/g, (_, c) => c.toUpperCase())
function styleObj(css) {
  const o = {}
  for (const decl of String(css ?? '').split(/;(?![^(]*\))/)) {
    const i = decl.indexOf(':')
    const k = decl.slice(0, i).trim()
    if (i > 0 && k) o[k.startsWith('--') ? k : camel(k)] = decl.slice(i + 1).trim()
  }
  return o
}
function propName(name) {
  if (name === 'class') return 'className'
  if (name === 'for') return 'htmlFor'
  if (name === 'onclick') return 'onClick' // the parser lowercases onClick; the only event the prototype uses
  return /^(data|aria)-/.test(name) ? name : camel(name)
}

// Template DOM → function(scope, key) returning React nodes. Static attributes are parsed once.
function compile(node) {
  if (node.nodeType === 3) {
    const t = node.data
    return t.includes('{{') ? (s) => String(fill(t, s) ?? '') : () => t
  }
  if (node.nodeType !== 1) return null
  const tag = node.localName
  const kids = [...node.childNodes].map(compile).filter(Boolean)
  const children = (s) => kids.map((k, i) => k(s, i))

  if (tag === 'sc-for') {
    const list = node.getAttribute('list'), as = node.getAttribute('as')
    return (s, key) => createElement(Fragment, { key }, (fill(list, s) || []).map((item, i) =>
      createElement(Fragment, { key: i }, ...children(Object.assign(Object.create(s), { [as]: item, $index: i })))))
  }
  if (tag === 'sc-if') {
    const v = node.getAttribute('value')
    return (s, key) => (fill(v, s) ? createElement(Fragment, { key }, ...children(s)) : null)
  }

  const base = {}, dyn = []
  for (const { name, value } of node.attributes) {
    if (name.startsWith('hint-')) continue
    const p = propName(name)
    if (value.includes('{{')) dyn.push([p, value])
    else base[p] = p === 'style' ? styleObj(value) : value
  }
  const deadLink = tag === 'a' && node.getAttribute('href') === '#'
  return (s, key) => {
    const p = { ...base, key }
    for (const [k, raw] of dyn) { const v = fill(raw, s); p[k] = k === 'style' ? styleObj(v) : v }
    if (deadLink) { const h = p.onClick; p.onClick = (e) => { e.preventDefault(); h?.(e) } }
    return createElement(tag, p, ...children(s))
  }
}

function load(src) {
  const doc = new DOMParser().parseFromString(prep(src), 'text/html')
  const helmet = doc.querySelector('helmet')
  helmet.remove()
  const Logic = new Function('DCLogic', `${doc.querySelector('script[data-dc-script]').textContent}\nreturn Component`)(DCLogic)
  const kids = [...doc.querySelector('x-dc').childNodes].map(compile).filter(Boolean)
  return {
    css: [...helmet.querySelectorAll('style')].map((s) => s.textContent).join('\n'),
    fonts: [...helmet.querySelectorAll('link[rel=stylesheet]')].map((l) => l.getAttribute('href')),
    render: (s) => kids.map((k, i) => k(s, i)),
    logic: new Logic({}),
  }
}

export default function HazeProto({ src = `${DIR}Proto.dc.html` }) {
  const [app, setApp] = useState(null)
  const [, rerender] = useState(0)

  useEffect(() => {
    let live = true
    fetch(src).then((r) => r.text()).then((text) => {
      if (!live) return
      const a = load(text)
      a.logic.update = () => rerender((n) => n + 1)
      setApp(a)
    })
    return () => { live = false }
  }, [src])

  if (!app) return null
  return (
    <>
      {app.fonts.map((href) => <link key={href} rel="stylesheet" href={href} />)}
      <style>{app.css}</style>
      {app.render(app.logic.renderVals())}
    </>
  )
}

// The prototype in a 390x844 phone, scaled to `fill` of its parent's height (never above `max`).
// Mounts only once it nears the viewport, so the export and its images load on demand.
export function HazeProtoPhone({ className, fill = 0.757, max = 0.954 }) {
  const ref = useRef(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const el = ref.current
    const box = el.parentElement
    const ro = new ResizeObserver(() => {
      el.style.scale = Math.min(max, (box.clientHeight * fill) / el.offsetHeight)
    })
    ro.observe(box)
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setNear(true)
          io.disconnect()
        }
      },
      { rootMargin: '600px' }
    )
    io.observe(el)
    return () => {
      ro.disconnect()
      io.disconnect()
    }
  }, [fill, max])

  return (
    <div ref={ref} className={className}>
      {near && <HazeProto />}
    </div>
  )
}
