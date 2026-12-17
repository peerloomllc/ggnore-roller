// Build the dice table page into one self-contained file, used by both apps:
//   assets/table.html      opens in a browser or the desktop app
//   app/table-html.js      the same page as a string for the phone app's web view

import { build } from 'esbuild'
import { mkdirSync, writeFileSync } from 'node:fs'

const result = await build({
  entryPoints: ['src/table/main.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  legalComments: 'none'
})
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
