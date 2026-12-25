// A roll on the table: the parsed terms (from src/odds/parse.js) and the
// dice that stand for them. Turns dice values back into a total. Symbol dice
// (see symbols.js) are terms of { symbol, count } and never mix with numbers.

import { parse } from '../odds/parse.js'
import { parseSymbols } from './symbols.js'

export const MAX_TABLE_DICE = 20
const KINDS = { 4: 'd4', 6: 'd6', 8: 'd8', 10: 'd10', 12: 'd12', 20: 'd20' }

// Text to a roll. Throws with a plain message if it cannot go on the table.
export function rollFrom (text) {
  const terms = parseSymbols(text) || parse(text)
  for (const t of terms) {
    if (!t.symbol && t.constant === undefined && !KINDS[t.sides] && t.sides !== 100) {
      throw new Error('There is no d' + t.sides + ' on the table')
    }
  }
  if (diceFor(terms).length > MAX_TABLE_DICE) throw new Error('Up to ' + MAX_TABLE_DICE + ' dice fit on the table')
  return terms
}

export const isSymbols = terms => terms.length > 0 && !!terms[0].symbol

// One more symbol die from the tray. Numbered dice on the table make way.
export function addSymbolDie (terms, symbol) {
  const old = isSymbols(terms) ? terms : []
  const same = old.some(t => t.symbol === symbol)
  const next = same ? old.map(t => t.symbol === symbol ? { ...t, count: t.count + 1 } : t) : [...old, { symbol, count: 1 }]
  return diceFor(next).length > MAX_TABLE_DICE ? terms : next
}

// One more die from the tray: joins a plain term of the same die if there is one.
export function addDie (terms, sides) {
  if (isSymbols(terms)) terms = []
  const same = terms.find(t => t.sign > 0 && t.sides === sides && t.keep === t.count)
  const next = terms.map(t => t === same ? { ...t, count: t.count + 1, keep: t.keep + 1 } : t)
  if (!same) next.push({ sign: 1, count: 1, sides, keep: 1, keepHighest: true })
  if (diceFor(next).length > MAX_TABLE_DICE) return terms
  return next
}

// The physical dice: [{ kind, term }]. A d% is a tens die and a units die.
export function diceFor (terms) {
  const out = []
  terms.forEach((t, term) => {
    if (t.constant !== undefined) return
    for (let i = 0; i < t.count; i++) {
      if (t.symbol) out.push({ kind: t.symbol, term })
      else if (t.sides === 100) out.push({ kind: 'd100t', term }, { kind: 'd100u', term })
      else out.push({ kind: KINDS[t.sides], term })
    }
  })
  return out
}

// values: one per physical die, in diceFor order.
// Returns { total, text, crit } where text lists each die and what was dropped,
// and crit is 'nat20' / 'nat1' when a kept d20 shows 20 / 1.
export function totalOf (terms, values) {
  const dice = diceFor(terms)
  let total = 0
  let crit = null
  const parts = []
  let v = 0
  terms.forEach((t, term) => {
    const sign = t.sign < 0 ? '- ' : (parts.length ? '+ ' : '')
    if (t.constant !== undefined) {
      total += t.sign * t.constant
      parts.push(sign + t.constant)
      return
    }
    const rolled = []
    while (v < dice.length && dice[v].term === term) {
      if (dice[v].kind === 'd100t') { rolled.push(values[v] + values[v + 1] || 100); v += 2 }
      else { rolled.push(values[v]); v++ }
    }
    const order = rolled.map((x, i) => i).sort((a, b) => t.keepHighest ? rolled[b] - rolled[a] : rolled[a] - rolled[b])
    const kept = new Set(order.slice(0, t.keep))
    let sum = 0
    const shown = rolled.map((x, i) => {
      if (!kept.has(i)) return '[' + x + ']'
      sum += x
      if (t.sides === 20 && x === 20) crit = 'nat20'
      if (t.sides === 20 && x === 1 && crit !== 'nat20') crit = 'nat1'
      return String(x)
    })
    total += t.sign * sum
    parts.push(sign + (shown.length > 1 ? '(' + shown.join(' + ') + ')' : shown[0]))
  })
  return { total, text: parts.join(' '), crit }
}

// Terms back to text, for the history and the roll line: "2d6 + d20 - 1".
export function notation (terms) {
  if (isSymbols(terms)) return terms.map(t => t.count + ' ' + t.symbol).join(', ')
  return terms.map((t, i) => {
    const sign = t.sign < 0 ? '- ' : (i ? '+ ' : '')
    if (t.constant !== undefined) return sign + t.constant
    const die = (t.count > 1 ? t.count : '') + 'd' + (t.sides === 100 ? '%' : t.sides)
    if (t.count === 2 && t.keep === 1 && t.sides === 20) return sign + 'd20 ' + (t.keepHighest ? 'advantage' : 'disadvantage')
    if (t.keep === t.count) return sign + die
    const drop = t.count - t.keep
    if (drop === 1) return sign + die + ' drop ' + (t.keepHighest ? 'lowest' : 'highest')
    return sign + die + ' keep ' + (t.keepHighest ? 'highest ' : 'lowest ') + t.keep
  }).join(' ')
}
