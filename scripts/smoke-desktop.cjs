// Desktop check: open the dice table in an offscreen Electron window, add a d20
// and a d6, and wait for the total. Exits non-zero if no total comes back.
// Run with: npx electron scripts/smoke-desktop.cjs

const { app, BrowserWindow } = require('electron')
const path = require('node:path')

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 900, height: 760, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } })
  await win.loadFile(path.join(__dirname, '..', 'assets', 'table.html'))
  const result = await win.webContents.executeJavaScript(`new Promise(resolve => {
    window.ggnoreDesktop = { send: m => { if (m.type === 'result') resolve(m) } }
    const b = [...document.querySelectorAll('#tray button')]
    b.find(x => x.textContent === 'd20').click()
    b.find(x => x.textContent === 'd6').click()
    setTimeout(() => resolve(null), 20000)
  })`)
  if (!result) { console.log('FAIL: no result within 20 s'); app.exit(1); return }
  const shown = await win.webContents.executeJavaScript("document.getElementById('total').textContent")
  const ok = result.dice.length === 2 && String(result.total) === shown
  console.log((ok ? 'PASS: ' : 'FAIL: ') + result.text + ' = ' + result.total + ', shown ' + shown)
  app.exit(ok ? 0 : 1)
})
