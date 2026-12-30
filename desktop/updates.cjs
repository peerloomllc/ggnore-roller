// Update checks for the desktop app, from PearNote. The checking and
// installing are @peerloom/host's, copied into vendor/ by
// scripts/vendor-peerloom-host.mjs; this file gives them GGNORE Roller's names
// and restarts the app.
//
// Off in development runs unless GGNORE_ROLLER_UPDATE_LATEST_URL points at a
// test release, and off with GGNORE_ROLLER_NO_UPDATE_CHECK=1.

const { execFileSync, spawn } = require('node:child_process')
const { createUpdateChecker } = require('./vendor/peerloom-host/update-check')
const { UpdateApplier } = require('./vendor/peerloom-host/update-apply')

const CONFIG = {
  name: 'GGNORE Roller',
  slug: 'ggnore-roller',
  repo: 'peerloomllc/ggnore-roller',
  envPrefix: 'GGNORE_ROLLER',
  // The names scripts/dist-desktop.mjs gives them.
  assets: {
    win32: /^GGNORE-Roller-Setup-.*\.exe$/i,
    darwinArm64: /-mac-arm64\.dmg$/i,
    darwinX64: /-mac-x64\.dmg$/i,
    appImage: /^GGNORE-Roller-.*\.AppImage$/i,
    deb: /^GGNORE-Roller-.*\.deb$/i
  },
  mac: { appBundle: 'GGNORE Roller.app', teamId: 'G79ALD29NA', daemonPlist: null, hostArgv: null },
  linux: { unit: null, debHelper: null },
  // Silent, then start the new version.
  windows: { service: null, installerArgs: ['/S', '--force-run'] }
}

// A minute after start, then hourly.
const FIRST_DELAY_MS = Number(process.env.GGNORE_ROLLER_UPDATE_DELAY_MS || 60 * 1000)

// An AppImage runs from a mount that goes away when it exits, so Electron's
// own relaunch (a helper inside that mount) never starts the new file. A shell
// outside it drops the files it inherited, waits for this process to end, then
// starts the AppImage with none of the old mount's variables.
function relaunch (app) {
  const image = process.env.APPIMAGE
  if (!image) { app.relaunch(); return }
  const mount = process.env.APPDIR || '\0'
  const env = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (['APPDIR', 'APPIMAGE', 'ARGV0', 'OWD'].includes(k)) continue
    // PATH and friends: keep the entries outside the old mount.
    const kept = String(v).includes(mount) ? String(v).split(':').filter((p) => !p.includes(mount)).join(':') : v
    if (kept) env[k] = kept
  }
  spawn('/bin/sh', ['-c', 'for f in /proc/$$/fd/*; do n=${f##*/}; [ "$n" -gt 2 ] 2>/dev/null && eval "exec $n>&-"; done; while kill -0 "$0" 2>/dev/null; do sleep 0.3; done; sleep 1; exec "$@"', String(process.pid), image, ...process.argv.slice(1)], { detached: true, stdio: 'ignore', env }).unref()
}

// Windows, installed for all users: the silent installer needs the admin prompt,
// which only blinks in the taskbar once this app has closed, and the app stays
// closed if nobody answers it. Those installs get the download link instead.
// The key is electron-builder's, its id made from the appId in dist-desktop.mjs.
function needsAdmin () {
  if (process.platform !== 'win32') return false
  try {
    execFileSync('reg', ['query', 'HKLM\\Software\\c5a72882-0fe7-55fc-9f20-e87e9c803aba', '/v', 'InstallLocation'], { stdio: 'ignore', windowsHide: true })
    return true
  } catch { return false }
}

function startUpdates ({ app, onChange }) {
  if (!app.isPackaged && !process.env.GGNORE_ROLLER_UPDATE_LATEST_URL) return null
  const log = (event, data) => {
    console.log(event, JSON.stringify(data || {}))
    if (event === 'update:available') onChange()
  }
  const { checker } = createUpdateChecker({ config: CONFIG, currentVersion: app.getVersion(), firstDelayMs: FIRST_DELAY_MS, log })
  if (!checker) return null
  const applier = new UpdateApplier({
    config: CONFIG,
    getUpdate: () => checker.get(),
    log,
    // Linux and Mac: the app was replaced on disk, so start the new copy.
    onRelaunch: () => setTimeout(() => { relaunch(app); app.quit() }, 500),
    // Windows: the installer is running and needs this copy gone.
    onQuit: () => setTimeout(() => app.quit(), 500)
  })
  const manual = needsAdmin()
  let on = true // the checker starts by itself
  return {
    // "Check for updates" in Settings; the page says how it is set when it opens.
    setOn: (want) => {
      if (want === on) return
      on = want
      if (on) checker.start()
      else checker.stop()
    },
    state: () => ({ update: checker.get(), apply: manual ? { status: 'needs-manual' } : applier.getState() }),
    apply: () => { if (manual) return; applier.apply().then(onChange, onChange); onChange() }
  }
}

module.exports = { startUpdates, CONFIG }
