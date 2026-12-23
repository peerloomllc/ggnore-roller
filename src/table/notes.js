// What's new (../proposals/2026-12-22-whats-new.md in the suite folder): the
// notes since the last version this device saw, once after an update, and every
// version from About. whats-new.json is written by scripts/release.sh,
// whatsNew.js decides what to show.

import { whatsNew, boldParts } from './whatsNew.js'
import RELEASE_NOTES from '../../whats-new.json'

const SEEN_KEY = 'ggnore.whatsNew'

const el = (tag, text, children = []) => {
  const e = document.createElement(tag)
  if (text) e.textContent = text
  e.append(...children)
  return e
}
const draw = (sections) => sections.flatMap((s) => [
  el('h3', s.title),
  el('ul', '', s.items.map((item) => el('li', '', boldParts(item).map((p) => el(p.bold ? 'b' : 'span', p.text)))))
])

//   startNotes({ box, link, version, used, open, free })
//     box     the panel, link the button in About that opens it
//     used    whether this device had the app before (it has seen the intro)
//     open    opens the panel, free() says whether it may open by itself now
export function startNotes ({ box, link, version, used, open, free }) {
  const show = (nodes) => {
    const list = box.querySelector('.list')
    list.replaceChildren(...nodes)
    open()
    list.scrollTop = 0
    remember(version) // seen once it is on screen
  }
  const remember = (v) => { try { localStorage.setItem(SEEN_KEY, v) } catch {} }
  link.onclick = () => show(RELEASE_NOTES.flatMap((e) => [el('h4', e.version), ...draw(e.sections)]))

  let seen
  try { seen = localStorage.getItem(SEEN_KEY) } catch { return }
  const next = whatsNew(RELEASE_NOTES, { version, seen, used })
  if (!next.sections) {
    if (next.seen) remember(next.seen)
    return
  }
  const timer = setInterval(() => {
    if (!free()) return
    clearInterval(timer)
    show(draw(next.sections))
  }, 500)
}
