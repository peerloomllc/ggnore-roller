// A pop-up in the middle of the screen, over an open panel, in the look of the
// new episode card:
//   ask('Could not read "2d6 fire"')              an OK button
//   ask('Delete Longsword?', 'Delete', onYes)     Cancel and Delete

document.head.insertAdjacentHTML('beforeend', `<style>
  #ask { position: fixed; inset: 0 0 var(--kb, 0px); z-index: 3; display: grid; place-items: center; padding: 24px; background: rgba(0,0,0,.55); }
  #ask > div { width: 100%; max-width: 340px; box-sizing: border-box; padding: 18px 14px 14px; border-radius: 18px; background: #08140d; color: #f4f1e6; text-align: center; }
  #ask b { display: block; font-size: 16px; line-height: 1.4; overflow-wrap: anywhere; }
  #ask .pair { margin: 14px 0 0; }
  #ask .ok { background: #e0b84f; color: #1b1405; }
  #ask .yes { background: rgba(255,110,110,.16); color: #ff9a8a; }
</style>`)

export function ask (text, yes, onYes) {
  const before = document.activeElement
  const box = document.createElement('div')
  box.id = 'ask'
  box.setAttribute('role', 'alertdialog')
  box.setAttribute('aria-modal', 'true')
  box.setAttribute('aria-label', text)
  box.innerHTML = '<div><b></b><div class="pair">' + (yes
    ? '<button type="button" data-no>Cancel</button><button type="button" class="yes"></button>'
    : '<button type="button" class="ok" data-no>OK</button>') + '</div></div>'
  box.querySelector('b').textContent = text
  const shut = () => { box.remove(); before.focus({ preventScroll: true }) }
  const buttons = [...box.querySelectorAll('button')]
  buttons[0].onclick = shut
  if (yes) {
    buttons[1].textContent = yes
    buttons[1].onclick = () => { shut(); onYes() }
  }
  // Escape closes it, and Tab stays inside.
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape') shut()
    if (e.key !== 'Tab') return
    e.preventDefault()
    buttons[(buttons.indexOf(document.activeElement) + 1) % buttons.length].focus()
  })
  document.body.appendChild(box)
  buttons[0].focus({ preventScroll: true })
}
