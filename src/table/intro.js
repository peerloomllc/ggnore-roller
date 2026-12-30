// First run: a welcome, five tour cards and a send-off, in the gg no re voice.
// Shown once (remembered in localStorage); Settings can replay it.
//   showIntro({ talk, replay, voices })
//     talk    plays a voice line for a moment: 'hello' when the tour starts,
//             'ready' when it ends
//     replay  true from Settings; nothing is remembered then
//     voices  { on, toggle() }, for the button on the first screen

export const INTRO_KEY = 'ggnore.intro'

export function introDone () {
  try { return localStorage.getItem(INTRO_KEY) === '1' } catch { return true }
}

const svg = d => `<svg viewBox="0 0 48 48" width="52" height="52" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`
const D20 = '<path d="M24 5 40 14.5v19L24 43 8 33.5v-19z"/><path d="M24 14 33 30H15z"/><path d="M24 5v9M40 14.5 33 30M40 33.5 33 30M24 43l9-13M24 43l-9-13M8 33.5 15 30M8 14.5 15 30M8 14.5 24 14M40 14.5 24 14"/>'
const PIC = {
  dice: svg(D20),
  roll: svg('<g transform="rotate(-14 24 24)">' + D20 + '</g><path d="M3 18h5M2 25h6M4 32h4"/>'),
  odds: svg('<path d="M8 40V22M18 40V10M28 40V26M38 40V16M4 40h40"/>'),
  saved: svg('<path d="M14 6h20v36l-10-8-10 8z"/>'),
  voices: svg('<path d="M8 10h32v20H22l-9 8v-8H8z"/><path d="M16 20h.01M24 20h.01M32 20h.01" stroke-width="4"/>')
}
const SPEAKER = '<path d="M22 10 12 18H4v12h8l10 8z"/>'
const speaker = on => svg(SPEAKER + (on ? '<path d="M31 17a10 10 0 0 1 0 14M37 11a18 18 0 0 1 0 26"/>' : '<path d="M44 18 32 30M32 18l12 12"/>'))

const CARDS = [
  { pic: 'dice', title: 'Grab some dice', body: 'Tap d4 through d% to add dice, or type an expression like 2d6+2. Press the X to clear everything.' },
  { pic: 'roll', title: 'Roll ’em', body: 'Click the table, hit the arrow, press space, or shake your phone to roll the dice. Tap a single die to reroll it.' },
  { pic: 'odds', title: 'Tell me the odds', body: 'The chart button shows the stats for your current roll.' },
  { pic: 'saved', title: 'Bookmarks & History', body: 'Bookmark the rolls you use a lot. The history menu shows you every roll this session.' },
  { pic: 'voices', title: 'Unsolicited commentary', body: 'Nat 20s, nat 1s, and other random rolls get a voiceline from the show. You can click the popup to listen to the episode from which it was clipped. Too much fun for you? Turn it down to zero in the settings.' }
]

const CSS = `
  #intro { position: fixed; inset: 0; z-index: 10; display: flex; flex-direction: column; background: #0b0b0b; color: #f4f1e6;
    padding: calc(env(safe-area-inset-top) + 20px) 24px calc(env(safe-area-inset-bottom) + 20px); box-sizing: border-box; text-align: center; }
  #intro .body { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; }
  #intro .mark { position: relative; font: 900 64px/1 system-ui, sans-serif; letter-spacing: -2px; }
  #intro .mark .g { color: #1fb31f; }
  #intro .mark small { position: absolute; font-size: 18px; line-height: 1; font-weight: 600; letter-spacing: 6px; opacity: .6; }
  #intro .mark i { display: inline-block; }
  #intro h1 { font-size: 28px; margin: 8px 0 0; }
  #intro h2 { font-size: 24px; margin: 0; }
  #intro p { margin: 0; max-width: 360px; font-size: 16px; line-height: 1.45; opacity: .8; }
  #intro .pic { width: 104px; height: 104px; border-radius: 52px; display: grid; place-items: center; background: rgba(224,184,79,.14); color: #e0b84f; }
  #intro .foot { display: flex; flex-direction: column; align-items: center; gap: 10px; }
  #intro .pair { display: flex; gap: 12px; width: 100%; max-width: 360px; }
  #intro .pair button, #intro .one { flex: 1 1 0; height: 48px; font-size: 16px; }
  #intro .one { width: 100%; max-width: 360px; flex: none; }
  #intro .go { background: #e0b84f; color: #1b1405; }
  #intro .plain { background: none; height: 36px; opacity: .65; font-weight: 600; }
  #intro .voices { display: flex; align-items: center; gap: 8px; padding: 0 18px; }
  #intro .voices svg { width: 20px; height: 20px; stroke-width: 4; }
  #intro .voices[aria-checked=false] { color: rgba(244,241,230,.6); }
  #intro .dots { display: flex; gap: 6px; }
  #intro .dots span { width: 8px; height: 8px; border-radius: 4px; background: rgba(255,255,255,.22); transition: width .3s, background .3s; }
  #intro .dots span.on { width: 22px; background: #e0b84f; }
  #intro .rise { animation: intro-rise .45s ease both; }
  #intro .d1 { animation-delay: .06s; } #intro .d2 { animation-delay: .12s; } #intro .d3 { animation-delay: .18s; }
  @keyframes intro-rise { from { opacity: 0; transform: translateY(14px); } }
  #intro .spin { animation: intro-spin 1.1s cubic-bezier(.2,.8,.2,1) both; }
  @keyframes intro-spin { from { opacity: 0; transform: rotate(-200deg) scale(.4); } }
  @media (prefers-reduced-motion: reduce) { #intro .rise, #intro .spin { animation: none; } #intro .dots span { transition: none; } }
`

