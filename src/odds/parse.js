// Dice notation to a list of terms.
//
// Accepts sums of terms joined by + or -:
//   d20, 3d6, d%, 7
//   4d6kh3 (keep highest 3), 2d20kl1 (keep lowest 1)
//   4d6dl1 (drop lowest 1), 4d6dh1 (drop highest 1)
//   d20adv / d20 advantage, d20dis / d20 disadvantage
//   4d6 drop lowest, 4d6 keep highest 3
//
// Returns [{ sign, count, sides, keep, keepHighest } | { sign, constant }].
// A dice term with keep === count keeps every die.

const MAX_DICE = 100
const MAX_SIDES = 1000
const MAX_KEEP_DICE = 20
// What the dice of a whole roll, and of one term that keeps or drops dice, may
// add up to: the odds of bigger ones take seconds to work out.
const MAX_TOTAL = 10000
const MAX_KEEP_TOTAL = 2000

export function parse (text) {
  let s = String(text).toLowerCase().trim()
  if (!s) throw new Error('Empty roll')
  s = s
    .replace(/\badvantage\b/g, 'adv')
    .replace(/\bdisadvantage\b/g, 'dis')
    .replace(/\bkeep\s+highest\b/g, 'kh')
    .replace(/\bkeep\s+lowest\b/g, 'kl')
    .replace(/\bdrop\s+highest\b/g, 'dh')
    .replace(/\bdrop\s+lowest\b/g, 'dl')
    .replace(/\s*([+-])\s*/g, '$1')
    .replace(/\s+(?=kh|kl|dh|dl|adv|dis)/g, '')
    .replace(/(kh|kl|dh|dl)\s+(?=\d)/g, '$1')
  if (/\s/.test(s)) throw new Error('Could not read "' + text + '"')

  const terms = []
  const re = /([+-]?)([^+-]+)/g
  let m
  let pos = 0
  while ((m = re.exec(s))) {
    if (m.index !== pos) throw new Error('Could not read "' + text + '"')
    pos = re.lastIndex
    if (!m[1] && terms.length) throw new Error('Could not read "' + text + '"')
    terms.push(term(m[2], m[1] === '-' ? -1 : 1, text))
  }
  if (pos !== s.length || !terms.length) throw new Error('Could not read "' + text + '"')
  if (terms.reduce((n, t) => n + (t.count * t.sides || 0), 0) > MAX_TOTAL) throw new Error('Too big: the dice can add up to 10,000 at most')
  return terms
}

function term (t, sign, text) {
  if (/^\d+$/.test(t)) return { sign, constant: Number(t) }
  const m = /^(\d*)d(\d+|%)(?:(kh|kl|dh|dl)(\d*)|(adv|dis))?$/.exec(t)
  if (!m) throw new Error('Could not read "' + text + '"')
  let count = m[1] === '' ? 1 : Number(m[1])
  const sides = m[2] === '%' ? 100 : Number(m[2])
  let keep = count
  let keepHighest = true
  if (m[5]) {
    // Advantage and disadvantage roll one extra die and keep one.
    if (count !== 1) throw new Error('Advantage works on one die: "' + text + '"')
    count = 2
    keep = 1
    keepHighest = m[5] === 'adv'
  } else if (m[3]) {
    const n = m[4] === '' ? 1 : Number(m[4])
    if (m[3] === 'kh') { keep = n; keepHighest = true }
    if (m[3] === 'kl') { keep = n; keepHighest = false }
    if (m[3] === 'dl') { keep = count - n; keepHighest = true }
    if (m[3] === 'dh') { keep = count - n; keepHighest = false }
    if (keep < 0 || keep > count) throw new Error('Cannot keep ' + keep + ' of ' + count + ' dice')
  }
  if (count < 1 || count > MAX_DICE) throw new Error('Use 1 to ' + MAX_DICE + ' dice')
  if (keep !== count && count > MAX_KEEP_DICE) throw new Error('Keep and drop work with up to ' + MAX_KEEP_DICE + ' dice')
  if (sides < 2 || sides > MAX_SIDES) throw new Error('Dice need 2 to ' + MAX_SIDES + ' sides')
  if (keep !== count && count * sides > MAX_KEEP_TOTAL) throw new Error('Too big: with keep or drop, the dice can add up to 2,000 at most')
  return { sign, count, sides, keep, keepHighest }
}
