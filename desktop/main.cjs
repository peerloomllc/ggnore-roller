// Desktop app: the dice table page in a window. Click the table or press the
// space bar to roll.

const { app, BrowserWindow, shell } = require('electron')
const path = require('node:path')

function open () {
  const win = new BrowserWindow({
    width: 900,
    height: 760,
    minWidth: 420,
    minHeight: 520,
    backgroundColor: '#10251a',
    title: 'GGNORE Roller',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true }
  })
  // Links (the episode a voice line is from) open in the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.loadFile(path.join(__dirname, '..', 'assets', 'table.html'))
}

app.whenReady().then(open)
app.on('window-all-closed', () => app.quit())
