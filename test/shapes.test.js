import test from 'node:test'
import assert from 'node:assert/strict'
import { shape, faceNormal, centroid } from '../src/table/shapes.js'

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

test('every die has the right faces and numbers', () => {
  const want = {
    d4: [4, 3], d6: [6, 4], d8: [8, 3], d10: [10, 4], d12: [12, 5], d20: [20, 3], d100t: [10, 4], d100u: [10, 4]
  }
  for (const [kind, [faces, sides]] of Object.entries(want)) {
    const s = shape(kind)
    assert.equal(s.faces.length, faces, kind + ' faces')
    for (const f of s.faces) assert.equal(f.length, sides, kind + ' corners per face')
  }
  assert.deepEqual(shape('d6').values.slice().sort(), [1, 2, 3, 4, 5, 6])
  assert.deepEqual(shape('d20').values.slice().sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 1))
  assert.deepEqual(shape('d10').values.slice().sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  assert.deepEqual(shape('d10').labels.slice().sort(), ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'])
  assert.deepEqual(shape('d100t').values.slice().sort((a, b) => a - b), [0, 10, 20, 30, 40, 50, 60, 70, 80, 90])
  assert.deepEqual(shape('d100t').labels.slice().sort(), ['00', '10', '20', '30', '40', '50', '60', '70', '80', '90'])
  assert.deepEqual(shape('d4').corners, ['1', '2', '3', '4'])
})

test('faces point outwards and are flat', () => {
  for (const kind of ['d4', 'd6', 'd8', 'd10', 'd12', 'd20']) {
    const s = shape(kind)
    for (const f of s.faces) {
      const n = faceNormal(s.vertices, f)
      const c = centroid(f.map(i => s.vertices[i]))
      assert.ok(dot(n, c) > 0, kind + ' face points outwards')
      for (const i of f) assert.ok(Math.abs(dot(n, s.vertices[i]) - dot(n, c)) < 1e-9, kind + ' face is flat')
    }
  }
})

test('opposite faces add up to sides + 1', () => {
  for (const kind of ['d6', 'd8', 'd12', 'd20']) {
    const s = shape(kind)
    const normals = s.faces.map(f => faceNormal(s.vertices, f))
    s.faces.forEach((_, f) => {
      const g = normals.findIndex(n => dot(n, normals[f]) < -0.999)
      assert.equal(s.values[f] + s.values[g], s.faces.length + 1, kind)
    })
  }
})
