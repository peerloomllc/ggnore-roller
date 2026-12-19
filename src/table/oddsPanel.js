// The Odds panel: the chances for a roll, as a graph and as a table, with
// an optional second roll to compare against.

import { odds, chanceAtLeast } from '../odds/dist.js'
import { notation } from './rolls.js'
import { parse } from '../odds/parse.js'
import { drawGraph, pct } from './graph.js'

// Validated for the panel colour #18301f (dataviz skill, dark mode, 2 slots).
const COLORS = ['#338ced', '#e76624']
const MODES = [['exactly', 'Exactly'], ['atLeast', 'At least'], ['atMost', 'At most']]

document.head.insertAdjacentHTML('beforeend', `<style>
  #odds { max-height: 88%; }
  #odds .list { display: flex; flex-direction: column; gap: 10px; }
  #odds .tabs { display: flex; gap: 6px; }
  #odds .tabs button { flex: 1; height: 36px; background: rgba(255,255,255,.08); }
  #odds .tabs button.on { background: #2e6b45; }
  #odds canvas { width: 100%; height: 220px; display: block; touch-action: none; }
  #odds .legend { display: flex; gap: 14px; font-size: 13px; flex-wrap: wrap; min-height: 18px; }
  #odds .legend span::before { content: ''; display: inline-block; width: 10px; height: 10px; border-radius: 3px;
    background: var(--c); margin-right: 6px; }
  #odds .legend span.curve::before { height: 0; border-top: 2px dashed #f4f1e6; border-radius: 0; background: none; vertical-align: middle; }
  #odds .readout { font-size: 14px; min-height: 20px; }
  #odds .facts { font-size: 14px; line-height: 1.5; }
  #odds .need { display: flex; align-items: center; gap: 8px; font-size: 14px; }
  #odds .need input { flex: 0 0 72px; }
  #odds table { border-collapse: collapse; font-size: 13px; width: 100%; }
  #odds td, #odds th { padding: 4px 6px; text-align: right; border-bottom: 1px solid rgba(255,255,255,.08); }
  #odds .error { color: #ff8a80; font-size: 14px; }
</style>`)

const panel = document.createElement('div')
panel.className = 'sheet'
panel.id = 'odds'
panel.innerHTML = `
  <h2>Odds <button class="icon x" type="button" aria-label="Close" data-close><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></h2>
  <div class="list">
    <form class="row" id="odds-form">
      <input id="odds-a" placeholder="Roll, like 2d6+3" autocomplete="off" autocapitalize="off" spellcheck="false">
      <input id="odds-b" placeholder="Compare with (optional)" autocomplete="off" autocapitalize="off" spellcheck="false">
      <button class="wide" type="submit">Show</button>
    </form>
    <div class="error" id="odds-error"></div>
    <div class="tabs" id="odds-tabs"></div>
    <div class="legend" id="odds-legend"></div>
    <canvas id="odds-graph" role="img"></canvas>
    <div class="readout" id="odds-readout">Tap a bar to see its chance.</div>
    <div class="facts" id="odds-facts"></div>
    <div class="need">Need at least <input id="odds-need" type="number" inputmode="numeric"> <span id="odds-need-out"></span></div>
    <button class="wide" type="button" id="odds-table-toggle">Show Table</button>
    <div id="odds-table"></div>
  </div>`
document.body.appendChild(panel)

const $ = id => panel.querySelector('#' + id)
let mode = 'exactly'
let series = []
let hit = () => null
let showTable = false

for (const [key, label] of MODES) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  b.dataset.mode = key
  b.onclick = () => { mode = key; draw() }
  $('odds-tabs').appendChild(b)
}

export function openOdds (rollText) {
  if (!panel.isConnected) document.body.appendChild(panel)
  for (const s of document.querySelectorAll('.sheet')) s.classList.remove('open')
  if (rollText) $('odds-a').value = rollText
  panel.classList.add('open')
  update()
}

$('odds-form').onsubmit = (e) => { e.preventDefault(); document.activeElement.blur(); update() }
panel.querySelector('[data-close]').onclick = () => panel.classList.remove('open')
$('odds-need').oninput = need
$('odds-table-toggle').onclick = () => { showTable = !showTable; table() }
window.addEventListener('resize', () => { if (panel.classList.contains('open')) draw() })

function update () {
  $('odds-error').textContent = ''
  const texts = [$('odds-a').value.trim(), $('odds-b').value.trim()].filter(Boolean)
  try {
    series = texts.map((t, i) => ({ name: notation(parse(t)), color: COLORS[i], odds: odds(t), text: t }))
  } catch (err) {
    series = []
    $('odds-error').textContent = err.message
  }
  draw()
}

