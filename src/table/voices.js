// Voice lines from the gg no re podcast (clips in src/voices, chosen by Tim
// with Daniel's permission). Each clip is tagged with the moments it fits;
// the tags come from what was happening at the table when it was said.
//
// At most one line per roll. Crits always speak (dial at 5 or up); others now
// and then, with a quiet gap after each line, so the lines stay fun.

import data from 'voices-data'
import episodes from '../voices/episodes.json'
import { context, playBuffer } from './sounds.js'
import { talkativeness } from './moments.js'

// id: [text, moments]
//   start      as the dice are thrown (any roll)
//   damage     thrown, a roll with no d20
//   initiative thrown, a single d20 on its own
//   two        thrown, exactly two dice
//   advantage  thrown, a roll that keeps some d20s (advantage, disadvantage)
//   first      the first roll since the app opened
//   nat20      a kept d20 shows 20
//   nat1       a kept d20 shows 1
//   nore       NO RE on a symbol die (nat1 lines that do not say "one")
//   nat1again  a natural 1 right after a natural 1
//   max        the highest possible total (2 or more dice, or no d20)
//   min        the lowest possible total (2 or more dice, no d20)
//   high, low  the top or bottom fifth of what the roll can make
//   again      the same total as the last roll
//   seven      7 twice in a row
//   reroll     one die rerolled by tapping it
//   save       a roll saved
//   clear      the table cleared
//   shop       the settings sheet opened
//   hurry      three rolls inside five seconds
//   any        a line now and then, on any roll
//   episode    a new episode is out (src/table/episodes.js)
const CLIPS = {
  c001: ['scrambling up a tree', ['any']],
  c002: ['murder hobo', ['high']],
  c003: ['natural one', ['nat1']],
  c005: ['sicko mode', ['high', 'max']],
  c006: ['Hey, freak-o', ['first', 'hello']],
  c007: ['Oh, yeah!', ['nat20']],
  c009: ['rookie numbers', ['min', 'low']],
  c010: ['executive decision', ['save']],
  c015: ['We have horses.', ['any']],
  c016: ['Hello there, friends!', ['first', 'hello']],
  c018: ['Oh, you have inspiration.', ['advantage']],
  c019: ['Run away!', ['nat1', 'nore']],
  c020: ['So ready, here\'s the damage', ['damage']],
  c021: ['I\'m never ready.', ['start']],
  c023: ['Roll Tide.', ['nat20', 'start']],
  c025: ['Boom!', ['nat20', 'high']],
  c026: ['What a loser.', ['nat1', 'nore', 'min']],
  c028: ['But that\'s it.', ['low']],
  c032: ['Freak-o!', ['first']],
  c038: ['In my mouth!', ['any']],
  c041: ['Surprise!', ['nat20', 'episode']],
  c045: ['Hey, little girl.', ['any']],
  c047: ['Roll initiative.', ['initiative']],
  c049: ['Hey, ghost!', ['any']],
  c050: ['I\'m not even wearing pants', ['any']],
  c054: ['Oh, no!', ['nat1', 'nore']],
  c055: ['Come on, good brother.', ['start']],
  c056: ['Do it live!', ['start', 'ready']],
  c057: ['We win!', ['nat20']],
  c058: ['Come on, guys, do something.', ['low']],
  c064: ['Oh, snap.', ['nat20', 'high']],
  c065: ['Stop it.', ['nat1', 'nore', 'clear']],
  c066: ['Squirtle, no.', ['nat1', 'nore']],
  c067: ['All right, seven again.', ['seven']],
  c068: ['Chew in your Cheetos again.', ['again']],
  c071: ['Roll two. So I started blast!', ['two']],
  c072: ['Hey, guys, shut up.', ['hurry']],
  c073: ['Oh, wait.', ['clear']],
  c074: ['What you buying?', ['shop']],
  c081: ['Do it again.', ['reroll']],
  c090: ['Aw, dang it!', ['nat1', 'nore', 'low']],
  c091: ['They\'re gonna be pissed.', ['high']],
  c093: ['That\'s what I always say.', ['any']],
  c095: ['Reduce.', ['low']],
  c099: ['Oh my god.', ['nat20']],
  c103: ['Something like that, that\'ll work', ['low']],
  c105: ['Yeah, he\'s dead.', ['high', 'max']],
  c107: ['Woo! Maximum damage!', ['max']],
  c110: ['Mage hand.', ['reroll']],
  c111: ['Blood fell out', ['nat1', 'nore']],
  c114: ['It\'s a... Oh!', ['nat20']],
  c121: ['Didn\'t think so', ['low', 'min']],
  c125: ['Oh, he got it.', ['high']],
  c128: ['That was the monster', ['any']],
  c134: ['Now we have to roll initiative.', ['initiative']],
  c137: ['Because of the implication.', ['any']],
  c140: ['Kobe!', ['nat20']],
  c143: ['Oh, come on.', ['nat1', 'nore', 'low']],
  c146: ['Can\'t open the doors.', ['nat1', 'nore']],
  c149: ['Roll a one. One.', ['nat1']],
  c154: ['Let\'s do it.', ['start', 'ready']],
  c155: ['At least you\'re honest.', ['low', 'min']],
  c157: ['It\'s got the juice!', ['nat20', 'max']],
  c161: ['It\'ll never happen again.', ['nat1', 'nore']],
  c162: ['And roll a one again.', ['nat1again']],
  c163: ['Ooh.', ['high']],
  c165: ['We live in a society.', ['any']],
  c172: ['Roll your damage.', ['damage']],
  c178: ['Yeah, you do it.', ['start']],
  c179: ['You thought?', ['low']],
  c181: ['Go!', ['start']],
  c183: ['Are you anti-cake?', ['any']],
  c187: ['You\'re a monster.', ['high', 'max']],
  c193: ['Oh!', ['high']],
  c194: ['(laugh)', ['nat1', 'nore', 'any']],
  c195: ['(laugh)', ['low']],
  c197: ['(laugh)', ['nat1', 'nore']],
  c202: ['(laugh)', ['any']],
  c203: ['(laugh)', ['low']],
  c206: ['Ha!', ['low']],
  c207: ['Oh, oh, oh, oh.', ['high']],
  c211: ['(laugh)', ['nat1', 'nore']],
  c214: ['(laugh)', ['any']],
  c218: ['My monster is ready.', ['start']],
  c221: ['Bone got you for the win!', ['nat20']],
  c223: ['I\'m the bone magnet master', ['nat20']],
  c224: ['Bone magnet!', ['nat20', 'max']],
  c225: ['I\'m going to bone magnet you guys to pieces', ['max']],
  c226: ['Thank you, Bone Magnet.', ['nat20']],
  c228: ['Bone Saw is ready!', ['start', 'first']],
  c229: ['I rip your bones out!', ['nat20', 'max']]
}

