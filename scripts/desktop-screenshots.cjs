// Desktop screenshots (GitHub and the website), from screenshot mode (scene()
// in src/table/main.js): the dice table page in a hidden 1280x800 Electron
// window, one capture per scene. Screenshot mode saves nothing.
//
// Usage: npm run build:table && npx electron scripts/desktop-screenshots.cjs
// Output: metadata/desktop/screenshots/scene-N.png

const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const out = path.join(root, 'metadata/desktop/screenshots')
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms))

app.whenReady().then(async () => {
  fs.mkdirSync(out, { recursive: true })
  const win = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } })
  for (let n = 1; n <= 6; n++) {
    await win.loadFile(path.join(root, 'assets/table.html'))
    await wait(1500)
    await win.webContents.executeJavaScript(`window.ggnore.scene(${n})`)
    await wait(6000)
    fs.writeFileSync(path.join(out, `scene-${n}.png`), (await win.webContents.capturePage()).toPNG())
    console.log('scene ' + n)
  }
  app.quit()
})
