// What happens on screen once the dice stop: a celebration for a natural 20
// on a d20 or a groan for a natural 1. GG and NO RE on symbol dice get the same.

const layer = document.createElement('div')
layer.id = 'fx'
document.body.appendChild(layer)

document.head.insertAdjacentHTML('beforeend', `<style>
  #fx { position: fixed; inset: 0; pointer-events: none; overflow: hidden; }
  .banner { position: absolute; left: 50%; top: 38%; transform: translate(-50%, -50%); white-space: nowrap;
    font: 900 64px system-ui, sans-serif; letter-spacing: 2px; }
  .banner.nat20 { color: #ffd54f; text-shadow: 0 0 18px #ff9800, 0 4px 0 #8a5a00;
    animation: slam .6s cubic-bezier(.2,1.5,.4,1) both, fade .5s 2.2s forwards; }
  .banner.nat1 { color: #ff5252; text-shadow: 0 4px 0 #4a0000, 0 0 14px #000;
    animation: drop .9s cubic-bezier(.3,1.4,.5,1) both, wobble .8s .9s 2, fade .5s 2.6s forwards; }
  @keyframes slam { from { transform: translate(-50%, -50%) scale(3); opacity: 0; } to { transform: translate(-50%, -50%) scale(1); opacity: 1; } }
  @keyframes drop { from { transform: translate(-50%, -260%); opacity: 0; } to { transform: translate(-50%, -50%); opacity: 1; } }
  @keyframes wobble { 0%, 100% { transform: translate(-50%, -50%) rotate(0); } 30% { transform: translate(-50%, -50%) rotate(-6deg); }
    60% { transform: translate(-50%, -50%) rotate(4deg); } }
  @keyframes fade { to { opacity: 0; } }

  .spark { position: absolute; width: 10px; height: 16px; border-radius: 2px; background: var(--c);
    animation: fly 1.6s cubic-bezier(.1,.8,.3,1) forwards; }
  @keyframes fly { from { transform: translate(0, 0) rotate(0); opacity: 1; }
    to { transform: translate(var(--dx), var(--dy)) rotate(var(--r)); opacity: 0; } }

  .gloom { position: absolute; inset: 0; background: radial-gradient(transparent 30%, rgba(120,0,0,.65));
    animation: gloom 2.6s ease-out forwards; }
  @keyframes gloom { 0% { opacity: 0; } 15% { opacity: 1; } 100% { opacity: 0; } }

  /* Reduced motion: the words fade in and out, and nothing flies or flashes. */
  @media (prefers-reduced-motion: reduce) {
    .banner.nat20, .banner.nat1 { animation: appear .5s both, fade .5s 2.2s forwards; }
    .spark, .gloom { display: none; }
  }
  @keyframes appear { from { opacity: 0; } }
</style>`)

export function clearEffects () {
  if (!layer.isConnected) document.body.appendChild(layer)
  layer.replaceChildren()
}

// dice: [{ kind, value, label, x, y }] from the table; crit: 'nat20', 'nat1',
// 'gg', 'nore' or null (see rolls.js and symbols.js).
export function showResults (dice, crit) {
  clearEffects()
  const middle = { x: innerWidth / 2, y: innerHeight / 2 }
  if (crit === 'nat20') celebrate(dice.find(d => d.kind === 'd20' && d.value === 20) || middle, 'NAT 20!')
  if (crit === 'gg') celebrate(dice.find(d => d.label === 'G') || middle, 'GG!')
  if (crit === 'nat1') groan('NAT 1')
  if (crit === 'nore') groan('NO RE')
}

function celebrate (die, text) {
  banner(text, 'nat20')
  const colors = ['#ffd54f', '#ff9800', '#fff', '#4fc3f7', '#e040fb', '#69f0ae']
  for (let i = 0; i < 70; i++) {
    const s = document.createElement('div')
    s.className = 'spark'
    const a = Math.random() * Math.PI * 2
    const dist = 120 + Math.random() * 260
    s.style.left = die.x + 'px'
    s.style.top = die.y + 'px'
    s.style.setProperty('--c', colors[i % colors.length])
    s.style.setProperty('--dx', Math.cos(a) * dist + 'px')
    s.style.setProperty('--dy', Math.sin(a) * dist + 'px')
    s.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg')
    s.style.animationDelay = Math.random() * 0.15 + 's'
    layer.appendChild(s)
  }
}

function groan (text) {
  const g = document.createElement('div')
  g.className = 'gloom'
  layer.appendChild(g)
  banner(text, 'nat1')
}

function banner (text, kind) {
  const b = document.createElement('div')
  b.className = 'banner ' + kind
  b.textContent = text
  layer.appendChild(b)
}