// How often each moment speaks with the dial at 5 (the first that matches wins).
const CHANCE = {
  nat1again: 1, nat20: 1, nat1: 1, nore: 1, seven: 1, max: 0.6, min: 0.6, hurry: 0.5, save: 0.5,
  first: 0.4, again: 0.2, shop: 0.15, reroll: 0.1, clear: 0.1, advantage: 0.15,
  high: 0.1, low: 0.1, initiative: 0.05, damage: 0.05, two: 0.05, start: 0.03, any: 0.02,
  hello: 1, ready: 1, episode: 1
}
// Crits, the intro's greeting (hello) and send-off (ready), and a new episode
// may play right after another line; anything else waits this long (with the dial at 5).
const CRITS = ['nat20', 'nat1', 'nore', 'nat1again', 'hello', 'ready', 'episode']
const QUIET_MS = 20000

let level = 5 // the dial
let amount = 1 // from the dial: 0 is off, 1 is normal
let current = null
let spokeAt = 0
let lastLineAt = -Infinity
const bags = {}
const buffers = {}

// level: the dial in Settings, 0 (off) to 11
export function setVoices (to) {
  level = to
  amount = talkativeness(level)
  if (!amount) stop()
  laugh()
}

// For tests: the last line chosen.
export let lastLine = null

// What to show while a line plays: the words and the episode it is from.
export function lineInfo (id) {
  const [title, url] = episodes[id] || ['', '']
  return { text: CLIPS[id][0], title, url }
}

function stop () {
  try { current && current.stop() } catch {}
  current = null
}

// One clip for a moment: a shuffled bag, so no line repeats until the rest
// of its moment has played.
function draw (moment) {
  if (!bags[moment] || !bags[moment].length) {
    bags[moment] = Object.keys(CLIPS).filter(id => CLIPS[id][1].includes(moment)).sort(() => Math.random() - 0.5)
  }
  return bags[moment].pop()
}

// Try each moment in order; speak for the first whose chance comes up.
// Returns the id of the clip spoken, or null.
export function speak (moments, { interrupt = false } = {}) {
  if (!amount) return null
  const ctx = context()
  if (!ctx || ctx.state !== 'running') return null
  if (current && !interrupt) return null
  for (const m of moments) {
    if (!CRITS.includes(m) && performance.now() - lastLineAt < QUIET_MS / amount) continue
    const chance = ['hello', 'ready', 'episode'].includes(m) ? 1 : (CHANCE[m] ?? 0) * amount
    if (Math.random() >= chance) continue
    const id = draw(m)
    if (!id) continue
    play(ctx, id)
    lastLineAt = performance.now()
    lastLine = CLIPS[id][0]
    return id
  }
  return null
}

// While the dial is held, laughs repeat to show what it sets: slow and quiet
// near 0, back to back and loud at 11. Real lines are always equally loud.
const LAUGHS = ['c194', 'c195', 'c197', 'c202', 'c203', 'c211', 'c214']
let laughing = false
let laughTimer = 0
let laughedAt = -Infinity
let laughs = 0

export function setLaughing (on) {
  laughing = on
  if (on) stop()
  laugh()
}

function laugh () {
  clearTimeout(laughTimer)
  if (!laughing || !level) return
  const wait = laughedAt + 800 * Math.pow(11 / level, 0.65) - performance.now()
  if (wait <= 0) {
    laughedAt = performance.now()
    const ctx = context()
    if (ctx && ctx.state === 'running') play(ctx, LAUGHS[laughs++ % LAUGHS.length], 0.1 + 0.9 * level / 11)
  }
  laughTimer = setTimeout(laugh, Math.max(wait, 50))
}

async function play (ctx, id, volume = 1) {
  stop()
  const at = spokeAt = performance.now()
  if (!buffers[id]) {
    const bin = atob(data[id])
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    buffers[id] = await new Promise((resolve, reject) => ctx.decodeAudioData(bytes.buffer, resolve, reject))
  }
  if (at !== spokeAt) return
  current = playBuffer(buffers[id], volume)
  current.onended = () => { if (current && at === spokeAt) current = null }
}
