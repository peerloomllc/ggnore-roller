// Desktop check: open the dice table in an offscreen Electron window, roll
// from the tray, type a roll, open the history, then the odds for 3d6. Exits non-zero if any
// step does not give the total it shows.
// Run with: npm run smoke:desktop

const { app, BrowserWindow, ipcMain, session } = require('electron')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

// An empty profile each time, so nothing the last run changed is left over.
const profile = path.join(os.tmpdir(), 'ggnore-smoke')
fs.rmSync(profile, { recursive: true, force: true })
app.setPath('userData', profile)

app.whenReady().then(async () => {
  let update = null
  // A stand-in for the podcast feed.
  const feed = (id, title, date) => `<?xml version="1.0"?><rss><channel><title>show</title><item><title><![CDATA[${title}]]></title><guid>${id}</guid><link>https://example.com/${id}</link><pubDate>${date}</pubDate></item></channel></rss>`
  let rss = feed('e1', 'Old', 'Fri, 31 Jul 2026 12:00:00 GMT')
  session.defaultSession.protocol.handle('https', () => new Response(rss, { headers: { 'access-control-allow-origin': '*' } }))
  const checks = [] // what the page says about "Check for updates"
  ipcMain.on('update:on', (e, on) => checks.push(on))
  ipcMain.handle('update:state', () => update)
  ipcMain.handle('update:apply', () => { update.apply = { status: 'running' }; win.webContents.send('update:changed') })
  const win = new BrowserWindow({ width: 900, height: 760, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, preload: path.join(__dirname, '..', 'desktop/preload.cjs') } })
  await win.loadFile(path.join(__dirname, '..', 'assets', 'table.html'))
  const run = (js) => win.webContents.executeJavaScript(js)
  const waitResult = (action) => run(`new Promise(resolve => {
    window.ggnoreDesktop = { send: m => { if (m.type === 'result') resolve(m) } }
    ${action}
    setTimeout(() => resolve(null), 20000)
  })`)
  let failed = false
  const check = async (name, result, wantRoll) => {
    const shown = await run("document.getElementById('total').textContent")
    const ok = result && String(result.total) === shown && result.roll === wantRoll
    if (!ok) failed = true
    console.log((ok ? 'PASS ' : 'FAIL ') + name + ': ' + (result ? result.roll + ' -> ' + result.text + ' = ' + result.total + ', shown ' + shown : 'no result in 20 s'))
  }
  try {
    await check('tray', await waitResult(`
      const flip = document.getElementById('switch') // the tray comes back as it was left
      if (flip.getAttribute('aria-pressed') === 'true') flip.click()
      const b = [...document.querySelectorAll('#tray button')]
      b.find(x => x.textContent === 'd20').click()
      b.find(x => x.textContent === 'd6').click()`), 'd20 + d6')
    await check('typed', await waitResult(`
      document.getElementById('type').value = '4d6 drop lowest + 2'
      document.getElementById('typed').requestSubmit()`), '4d6 drop lowest + 2')
    await check('roll again button', await waitResult("document.getElementById('again').click()"), '4d6 drop lowest + 2')
    const rows = await run("document.getElementById('open-history').click(); document.querySelectorAll('#history-list .item').length")
    if (rows !== 3) failed = true
    console.log((rows === 3 ? 'PASS' : 'FAIL') + ' history: ' + rows + ' rolls listed')
    const odds = await run(`(() => {
      document.getElementById('open-odds').click()
      const a = document.getElementById('odds-a'); a.value = '3d6'
      document.getElementById('odds-form').requestSubmit()
      const n = document.getElementById('odds-need'); n.value = '11'; n.dispatchEvent(new Event('input'))
      return document.getElementById('odds-need-out').textContent + ' / ' + document.getElementById('odds-facts').textContent
    })()`)
    const oddsOk = odds === '50.0% / average 10.5, from 3 to 18, usually 8 to 13'
    if (!oddsOk) failed = true
    console.log((oddsOk ? 'PASS' : 'FAIL') + ' odds: 3d6 at least 11 = ' + odds)
    const symbols = await waitResult(`
      document.getElementById('switch').click()
      document.querySelector('#tray button[aria-label="Add a green die"]').click()
      document.querySelector('#tray button[aria-label="Add a purple die"]').click()`)
    const symbolsShown = await run("document.getElementById('text').textContent + ' / ' + document.querySelectorAll('#total span').length")
    const symbolsOk = symbols && symbols.roll === '1 green, 1 purple' && /^It (works|fails): /.test(symbols.text) && symbolsShown.startsWith(symbols.text + ' / ')
    if (!symbolsOk) failed = true
    console.log((symbolsOk ? 'PASS' : 'FAIL') + ' symbol dice: ' + (symbols && symbols.roll) + ' -> ' + symbolsShown)
    // 20 dice show their rare face 4 times out of 5, so a few tries are enough.
    const rare = async (color, crit) => {
      for (let i = 0; i < 12; i++) {
        const r = await waitResult(`document.getElementById('type').value = '20 ${color}'; document.getElementById('typed').requestSubmit()`)
        if (r && r.crit === crit) return run("document.querySelector('#fx .banner')?.textContent || 'no banner'")
      }
      return 'not rolled'
    }
    const effects = await rare('yellow', 'gg') + ' / ' + await rare('red', 'nore')
    if (effects !== 'GG! / NO RE') failed = true
    console.log((effects === 'GG! / NO RE' ? 'PASS' : 'FAIL') + ' rare faces: ' + effects)
    const symbolOdds = await run(`(() => {
      document.getElementById('open-odds').click()
      document.getElementById('odds-a').value = '2 green, 1 purple'
      document.getElementById('odds-form').requestSubmit()
      return document.querySelector('#odds-symbols tr').textContent + ' / ' + getComputedStyle(document.getElementById('odds-tabs')).display
    })()`)
    if (symbolOdds !== 'It works58% / none') failed = true
    console.log((symbolOdds === 'It works58% / none' ? 'PASS' : 'FAIL') + ' symbol odds: 2 green, 1 purple = ' + symbolOdds)
    const bar = () => run("(async () => { await new Promise(resolve => setTimeout(resolve, 300)); const b = document.getElementById('update'); return b.hidden ? 'hidden' : b.innerText.replace(/\\s+/g, ' ').trim() })()")
    const seen = [await bar()]
    update = { update: { available: true, latest: '9.9.9', htmlUrl: 'https://example.com/' }, apply: { status: 'idle' } }
    win.webContents.send('update:changed')
    seen.push(await bar())
    await run("document.querySelector('#update button').click()")
    seen.push(await bar())
    update.apply = { status: 'needs-manual' }
    win.webContents.send('update:changed')
    seen.push(await bar())
    const barOk = seen.join(' / ') === 'hidden / GGNORE Roller 9.9.9 is out See what\u2019s new Update now / Downloading GGNORE Roller 9.9.9... / GGNORE Roller 9.9.9 is out Download it'
    if (!barOk) failed = true
    console.log((barOk ? 'PASS' : 'FAIL') + ' update bar: ' + seen.join(' / '))
    // The first check only remembers the newest episode. A newer one shows the
    // card once, whether or not it is closed, and the switch turns it off.
    const look = () => run("(async () => { document.querySelector('#intro [data-act=skip]')?.click(); await new Promise(resolve => setTimeout(resolve, 1200)); const c = document.getElementById('episode'); return c.hidden ? 'none' : c.querySelector('span').textContent + ' ' + c.querySelector('a').href })()")
    const reopen = async () => { const done = new Promise(resolve => win.webContents.once('did-finish-load', resolve)); win.reload(); await done; return look() }
    const press = (what) => run(`document.querySelector('${what}').click()`)
    const steps = []
    const step = async (name, got, want) => { const g = await got; steps.push(name); if (g !== want) { failed = true; console.log('FAIL new episode, ' + name + ': ' + g) } }
    await run("localStorage.removeItem('ggnore.episode')")
    await step('first open', reopen(), 'none')
    rss = feed('e2', 'New & <b>bold</b>', 'Sat, 01 Aug 2026 12:00:00 GMT')
    await step('newer one', reopen(), 'New & <b>bold</b> https://example.com/e2')
    await step('voice line', run('window.ggnore.line'), 'Surprise!')
    await step('reopened without closing it', reopen(), 'none')
    rss = feed('e3', 'Third', 'Sun, 02 Aug 2026 12:00:00 GMT')
    await step('newer again', reopen(), 'Third https://example.com/e3')
    await press('#episode button')
    await step('Not now', look(), 'none')
    await step('reopened after Not now', reopen(), 'none')
    rss = feed('e3', 'Third, new date', 'Mon, 03 Aug 2026 12:00:00 GMT')
    await step('same one with a new date', reopen(), 'none')
    rss = feed('e2', 'Third was deleted', 'Sat, 01 Aug 2026 12:00:00 GMT')
    await step('newest one deleted', reopen(), 'none')
    rss = feed('e4', 'Fourth', 'Tue, 04 Aug 2026 12:00:00 GMT')
    await press('#style-episodes')
    await step('switched off', reopen(), 'none')
    await run("localStorage.setItem('ggnore.style', JSON.stringify({ ...JSON.parse(localStorage.getItem('ggnore.style')), voices: 0 }))")
    await reopen()
    await press('#style-episodes')
    await step('switched on', look(), 'Fourth https://example.com/e4')
    await step('silent with the dial at 0', run('window.ggnore.line'), null)
    if (!failed) console.log('PASS new episode: ' + steps.join(', '))
    // The release notes: once after an update, not at the next start, and every
    // version from About.
    const notes = () => run("(async () => { await new Promise(resolve => setTimeout(resolve, 1200)); const n = document.getElementById('notes'); return n.classList.contains('open') ? 'open' : 'closed' })()")
    const notesSeen = [await notes()]
    await run("localStorage.setItem('ggnore.whatsNew', '1.0.0')")
    await reopen()
    notesSeen.push(await notes())
    await press('#notes .ok')
    notesSeen.push(await notes())
    await reopen()
    notesSeen.push(await notes())
    await press('#open-notes')
    notesSeen.push(await run("document.getElementById('notes').innerText.includes('1.0.0') ? 'all' : 'some'"))
    const notesOk = notesSeen.join(' / ') === 'closed / open / closed / closed / all'
    if (!notesOk) failed = true
    console.log((notesOk ? 'PASS' : 'FAIL') + ' release notes: ' + notesSeen.join(' / '))
    // Keyboard, with real key presses: Enter and space press the button the
    // Tab key is on, a panel takes the focus and gives it back, nothing rolls
    // behind a panel, and space after a mouse click still rolls.
    await press('#notes .ok')
    const key = async (keyCode) => {
      win.webContents.sendInputEvent({ type: 'keyDown', keyCode })
      if (keyCode !== 'Tab') win.webContents.sendInputEvent({ type: 'char', keyCode })
      win.webContents.sendInputEvent({ type: 'keyUp', keyCode })
      await new Promise(resolve => setTimeout(resolve, 200))
    }
    const where = () => run("(document.querySelector('.sheet.open')?.id || 'table') + ' ' + (document.activeElement.id || document.activeElement.getAttribute('aria-label') || document.activeElement.tagName)")
    win.webContents.focus()
    const keys = []
    await run("(() => { const flip = document.getElementById('switch'); if (flip.getAttribute('aria-pressed') === 'true') flip.click(); document.querySelector('#tray .clear').click(); document.getElementById('open-saved').focus() })()")
    await key('Tab'); keys.push(await where())
    await key('Enter'); keys.push(await where())
    await key('Tab'); keys.push(await where())
    await key('Space'); keys.push(await where())
    const d20 = await run("(() => { const r = [...document.querySelectorAll('#tray button')].find(b => b.textContent === 'd20').getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) } })()")
    const rolled = waitResult('')
    for (const type of ['mouseDown', 'mouseUp']) win.webContents.sendInputEvent({ type, ...d20, button: 'left', clickCount: 1 })
    await rolled
    const again = waitResult('')
    await key('Space')
    const spaced = await again
    keys.push('space rolls ' + (spaced && spaced.roll))
    await press('#open-history')
    await run("window.rolls = 0; window.ggnoreDesktop = { send: m => { if (m.type === 'rolling') window.rolls++ } }; 0")
    await key('Space')
    keys.push(await run('window.rolls') + ' behind a panel')
    const keysOk = keys.join(' / ') === 'table open-history / history history / history Close / table open-history / space rolls d20 / 0 behind a panel'
    if (!keysOk) failed = true
    console.log((keysOk ? 'PASS' : 'FAIL') + ' keyboard: ' + keys.join(' / '))
    // What a screen reader goes by: the result is announced, rows are buttons
    // and every panel is a named dialog. The shake switch is for phones only.
    const reader = await run(`[
      ['total', 'text'].every(id => document.getElementById(id).closest('[role=status]')) && 'result',
      document.querySelector('#history-list .item > button') && 'rows',
      [...document.querySelectorAll('.sheet')].every(s => s.getAttribute('role') === 'dialog' && s.getAttribute('aria-label')) && 'panels',
      !document.getElementById('style-shake').checkVisibility() && 'no shake switch'
    ].join(', ')`)
    if (reader !== 'result, rows, panels, no shake switch') failed = true
    console.log((reader === 'result, rows, panels, no shake switch' ? 'PASS' : 'FAIL') + ' screen reader: ' + reader)
    const same = (name, got, want) => {
      if (got !== want) failed = true
      console.log((got === want ? 'PASS ' : 'FAIL ') + name + ': ' + got)
    }
    // Saved rolls: a typing mistake and Delete each ask in a pop-up.
    const pop = () => run("(document.getElementById('ask')?.innerText || 'none').replace(/\\s+/g, ' ') + ' ' + JSON.parse(localStorage.getItem('ggnore.saved') || '[]').length")
    const pops = []
    await run("localStorage.removeItem('ggnore.saved'); document.getElementById('open-saved').click(); document.getElementById('save-name').value = 'Fire'; document.getElementById('save-roll').value = '2d6 fire'")
    await press('#save-form [type=submit]'); pops.push(await pop())
    await press('#ask button'); pops.push(await run("document.getElementById('save-roll').value"))
    await run("document.getElementById('save-roll').value = '2d6'")
    await press('#save-form [type=submit]'); pops.push(await pop())
    await press('#saved-list .del'); pops.push(await pop())
    await key('Tab'); await key('Escape'); pops.push(await pop())
    await press('#saved-list .del')
    await run('window.ggnore.back()'); pops.push(await pop())
    await press('#saved-list .del'); await press('#ask .yes'); pops.push(await pop() + ' ' + await where())
    same('saved rolls', pops.join(' / '), 'Could not read "2d6 fire" OK 0 / 2d6 fire / none 1 / Delete \u201cFire\u201d? Cancel Delete 1 / none 1 / none 1 / none 0 saved saved')
    // The first screen turns the voices off, and back on as they were.
    const dial = () => run("document.querySelector('#intro .voices').textContent.trim() + ' ' + JSON.parse(localStorage.getItem('ggnore.style')).voices")
    await run("localStorage.setItem('ggnore.style', JSON.stringify({ ...JSON.parse(localStorage.getItem('ggnore.style')), voices: 8 })); localStorage.removeItem('ggnore.intro')")
    const loaded = new Promise(resolve => win.webContents.once('did-finish-load', resolve))
    win.reload()
    await loaded
    const dials = [await dial()]
    for (let i = 0; i < 2; i++) { await press('#intro .voices'); dials.push(await dial()) }
    same('voices on the first screen', dials.join(' / '), 'Voices on 8 / Voices off 0 / Voices on 8')
    await press('#intro [data-act=skip]')
    // Reduced motion: the words fade, no sparks and no red flash.
    win.webContents.debugger.attach()
    const effect = async (value) => {
      await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] })
      const out = []
      for (const crit of ['nat20', 'nat1']) out.push(await run(`window.ggnore.showResults([], '${crit}'); getComputedStyle(document.querySelector('#fx .banner')).animationName + ' ' + [...document.querySelectorAll('#fx .spark, #fx .gloom')].filter(e => e.checkVisibility()).length`))
      return out.join(', ')
    }
    same('reduced motion', await effect('reduce') + ' / ' + await effect('no-preference'), 'appear, fade 0, appear, fade 0 / slam, fade 70, drop, wobble, fade 1')
    checks.length = 0
    await press('#style-updates'); await press('#style-updates')
    same('update switch', checks.join(' / '), 'false / true')
    await press('#open-licenses')
    same('licenses', await run("(() => { const t = document.querySelector('.sheet.open .list').innerText; return ['three ', 'cannon-es ', 'react-native ', 'expo ', 'AndroidX', 'glog'].filter(n => t.includes(n)).length + ' of 6' })()"), '6 of 6')
  } catch (err) {
    failed = true
    console.log('FAIL: ' + err.message)
  }
  app.exit(failed ? 1 : 0)
})
