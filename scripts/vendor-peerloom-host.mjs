// Copy the update code of @peerloom/host into desktop/vendor/peerloom-host/,
// from the sibling checkout ../peerloom-host. It uses only Node built-ins.
// Committed, so the Mac build needs no sibling checkout. From PearNote.
//
// Usage: node scripts/vendor-peerloom-host.mjs

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const from = path.join(root, '..', 'peerloom-host')
const to = path.join(root, 'desktop', 'vendor', 'peerloom-host')

const commit = execFileSync('git', ['-C', from, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
fs.rmSync(to, { recursive: true, force: true })
fs.mkdirSync(to, { recursive: true })
for (const f of ['update-check.js', 'update-apply.js']) fs.copyFileSync(path.join(from, 'src', f), path.join(to, f))
fs.copyFileSync(path.join(from, 'LICENSE'), path.join(to, 'LICENSE'))
fs.writeFileSync(path.join(to, 'README.md'), 'Copied from peerloom-host (' + commit + ') by scripts/vendor-peerloom-host.mjs. Do not edit here.\n')
