// Build the dice table page into one self-contained file, used by both apps:
//   assets/table.html      opens in a browser or the desktop app
//   app/table-html.js      the same page as a string for the phone app's web view

import { build } from 'esbuild'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

// The voice clips in src/voices, as one module of base64 strings by clip id.
const voices = {
  name: 'voices-data',
  setup (b) {
    b.onResolve({ filter: /^voices-data$/ }, () => ({ path: 'voices-data', namespace: 'voices' }))
    b.onLoad({ filter: /.*/, namespace: 'voices' }, () => {
      const data = {}
      for (const f of readdirSync('src/voices').filter(f => f.endsWith('.mp3'))) {
        data[f.slice(0, -4)] = readFileSync('src/voices/' + f).toString('base64')
      }
      return { contents: 'export default ' + JSON.stringify(data), loader: 'js' }
    })
  }
}

const result = await build({
  entryPoints: ['src/table/main.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  legalComments: 'none',
  metafile: true,
  plugins: [voices],
  loader: { '.jpg': 'dataurl' },
  define: { __VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) }
})
// THIRD-PARTY-NOTICES.txt: the licence of every npm package bundled into the
// page, read from the build itself so it stays in step.
const packages = new Set()
for (const file of Object.keys(result.metafile.inputs)) {
  const m = file.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)
  if (m) packages.add(m[1])
}
let notices = 'GGNORE Roller includes the following third-party software.\n'
for (const name of [...packages].sort()) {
  const dir = 'node_modules/' + name
  const { version, license } = JSON.parse(readFileSync(dir + '/package.json', 'utf8'))
  const file = readdirSync(dir).find(f => /^licen[cs]e/i.test(f))
  notices += `\n${'='.repeat(72)}\n${name} ${version} (${license})\n${'='.repeat(72)}\n\n` + (file ? readFileSync(dir + '/' + file, 'utf8').trim() : license) + '\n'
}
writeFileSync('THIRD-PARTY-NOTICES.txt', notices)

const js = result.outputFiles[0].text.replace(/<\/script>/g, '<\\/script>')
const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<title>GGNORE Roller</title>
</head>
<body>
<script>${js}</script>
</body>
</html>
`
mkdirSync('assets', { recursive: true })
mkdirSync('app', { recursive: true })
writeFileSync('assets/table.html', html)
writeFileSync('app/table-html.js', '// Built by scripts/build-table.mjs. Do not edit.\nexport default ' + JSON.stringify(html) + '\n')
console.log('built assets/table.html (' + Math.round(html.length / 1024) + ' KB)')
