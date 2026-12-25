// Symbol dice for story games: good dice (blue, green, yellow) against bad
// ones (black, purple, red). Symbols cancel out in pairs, so the result is
// what is left over instead of a total. Dice go by their colour.
//
// Symbols: S success, A advantage, F failure, T threat, G "GG" (also counts
// as a success) and N "NO RE" (also counts as a failure).

export const SYMBOL_DICE = {
  blue: { solid: 'd6', color: '#2e9fe0', ink: '#06202f', faces: ['', '', 'S', 'SA', 'AA', 'A'] },
  green: { solid: 'd8', color: '#1f8f3f', ink: '#fff', faces: ['', 'S', 'S', 'SS', 'A', 'A', 'SA', 'AA'] },
  yellow: { solid: 'd12', color: '#f2c018', ink: '#2a1e00', faces: ['', 'S', 'S', 'SS', 'SS', 'A', 'SA', 'SA', 'SA', 'AA', 'AA', 'G'] },
  black: { solid: 'd6', color: '#17181b', ink: '#fff', faces: ['', '', 'F', 'F', 'T', 'T'] },
  purple: { solid: 'd8', color: '#6a2c9c', ink: '#fff', faces: ['', 'F', 'FF', 'T', 'T', 'T', 'TT', 'FT'] },
  red: { solid: 'd12', color: '#b81f2b', ink: '#fff', faces: ['', 'F', 'F', 'FF', 'FF', 'T', 'T', 'FT', 'FT', 'TT', 'TT', 'N'] }
}

const NAMES = { S: 'Success', A: 'Advantage', F: 'Failure', T: 'Threat', G: 'GG', N: 'NO RE' }

// "2 green, 1 purple" to [{ symbol, count }], or null if it is not about
// symbol dice.
export function parseSymbols (text) {
  const parts = String(text).toLowerCase().split(/[\s,+]+/).filter(Boolean)
  const terms = []
  let count = null
  for (const p of parts) {
    if (/^\d+$/.test(p) && count === null) { count = Number(p); continue }
    if (!Object.keys(SYMBOL_DICE).includes(p) || count === 0) return null
    const same = terms.find(t => t.symbol === p)
    if (same) same.count += count ?? 1
    else terms.push({ symbol: p, count: count ?? 1 })
    count = null
  }
  return terms.length && count === null ? terms : null
}

// labels: the symbols on each die's top face, like ['SA', '', 'F'].
// Returns { left, works, text, crit }: left is [[symbol, how many]] after
// cancelling, crit is 'gg' or 'nore' when one shows (GG wins if both do).
export function resultOf (labels) {
  const all = labels.join('')
  const n = s => all.split(s).length - 1
  const success = n('S') + n('G') - n('F') - n('N')
  const advantage = n('A') - n('T')
  const left = [
    ['G', n('G')], ['N', n('N')],
    [success > 0 ? 'S' : 'F', Math.abs(success)],
    [advantage > 0 ? 'A' : 'T', Math.abs(advantage)]
  ].filter(([, many]) => many)
  const works = success > 0
  const words = left.map(([s, many]) => many + ' ' + NAMES[s]).join(', ')
  return { left, works, text: (works ? 'It works: ' : 'It fails: ') + (words || 'nothing left over'), crit: n('G') ? 'gg' : n('N') ? 'nore' : null }
}

export const isGood = symbol => 'SAG'.includes(symbol)

// Drawn on a 24 by 24 square. width: a line that thick, otherwise filled.
const ART = {
  S: { path: 'M4 13l5 5L20 6', width: 4.2 },
  F: { path: 'M5 5l14 14M19 5L5 19', width: 4.2 },
  A: { path: 'M12 1.5l3.1 6.9 7.5.8-5.6 5 1.6 7.4L12 17.8 5.4 21.6 7 14.2 1.4 9.2l7.5-.8z' },
  T: { path: 'M14.5 1L4 13.8h6.3L8.5 23 20 9.2h-6.9z' },
  G: { words: ['GG'], size: 0.82 },
  N: { words: ['NO', 'RE'], size: 0.62 }
}

// One face's symbols in the middle of a square canvas. radius: the largest
// circle that fits inside the face.
export function paintFace (g, label, size, radius, ink) {
  const px = radius * (label.length > 1 ? 0.86 : 1.3)
  ;[...label].forEach((s, i) => paint(g, s, size / 2 + (label.length > 1 ? (i ? 1 : -1) * radius * 0.48 : 0), size / 2, px, ink))
}

function paint (g, symbol, x, y, px, ink) {
  const art = ART[symbol]
  g.save()
  g.translate(x, y)
  g.fillStyle = g.strokeStyle = ink
  if (art.words) {
    const line = px * art.size
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = '900 ' + line + 'px system-ui, sans-serif'
    art.words.forEach((w, i) => g.fillText(w, 0, (i - (art.words.length - 1) / 2) * line * 0.92))
  } else {
    g.scale(px / 24, px / 24)
    g.translate(-12, -12)
    const p = new Path2D(art.path)
    if (art.width) {
      g.lineWidth = art.width
      g.lineCap = g.lineJoin = 'round'
      g.stroke(p)
    } else g.fill(p)
  }
  g.restore()
}

// The same symbol as an inline picture, in the text colour.
export function symbolIcon (symbol) {
  const art = ART[symbol]
  const inside = art.words
    ? art.words.map((w, i) => `<text x="12" y="${art.words.length > 1 ? 10.5 + i * 11.5 : 17.5}">${w}</text>`).join('')
    : `<path d="${art.path}" ${art.width ? `fill="none" stroke="currentColor" stroke-width="${art.width}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`
  const type = art.words ? ` font-family="system-ui, sans-serif" font-weight="900" text-anchor="middle" font-size="${art.words.length > 1 ? 12 : 16}"` : ''
  return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"${type}>${inside}</svg>`
}

// The die's outline for its tray button.
const OUTLINE = {
  d6: '<rect x="4" y="4" width="16" height="16" rx="3"/>',
  d8: '<path d="M12 1.5L22 12 12 22.5 2 12z"/>',
  d12: '<path d="M12 1.5l10.5 7.7-4 12.3h-13l-4-12.3z"/>'
}
export const dieIcon = kind => `<svg viewBox="0 0 24 24" width="32" height="32" fill="${SYMBOL_DICE[kind].color}" stroke="rgba(255,255,255,.55)" stroke-linejoin="round" aria-hidden="true">${OUTLINE[SYMBOL_DICE[kind].solid]}</svg>`
