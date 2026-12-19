import test from 'node:test'
import assert from 'node:assert/strict'
import { turned } from '../src/table/knob.js'

test('the knob follows the finger the short way round', () => {
  assert.equal(turned(10, 40), 30)
  assert.equal(turned(40, 10), -30)
  assert.equal(turned(170, -170), 20) // past the left side, where angles jump
  assert.equal(turned(-170, 170), -20)
})
