// Dice shapes. Each die is a convex solid given by its corner points; the
// faces are found from the points, so every shape goes through one path.
//
// shape(kind) -> {
//   vertices: [[x, y, z]], faces: [[vertex index, ...]] (counter-clockwise
//   seen from outside), labels: [string per face], values: [number per face],
//   corners: [label per vertex] (d4 only: the d4 is read at the top corner)
// }

import { SYMBOL_DICE } from './symbols.js'

const PHI = (1 + Math.sqrt(5)) / 2

const SIZE = {
  d4: 1.25, d6: 0.95, d8: 1.15, d10: 1.1, d12: 1.15, d20: 1.2, d100t: 1.1, d100u: 1.1
}

const cache = new Map()

export function shape (kind) {
  if (!cache.has(kind)) cache.set(kind, build(kind))
  return cache.get(kind)
}

function build (kind) {
  // A symbol die: the plain solid with symbols on it. values stay the face's
  // number, so face v shows faces[v - 1].
  if (SYMBOL_DICE[kind]) {
    const s = shape(SYMBOL_DICE[kind].solid)
    return { ...s, kind, labels: s.values.map(v => SYMBOL_DICE[kind].faces[v - 1]) }
  }
  const points = corners(kind)
  const scale = SIZE[kind] / Math.max(...points.map(len))
  const vertices = points.map(p => p.map(x => x * scale))
  const faces = findFaces(vertices)
  const n = faces.length
  const s = { kind, vertices, faces, values: [], labels: [], corners: null }

  if (kind === 'd4') {
    // Each corner carries a number; the result is the corner pointing up.
    s.corners = vertices.map((_, i) => String(i + 1))
    s.values = faces.map(() => 0)
    s.labels = faces.map(() => '')
    return s
  }

  // Opposite faces add up to n + 1, as on real dice.
  const order = pairOpposites(vertices, faces)
  order.forEach((f, i) => { s.values[f] = i + 1 })
  for (let f = 0; f < n; f++) {
    const v = s.values[f]
    if (kind === 'd10') { s.labels[f] = String(v % 10); s.values[f] = v === 10 ? 0 : v }
    else if (kind === 'd100u') { s.labels[f] = String(v % 10); s.values[f] = v % 10 }
    else if (kind === 'd100t') { s.labels[f] = String(v % 10) + '0'; s.values[f] = (v % 10) * 10 }
    else s.labels[f] = String(v)
  }
  // A d10 rolled on its own reads 0 as 10.
  if (kind === 'd10') s.values = s.values.map(v => v || 10)
  return s
}

function corners (kind) {
  if (kind === 'd4') return [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]
  if (kind === 'd6') {
    const out = []
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) out.push([x, y, z])
    return out
  }
  if (kind === 'd8') return [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
  if (kind === 'd12') {
    const out = []
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) out.push([x, y, z])
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        out.push([0, a / PHI, b * PHI], [a / PHI, b * PHI, 0], [a * PHI, 0, b / PHI])
      }
    }
    return out
  }
  if (kind === 'd20') {
    const out = []
    for (const a of [-1, 1]) for (const b of [-1, 1]) out.push([0, a, b * PHI], [a, b * PHI, 0], [a * PHI, 0, b])
    return out
  }
  if (kind === 'd10' || kind === 'd100t' || kind === 'd100u') {
    // Pentagonal trapezohedron. The ring heights keep each kite flat:
    // a = h (1 - cos 36) / (1 + cos 36).
    const h = 1
    const c = Math.cos(Math.PI / 5)
    const a = h * (1 - c) / (1 + c)
    const out = [[0, h, 0], [0, -h, 0]]
    for (let i = 0; i < 10; i++) {
      const t = i * Math.PI / 5
      out.push([Math.cos(t), i % 2 ? -a : a, Math.sin(t)])
    }
    return out
  }
  throw new Error('Unknown die ' + kind)
}

// Every plane through three corners with all other corners on one side is a
// face; collect the corners on it and sort them around its centre.
function findFaces (v) {
  const eps = 1e-6
  const seen = new Set()
  const faces = []
  for (let i = 0; i < v.length; i++) {
    for (let j = i + 1; j < v.length; j++) {
      for (let k = j + 1; k < v.length; k++) {
        let n = cross(sub(v[j], v[i]), sub(v[k], v[i]))
        if (len(n) < eps) continue
        n = norm(n)
        const d = dot(n, v[i])
        let above = 0
        let below = 0
        const on = []
        v.forEach((p, m) => {
          const s = dot(n, p) - d
          if (s > eps) above++
          else if (s < -eps) below++
          else on.push(m)
        })
        if (above && below) continue
        if (above) n = n.map(x => -x)
        const key = on.slice().sort((x, y) => x - y).join(',')
        if (seen.has(key)) continue
        seen.add(key)
        faces.push(sortAround(v, on, n))
      }
    }
  }
  return faces
}

function sortAround (v, idx, n) {
  const c = centroid(idx.map(i => v[i]))
  const u = norm(sub(v[idx[0]], c))
  const w = cross(n, u)
  return idx
    .map(i => { const d = sub(v[i], c); return [Math.atan2(dot(d, w), dot(d, u)), i] })
    .sort((a, b) => a[0] - b[0])
    .map(x => x[1])
}

// Face order such that faces k and n-1-k are opposite each other.
function pairOpposites (v, faces) {
  const normals = faces.map(f => faceNormal(v, f))
  const used = new Set()
  const lo = []
  const hi = []
  for (let f = 0; f < faces.length; f++) {
    if (used.has(f)) continue
    let best = -1
    let bestDot = 2
    for (let g = 0; g < faces.length; g++) {
      if (g === f || used.has(g)) continue
      const d = dot(normals[f], normals[g])
      if (d < bestDot) { bestDot = d; best = g }
    }
    used.add(f); used.add(best)
    lo.push(f); hi.unshift(best)
  }
  return lo.concat(hi)
}

export function faceNormal (v, f) {
  return norm(cross(sub(v[f[1]], v[f[0]]), sub(v[f[2]], v[f[0]])))
}

export function centroid (pts) {
  const c = [0, 0, 0]
  for (const p of pts) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2] }
  return c.map(x => x / pts.length)
}

function sub (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
function dot (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
function cross (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }
function len (a) { return Math.sqrt(dot(a, a)) }
function norm (a) { const l = len(a); return a.map(x => x / l) }
