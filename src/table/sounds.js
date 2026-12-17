// Dice sounds, made on the fly from short bursts of noise, so the apps ship no
// audio files. Louder for harder hits; a click for dice on dice, and a thud,
// knock or clack depending on the table.
//
// Browsers only allow sound after the first tap or key press; unlock() runs then.

let ctx = null
let noise = null
let voices = 0
let enabled = true
let played = 0

// For tests: how many hits have made a sound.
export const soundsPlayed = () => played

export function setSound (on) { enabled = on }

export function unlock () {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()
    noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.3), ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  // iOS can also leave it 'interrupted'; anything but running needs a resume.
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
}

const SURFACES = {
  felt: { type: 'lowpass', freq: 700, q: 0.7, decay: 0.06, tone: 0 },
  wood: { type: 'bandpass', freq: 900, q: 2.5, decay: 0.08, tone: 220 },
  stone: { type: 'bandpass', freq: 2100, q: 1.4, decay: 0.05, tone: 0 }
}
const DICE = { type: 'bandpass', freq: 3000, q: 4, decay: 0.035, tone: 2200 }

// speed: how hard the hit was (physics units, about 1 to 20).
export function hit (speed, withDie, surface) {
  if (!enabled || !ctx || ctx.state !== 'running' || voices > 12) return
  const s = withDie ? DICE : (SURFACES[surface] || SURFACES.felt)
  const vol = Math.pow(Math.min(1, Math.max(0.04, (speed - 1) / 14)), 1.2) * (withDie ? 0.45 : 0.7)
  const t = ctx.currentTime
  const jitter = 0.85 + Math.random() * 0.3

  const src = ctx.createBufferSource()
  src.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = s.type
  filter.frequency.value = s.freq * jitter
  filter.Q.value = s.q
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(vol, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + s.decay)
  src.connect(filter).connect(gain).connect(ctx.destination)
  src.start(t, Math.random() * 0.2, s.decay + 0.02)
  voices++
  played++
  src.onended = () => { voices-- }

  if (s.tone) {
    const osc = ctx.createOscillator()
    osc.frequency.value = s.tone * jitter
    const og = ctx.createGain()
    og.gain.setValueAtTime(vol * 0.35, t)
    og.gain.exponentialRampToValueAtTime(0.0001, t + s.decay * 0.8)
    osc.connect(og).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + s.decay)
  }
}

// The shared audio context (null until the first tap), for voice lines.
export const context = () => ctx

// Play a decoded clip; returns the source so it can be stopped.
export function playBuffer (buffer, volume) {
  const src = ctx.createBufferSource()
  src.buffer = buffer
  const gain = ctx.createGain()
  gain.gain.value = volume
  src.connect(gain).connect(ctx.destination)
  src.start()
  return src
}
