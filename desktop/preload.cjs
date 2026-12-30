// What the page's update bar (src/table/updateBar.js) may ask the app.

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('ggnoreUpdates', {
  state: () => ipcRenderer.invoke('update:state'),
  apply: () => ipcRenderer.invoke('update:apply'),
  setOn: (on) => ipcRenderer.send('update:on', on),
  onChange: (fn) => { ipcRenderer.on('update:changed', () => fn()) }
})
