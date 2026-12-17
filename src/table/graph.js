// Bar graph of a roll's odds, drawn on a canvas.
//
// drawGraph(canvas, { series, mode, curve }) -> hit(x) for tooltips
//   series: [{ name, color, odds }] (odds from src/odds/dist.js, 1 or 2 of them)
//   mode: 'exactly' | 'atLeast' | 'atMost'
//   curve: draw the bell curve (same average and spread) over the first series
// Returns a function from a canvas x (CSS px) to the total under it, or null.

const INK = '#e8efe9'
const MUTED = 'rgba(232,239,233,.6)'
const GRID = 'rgba(232,239,233,.12)'
const CURVE = '#f4f1e6'

export function drawGraph (canvas, { series, mode, curve }) {
  const dpr = window.devicePixelRatio || 1
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  const g = canvas.getContext('2d')
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, w, h)

  const pad = { l: 40, r: 8, t: 10, b: 24 }
  const lo = Math.min(...series.map(s => s.odds.min))
  const hi = Math.max(...series.map(s => s.odds.max))
  const n = hi - lo + 1
  const at = (s, total) => {
    const i = total - s.odds.min
    if (i < 0) return mode === 'atLeast' ? 1 : 0
    if (i >= s.odds.totals.length) return mode === 'atMost' ? 1 : 0
    return s.odds[mode === 'exactly' ? 'exactly' : mode][i]
  }
  let top = 0
  for (const s of series) for (let t = lo; t <= hi; t++) top = Math.max(top, at(s, t))
  if (curve && mode === 'exactly') top = Math.max(top, normal(series[0].odds, series[0].odds.mean))
  top = niceTop(top)

  const plotW = w - pad.l - pad.r
  const plotH = h - pad.t - pad.b
  const slot = plotW / n
  const y = p => pad.t + plotH - p / top * plotH

  // Grid and the % axis: recessive, four steps.
  g.font = '11px system-ui, sans-serif'
  g.textAlign = 'right'
  g.textBaseline = 'middle'
  for (let k = 0; k <= 4; k++) {
    const p = top * k / 4
    g.strokeStyle = GRID
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(pad.l, Math.round(y(p)) + 0.5)
    g.lineTo(w - pad.r, Math.round(y(p)) + 0.5)
    g.stroke()
    g.fillStyle = MUTED
    g.fillText(Math.round(p * 1000) / 10 + '%', pad.l - 6, y(p))
  }

  // Bars: side by side when comparing, 2px gaps, rounded tops.
  const gap = slot > 6 ? 2 : 0
  const barW = Math.max(1, (slot - gap) / series.length)
  series.forEach((s, si) => {
    g.fillStyle = s.color
    for (let t = lo; t <= hi; t++) {
      const p = at(s, t)
      if (p <= 0) continue
      const x = pad.l + (t - lo) * slot + gap / 2 + si * barW
      bar(g, x, y(p), barW - (series.length > 1 && gap ? 1 : 0), pad.t + plotH - y(p), barW > 6 ? 4 : 0)
    }
  })

  if (curve && mode === 'exactly') {
    const o = series[0].odds
    g.strokeStyle = CURVE
    g.lineWidth = 2
    g.setLineDash([5, 4])
    g.beginPath()
    for (let px = 0; px <= plotW; px += 2) {
      const t = lo - 0.5 + px / slot
      const yy = y(normal(o, t))
      px ? g.lineTo(pad.l + px, yy) : g.moveTo(pad.l + px, yy)
    }
    g.stroke()
    g.setLineDash([])
  }

  // Totals along the bottom, thinned so they never collide.
  g.fillStyle = MUTED
  g.textAlign = 'center'
  g.textBaseline = 'top'
  const every = Math.max(1, Math.ceil(28 / slot))
  for (let t = lo; t <= hi; t++) {
    if ((t - lo) % every) continue
    g.fillText(String(t), pad.l + (t - lo + 0.5) * slot, pad.t + plotH + 6)
  }
  g.strokeStyle = INK
  g.beginPath()
  g.moveTo(pad.l, pad.t + plotH + 0.5)
  g.lineTo(w - pad.r, pad.t + plotH + 0.5)
  g.stroke()

  return (x) => {
    const t = lo + Math.floor((x - pad.l) / slot)
    return t >= lo && t <= hi ? t : null
  }
}

// Bell curve with the roll's average and spread, scaled to one total per bar.
function normal (o, t) {
  if (!o.sd) return 0
  const z = (t - o.mean) / o.sd
  return Math.exp(-z * z / 2) / (o.sd * Math.sqrt(2 * Math.PI))
}

function bar (g, x, top, w, h, r) {
  r = Math.min(r, w / 2, h)
  g.beginPath()
  g.moveTo(x, top + h)
  g.lineTo(x, top + r)
  g.quadraticCurveTo(x, top, x + r, top)
  g.lineTo(x + w - r, top)
  g.quadraticCurveTo(x + w, top, x + w, top + r)
  g.lineTo(x + w, top + h)
  g.closePath()
  g.fill()
}

function niceTop (p) {
  for (const step of [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1]) if (p <= step) return step
  return 1
}

export function pct (p, scale = p) {
  const v = p * 100
  if (v === 0) return '0%'
  if (scale < 0.05 || v < 1) return v.toFixed(1) + '%'
  return Math.round(v) + '%'
}
