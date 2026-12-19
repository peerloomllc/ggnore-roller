import test from 'node:test'
import assert from 'node:assert/strict'
import { settleMoments, startMoments, talkativeness } from '../src/table/moments.js'

const roll = o => settleMoments({ crit: null, lastCrit: null, total: 10, lastTotal: null, min: 1, max: 20, dice: 1, hasD20: true, ...o })

test('crits come first, and a second natural 1 has its own line', () => {
  assert.deepEqual(roll({ crit: 'nat20', total: 20 }).slice(0, 2), ['nat20', 'high'])
  assert.equal(roll({ crit: 'nat1', total: 1 })[0], 'nat1')
  assert.deepEqual(roll({ crit: 'nat1', lastCrit: 'nat1', total: 1 }).slice(0, 2), ['nat1again', 'nat1'])
})

test('a single d20 never counts as maximum damage', () => {
  assert.ok(!roll({ crit: 'nat20', total: 20 }).includes('max'))
  assert.ok(roll({ dice: 2, total: 20 }).includes('max'))
})

test('lowest and highest totals of damage rolls', () => {
  assert.equal(roll({ hasD20: false, dice: 3, min: 3, max: 18, total: 18 })[0], 'max')
  assert.equal(roll({ hasD20: false, dice: 3, min: 3, max: 18, total: 3 })[0], 'min')
})

test('seven twice, repeats, high and low', () => {
  assert.deepEqual(roll({ total: 7, lastTotal: 7 }).slice(0, 2), ['seven', 'again'])
  assert.ok(roll({ total: 12, lastTotal: 12 }).includes('again'))
  assert.ok(!roll({ total: 12, lastTotal: 12 }).includes('seven'))
  assert.ok(roll({ total: 17 }).includes('high'))
  assert.ok(roll({ total: 3 }).includes('low'))
  assert.equal(roll({ total: 10 }).at(-1), 'any')
})

test('throw moments', () => {
  assert.deepEqual(startMoments({ first: true, dice: 1, hasD20: true, keepsSome: false }), ['first', 'initiative', 'start'])
  assert.deepEqual(startMoments({ first: false, dice: 2, hasD20: true, keepsSome: true }), ['advantage', 'two', 'start'])
  assert.deepEqual(startMoments({ first: false, dice: 3, hasD20: false, keepsSome: false }), ['damage', 'start'])
})

test('the voices dial: 0 is off, 5 is normal, and it only goes up', () => {
  assert.equal(talkativeness(0), 0)
  assert.equal(talkativeness(5), 1)
  for (let n = 1; n <= 11; n++) assert.ok(talkativeness(n) > talkativeness(n - 1))
})
