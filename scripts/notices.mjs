// The licences of everything in the apps, for THIRD-PARTY-NOTICES.txt and
// About > Licenses. scripts/build-table.mjs makes the list at every build:
//   the npm packages in the dice table page and in the phone app's own code,
//   from what the bundlers really took in, and Expo's modules
//   the Android and iPhone libraries React Native and Expo name in their build
//   files, with the licences in scripts/licenses
// Anything without a known licence stops the build.
//
// Libraries that come along with those are only known to Gradle, so
// scripts/build-android-release.sh checks its list too:
//   ./gradlew :app:dependencies ... | node scripts/notices.mjs

import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const read = f => readFileSync(f, 'utf8')
const LIBRARIES = JSON.parse(read('scripts/licenses/libraries.json'))
const licence = name => read('scripts/licenses/' + name + '.txt').trim()

// The npm package folders these files are in.
function packagesOf (files) {
  const dirs = new Set()
  for (const f of files) {
    const m = f.match(/^\/?(.*node_modules\/(?:@[^/]+\/)?[^/]+)/)
    if (m) dirs.add(m[1])
  }
  return dirs
}

// The files Metro bundles into the phone app.
function phoneFiles () {
  const dir = mkdtempSync(path.join(tmpdir(), 'ggnore-notices-'))
  try {
    execFileSync('node_modules/.bin/expo', ['export:embed', '--platform', 'android', '--dev', 'false', '--entry-file', 'index.js', '--max-workers', '4',
      '--bundle-output', dir + '/app.js', '--sourcemap-output', dir + '/app.map', '--assets-dest', dir], { env: { ...process.env, NODE_ENV: 'production' }, stdio: ['ignore', 'ignore', 'inherit'] })
    const root = process.cwd()
    return JSON.parse(read(dir + '/app.map')).sources.map(f => f.startsWith(root) ? f.slice(root.length) : f)
  } finally { rmSync(dir, { recursive: true, force: true }) }
}

// Expo's native modules, also the ones no JavaScript uses. Ours is not third-party.
const expoModules = () => JSON.parse(execFileSync('node_modules/.bin/expo-modules-autolinking', ['resolve', '--platform', 'android', '--json'], { encoding: 'utf8' }))
  .modules.map(m => 'node_modules/' + m.packageName).filter(d => existsSync(d))

// Android libraries as group:name, and iPhone ones as pod:name.
function libraryNames (dirs) {
  const names = new Set()
  const versions = read('node_modules/react-native/gradle/libs.versions.toml').split('[libraries]')[1]
  for (const [, lib] of read('node_modules/react-native/ReactAndroid/build.gradle.kts').matchAll(/^\s*api\(libs\.([\w.]+)\)/gm)) {
    const line = versions.split('\n').find(l => l.split(/\s*=/)[0].replace(/-/g, '.') === lib)
    const m = line && (line.match(/module = "([^"]+)"/) || line.match(/group = "([^"]+)", name = "([^"]+)"/))
    if (!m) throw new Error('notices: React Native uses ' + lib + ', not found in its version list')
    names.add(m.slice(1).join(':'))
  }
  for (const dir of dirs) {
    if (!existsSync(dir + '/android/build.gradle')) continue
    for (const [, name] of read(dir + '/android/build.gradle').matchAll(/^\s*(?:api|implementation)[ (]+["']([\w.-]+:[\w.-]+)/gm)) names.add(name)
  }
  for (const [, pod] of read('node_modules/react-native/scripts/cocoapods/rndependencies.rb').matchAll(/s\.dependency "([\w-]+)"/g)) {
    if (pod !== 'ReactNativeDependencies') names.add('pod:' + pod) // all of the others in one
  }
  return names
}

function checkLibraries (names) {
  const unknown = [...names].filter(n => !LIBRARIES.some(l => l.match.some(m => n.startsWith(m))))
  if (unknown.length) throw new Error('notices: no licence known for ' + unknown.join(', ') + '. Add it to scripts/licenses/libraries.json')
}

// pageFiles: the files esbuild bundled into the page.
export function notices (pageFiles) {
  const dirs = new Set([...packagesOf(pageFiles), ...packagesOf(phoneFiles()), ...expoModules(), 'node_modules/electron'])
  checkLibraries(libraryNames(dirs))
  const byText = new Map() // the same words are printed once
  const add = (text, name) => byText.set(text, [...(byText.get(text) || []), name])
  for (const dir of [...dirs].sort()) {
    const { name, version, license } = JSON.parse(read(dir + '/package.json'))
    const file = readdirSync(dir).find(f => /^licen[cs]e/i.test(f))
    const text = file ? read(dir + '/' + file).trim()
      : /^(expo|@expo\/)/.test(name) ? licence('expo')
        : name.startsWith('@react-native/') ? licence('meta-mit') : null
    if (!text) throw new Error('notices: no licence file in ' + name)
    add(text, `${name} ${version} (${license})`)
  }
  for (const l of LIBRARIES) add(licence(l.text), `${l.name} (${l.license})`)
  return 'GGNORE Roller includes the third-party software below, in the phone apps, the computer apps or both.\n' +
    [...byText].map(([text, names]) => `\n=== ${[...new Set(names)].join(', ')}\n\n${text}\n`).join('')
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const names = new Set([...read(0).matchAll(/ ([\w.-]+:[\w.-]+):[\w.-]+/g)].map(m => m[1]).filter(n => !/^(expo\.modules\.|host\.exp\.)/.test(n)))
  if (!names.size) throw new Error('notices: no libraries in the list from Gradle')
  checkLibraries(names)
  console.log('licences known for all ' + names.size + ' Android libraries')
}
