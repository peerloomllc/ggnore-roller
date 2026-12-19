// Which voice-line moments a roll fits (see CLIPS in voices.js).

// How talkative the voices are for a dial setting from 0 to 11: 0 is off, 5
// is the normal amount (1) and 11 is seven times that.
export const talkativeness = level => level <= 5 ? level / 5 : level - 4

// The moments a finished roll fits, most important first.
export function settleMoments ({ crit, lastCrit, total, lastTotal, min, max, dice, hasD20 }) {
  const out = []
  if (crit === 'nat1' && lastCrit === 'nat1') out.push('nat1again')
  if (crit) out.push(crit)
  const many = dice >= 2 || !hasD20
  if (many && max > min && total === max) out.push('max')
  if (many && !hasD20 && max > min && total === min) out.push('min')
  if (total === 7 && lastTotal === 7) out.push('seven')
  if (total === lastTotal) out.push('again')
  const span = max - min
  if (span >= 4 && total >= max - span / 5) out.push('high')
  if (span >= 4 && total <= min + span / 5) out.push('low')
  out.push('any')
  return out
}

export function startMoments ({ first, dice, hasD20, keepsSome }) {
  const out = []
  if (first) out.push('first')
  if (keepsSome) out.push('advantage')
  if (dice === 1 && hasD20) out.push('initiative')
  if (!hasD20) out.push('damage')
  if (dice === 2) out.push('two')
  out.push('start')
  return out
}
