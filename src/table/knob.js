// The FUN knob in Settings: a d20 you hold and turn, from 0 to 11. The letters
// glow red at 0, through yellow, to green at 11.
//   createKnob(el, onChange, onHold) -> set(level)
//     onChange(level) is called at each whole step while the knob is turned
//     onHold(held)    is called when a finger takes the knob and lets go
//     set(level)      shows a level without calling onChange

const MAX = 11
const STEP = 270 / MAX // degrees between levels
const angle = level => (level - MAX / 2) * STEP
const pt = (r, deg) => {
  const a = (deg - 90) * Math.PI / 180
  return [100 + r * Math.cos(a), 100 + r * Math.sin(a)].map(n => n.toFixed(1)).join(' ')
}
// The degrees turned between two finger angles, the short way round.
export const turned = (from, to) => { const d = to - from; return d - 360 * Math.round(d / 360) }

const CSS = `
  .knob { position: relative; width: 180px; height: 180px; margin: 6px auto 4px; border-radius: 50%; touch-action: none; cursor: grab; -webkit-touch-callout: none; }
  .knob:active { cursor: grabbing; }
  .knob:focus { outline: none; }
  .knob:focus-visible { outline: 2px solid #e0b84f; }
  .knob svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .knob text { font: 700 14px system-ui, sans-serif; fill: #f4f1e6; opacity: .85; text-anchor: middle; }
  .knob b { position: absolute; inset: 0; display: grid; place-items: center; font: 900 25px system-ui, sans-serif; letter-spacing: 1.5px; text-indent: 1.5px;
    pointer-events: none; color: var(--fun); text-shadow: 0 0 4px var(--fun), 0 0 14px var(--fun), 0 0 30px var(--fun); }
`

function die () {
  const o = [0, 60, 120, 180, 240, 300].map(a => pt(76, a))
  const t = [0, 120, 240].map(a => pt(50, a))
  const face = (color, ...p) => `<path d="M${p.join('L')}Z" fill="${color}" stroke="#083b10" stroke-width="2" stroke-linejoin="round"/>`
  const numbers = Array.from({ length: MAX + 1 }, (_, i) => {
    const [x, y] = pt(90, angle(i)).split(' ')
    return `<text x="${x}" y="${Number(y) + 5}">${i}</text>`
  }).join('')
  return `<svg viewBox="0 0 200 200" aria-hidden="true">${numbers}<circle cx="103" cy="110" r="72" opacity=".4"/><g>` +
    face('#2fbf3c', o[0], o[1], t[0]) + face('#43d451', o[0], t[0], o[5]) + face('#1c9a2b', o[1], t[1], t[0]) +
    face('#31b840', o[5], t[0], t[2]) + face('#137a20', o[1], o[2], t[1]) + face('#0d5f18', o[2], o[3], t[1]) +
    face('#0f6b1b', t[1], o[3], t[2]) + face('#12751f', o[3], o[4], t[2]) + face('#1f9a2e', o[4], o[5], t[2]) +
    face('#07140a', ...t) + '<circle cx="100" cy="35" r="5" fill="#f4f1e6"/></g>' +
    '<circle cx="100" cy="100" r="38" fill="#07140a" stroke="#083b10" stroke-width="2"/></svg><b>FUN</b>'
}

export function createKnob (el, onChange, onHold) {
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`)
  el.innerHTML = die()
  const part = el.querySelector('g')
  let level = 0 // whole steps
  let pos = 0 // where the knob is while it turns, between steps too
  let last = null // the finger's last angle, null when not held

  const show = () => {
    part.setAttribute('transform', `rotate(${angle(pos)} 100 100)`)
    el.style.setProperty('--fun', `hsl(${pos * 120 / MAX} 100% ${56 - pos}%)`)
    el.setAttribute('aria-valuenow', level)
  }
  const turn = (to) => {
    pos = Math.max(0, Math.min(MAX, to))
    const next = Math.round(pos)
    const changed = next !== level
    level = next
    show()
    if (changed) onChange(level)
  }
  const finger = (e) => {
    const r = el.getBoundingClientRect()
    return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI
  }
  const release = () => { last = null; pos = level; show(); onHold(false) }

  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); last = finger(e); onHold(true) })
  el.addEventListener('pointermove', (e) => {
    if (last === null) return
    const now = finger(e)
    turn(pos + turned(last, now) / STEP)
    last = now
  })
  el.addEventListener('pointerup', release)
  el.addEventListener('pointercancel', release)
  el.addEventListener('keydown', (e) => {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]
    if (!by) return
    e.preventDefault()
    turn(level + by)
  })
  return (to) => { level = to; if (last === null) pos = to; show() }
}
