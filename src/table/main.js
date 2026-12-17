// The dice table page, shared by the phone and desktop apps.
//
// Tap a die in the tray to add it and roll. Tap the table (or press space,
// or shake the phone) to roll again. The bin clears the table.
//
// The apps talk to the page through window.ggnore:
//   window.ggnore.roll()            the phone app calls this on a shake
//   window.ReactNativeWebView / window.ggnoreDesktop get
//   { type: 'rolling' } and { type: 'result', total, text, dice }

import { createTable } from './table.js'
import { showResults, clearEffects } from './effects.js'

const MAX_DICE = 20
const TRAY = [
  { kind: 'd4', label: 'd4' }, { kind: 'd6', label: 'd6' }, { kind: 'd8', label: 'd8' },
  { kind: 'd10', label: 'd10' }, { kind: 'd12', label: 'd12' }, { kind: 'd20', label: 'd20' },
  { kind: 'd%', label: 'd%' }
]

document.head.insertAdjacentHTML('beforeend', `<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: #10251a; font-family: system-ui, sans-serif;
    -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
  #table { position: fixed; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
  #top { position: fixed; top: 0; left: 0; right: 0; padding: calc(env(safe-area-inset-top) + 10px) 16px 10px;
    color: #fff; text-align: center; background: linear-gradient(rgba(0,0,0,.65), rgba(0,0,0,0)); pointer-events: none; }
  #text { font-size: 17px; font-weight: 600; min-height: 22px; text-shadow: 0 1px 3px #000; }
  #total { font-size: 60px; font-weight: 900; line-height: 1.05; min-height: 63px; text-shadow: 0 2px 8px #000; }
  #total.nat20 { color: #ffd54f; }
  #total.nat1 { color: #ff6e6e; }
  #hint { font-size: 14px; opacity: .7; }
  #tray { position: fixed; left: 0; right: 0; bottom: 0; display: flex; gap: 5px; align-items: center;
    padding: 10px 8px calc(env(safe-area-inset-bottom) + 10px); background: rgba(0,0,0,.55); }
  #tray button { flex: 1 1 0; min-width: 0; height: 44px; border: 0; border-radius: 22px; padding: 0;
    background: #2e6b45; color: #fff; font-size: 14px; font-weight: 700; }
  #tray button.clear { background: #6b2e2e; }
  #tray button:active { filter: brightness(1.3); }
</style>`)

document.body.innerHTML = `
  <canvas id="table"></canvas>
  <div id="top"><div id="text"></div><div id="total"></div><div id="hint">Add dice below</div></div>
  <div id="tray"></div>`

const $ = id => document.getElementById(id)
let kinds = []

const table = createTable($('table'), {
  onRollStart: () => {
    $('total').textContent = ''
    $('total').className = ''
    $('text').textContent = ''
    clearEffects()
    send({ type: 'rolling' })
  },
  insets: () => ({ top: $('top').offsetHeight, bottom: $('tray').offsetHeight }),
  onSettle: (dice) => {
    const r = describe(dice)
    $('text').textContent = r.text
    $('total').textContent = r.total
    const crit = showResults(dice)
    $('total').className = crit || ''
    send({ type: 'result', ...r, crit, dice })
  }
})

for (const t of TRAY) {
  const b = document.createElement('button')
  b.textContent = t.label
  b.setAttribute('aria-label', 'Add a ' + t.label)
  b.onclick = () => add(t.kind)
  $('tray').appendChild(b)
}
const clear = document.createElement('button')
clear.className = 'clear'
clear.textContent = 'Clear'
clear.onclick = () => {
  kinds = []
  table.setDice(kinds)
  clearEffects()
  $('total').textContent = ''
  $('text').textContent = ''
  $('hint').textContent = 'Add dice below'
}
$('tray').appendChild(clear)
window.dispatchEvent(new Event('resize'))

function add (kind) {
  const more = kind === 'd%' ? ['d100t', 'd100u'] : [kind]
  if (kinds.length + more.length > MAX_DICE) return
  kinds = kinds.concat(more)
  table.setDice(kinds)
  $('hint').textContent = 'Tap the table to roll again'
  table.roll()
}

function roll () {
  if (table.count && !table.rolling) table.roll()
}

// "d8 + d6 + d20 = 23"; a d% pair counts as one die from 1 to 100.
export function describe (dice) {
  const parts = []
  const names = []
  for (let i = 0; i < dice.length; i++) {
    const d = dice[i]
    if (d.kind === 'd100t' && dice[i + 1] && dice[i + 1].kind === 'd100u') {
      parts.push(d.value + dice[i + 1].value || 100)
      names.push('d%')
      i++
    } else {
      parts.push(d.value)
      names.push(d.kind)
    }
  }
  const total = parts.reduce((a, b) => a + b, 0)
  return { total, text: names.join(' + ') + (parts.length > 1 ? ' (' + parts.join(' + ') + ')' : '') }
}

function send (msg) {
  const s = JSON.stringify(msg)
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s)
  if (window.ggnoreDesktop) window.ggnoreDesktop.send(msg)
}

$('table').addEventListener('click', roll)
window.addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); roll() }
})
// state and showResults are for tests.
window.ggnore = { roll, get state () { return table.state }, showResults }
