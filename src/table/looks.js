// Dice skins and tables. Most are painted on a canvas; the two photo tables
// are seamless tiles made from Tim's photos (shadows and glare evened out).

import leatherMat from '../tables/leather-mat.jpg'
import pinePlanks from '../tables/pine-planks.jpg'
//
// A skin: { id, name, colors (one per die, in turn), ink (number colour),
//   roughness, metalness, opacity, paint(g, size, color) for the face }
// A table: { id, name, paint(g, size) or image (a tile), repeat, roughness, sound }
//   repeat: tiles across the table, or [across, down] when a tile is not square
//   sound is what the dice hit: 'felt' | 'wood' | 'stone'

export const SKINS = [
  { id: 'classic', name: 'Classic', colors: ['#c0392b', '#2471a3', '#1e8449', '#7d3c98', '#d68910', '#17a589', '#34495e', '#b03a2e', '#5b2c6f'], ink: '#fff', roughness: 0.35, metalness: 0.05 },
  { id: 'bone', name: 'Bone', colors: ['#e9dfc8'], ink: '#2b2117', roughness: 0.6, metalness: 0, paint: speckle('rgba(90,60,20,.10)', 900) },
  { id: 'obsidian', name: 'Obsidian', colors: ['#121214'], ink: '#e0b84f', roughness: 0.15, metalness: 0.2 },
  { id: 'ruby', name: 'Ruby glass', colors: ['#b3122e'], ink: '#fff', roughness: 0.08, metalness: 0, opacity: 0.82 },
  { id: 'sapphire', name: 'Sapphire glass', colors: ['#1546b3'], ink: '#fff', roughness: 0.08, metalness: 0, opacity: 0.82 },
  { id: 'gold', name: 'Gold', colors: ['#c9a227'], ink: '#3a2a05', roughness: 0.3, metalness: 0.9 },
  { id: 'marble', name: 'Marble', colors: ['#e6e6e2'], ink: '#1d4d34', roughness: 0.25, metalness: 0, paint: marble },
  { id: 'wood', name: 'Wood', colors: ['#9a6332'], ink: '#2a1607', roughness: 0.7, metalness: 0, paint: woodGrain(8) }
]

export const TABLES = [
  // Photo tiles: the mat is 10 by 3 squares, the planks one board high.
  { id: 'leather', name: 'Leather battle mat', image: leatherMat, repeat: [80 / 22.2, 80 / 6.66], roughness: 0.7, sound: 'wood' },
  { id: 'pine', name: 'Pine planks', image: pinePlanks, repeat: [80 / 16, 80 / 6.7], roughness: 0.75, sound: 'wood' },
  { id: 'felt', name: 'Green felt', paint: felt('#1f4d2b'), repeat: 8, roughness: 1, sound: 'felt' },
  { id: 'red', name: 'Red felt', paint: felt('#5a1a1f'), repeat: 8, roughness: 1, sound: 'felt' },
  { id: 'blue', name: 'Blue felt', paint: felt('#1b3557'), repeat: 8, roughness: 1, sound: 'felt' },
  { id: 'oak', name: 'Oak table', paint: planks, repeat: 3, roughness: 0.75, sound: 'wood' },
  { id: 'dungeon', name: 'Dungeon floor', paint: flagstones, repeat: 3, roughness: 0.95, sound: 'stone' },
  // Battle maps: about one die to a space. A hex tile holds two hex steps
  // across (6 r) and three down (3 x sqrt 3 r), hence the uneven repeat.
  { id: 'squares', name: 'Battle map squares', paint: squares, repeat: 9, roughness: 0.55, sound: 'wood' },
  { id: 'hexes', name: 'Battle map hexes', paint: hexes, repeat: [80 / 7.2, 80 / (3 * Math.sqrt(3) * 1.2)], roughness: 0.55, sound: 'wood' }
]

export const skinById = id => SKINS.find(s => s.id === id) || SKINS[0]
export const tableById = id => TABLES.find(t => t.id === id) || TABLES[0]

// Painters ------------------------------------------------------------------

function speckle (color, count) {
  return (g, size) => {
    g.fillStyle = color
    for (let i = 0; i < count; i++) g.fillRect(rnd(size), rnd(size), 1 + rnd(2), 1 + rnd(2))
  }
}

