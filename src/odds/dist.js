// Exact chances for a parsed roll. Every combination is counted, nothing is
// simulated, so the numbers match AnyDice.
//
// A distribution is { min, p } where p[i] is the chance the total is min + i.

import { parse } from './parse.js'

export function distribution (roll) {
  const terms = typeof roll === 'string' ? parse(roll) : roll
  let d = { min: 0, p: [1] }
  for (const t of terms) {
    let td = t.constant !== undefined ? { min: t.constant, p: [1] } : diceTerm(t)
    if (t.sign < 0) td = negate(td)
    d = add(d, td)
  }
  return d
}

function diceTerm ({ count, sides, keep, keepHighest }) {
  if (keep === 0) return { min: 0, p: [1] }
  if (keep === count) {
    let d = { min: 0, p: [1] }
    const one = { min: 1, p: new Array(sides).fill(1 / sides) }
    for (let i = 0; i < count; i++) d = add(d, one)
    return d
  }
  return keepSome(count, sides, keep, keepHighest)
}

// Keep the highest (or lowest) `keep` of `count` dice. Faces are visited from
// the best down. For each face we choose how many dice show it; the first
// `keep` dice placed are the ones kept. ways[n][s] is the chance that the
// faces visited so far account for exactly n dice with s kept so far.
function keepSome (count, sides, keep, keepHighest) {
  const maxSum = keep * sides
  let ways = Array.from({ length: count + 1 }, () => new Float64Array(maxSum + 1))
  ways[0][0] = 1
  const binom = binomials(count)
  const q = 1 / sides
  for (let f = 0; f < sides; f++) {
    const v = keepHighest ? sides - f : f + 1
    const next = Array.from({ length: count + 1 }, () => new Float64Array(maxSum + 1))
    for (let n = 0; n <= count; n++) {
      for (let s = 0; s <= maxSum; s++) {
        const w = ways[n][s]
        if (!w) continue
        let qc = 1
        for (let c = 0; n + c <= count; c++) {
          const kept = Math.min(c, Math.max(0, keep - n))
          next[n + c][s + kept * v] += w * binom[count - n][c] * qc
          qc *= q
        }
      }
    }
    ways = next
  }
  const p = Array.from(ways[count].slice(keep))
  return trim({ min: keep, p })
}

function binomials (n) {
  const b = [[1]]
  for (let i = 1; i <= n; i++) {
    b[i] = [1]
    for (let k = 1; k < i; k++) b[i][k] = b[i - 1][k - 1] + b[i - 1][k]
    b[i][i] = 1
  }
  return b
}

function add (a, b) {
  const p = new Array(a.p.length + b.p.length - 1).fill(0)
  for (let i = 0; i < a.p.length; i++) {
    if (!a.p[i]) continue
    for (let j = 0; j < b.p.length; j++) p[i + j] += a.p[i] * b.p[j]
  }
  return { min: a.min + b.min, p }
}

function negate (d) {
  return { min: -(d.min + d.p.length - 1), p: d.p.slice().reverse() }
}

function trim (d) {
  let lo = 0
  let hi = d.p.length - 1
  while (lo < hi && d.p[lo] === 0) lo++
  while (hi > lo && d.p[hi] === 0) hi--
  return { min: d.min + lo, p: d.p.slice(lo, hi + 1) }
}

// Summary numbers and the three graphs for one roll.
export const odds = roll => summary(distribution(roll))

export function summary (d) {
  const totals = d.p.map((_, i) => d.min + i)
  let mean = 0
  for (let i = 0; i < d.p.length; i++) mean += totals[i] * d.p[i]
  let variance = 0
  for (let i = 0; i < d.p.length; i++) variance += (totals[i] - mean) ** 2 * d.p[i]
  const atMost = []
  let run = 0
  for (const x of d.p) { run += x; atMost.push(Math.min(1, run)) }
  const atLeast = atMost.map((_, i) => Math.min(1, i === 0 ? 1 : 1 - atMost[i - 1]))
  return {
    min: totals[0],
    max: totals[totals.length - 1],
    mean,
    sd: Math.sqrt(variance),
    totals,
    exactly: d.p,
    atLeast,
    atMost
  }
}

// Chance the total is at least `target` (for "do I hit AC 15?").
export function chanceAtLeast (roll, target) {
  const d = distribution(roll)
  let sum = 0
  for (let i = 0; i < d.p.length; i++) if (d.min + i >= target) sum += d.p[i]
  return Math.min(1, sum)
}
