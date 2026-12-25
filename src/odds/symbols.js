// Exact chances for symbol dice (src/table/symbols.js). Every combination is
// counted, as in dist.js.

import { summary } from './dist.js'
import { SYMBOL_DICE } from '../table/symbols.js'

// terms: [{ symbol, count }]. Returns
//   works, fails: { all, advantage, threat, neither } chances
//   gg, noRe: chance of at least one, or null when no die has it
//   left: the successes left over (below 0: failures), like odds() in dist.js
export function symbolOdds (terms) {
  const dice = terms.flatMap(t => Array(t.count).fill(SYMBOL_DICE[t.symbol].faces))
  // chance[s][a]: s successes and a advantages left over, both from -most up.
  // No face moves either by more than 2.
  const most = dice.length * 2
  const size = most * 2 + 1
  const empty = () => Array.from({ length: size }, () => new Float64Array(size))
  let chance = empty()
  chance[most][most] = 1
  for (const faces of dice) {
    const next = empty()
    for (const face of faces) {
      const n = symbols => [...face].filter(c => symbols.includes(c)).length
      const ds = n('SG') - n('FN')
      const da = n('A') - n('T')
      for (let s = 0; s < size; s++) {
        for (let a = 0; a < size; a++) if (chance[s][a]) next[s + ds][a + da] += chance[s][a] / faces.length
      }
    }
    chance = next
  }
  const works = { all: 0, advantage: 0, threat: 0, neither: 0 }
  const fails = { ...works }
  chance.forEach((row, s) => row.forEach((p, a) => {
    const to = s > most ? works : fails
    to.all += p
    to[a > most ? 'advantage' : a < most ? 'threat' : 'neither'] += p
  }))
  const sums = chance.map(row => row.reduce((x, p) => x + p, 0))
  const lo = sums.findIndex(p => p > 0)
  let hi = size - 1
  while (!sums[hi]) hi--
  const some = symbol => {
    const none = dice.reduce((p, faces) => p * faces.filter(f => !f.includes(symbol)).length / faces.length, 1)
    return dice.some(faces => faces.includes(symbol)) ? 1 - none : null
  }
  return { works, fails, gg: some('G'), noRe: some('N'), left: summary({ min: lo - most, p: sums.slice(lo, hi + 1) }) }
}
