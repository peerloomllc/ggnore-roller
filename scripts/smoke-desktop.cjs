// Desktop check: open the dice table in an offscreen Electron window, roll
// from the tray, type a roll, open the history, then the odds for 3d6. Exits non-zero if any
// step does not give the total it shows.
// Run with: npm run smoke:desktop

const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('node:path')

app.whenReady().then(async () => {
  let update = null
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
      const b = [...document.querySelectorAll('#tray button')]
      b.find(x => x.textContent === 'd20').click()
      b.find(x => x.textContent === 'd6').click()`), 'd20 + d6')
    await check('typed', await waitResult(`
      document.getElementById('type').value = '4d6 drop lowest + 2'
      document.getElementById('typed').requestSubmit()`), '4d6 drop lowest + 2')
    const rows = await run("document.getElementById('open-history').click(); document.querySelectorAll('#history-list .item').length")
    if (rows !== 2) failed = true
    console.log((rows === 2 ? 'PASS' : 'FAIL') + ' history: ' + rows + ' rolls listed')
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
  } catch (err) {
    failed = true
    console.log('FAIL: ' + err.message)
  }
  app.exit(failed ? 1 : 0)
})
