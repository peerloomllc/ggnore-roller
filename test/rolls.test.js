import test from 'node:test'
import assert from 'node:assert/strict'
import { rollFrom, addDie, diceFor, totalOf, notation } from '../src/table/rolls.js'

test('typed rolls become dice on the table', () => {
  assert.deepEqual(diceFor(rollFrom('2d6+3')).map(d => d.kind), ['d6', 'd6'])
  assert.deepEqual(diceFor(rollFrom('d%')).map(d => d.kind), ['d100t', 'd100u'])
  assert.deepEqual(diceFor(rollFrom('d20 advantage')).map(d => d.kind), ['d20', 'd20'])
  assert.throws(() => rollFrom('d7'), /no d7/)
  assert.throws(() => rollFrom('21d6'), /Up to 20/)
  assert.throws(() => rollFrom('banana'), /Could not read/)
})

test('tray dice join the roll', () => {
  let t = []
  t = addDie(t, 6)
  t = addDie(t, 20)
  t = addDie(t, 6)
  assert.equal(notation(t), '2d6 + d20')
  t = addDie(rollFrom('4d6 drop lowest'), 6)
  assert.equal(notation(t), '4d6 drop lowest + d6')
  let full = rollFrom('20d4')
  assert.equal(addDie(full, 6), full)
})

test('totals with modifiers, drops and d%', () => {
  assert.deepEqual(totalOf(rollFrom('2d6+3'), [4, 5]), { total: 12, text: '(4 + 5) + 3', crit: null })
  assert.deepEqual(totalOf(rollFrom('4d6 drop lowest'), [3, 6, 1, 5]), { total: 14, text: '(3 + 6 + [1] + 5)', crit: null })
  assert.equal(totalOf(rollFrom('d%'), [70, 3]).total, 73)
  assert.equal(totalOf(rollFrom('d%'), [0, 0]).total, 100)
  assert.equal(totalOf(rollFrom('d6-d4-1'), [5, 2]).total, 2)
  assert.equal(totalOf(rollFrom('d6-d4-1'), [5, 2]).text, '5 - 2 - 1')
})

test('natural 20 and 1 only count on a kept d20', () => {
  assert.equal(totalOf(rollFrom('d20+5'), [20]).crit, 'nat20')
  assert.equal(totalOf(rollFrom('d20+5'), [1]).crit, 'nat1')
  assert.equal(totalOf(rollFrom('d20 disadvantage'), [20, 3]).crit, null)
  assert.equal(totalOf(rollFrom('d20 advantage'), [20, 3]).crit, 'nat20')
  assert.equal(totalOf(rollFrom('d20 advantage'), [1, 1]).crit, 'nat1')
  assert.equal(totalOf(rollFrom('d12'), [1]).crit, null)
})

test('notation reads back the way it was typed', () => {
  for (const s of ['2d6 + 3', 'd20 advantage + 5', '4d6 drop lowest', 'd% - 2', '5d8 keep highest 2']) {
    assert.equal(notation(rollFrom(s)), s)
  }
})