// ROLLER starts under the left edge of the "n", below it by twice the gap
// between the "g" and the "n". Letters are measured, as each system has its
// own font; the empty <i> marks where a line's letters stand.
function placeRoller (mark) {
  const small = mark.querySelector('small')
  const [logo, sub] = mark.querySelectorAll('i')
  const g2d = document.createElement('canvas').getContext('2d')
  const ink = (el, letter) => {
    const s = getComputedStyle(el)
    g2d.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
    return g2d.measureText(letter)
  }
  const g = ink(mark, 'g')
  const n = ink(mark, 'n')
  const r = ink(small, 'R')
  // On iPhone the letters touch, so the gap is at least 4 px.
  const gap = Math.max(4, g.width - g.actualBoundingBoxRight - n.actualBoundingBoxLeft + parseFloat(getComputedStyle(mark).letterSpacing))
  const top = logo.offsetTop + 2 * gap + r.actualBoundingBoxAscent - sub.offsetTop
  small.style.left = logo.offsetLeft - n.actualBoundingBoxLeft + r.actualBoundingBoxLeft + 'px'
  small.style.top = top + 'px'
  mark.style.height = top + small.offsetHeight + 'px'
}

export function showIntro ({ talk, replay = false, voices }) {
  if (!document.getElementById('intro-css')) {
    const style = document.createElement('style')
    style.id = 'intro-css'
    style.textContent = CSS
    document.head.appendChild(style)
  }
  const list = CARDS
  const box = document.createElement('div')
  box.id = 'intro'
  box.setAttribute('role', 'dialog')
  box.setAttribute('aria-modal', 'true')
  box.setAttribute('aria-label', 'Welcome to GGNORE Roller')
  document.body.appendChild(box)
  let card = -1 // -1 is the welcome

  const finish = (spoken) => {
    if (!replay) try { localStorage.setItem(INTRO_KEY, '1') } catch {}
    box.remove()
    if (spoken) setTimeout(() => talk(['ready']), 200)
  }
  const go = (n) => {
    if (card === -1 && n === 0) setTimeout(() => talk(['hello']), 250)
    card = n
    draw()
  }

  function drawVoices () {
    const b = box.querySelector('.voices')
    b.setAttribute('aria-checked', voices.on)
    b.innerHTML = speaker(voices.on) + (voices.on ? 'Voices on' : 'Voices off')
  }

  function draw () {
    if (card === -1) {
      box.innerHTML = `
        <div class="body">
          <div class="mark spin"><span class="g">gg</span><i></i>no<span class="g">re</span><small><i></i>ROLLER</small></div>
          <h1 class="rise d1">Roll for initiative.</h1>
          <p class="rise d2">A 3D dice roller with integrated stats, saved rolls, and optional voice lines from our podcast.</p>
        </div>
        <div class="foot">
          <button type="button" class="voices" role="switch" aria-label="Voices" data-act="voices"></button>
          <button type="button" class="one go" data-act="next">Show me</button>
          <button type="button" class="plain" data-act="skip">Skip</button>
        </div>`
      placeRoller(box.querySelector('.mark'))
      drawVoices()
    } else {
      const c = list[card]
      const last = card === list.length - 1
      box.innerHTML = `
        <div class="body" aria-live="polite">
          <div class="pic rise">${PIC[c.pic]}</div>
          <h2 class="rise d1"></h2>
          <p class="rise d2"></p>
        </div>
        <div class="foot">
          <div class="dots" aria-label="Card ${card + 1} of ${list.length}">${list.map((_, k) => `<span class="${k === card ? 'on' : ''}"></span>`).join('')}</div>
          <div class="pair">
            <button type="button" data-act="back">Back</button>
            <button type="button" class="go" data-act="next">${last ? 'Roll Tide' : 'Next'}</button>
          </div>
          <button type="button" class="plain" data-act="skip" style="visibility: ${last ? 'hidden' : 'visible'}">Skip</button>
        </div>`
      box.querySelector('h2').textContent = c.title
      box.querySelector('p').textContent = c.body
    }
    box.querySelector('[data-act=next]').focus({ preventScroll: true })
  }

  box.addEventListener('click', (e) => {
    const act = e.target.closest('button')?.dataset.act
    if (act === 'next') card === list.length - 1 ? finish(true) : go(card + 1)
    else if (act === 'back') go(card - 1)
    else if (act === 'skip') finish(false)
    else if (act === 'voices') { voices.toggle(); drawVoices() }
  })
  // Android's Back steps back a card; on the welcome it skips the intro.
  box.addEventListener('back', () => (card >= 0 ? go(card - 1) : finish(false)))
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') finish(false)
    else if (e.key === 'ArrowRight') box.querySelector('[data-act=next]').click()
    else if (e.key === 'ArrowLeft' && card >= 0) go(card - 1)
  })
  draw()
}