function draw () {
  for (const b of $('odds-tabs').children) b.classList.toggle('on', b.dataset.mode === mode)
  const canvas = $('odds-graph')
  const legend = $('odds-legend')
  legend.replaceChildren()
  if (!series.length) {
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
    $('odds-facts').textContent = ''
    $('odds-table').replaceChildren()
    return
  }
  // The bell curve only means something once two or more dice add up.
  const curve = series.length === 1 && parse(series[0].text).reduce((n, t) => n + (t.keep || 0), 0) >= 2
  hit = drawGraph(canvas, { series, mode, curve })
  // A key only when two rolls share the graph.
  for (const s of series.length > 1 ? series : []) {
    const span = document.createElement('span')
    span.style.setProperty('--c', s.color)
    span.textContent = s.name
    legend.appendChild(span)
  }
  if (curve && mode === 'exactly') {
    const span = document.createElement('span')
    span.className = 'curve'
    span.textContent = 'bell curve'
    legend.appendChild(span)
  }
  canvas.setAttribute('aria-label', 'Chances for ' + series.map(s => s.name).join(' and ') + ', ' + MODES.find(m => m[0] === mode)[1].toLowerCase())
  $('odds-readout').textContent = 'Tap a bar to see its chance.'
  $('odds-facts').innerHTML = ''
  for (const s of series) {
    const o = s.odds
    const line = document.createElement('div')
    const usual = Math.round(o.mean - o.sd) + ' to ' + Math.round(o.mean + o.sd)
    line.textContent = (series.length > 1 ? s.name + ': ' : '') + 'average ' + round(o.mean) + ', from ' + o.min + ' to ' + o.max +
      (o.max > o.min ? ', usually ' + usual : '')
    $('odds-facts').appendChild(line)
  }
  if (!$('odds-need').value) $('odds-need').value = Math.round(series[0].odds.mean)
  need()
  table()
}

function need () {
  const target = Number($('odds-need').value)
  $('odds-need-out').textContent = $('odds-need').value === '' ? '' : series.map(s =>
    (series.length > 1 ? s.name + ': ' : '') + pct(chanceAtLeast(s.text, target), 0)).join(', ')
}

function readout (total) {
  if (total === null) return
  $('odds-readout').textContent = series.map(s => {
    const o = s.odds
    const i = total - o.min
    const ex = i >= 0 && i < o.totals.length ? o.exactly[i] : 0
    const least = i <= 0 ? 1 : i >= o.totals.length ? 0 : o.atLeast[i]
    const most = i < 0 ? 0 : i >= o.totals.length ? 1 : o.atMost[i]
    return (series.length > 1 ? s.name + ': ' : '') + total + ' exactly ' + pct(ex, 0) + ', ' + total + ' or more ' + pct(least, 0) + ', ' + total + ' or less ' + pct(most, 0)
  }).join(' · ')
}

function onPoint (e) {
  const r = $('odds-graph').getBoundingClientRect()
  readout(hit(e.clientX - r.left))
}
$('odds-graph').addEventListener('pointerdown', onPoint)
$('odds-graph').addEventListener('pointermove', onPoint)

function table () {
  const box = $('odds-table')
  box.replaceChildren()
  $('odds-table-toggle').textContent = showTable ? 'Hide Table' : 'Show Table'
  if (!showTable || !series.length) return
  const lo = Math.min(...series.map(s => s.odds.min))
  const hi = Math.max(...series.map(s => s.odds.max))
  const t = document.createElement('table')
  const head = series.length > 1 ? series.map(s => `<th>${esc(s.name)}</th>`).join('') : '<th>Exactly</th><th>At least</th><th>At most</th>'
  let html = '<tr><th>Total</th>' + head + '</tr>'
  for (let v = lo; v <= hi; v++) {
    const cells = series.map(s => {
      const i = v - s.odds.min
      const inRange = i >= 0 && i < s.odds.totals.length
      if (series.length > 1) return `<td>${pct(inRange ? s.odds[mode][i] : (mode === 'atLeast' && i < 0) || (mode === 'atMost' && i >= 0) ? 1 : 0, 0)}</td>`
      return `<td>${pct(s.odds.exactly[i], 0)}</td><td>${pct(s.odds.atLeast[i], 0)}</td><td>${pct(s.odds.atMost[i], 0)}</td>`
    }).join('')
    html += `<tr><td>${v}</td>${cells}</tr>`
  }
  t.innerHTML = html
  box.appendChild(t)
}

function round (x) { return Math.round(x * 10) / 10 }
function esc (s) { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) }
