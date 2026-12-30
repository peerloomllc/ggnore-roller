// The panels that slide up over the table, one at a time. Opening one moves
// the focus into it and closing gives it back, so the keyboard and screen
// readers follow.

export function openPanel (panel) {
  closePanels()
  panel.classList.add('open')
  panel.focus({ preventScroll: true })
}

export function closePanels () {
  const panel = document.querySelector('.sheet.open')
  if (!panel) return
  const inside = panel.contains(document.activeElement)
  panel.classList.remove('open')
  // Back to the button that opens it. About, What's new and Licenses are in Settings.
  const from = { about: 'style', notes: 'style', licenses: 'style' }[panel.id] || panel.id
  if (inside) document.getElementById('open-' + from).focus({ preventScroll: true })
}
