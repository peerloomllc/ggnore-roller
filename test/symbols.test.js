import test from 'node:test'
import assert from 'node:assert/strict'
import { SYMBOL_DICE, parseSymbols, resultOf } from '../src/table/symbols.js'
import { shape } from '../src/table/shapes.js'
import { rollFrom, addDie, addSymbolDie, diceFor, notation } from '../src/table/rolls.js'
import { symbolOdds } from '../src/odds/symbols.js'

test('every symbol die shows each of its faces once', () => {
  for (const [kind, d] of Object.entries(SYMBOL_DICE)) {
    const s = shape(kind)
    assert.equal(s.faces.length, d.faces.length)
    assert.deepEqual([...s.labels].sort(), [...d.faces].sort())
  }
  assert.equal(shape('d8').labels[0].length, 1) // the plain solid keeps its numbers
})

test('how often each symbol is on each die', () => {
  const count = (kind, s) => SYMBOL_DICE[kind].faces.join('').split(s).length - 1
  const table = Object.keys(SYMBOL_DICE).map(k => [k, ...'SAFTGN'].map((s, i) => i ? count(k, s) : s))
  assert.deepEqual(table, [
    ['blue', 2, 4, 0, 0, 0, 0], ['green', 5, 5, 0, 0, 0, 0], ['yellow', 9, 8, 0, 0, 1, 0],
    ['black', 0, 0, 2, 2, 0, 0], ['purple', 0, 0, 4, 6, 0, 0], ['red', 0, 0, 8, 8, 0, 1]
  ])
})

test('symbols cancel out', () => {
  assert.deepEqual(resultOf(['SS', 'SA', 'F', 'TT']), { left: [['S', 2], ['T', 1]], works: true, text: 'It works: 2 Success, 1 Threat', crit: null })
  assert.deepEqual(resultOf(['A', 'F']), { left: [['F', 1], ['A', 1]], works: false, text: 'It fails: 1 Failure, 1 Advantage', crit: null })
  assert.deepEqual(resultOf(['S', 'F', 'A', 'T', '']), { left: [], works: false, text: 'It fails: nothing left over', crit: null })
  assert.equal(resultOf(['', '']).works, false)
})

test('GG is also a success and NO RE also a failure, and neither removes the other', () => {
  assert.equal(resultOf(['G']).text, 'It works: 1 GG, 1 Success')
  assert.equal(resultOf(['N']).text, 'It fails: 1 NO RE, 1 Failure')
  assert.deepEqual([['G'], ['N', 'S'], ['N', 'G']].map(l => resultOf(l).crit), ['gg', 'nore', 'gg'])
  assert.equal(resultOf(['G', 'N', 'S']).text, 'It works: 1 GG, 1 NO RE, 1 Success')
})

test('typed symbol rolls', () => {
  assert.deepEqual(parseSymbols('2 Green, yellow + 1 purple green'), [{ symbol: 'green', count: 3 }, { symbol: 'yellow', count: 1 }, { symbol: 'purple', count: 1 }])
  for (const s of ['', '2', '2d6', 'green 2', '0 green', '2 3 green', '2 pink', 'constructor']) assert.equal(parseSymbols(s), null)
  assert.deepEqual(diceFor(rollFrom('2 green, 1 red')).map(d => d.kind), ['green', 'green', 'red'])
  assert.equal(notation(rollFrom('2 green 1 red')), '2 green, 1 red')
  assert.throws(() => rollFrom('21 green'), /Up to 20/)
  assert.throws(() => rollFrom('2 green + 3'), /Could not read/)
})

test('tray dice: numbers and symbols take turns on the table', () => {
  let t = addSymbolDie(addSymbolDie(addSymbolDie([], 'green'), 'red'), 'green')
  assert.equal(notation(t), '2 green, 1 red')
  assert.equal(notation(addDie(t, 6)), 'd6')
  assert.equal(notation(addSymbolDie(rollFrom('2d6+1'), 'blue')), '1 blue')
  t = rollFrom('20 blue')
  assert.equal(addSymbolDie(t, 'red'), t)
})

test('symbol odds match rolling every combination', () => {
  for (const text of ['2 green, 1 yellow, 1 purple', 'yellow, red, blue, black', '2 red', 'blue']) {
    const terms = parseSymbols(text)
    const all = diceFor(terms).reduce((rolls, d) => rolls.flatMap(r => SYMBOL_DICE[d.kind].faces.map(f => [...r, f])), [[]])
    const share = test => all.filter(labels => test(resultOf(labels), labels)).length / all.length
    const has = (r, s) => r.left.some(([x]) => x === s)
    const o = symbolOdds(terms)
    const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, text + ': ' + a + ' and ' + b)
    for (const [side, works] of [['works', true], ['fails', false]]) {
      near(o[side].all, share(r => r.works === works))
      near(o[side].advantage, share(r => r.works === works && has(r, 'A')))
      near(o[side].threat, share(r => r.works === works && has(r, 'T')))
      near(o[side].neither, share(r => r.works === works && !has(r, 'A') && !has(r, 'T')))
    }
    near(o.gg ?? 0, share((r, l) => l.includes('G')))
    near(o.noRe ?? 0, share((r, l) => l.includes('N')))
    o.left.totals.forEach((n, i) => near(o.left.exactly[i], share(r => {
      const s = r.left.find(([x]) => x === 'S' || x === 'F')
      return (s ? (s[0] === 'S' ? s[1] : -s[1]) : 0) === n
    })))
  }
  assert.equal(symbolOdds(parseSymbols('2 green')).gg, null)
})
