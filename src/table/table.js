// The dice table: three.js draws it, cannon-es moves the dice.
//
// const t = createTable(canvas, { onSettle })
// t.setDice(['d20', 'd6'])   which dice are on the table
// t.roll()                   throw them all
// onSettle(results)          [{ kind, value, label }] once every die is still

import * as THREE from 'three'
import * as CANNON from 'cannon-es'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { shape, faceNormal, centroid } from './shapes.js'
import { skinById, tableById } from './looks.js'
import { SYMBOL_DICE, paintFace } from './symbols.js'

const WALL_HEIGHT = 12
const STEP = 1 / 60

// insets() gives the pixels covered by bars at the top and bottom of the page,
// so dice stay where they can be seen.
// onHit(speed, withDie) fires when a die hits the table, a wall or another die.
export function createTable (canvas, { onSettle = () => {}, onRollStart = () => {}, onHit = () => {}, insets = () => ({ top: 0, bottom: 0 }) } = {}) {
  let skin = skinById('classic')
  let look = tableById('felt')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200)
  camera.position.set(0, 26, 6)
  camera.lookAt(0, 0, 0.6)

  // A soft room for shiny and metal dice to reflect.
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.6
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334422, 0.8))
  const sun = new THREE.DirectionalLight(0xffffff, 2.2)
  sun.position.set(-6, 20, 8)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 })
  scene.add(sun)

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: tableTexture(look), roughness: look.roughness }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  floor.material.envMapIntensity = 0.3
  scene.add(floor)

  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -40, 0), allowSleep: true })
  world.broadphase = new CANNON.SAPBroadphase(world)
  world.defaultContactMaterial.friction = 0.4
  world.defaultContactMaterial.restitution = 0.28
  const ground = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane() })
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
  world.addBody(ground)
  let walls = []
  let bounds = { x: 5, z: 8 }

  let dice = []
  let rolling = false
  let rigged = null
  let stillFrames = 0
  let rollTime = 0

  function resize () {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    // Fit the walls to what the camera sees on the table.
    const hit = (nx, ny) => {
      const ray = new THREE.Raycaster()
      ray.setFromCamera(new THREE.Vector2(nx, ny), camera)
      const p = new THREE.Vector3()
      ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)
      return p
    }
    const { top, bottom } = insets()
    const near = hit(0, -1 + 2 * (bottom + 24) / h)
    const far = hit(0, 1 - 2 * (top + 40) / h)
    const side = Math.min(Math.abs(hit(0.97, 0).x), Math.abs(hit(0.97, -0.98).x))
    bounds = { x: side, zMin: far.z, zMax: near.z }
    for (const b of walls) world.removeBody(b)
    walls = [
      wall([1, 0, 0], [-bounds.x, 0, 0]), wall([-1, 0, 0], [bounds.x, 0, 0]),
      wall([0, 0, 1], [0, 0, bounds.zMin]), wall([0, 0, -1], [0, 0, bounds.zMax]),
      wall([0, -1, 0], [0, WALL_HEIGHT, 0])
    ]
    for (const b of walls) world.addBody(b)
  }

  // A flat wall through point p facing direction n (into the table).
  function wall (n, p) {
    const b = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane() })
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...n))
    b.quaternion.set(q.x, q.y, q.z, q.w)
    b.position.set(...p)
    return b
  }

  function setDice (kinds) {
    for (const d of dice) { scene.remove(d.mesh); world.removeBody(d.body) }
    dice = kinds.map((kind, i) => makeDie(kind, i))
    dice.forEach((d, i) => place(d, i, false))
  }

  // A symbol die's colour says which die it is, so skins leave it alone.
  function colorOf (kind, i) {
    return SYMBOL_DICE[kind] ? SYMBOL_DICE[kind].color : skin.colors[(i * 4 + kind.length) % skin.colors.length]
  }

  function makeDie (kind, i) {
    const s = shape(kind)
    const color = colorOf(kind, i)
    const mesh = new THREE.Mesh(dieGeometry(s), dieMaterials(s, skin, color))
    mesh.castShadow = true
    scene.add(mesh)
    const body = new CANNON.Body({
      mass: 1,
      shape: new CANNON.ConvexPolyhedron({
        vertices: s.vertices.map(v => new CANNON.Vec3(...v)),
        faces: s.faces
      }),
      sleepSpeedLimit: 0.15,
      sleepTimeLimit: 0.3,
      angularDamping: 0.55,
      linearDamping: 0.35
    })
    world.addBody(body)
    const die = { kind, shape: s, mesh, body, color, lastHit: 0 }
    body.addEventListener('collide', (e) => {
      const speed = Math.abs(e.contact.getImpactVelocityAlongNormal())
      const now = performance.now()
      if (speed < 1.2 || now - die.lastHit < 45) return
      die.lastHit = now
      onHit(speed, dice.some(d => d.body === e.body))
    })
    return die
  }

  // Lay the dice out in rows near the bottom edge, or throw them from there.
  function place (d, i, thrown) {
    const per = Math.max(1, Math.floor((bounds.x * 2 - 1) / 2.6))
    const row = Math.floor(i / per)
    const col = i % per
    const x = -bounds.x + 1.6 + col * ((bounds.x * 2 - 3.2) / Math.max(1, per - 1)) + (thrown ? rand(-0.4, 0.4) : 0)
    const z = (thrown ? bounds.zMax - 1.6 : (bounds.zMin + bounds.zMax) / 2) - row * 2.6
    const b = d.body
    b.position.set(per === 1 ? 0 : x, thrown ? rand(2.5, 5) : 2, z)
    b.quaternion.setFromEuler(rand(0, 6.28), rand(0, 6.28), rand(0, 6.28))
    if (thrown) {
      b.velocity.set(rand(-5, 5), rand(-2, 3), -rand(9, 14))
      b.angularVelocity.set(rand(-25, 25), rand(-25, 25), rand(-25, 25))
    } else {
      b.velocity.set(0, 0, 0)
      b.angularVelocity.set(0, 0, 0)
    }
    b.wakeUp()
  }

  function roll () {
    if (!dice.length) return
    dice.forEach((d, i) => place(d, i, true))
    start()
  }

  // Change the dice skin and the table, keeping the dice where they are.
  function setStyle ({ dice: skinId, table: tableId }) {
    skin = skinById(skinId)
    look = tableById(tableId)
    floor.material.map = tableTexture(look)
    floor.material.roughness = look.roughness
    floor.material.needsUpdate = true
    dice.forEach((d, i) => {
      d.color = colorOf(d.kind, i)
      d.mesh.material = dieMaterials(d.shape, skin, d.color)
    })
  }

  // Reroll one die where it lies: toss it up and spin it. Turned first, as in
  // a full roll, or it lands on the same face too often.
  function rollOne (i) {
    const b = dice[i] && dice[i].body
    if (!b) return
    b.wakeUp()
    b.position.y += 2
    b.quaternion.setFromEuler(rand(0, 6.28), rand(0, 6.28), rand(0, 6.28))
    b.velocity.set(rand(-4, 4), rand(10, 14), rand(-4, 4))
    b.angularVelocity.set(rand(-25, 25), rand(-25, 25), rand(-25, 25))
    start()
  }

  function start () {
    rolling = true
    stillFrames = 0
    rollTime = 0
    onRollStart()
  }

  // The die under a point on the page, or -1.
  function pick (clientX, clientY) {
    const r = canvas.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera)
    const hit = ray.intersectObjects(dice.map(d => d.mesh))[0]
    return hit ? dice.findIndex(d => d.mesh === hit.object) : -1
  }

  // The face pointing up (or, on a d4, the corner pointing up).
  function read (d) {
    const q = new THREE.Quaternion(d.body.quaternion.x, d.body.quaternion.y, d.body.quaternion.z, d.body.quaternion.w)
    const s = d.shape
    if (s.corners) {
      let best = 0
      let bestY = -Infinity
      s.vertices.forEach((v, i) => {
        const y = new THREE.Vector3(...v).applyQuaternion(q).y
        if (y > bestY) { bestY = y; best = i }
      })
      return { value: Number(s.corners[best]), label: s.corners[best], flat: true }
    }
    let best = 0
    let bestY = -Infinity
    s.faces.forEach((f, i) => {
      const y = new THREE.Vector3(...faceNormal(s.vertices, f)).applyQuaternion(q).y
      if (y > bestY) { bestY = y; best = i }
    })
    // A d10's faces lean over even when it lies flat.
    const flatEnough = s.faces.length === 10 ? 0.6 : 0.9
    return { value: s.values[best], label: s.labels[best], flat: bestY > flatEnough }
  }

  let last = performance.now()
  let spare = 0
  function frame (now) {
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    spare += dt
    while (spare >= STEP) { world.step(STEP); spare -= STEP }
    for (const d of dice) {
      d.mesh.position.copy(d.body.position)
      d.mesh.quaternion.copy(d.body.quaternion)
    }
    if (rolling) check(dt)
    renderer.render(scene, camera)
    requestAnimationFrame(frame)
  }

  // Where a die sits on the page, in CSS pixels.
  function screenAt (d) {
    const p = d.mesh.position.clone().project(camera)
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h }
  }

  function check (dt) {
    rollTime += dt
    const still = dice.every(d => d.body.velocity.length() < 0.15 && d.body.angularVelocity.length() < 0.3)
    stillFrames = still ? stillFrames + 1 : 0
    if (stillFrames < 5 && rollTime < 10) return
    let results = dice.map(read)
    // A die leaning on another or on a wall gets a nudge and rolls on.
    const tilted = dice.filter((d, i) => !results[i].flat)
    if (tilted.length && rollTime < 10) {
      for (const d of tilted) {
        d.body.wakeUp()
        d.body.velocity.set(rand(-1.5, 1.5), 2.5, rand(-1.5, 1.5))
        d.body.angularVelocity.set(rand(-5, 5), rand(-5, 5), rand(-5, 5))
      }
      stillFrames = 0
      return
    }
    if (rigged) {
      dice.forEach((d, i) => rigged[i] != null && turnTo(d, rigged[i]))
      rigged = null
      results = dice.map(read)
    }
    rolling = false
    onSettle(dice.map((d, i) => ({ kind: d.kind, value: results[i].value, label: results[i].label, color: d.color, ...screenAt(d) })))
  }

  // Screenshot mode: once the dice stop, turn each one in place so the
  // wanted face (or, on a d4, corner) is up.
  function turnTo (d, value) {
    const s = d.shape
    const i = s.corners ? s.corners.findIndex(c => Number(c) === value) : s.values.indexOf(value)
    if (i < 0) return
    const v = new THREE.Vector3(...(s.corners ? s.vertices[i] : faceNormal(s.vertices, s.faces[i]))).normalize()
    const up = new THREE.Vector3(0, 1, 0)
    const q = new THREE.Quaternion().setFromUnitVectors(v, up)
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(up, rand(0, 6.28)))
    d.body.quaternion.set(q.x, q.y, q.z, q.w)
  }

  window.addEventListener('resize', resize)
  resize()
  requestAnimationFrame(frame)

  return {
    setDice,
    setStyle,
    roll,
    rollOne,
    pick,
    // Screenshot mode: the values the next roll lands on, one per die.
    rig (values) { rigged = values },
    get rolling () { return rolling },
    get count () { return dice.length },
    // For tests: the table edges and where each die is.
    get state () { return { bounds, dice: dice.map(d => d.body.position.toArray().map(v => Math.round(v * 100) / 100)) } }
  }
}