function marble (g, size) {
  g.lineCap = 'round'
  for (let k = 0; k < 7; k++) {
    g.strokeStyle = `rgba(110,110,120,${0.15 + rnd(0.25)})`
    g.lineWidth = 1 + rnd(3)
    g.beginPath()
    let x = rnd(size)
    let y = 0
    g.moveTo(x, y)
    while (y < size) {
      x += rnd(40) - 20
      y += 10 + rnd(20)
      g.lineTo(x, y)
    }
    g.stroke()
  }
}

function woodGrain (lines) {
  return (g, size, color) => {
    for (let i = 0; i < size; i += 3) {
      const t = Math.sin(i / size * Math.PI * lines + Math.sin(i / 17) * 0.8)
      g.fillStyle = t > 0.6 ? 'rgba(60,30,8,.28)' : t < -0.7 ? 'rgba(255,220,170,.10)' : 'rgba(0,0,0,0)'
      g.fillRect(0, i, size, 3)
    }
  }
}

function felt (color) {
  return (g, size) => {
    g.fillStyle = color
    g.fillRect(0, 0, size, size)
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)'
      g.fillRect(rnd(size), rnd(size), 2, 2)
    }
  }
}

function planks (g, size) {
  const rows = 4
  const h = size / rows
  for (let r = 0; r < rows; r++) {
    const shade = 120 + rnd(30)
    g.fillStyle = `rgb(${shade},${Math.round(shade * 0.62)},${Math.round(shade * 0.33)})`
    g.fillRect(0, r * h, size, h)
    for (let y = 0; y < h; y += 2) {
      const t = Math.sin((y / h) * 9 + r * 3 + Math.sin(y / 5) * 0.6)
      if (t > 0.55) { g.fillStyle = 'rgba(50,25,5,.18)'; g.fillRect(0, r * h + y, size, 2) }
    }
    g.fillStyle = 'rgba(20,10,2,.7)'
    g.fillRect(0, r * h, size, 2)
    const joint = rnd(size)
    g.fillRect(joint, r * h, 2, h)
  }
}

function flagstones (g, size) {
  g.fillStyle = '#2a2724'
  g.fillRect(0, 0, size, size)
  const n = 4
  const c = size / n
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const v = 70 + rnd(30)
      g.fillStyle = `rgb(${v},${v - 4},${v - 10})`
      const inset = 5
      g.beginPath()
      g.moveTo(i * c + inset + rnd(6), j * c + inset + rnd(6))
      g.lineTo((i + 1) * c - inset - rnd(6), j * c + inset + rnd(6))
      g.lineTo((i + 1) * c - inset - rnd(6), (j + 1) * c - inset - rnd(6))
      g.lineTo(i * c + inset + rnd(6), (j + 1) * c - inset - rnd(6))
      g.closePath()
      g.fill()
    }
  }
  speckle('rgba(0,0,0,.18)', 4000)(g, size)
  speckle('rgba(255,255,255,.05)', 2000)(g, size)
}

function mat (g, size) {
  g.fillStyle = '#ebe6d6'
  g.fillRect(0, 0, size, size)
  speckle('rgba(80,70,50,.05)', 3000)(g, size)
}

function squares (g, size) {
  mat(g, size)
  const n = 4
  g.fillStyle = 'rgba(30,30,30,.55)'
  for (let k = 0; k <= n; k++) {
    const p = Math.round(k * size / n)
    g.fillRect(p - 1.5, 0, 3, size)
    g.fillRect(0, p - 1.5, size, 3)
  }
}

// Flat-topped hexes of side r; the tile is 6 r wide and 3 sqrt 3 r high,
// squeezed into a square canvas (the table's repeat stretches it back).
function hexes (g, size) {
  mat(g, size)
  const r = 1
  const sx = size / (6 * r)
  const sy = size / (3 * Math.sqrt(3) * r)
  const h = Math.sqrt(3) * r
  g.strokeStyle = 'rgba(30,30,30,.55)'
  g.lineWidth = 3
  for (let c = -1; c <= 5; c++) {
    for (let row = -1; row <= 4; row++) {
      const cx = c * 1.5 * r
      const cy = (row + (c % 2 ? 0.5 : 0)) * h
      g.beginPath()
      for (let k = 0; k <= 6; k++) {
        const a = k * Math.PI / 3
        const x = (cx + r * Math.cos(a)) * sx
        const y = (cy + r * Math.sin(a)) * sy
        k ? g.lineTo(x, y) : g.moveTo(x, y)
      }
      g.stroke()
    }
  }
}

function rnd (n) { return Math.random() * n }
