// Build the desktop installers into desktop/dist.
//   node scripts/dist-desktop.mjs linux   AppImage and deb (on Linux)
//   node scripts/dist-desktop.mjs win     NSIS installer (on Linux, needs Wine)
//   node scripts/dist-desktop.mjs mac [arm64|x64]
//                                         dmg and zip (on a Mac; see build-desktop-mac.sh)
// The desktop app is only desktop/ and assets/table.html, so they are
// copied to their own folder first: packaging from the repo root would pull in
// the phone app's packages. Unsigned, except a Mac build with SIGN=1, which
// signs with the Developer ID certificate (CSC_NAME, CSC_KEYCHAIN) and
// notarizes (APPLE_KEYCHAIN_PROFILE, APPLE_KEYCHAIN); see mac-build-desktop.sh.

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const target = process.argv[2]
const macArch = process.argv[3] || 'arm64'
if (!['arm64', 'x64'].includes(macArch)) throw new Error('usage: dist-desktop.mjs mac [arm64|x64]')
const flags = { linux: ['--linux', 'AppImage', 'deb', '--x64'], win: ['--win', 'nsis', '--x64'], mac: ['--mac', 'dmg', 'zip', '--' + macArch] }[target]
if (!flags) throw new Error('usage: dist-desktop.mjs linux|win|mac [arm64|x64]')
const sign = target === 'mac' && process.env.SIGN === '1'
const entitlements = path.join(root, 'desktop/build/entitlements.mac.plist')

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const electron = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/electron/package.json'), 'utf8')).version

execFileSync(process.execPath, [path.join(root, 'scripts/build-table.mjs')], { stdio: 'inherit' })

const stage = path.join(root, 'desktop/stage')
fs.rmSync(stage, { recursive: true, force: true })
fs.mkdirSync(path.join(stage, 'desktop'), { recursive: true })
fs.mkdirSync(path.join(stage, 'assets'))
for (const f of ['main.cjs', 'preload.cjs', 'updates.cjs', 'vendor']) fs.cpSync(path.join(root, 'desktop', f), path.join(stage, 'desktop', f), { recursive: true })
fs.copyFileSync(path.join(root, 'assets/table.html'), path.join(stage, 'assets/table.html'))
for (const f of ['LICENSE', 'NOTICE.md', 'THIRD-PARTY-NOTICES.txt']) fs.copyFileSync(path.join(root, f), path.join(stage, f))
fs.writeFileSync(path.join(stage, 'package.json'), JSON.stringify({
  name: 'ggnore-roller',
  productName: 'GGNORE Roller',
  version: pkg.version,
  description: pkg.description,
  main: 'desktop/main.cjs',
  desktopName: 'ggnore-roller.desktop',
  author: { name: 'PeerLoom LLC', email: 'support@peerloomllc.com' },
  homepage: 'https://github.com/peerloomllc/ggnore-roller',
  license: 'MIT'
}, null, 2))

const config = {
  appId: 'com.peerloom.ggnoreroller',
  productName: 'GGNORE Roller',
  copyright: 'Copyright 2026 PeerLoom LLC',
  electronVersion: electron,
  directories: { output: path.join(root, 'desktop/dist'), buildResources: path.join(root, 'desktop/build') },
  files: ['desktop/**', 'assets/table.html', 'package.json', 'LICENSE', 'NOTICE.md', 'THIRD-PARTY-NOTICES.txt'],
  icon: path.join(root, 'desktop/build/icon.png'),
  artifactName: 'GGNORE-Roller-${version}-${os}-${arch}.${ext}',
  toolsets: { appimage: '1.0.3' },
  linux: { category: 'Game', executableName: 'ggnore-roller', synopsis: 'Dice roller with gg no re voice lines', syncDesktopName: true },
  deb: { packageName: 'ggnore-roller' },
  nsis: { oneClick: false, allowToChangeInstallationDirectory: true, artifactName: 'GGNORE-Roller-Setup-${version}.${ext}' },
  mac: sign
    ? { category: 'public.app-category.games', hardenedRuntime: true, gatekeeperAssess: false, entitlements, entitlementsInherit: entitlements, notarize: true }
    : { category: 'public.app-category.games', identity: null }
}
fs.writeFileSync(path.join(stage, 'builder.json'), JSON.stringify(config, null, 2))

execFileSync(path.join(root, 'node_modules/.bin/electron-builder'),
  ['--projectDir', stage, '--config', 'builder.json', '--publish', 'never', ...flags],
  { cwd: stage, stdio: 'inherit' })
fs.rmSync(stage, { recursive: true, force: true })
for (const f of fs.readdirSync(path.join(root, 'desktop/dist'))) {
  if (/\.(AppImage|deb|exe|dmg|zip)$/.test(f)) console.log('built desktop/dist/' + f)
}