function rand (a, b) { return a + Math.random() * (b - a) }

// One material per face so each face carries its own number.
function dieGeometry (s) {
  const pos = []
  const nor = []
  const uv = []
  const g = new THREE.BufferGeometry()
  let start = 0
  s.faces.forEach((f, fi) => {
    const n = faceNormal(s.vertices, f)
    const pts = f.map(i => s.vertices[i])
    const flat = faceUVs(pts, n)
    for (let k = 1; k < f.length - 1; k++) {
      for (const j of [0, k, k + 1]) {
        pos.push(...pts[j]); nor.push(...n); uv.push(...flat.uv[j])
      }
    }
    const count = (f.length - 2) * 3
    g.addGroup(start, count, fi)
    start += count
  })
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return g
}

// Lay a face flat into a unit square, with "up" pointing at its first corner.
function faceUVs (pts, n) {
  const c = centroid(pts)
  const up = norm(sub(pts[0], c))
  const right = cross(up, n)
  const flat = pts.map(p => { const d = sub(p, c); return [dot(d, right), dot(d, up)] })
  const r = Math.max(...flat.map(([x, y]) => Math.hypot(x, y))) * 1.02
  return {
    uv: flat.map(([x, y]) => [0.5 + x / (2 * r), 0.5 + y / (2 * r)]),
    // Largest circle inside the face, as a share of the texture.
    inner: innerRadius(flat) / (2 * r)
  }
}

