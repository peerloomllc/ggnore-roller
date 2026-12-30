import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, distribution, odds, chanceAtLeast } from '../src/odds/index.js'

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, (msg || '') + ` ${a} vs ${b}`)

// Every combination rolled one by one, to check the fast counting against.
function bruteForce (count, sides, keep, keepHighest) {
  const counts = new Map()
  const dice = new Array(count).fill(1)
  let total = 0
  for (;;) {
    const sorted = dice.slice().sort((a, b) => keepHighest ? b - a : a - b)
    const s = sorted.slice(0, keep).reduce((a, b) => a + b, 0)
    counts.set(s, (counts.get(s) || 0) + 1)
    total++
    let i = 0
    while (i < count && dice[i] === sides) dice[i++] = 1
    if (i === count) break
    dice[i]++
  }
  return { counts, total }
}

function sameAsBruteForce (notation, count, sides, keep, keepHighest) {
  const d = distribution(notation)
  const { counts, total } = bruteForce(count, sides, keep, keepHighest)
  let sum = 0
  for (let i = 0; i < d.p.length; i++) {
    close(d.p[i], (counts.get(d.min + i) || 0) / total, notation + ' total ' + (d.min + i))
    sum += d.p[i]
  }
  close(sum, 1, notation + ' adds up to 1')
}

test('reads dice notation', () => {
  assert.deepEqual(parse('d20'), [{ sign: 1, count: 1, sides: 20, keep: 1, keepHighest: true }])
  assert.deepEqual(parse('2d6 + 3'), [
    { sign: 1, count: 2, sides: 6, keep: 2, keepHighest: true },
    { sign: 1, constant: 3 }
  ])
  assert.deepEqual(parse('d%'), [{ sign: 1, count: 1, sides: 100, keep: 1, keepHighest: true }])
  assert.deepEqual(parse('4d6 drop lowest'), [{ sign: 1, count: 4, sides: 6, keep: 3, keepHighest: true }])
  assert.deepEqual(parse('4d6kh3'), parse('4d6dl1'))
  assert.deepEqual(parse('4d6 keep highest 3'), parse('4d6dl1'))
  assert.deepEqual(parse('5d8 kl 2'), parse('5d8kl2'))
  assert.deepEqual(parse('d20 advantage'), [{ sign: 1, count: 2, sides: 20, keep: 1, keepHighest: true }])
  assert.deepEqual(parse('D20 Dis'), [{ sign: 1, count: 2, sides: 20, keep: 1, keepHighest: false }])
  assert.deepEqual(parse('d20-1')[1], { sign: -1, constant: 1 })
})

test('refuses rolls it cannot read', () => {
  for (const bad of ['', 'banana', 'd', '2d', 'd1', '3d6 advantage', '4d6kh5', '101d6', '21d6kh3', 'd6++2', 'd6 2']) {
    assert.throws(() => parse(bad), Error, bad)
  }
})

test('2d6: seven is the most likely total', () => {
  const o = odds('2d6')
  assert.equal(o.min, 2)
  assert.equal(o.max, 12)
  close(o.exactly[7 - 2], 6 / 36)
  close(o.mean, 7)
  close(o.sd, Math.sqrt(35 / 6))
})

test('3d6: 18 comes up 1 time in 216', () => {
  close(distribution('3d6').p.at(-1), 1 / 216)
  sameAsBruteForce('3d6', 3, 6, 3, true)
})

test('d20 with advantage and disadvantage', () => {
  close(chanceAtLeast('d20 adv', 15), 1 - (14 / 20) ** 2)
  close(chanceAtLeast('d20 dis', 15), (6 / 20) ** 2)
  close(chanceAtLeast('d20', 15), 6 / 20)
  sameAsBruteForce('2d20kh1', 2, 20, 1, true)
  sameAsBruteForce('2d20kl1', 2, 20, 1, false)
})

test('keep and drop match rolling every combination', () => {
  sameAsBruteForce('4d6 drop lowest', 4, 6, 3, true)
  sameAsBruteForce('4d6dh1', 4, 6, 3, false)
  sameAsBruteForce('5d8kh2', 5, 8, 2, true)
  sameAsBruteForce('5d4kl3', 5, 4, 3, false)
  sameAsBruteForce('3d10kh0', 3, 10, 0, true)
})

test('4d6 drop lowest averages about 12.24', () => {
  close(odds('4d6dl1').mean, 15869 / 1296)
})

test('modifiers and subtracting dice', () => {
  const o = odds('d20+5')
  assert.equal(o.min, 6)
  assert.equal(o.max, 25)
  const diff = odds('d6-d6')
  assert.equal(diff.min, -5)
  assert.equal(diff.max, 5)
  close(diff.mean, 0)
  close(diff.exactly[5], 6 / 36)
  const flat = odds('7')
  assert.deepEqual([flat.min, flat.max, flat.mean], [7, 7, 7])
})

test('at least and at most graphs', () => {
  const o = odds('d6')
  assert.deepEqual(o.totals, [1, 2, 3, 4, 5, 6])
  close(o.atLeast[0], 1)
  close(o.atLeast[5], 1 / 6)
  close(o.atMost[0], 1 / 6)
  close(o.atMost[5], 1)
  const m = odds('3d6')
  for (let i = 0; i < m.totals.length; i++) {
    close(m.atLeast[i], chanceAtLeast('3d6', m.totals[i]))
  }
})

test('rolls that take too long are refused', () => {
  for (const r of ['100d1000', '100d100+d6', '20d1000kh10', '10d1000 drop lowest']) assert.throws(() => distribution(r), /Too big/, r)
  // Everything that fits on the table stays far below the limits.
  for (const r of ['100d100', '10d1000', '20d100 drop lowest']) distribution(r)
})

test('big rolls stay quick and add up to 1', () => {
  const t = Date.now()
  for (const r of ['100d6', '20d20kh10', '20d100kl19', '10d100+5d12-3']) {
    const sum = distribution(r).p.reduce((a, b) => a + b, 0)
    close(sum, 1, r)
  }
  assert.ok(Date.now() - t < 5000, 'took ' + (Date.now() - t) + ' ms')
})
