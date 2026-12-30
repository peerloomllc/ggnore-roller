// Desktop app: the dice table page in a window. Click the table or press the
// space bar to roll.

const { app, BrowserWindow, ipcMain, shell } = require('electron')
const path = require('node:path')
const { startUpdates } = require('./updates.cjs')

function open () {
  const win = new BrowserWindow({
    width: 900,
    height: 760,
    minWidth: 420,
    minHeight: 520,
    backgroundColor: '#10251a',
    title: 'GGNORE Roller',
    // Opens again where it was, as big as it was.
    name: 'main',
    windowStatePersistence: true,
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'preload.cjs') }
  })
  // Links (the episode a voice line is from) open in the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.loadFile(path.join(__dirname, '..', 'assets', 'table.html'))
}

// A second start brings the open window to the front instead.
if (!app.requestSingleInstanceLock()) app.exit(0)
app.on('second-instance', () => {
  const [win] = BrowserWindow.getAllWindows()
  if (!win) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
})

app.whenReady().then(() => {
  const updates = startUpdates({ app, onChange: () => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('update:changed')) })
  ipcMain.handle('update:state', () => updates && updates.state())
  ipcMain.handle('update:apply', () => updates && updates.apply())
  ipcMain.on('update:on', (e, on) => updates && updates.setOn(on))
  open()
})
app.on('window-all-closed', () => app.quit())