function innerRadius (flat) {
  let m = Infinity
  for (let i = 0; i < flat.length; i++) {
    const [ax, ay] = flat[i]
    const [bx, by] = flat[(i + 1) % flat.length]
    const d = Math.abs(ax * by - ay * bx) / Math.hypot(bx - ax, by - ay)
    m = Math.min(m, d)
  }
  return m
}

const textures = new Map()
function dieMaterials (s, skin, color) {
  if (SYMBOL_DICE[s.kind]) skin = skinById('classic')
  return s.faces.map((f, fi) => {
    const n = faceNormal(s.vertices, f)
    const pts = f.map(i => s.vertices[i])
    const { uv, inner } = faceUVs(pts, n)
    const key = s.kind + skin.id + color + fi
    if (!textures.has(key)) textures.set(key, faceTexture(s, f, fi, uv, inner, skin, color))
    const clear = skin.opacity !== undefined && skin.opacity < 1
    return new THREE.MeshStandardMaterial({
      map: textures.get(key), roughness: skin.roughness, metalness: skin.metalness, transparent: clear, opacity: clear ? skin.opacity : 1
    })
  })
}

function faceTexture (s, f, fi, uv, inner, skin, color) {
  const size = 256
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  const g = cv.getContext('2d')
  g.fillStyle = color
  g.fillRect(0, 0, size, size)
  if (skin.paint) skin.paint(g, size, color)
  g.fillStyle = skin.ink
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  if (SYMBOL_DICE[s.kind]) {
    paintFace(g, s.labels[fi], size, size * inner, SYMBOL_DICE[s.kind].ink)
  } else if (s.corners) {
    // d4: each corner's number sits near that corner, upright towards it.
    f.forEach((vi, j) => {
      const [u, v] = uv[j]
      const x = (0.5 + (u - 0.5) * 0.55) * size
      const y = (1 - (0.5 + (v - 0.5) * 0.55)) * size
      g.save()
      g.translate(x, y)
      g.rotate(Math.atan2(u - 0.5, v - 0.5))
      g.font = 'bold ' + Math.round(size * 0.2) + 'px sans-serif'
      g.fillText(s.corners[vi], 0, 0)
      g.restore()
    })
  } else {
    const label = s.labels[fi]
    const px = Math.round(size * inner * (label.length > 1 ? 1.05 : 1.35))
    g.font = 'bold ' + px + 'px sans-serif'
    g.fillText(label, size / 2, size / 2)
    // Mark 6 and 9 so they can be told apart.
    if ((label === '6' || label === '9') && s.faces.length > 6) {
      g.fillRect(size / 2 - px * 0.22, size / 2 + px * 0.42, px * 0.44, px * 0.07)
    }
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

const tableTextures = new Map()
function tableTexture (look) {
  if (tableTextures.has(look.id)) return tableTextures.get(look.id)
  let t
  if (look.image) {
    const img = new Image()
    t = new THREE.Texture(img)
    img.onload = () => { t.needsUpdate = true }
    img.src = look.image
  } else {
    const size = 512
    const cv = document.createElement('canvas')
    cv.width = cv.height = size
    look.paint(cv.getContext('2d'), size)
    t = new THREE.CanvasTexture(cv)
  }
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  const [rx, ry] = Array.isArray(look.repeat) ? look.repeat : [look.repeat, look.repeat]
  t.repeat.set(rx, ry)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  tableTextures.set(look.id, t)
  return t
}

function sub (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
function dot (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
function cross (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }
function norm (a) { const l = Math.hypot(...a); return a.map(x => x / l) }
