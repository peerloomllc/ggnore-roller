// Google Play feature graphic (1024x500): the icon, name and one line on the
// app's dark green, beside the natural 20 from the Android store screenshots.
// Set in Raleway (installed as a system font; the icon uses it too). Renders
// an HTML page with headless Chrome. From PearNote's.
//
// Usage: node scripts/feature-graphic.mjs   (after scripts/android-screenshots.sh)
// Output: metadata/android/play-listing/feature-1024x500.png and icon-512.png

import { readFileSync, writeFileSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const b64 = (p) => readFileSync(join(root, p)).toString('base64')
const icon = b64('assets/icon.png')
const shot = b64('metadata/android/screenshots/Pixel_8a/scene-1.png')

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:1024px;height:500px;overflow:hidden;background:#10251a}
body{display:flex;align-items:center;justify-content:space-between;padding:0 70px 0 76px;box-sizing:border-box;font-family:'Raleway',sans-serif;color:#fff}
.brand{display:flex;align-items:center;gap:18px;margin-bottom:26px}
.brand img{width:80px;height:80px;border-radius:18px}
h1{font-weight:900;font-size:58px;line-height:1;margin:0}
.lead{font-weight:700;font-size:32px;line-height:1.25;margin:0 0 14px;max-width:480px}
.sub{font-size:21px;font-weight:500;color:#b9c8bd;margin:0;max-width:480px}
.sub b{color:#e0b84f;font-weight:700}
.phone{width:200px;height:444px;border-radius:26px;border:7px solid #000;overflow:hidden;background:#000;box-shadow:0 14px 34px rgba(0,0,0,.45)}
.phone img{width:100%;display:block}
</style></head><body>
<section>
  <div class="brand"><img src="data:image/png;base64,${icon}" alt=""><h1>GGNORE Roller</h1></div>
  <p class="lead">3D dice for tabletop RPGs, with the odds behind every roll</p>
  <p class="sub">Voice lines from the <b>gg no re</b> podcast. No account and no ads.</p>
</section>
<div class="phone"><img src="data:image/png;base64,${shot}" alt=""></div>
</body></html>`

const dir = mkdtempSync(join(tmpdir(), 'ggnore-feature-'))
const page = join(dir, 'feature.html')
writeFileSync(page, html)
const listing = join(root, 'metadata/android/play-listing')
mkdirSync(listing, { recursive: true })
const out = join(listing, 'feature-1024x500.png')
const chrome = ['google-chrome', 'chromium', 'chromium-browser'].find((c) => { try { execFileSync('which', [c], { stdio: 'ignore' }); return true } catch { return false } })
if (!chrome) throw new Error('needs google-chrome or chromium')
execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1024,500', '--screenshot=' + out, 'file://' + page], { stdio: 'ignore' })
rmSync(dir, { recursive: true, force: true })
// Play's 512x512 icon, square: Play rounds the corners itself.
execFileSync('magick', [join(root, 'assets/icon.png'), '-resize', '512x512', join(listing, 'icon-512.png')])
console.log('wrote ' + out + ' and icon-512.png')
