// The dice table page, shared by the phone and desktop apps.
//
// Tap a die in the tray to add it and roll, or type a roll like 2d6+3. Tap
// the table (or press space, or shake the phone) to roll everything again;
// tap one die to reroll just that die. Saved rolls and this session's
// history open from the buttons beside the roll box.
//
// The apps talk to the page through window.ggnore:
//   window.ggnore.roll()            the phone app calls this on a shake
//   window.ReactNativeWebView / window.ggnoreDesktop get
//   { type: 'rolling' } and { type: 'result', total, text, roll, crit }
//   (no total for symbol dice)

import { createTable } from './table.js'
import { showResults, clearEffects } from './effects.js'
import { rollFrom, addDie, addSymbolDie, isSymbols, diceFor, totalOf, notation } from './rolls.js'
import { SYMBOL_DICE, resultOf, symbolIcon, dieIcon, isGood } from './symbols.js'
import { openOdds } from './oddsPanel.js'
import { openPanel, closePanels as close } from './panels.js'
import { ask } from './ask.js'
import { SKINS, TABLES, skinById, tableById } from './looks.js'
import { createKnob } from './knob.js'
import { startUpdateBar } from './updateBar.js'
import { watchEpisodes } from './episodes.js'
import { showIntro, introDone } from './intro.js'
import { startNotes } from './notes.js'
import { hit, unlock, setSound, soundsPlayed } from './sounds.js'
import { speak, setVoices, setLaughing, lineInfo } from './voices.js'
import art from '../voices/show.jpg'
import licenses from 'notices-data'
import { settleMoments, startMoments } from './moments.js'
import { odds } from '../odds/index.js'

const TRAY = [4, 6, 8, 10, 12, 20, 100]
// Line icons, drawn in the button's text colour.
const svg = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`
const ICON = {
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  odds: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  saved: svg('<path d="M6 3h12v18l-6-4-6 4z"/>'),
  history: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  go: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  clear: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  symbols: svg('<path d="M12 2l8.7 5v10L12 22l-8.7-5V7z"/><path d="M12 7.5l1.4 3 3.3.3-2.5 2.2.8 3.2-3-1.7-3 1.7.8-3.2-2.5-2.2 3.3-.3z"/>')
}
const SAVED_KEY = 'ggnore.saved'
const STYLE_KEY = 'ggnore.style'
const TRAY_KEY = 'ggnore.tray'
const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : ''

document.head.insertAdjacentHTML('beforeend', `<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: #10251a; font-family: system-ui, sans-serif;
    -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
  #table { position: fixed; inset: 0; width: 100%; height: 100%; display: block; touch-action: manipulation; }
  #top { position: fixed; top: 0; left: 0; right: 0; padding: calc(env(safe-area-inset-top) + 10px) 64px 14px;
    color: #fff; text-align: center; background: linear-gradient(rgba(6,12,9,.78) 55%, rgba(6,12,9,0)); pointer-events: none; }
  #again { position: absolute; inset: 0 64px; width: auto; height: auto; padding: 0; background: none; pointer-events: auto; }
  #roll { font-size: 15px; opacity: .8; min-height: 19px; }
  #total { font-size: 60px; font-weight: 900; line-height: 1.05; min-height: 63px; text-shadow: 0 2px 8px #000; }
  #total.nat20 { color: #ffd54f; }
  #total.nat1 { color: #ff6e6e; }
  #total.symbols { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0 20px; font-size: 40px; }
  #total.symbols.four { gap: 0 12px; font-size: 27px; }
  #total.symbols span { display: flex; align-items: center; gap: .15em; color: #ff9d8f; }
  #total.symbols span.good { color: #ffe08a; }
  #total.symbols svg { width: .95em; height: .95em; filter: drop-shadow(0 2px 4px #000); }
  #text { font-size: 17px; font-weight: 600; min-height: 22px; text-shadow: 0 1px 3px #000; }
  #hint { font-size: 14px; opacity: .7; margin-top: 2px; }
  #hint.error { color: #ff8a80; opacity: 1; }
  #open-style { position: fixed; top: calc(env(safe-area-inset-top) + 10px); left: 12px; z-index: 1; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
  .chips button { padding: 0 14px 0 8px; display: flex; align-items: center; gap: 8px; background: rgba(255,255,255,.08); }
  .chips button.on { background: rgba(224,184,79,.16); box-shadow: 0 0 0 2px #e0b84f inset; }
  .chips i { width: 26px; height: 26px; border-radius: 8px; display: inline-block; border: 1px solid rgba(255,255,255,.3); }
  .sheet h3 { margin: 0 0 8px; font-size: 14px; opacity: .8; font-weight: 600; }
  .sec { border-top: 1px solid rgba(255,255,255,.1); }
  .sec > button { width: 100%; min-height: 52px; display: flex; align-items: center; gap: 10px; padding: 0 4px; background: none; border-radius: 0; font-size: 16px; }
  .sec > button b { font-weight: 600; }
  .sec > button span { margin-left: auto; opacity: .65; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sec > button::after { content: ''; flex: none; width: 8px; height: 8px; border: solid currentColor; border-width: 0 2px 2px 0; transform: rotate(45deg); margin: -4px 6px 0 4px; opacity: .7; transition: transform .25s ease; }
  .sec.open > button::after { transform: rotate(225deg); margin-top: 4px; }
  .sec > div { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .28s ease; }
  .sec.open > div { grid-template-rows: 1fr; }
  .sec > div > div { overflow: hidden; visibility: hidden; transition: visibility .28s; }
  .sec.open > div > div { visibility: visible; }
  .sec > div > div > :first-child { margin-top: 4px; }
  .switch { width: 100%; display: flex; align-items: center; justify-content: space-between; background: none; padding: 0 4px; font-size: 15px; }
  #style-shake, #style-episodes, #style-updates { min-height: 52px; border-top: 1px solid rgba(255,255,255,.1); border-radius: 0; font-size: 16px; }
  .switch i { position: relative; width: 46px; height: 28px; border-radius: 14px; background: rgba(255,255,255,.18); transition: background .2s; flex: none; }
  .switch i::after { content: ''; position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%; background: #f4f1e6; transition: transform .2s; }
  .switch[aria-checked=true] i { background: #c9a227; }
  .switch[aria-checked=true] i::after { transform: translateX(18px); }
  @media (prefers-reduced-motion: reduce) { .sec > div, .sec > div > div, .sec > button::after, .switch i, .switch i::after { transition: none; } }
  #said { position: fixed; left: 50%; bottom: calc(var(--kb, 0px) + var(--above, 150px)); transform: translate(-50%, 12px); max-width: min(92vw, 460px); display: flex; gap: 10px; align-items: center; padding: 8px 14px 8px 8px; border-radius: 14px; background: rgba(8, 20, 13, .88); color: #f4f1e6; text-decoration: none; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .25s, transform .25s, visibility .25s; z-index: 2; }
  #said.show { opacity: 1; visibility: visible; transform: translate(-50%, 0); pointer-events: auto; }
  body:has(#update:not([hidden])) { --above: 235px; }
  #episode { position: fixed; left: 12px; right: 12px; bottom: calc(var(--kb, 0px) + env(safe-area-inset-bottom) + var(--above, 150px) - 24px); max-width: 420px; margin: 0 auto; box-sizing: border-box; padding: 14px; border-radius: 18px; background: rgba(8, 20, 13, .92); color: #f4f1e6; text-align: center; }
  #episode img { width: 44px; height: 44px; border-radius: 9px; }
  #episode b { display: block; font-size: 16px; margin-top: 4px; }
  #episode span { display: block; font-size: 14px; opacity: .8; }
  #episode .pair { margin: 12px 0 0; }
  #episode .pair button { background: rgba(255,255,255,.1); }
  /* Keep the caption above the card. */
  body:has(#episode:not([hidden])) #said { bottom: calc(var(--kb, 0px) + var(--above, 150px) + 190px); }
  /* Settings: keep the caption off the FUN knob. */
  body:has(#style.open) #said { bottom: auto; top: calc(env(safe-area-inset-top) + 10px); }
  #said img { width: 40px; height: 40px; border-radius: 8px; flex: none; }
  #said b { display: block; font-size: 16px; }
  #said span { display: block; font-size: 12px; opacity: .75; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sec > button.go::after { transform: rotate(-45deg); margin-top: 0; }
  #about { max-height: 92%; }
  #about .list { text-align: center; }
  #about .head { margin: 2px 0 14px; }
  #about .head img { width: 96px; height: 96px; border-radius: 20px; }
  #about .name { font: 900 22px system-ui, sans-serif; margin-top: 8px; }
  #about .name i { font-style: normal; color: #1fb31f; }
  #about .ver { font-size: 13px; opacity: .6; }
  #about h3 { margin: 4px 0 8px; font-size: 12px; letter-spacing: 1px; text-transform: uppercase; opacity: .6; text-align: left; }
  #about p { margin: 0 0 12px; font-size: 14px; line-height: 1.45; opacity: .85; text-align: left; }
  #about .ver button { height: auto; padding: 8px 4px; background: none; color: #e0b84f; font: inherit; }
  #notes h3 { margin: 12px 0 6px; font-size: 14px; color: #e0b84f; opacity: 1; text-align: center; }
  #notes h4 { margin: 16px 0 0; font-size: 17px; text-align: center; }
  #notes ul { margin: 0; padding-left: 20px; font-size: 14px; line-height: 1.45; }
  #notes li { margin-bottom: 8px; color: rgba(255,255,255,.8); }
  #notes li b { color: #fff; }
  #notes .ok { flex: none; margin-top: 12px; background: #e0b84f; color: #1b1405; }
  /* the 90px keep it below the round buttons at the top */
  #notes, #licenses { max-height: min(85%, calc(100% - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 90px)); }
  #licenses .list { font-size: 12px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; color: rgba(255,255,255,.8); }
  .pair { display: flex; gap: 10px; margin-bottom: 16px; }
  .pair > * { flex: 1 1 0; min-width: 0; padding: 0 10px; }
  a.btn { height: 44px; border-radius: 22px; display: grid; place-items: center; background: rgba(255,255,255,.1); color: #fff; font: 600 14px system-ui, sans-serif; text-decoration: none; }
  a.btn:active { background: rgba(255,255,255,.2); }
  a.btn.gold { background: #e0b84f; color: #1b1405; }
  @media (prefers-reduced-motion: reduce) { #said { transition: none; } }
  #open-odds { position: fixed; top: calc(env(safe-area-inset-top) + 10px); right: 12px; z-index: 1; }
  #bottom { position: fixed; left: 0; right: 0; bottom: var(--kb, 0px); background: rgba(10,16,13,.78);
    -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); border-radius: 18px 18px 0 0;
    padding: 10px 10px calc(env(safe-area-inset-bottom) + 8px); }
  .row { display: flex; gap: 8px; align-items: center; }
  .row + .row { margin-top: 6px; }
  button { border: 0; border-radius: 22px; height: 44px; background: rgba(255,255,255,.1); color: #fff; font: 600 14px system-ui, sans-serif; }
  button:active { background: rgba(255,255,255,.2); }
  button.icon { width: 44px; padding: 0; display: grid; place-items: center; flex: none; }
  #open-style, #open-odds { background: rgba(10,16,13,.6); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
  #tray { gap: 2px; }
  #tray button { flex: 1 1 0; min-width: 0; padding: 0; background: none; color: rgba(255,255,255,.88); font-size: 15px; border-radius: 12px; }
  #tray button:active { background: rgba(255,255,255,.14); }
  #tray button.die { display: grid; place-items: center; }
  #switch[aria-pressed=true] { color: #e0b84f; }
  #tray button.clear { display: grid; place-items: center; color: #ff2b2b; }
  .sheet button.x { background: none; color: #ff2b2b; }
  .sheet button.del { background: rgba(255,110,110,.16); color: #ff9a8a; }
  .sheet button[type=submit] { background: #e0b84f; color: #1b1405; }
  .field { flex: 1; min-width: 0; position: relative; }
  #type { width: 100%; height: 44px; box-sizing: border-box; border: 0; border-radius: 22px; padding: 0 52px 0 16px;
    font: 16px system-ui, sans-serif; background: rgba(255,255,255,.1); color: #fff; -webkit-user-select: text; user-select: text; }
  #type::placeholder { color: rgba(255,255,255,.5); }
  .field .go { position: absolute; top: 4px; right: 4px; width: 36px; height: 36px; background: #e0b84f; color: #1b1405; }
  .field .go:active { background: #f0cc6a; }
  .row button.wide { padding: 0 14px; }
  .sheet { position: fixed; left: 0; right: 0; bottom: var(--kb, 0px); max-height: 70%; display: none; flex-direction: column;
    background: #121a15; color: #fff; border-radius: 18px 18px 0 0; box-shadow: 0 -6px 24px rgba(0,0,0,.5);
    padding: 14px 14px calc(env(safe-area-inset-bottom) + 14px); }
  .sheet.open { display: flex; }
  .sheet:focus { outline: none; }
  .sheet h2 { margin: 0 0 10px; font-size: 18px; display: flex; align-items: center; justify-content: space-between; }
  .sheet .list { overflow-y: auto; }
  .item { display: flex; align-items: center; gap: 10px; padding: 10px 4px; border-bottom: 1px solid rgba(255,255,255,.1); }
  .item > button:first-child { flex: 1; min-width: 0; height: auto; display: flex; align-items: center; gap: 10px; padding: 0; border-radius: 0; background: none; font: inherit; text-align: left; }
  .item .what { flex: 1; min-width: 0; }
  .item .name { font-weight: 700; }
  .item .sub { font-size: 13px; opacity: .75; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .item .sum { font-size: 22px; font-weight: 800; min-width: 44px; text-align: right; }
  .sheet input { flex: 1; min-width: 0; height: 40px; box-sizing: border-box; border: 0; border-radius: 20px; padding: 0 14px;
    font: 16px system-ui, sans-serif; background: rgba(255,255,255,.1); color: #fff; -webkit-user-select: text; user-select: text; }
  .sheet input::placeholder { color: rgba(255,255,255,.5); }
  .dial { padding: 8px 4px 14px; text-align: center; font: 600 15px system-ui, sans-serif; }
  .dial small { display: block; font-size: 13px; font-weight: 400; opacity: .75; }
  .dial .ends { display: flex; justify-content: space-between; width: 230px; margin: -20px auto 4px; font-size: 13px; opacity: .7; }
  #voices-level { font-size: 17px; color: #e0b84f; }
  .empty { opacity: .7; padding: 12px 4px; }
  #update { text-align: center; color: #fff; }
  #update p { margin: 2px 0 8px; font-size: 14px; font-weight: 600; }
  #update .pair { max-width: 420px; margin: 0 auto 10px; }
  #update button { background: #e0b84f; color: #1b1405; }
</style>`)

document.body.innerHTML = `
  <canvas id="table"></canvas>
  <div id="top"><div id="roll"></div><div role="status"><div id="total"></div><div id="text"></div></div><div id="hint"></div><button id="again" type="button" aria-label="Roll again" hidden></button></div>
  <button id="open-style" class="icon" type="button" aria-label="Settings">${ICON.settings}</button>
  <a id="said" target="_blank" rel="noopener"><img alt=""><div><b></b><span></span></div></a>
  <button id="open-odds" class="icon" type="button" aria-label="Odds">${ICON.odds}</button>
  <div id="bottom">
    <div id="update" hidden></div>
    <form class="row" id="typed">
      <button class="icon" type="button" id="switch" aria-label="Symbol dice">${ICON.symbols}</button>
      <div class="field"><input id="type" placeholder="Roll: 2d6+3" aria-label="Type a roll" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><button class="icon go" type="submit" aria-label="Roll">${ICON.go}</button></div>
      <button class="icon" type="button" id="open-saved" aria-label="Saved rolls">${ICON.saved}</button>
      <button class="icon" type="button" id="open-history" aria-label="History">${ICON.history}</button>
    </form>
    <div class="row" id="tray"></div>
  </div>
  <div id="episode" role="status" hidden><img alt="gg no re"><b>New episode</b><span></span>
    <div class="pair"><button type="button">Not now</button><a class="btn gold" target="_blank" rel="noopener">Listen</a></div></div>
  <div class="sheet" id="saved" role="dialog" aria-label="Saved rolls" tabindex="-1">
    <h2>Saved rolls <button class="icon x" type="button" aria-label="Close" data-close>${ICON.clear}</button></h2>
    <form class="row" id="save-form">
      <input id="save-name" placeholder="Name, like Longsword" autocomplete="off">
      <input id="save-roll" placeholder="Roll, like d20+5" autocomplete="off" autocapitalize="off" spellcheck="false">
      <button class="wide" type="submit">Save</button>
    </form>
    <div class="list" id="saved-list"></div>
  </div>
  <div class="sheet" id="style" role="dialog" aria-label="Settings" tabindex="-1">
    <h2>Settings <button class="icon x" type="button" aria-label="Close" data-close>${ICON.clear}</button></h2>
    <div class="list">
      <div class="sec" id="sec-dice"><button type="button" aria-expanded="false" aria-controls="body-dice"><b>Dice</b><span id="sum-dice"></span></button>
        <div id="body-dice"><div><div class="chips" id="style-dice"></div></div></div></div>
      <div class="sec" id="sec-table"><button type="button" aria-expanded="false" aria-controls="body-table"><b>Table</b><span id="sum-table"></span></button>
        <div id="body-table"><div><div class="chips" id="style-table"></div></div></div></div>
      <div class="sec" id="sec-sound"><button type="button" aria-expanded="false" aria-controls="body-sound"><b>Sound</b><span id="sum-sound"></span></button>
        <div id="body-sound"><div>
          <button type="button" class="switch" role="switch" id="style-sound">Dice sounds<i></i></button>
          <div class="dial">Chattiness<small>How often a voice line plays</small><div class="knob" id="style-voices" role="slider" tabindex="0" aria-label="Chattiness, how often a voice line plays" aria-valuemin="0" aria-valuemax="11"></div><div class="ends"><span>Sparse</span><span>Nonstop</span></div><b id="voices-level"></b></div>
        </div></div></div>
      <button type="button" class="switch" role="switch" id="style-shake">Shake to roll<i></i></button>
      <button type="button" class="switch" role="switch" id="style-episodes">New episode alerts<i></i></button>
      <button type="button" class="switch" role="switch" id="style-updates">Check for updates<i></i></button>
      <div class="sec"><button type="button" class="go" id="open-about"><b>About</b><span>gg no re and this app</span></button></div>
    </div>
  </div>
  <div class="sheet" id="about" role="dialog" aria-label="About" tabindex="-1">
    <h2>About <button class="icon x" type="button" aria-label="Close" data-close>${ICON.clear}</button></h2>
    <div class="list">
      <div class="head"><img id="show-art" alt="gg no re"><div class="name"><i>gg</i>no<i>re</i> Roller</div><div class="ver">Version ${VERSION} · <button type="button" id="open-notes">What’s new</button></div></div>
      <h3>The show</h3>
      <p>gg no re is an RPG podcast that plays and reviews tabletop RPGs authentically. Every voiceline in this app is from the show. Tap a line when it plays to hear the episode it's from.</p>
      <div class="pair"><a class="btn" href="https://ggnorecast.com" target="_blank" rel="noopener">Listen</a><a class="btn" href="https://ggnorecast.com/contact/" target="_blank" rel="noopener">Contact the show</a></div>
      <div id="support">
        <h3>Support the show</h3>
        <p>They do it because they like to, not because they need to. If you want to chip in, do it because you want to.</p>
        <div class="pair"><a class="btn gold" href="https://ggnorecast.com/support/" target="_blank" rel="noopener">Donate with PayPal or Venmo</a></div>
      </div>
      <h3>The app</h3>
      <div class="pair"><button type="button" id="replay-intro">Replay the intro</button><a class="btn" href="https://peerloomllc.com" target="_blank" rel="noopener">Made by PeerLoom</a></div>
      <div class="pair"><button type="button" id="open-licenses">Licenses</button></div>
    </div>
  </div>
  <div class="sheet" id="notes" role="dialog" aria-label="What’s new" tabindex="-1">
    <h2>What’s new <button class="icon x" type="button" aria-label="Close" data-close>${ICON.clear}</button></h2>
    <div class="list"></div>
    <button type="button" class="ok" data-close>OK</button>
  </div>
  <div class="sheet" id="licenses" role="dialog" aria-label="Licenses" tabindex="-1">
    <h2>Licenses <button class="icon x" type="button" aria-label="Close" data-close>${ICON.clear}</button></h2>
    <div class="list"></div>
  </div>
  <div class="sheet" id="history" role="dialog" aria-label="This session" tabindex="-1">
    <h2>This session <button class="icon x" type="button" aria-label="Close" data-close>${ICON.clear}</button></h2>
    <div class="list" id="history-list"></div>
  </div>`

const $ = id => document.getElementById(id)
let terms = []
let history = []
// Screenshot mode (see scene() below): on, and what to do once the dice stop.
let staged = false
let staging = null
// What the voice lines need to know about recent rolls.
const said = { first: true, rerolling: false, lastCrit: null, lastTotal: null, times: [], line: null }
const talk = (moments, opts) => {
  if (staged) return null // screenshot mode shows only its own captions
  const id = speak(moments, opts)
  if (id) caption(lineInfo(id))
  return id
}

// While a line plays: the show art, the words and the episode, tap to open it.
let captionTimer = 0
function caption ({ text, title, url }) {
  said.line = text
  const c = $('said')
  c.href = url
  c.querySelector('b').textContent = text.startsWith('(') ? text : '\u201c' + text + '\u201d'
  c.querySelector('span').textContent = 'gg no re \u00b7 ' + title
  c.classList.add('show')
  clearTimeout(captionTimer)
  if (!staged) captionTimer = setTimeout(() => c.classList.remove('show'), 4000)
}

const table = createTable($('table'), {
  insets: () => ({ top: $('top').offsetHeight, bottom: $('bottom').offsetHeight }),
  onHit: (speed, withDie) => hit(speed, withDie, tableById(style.table).sound),
  onRollStart: () => {
    $('total').textContent = ''
    $('total').className = ''
    $('text').textContent = ''
    clearEffects()
    send({ type: 'rolling' })
    const now = performance.now()
    said.times = said.times.filter(t => now - t < 5000).concat(now)
    if (said.times.length >= 3) { said.times = []; talk(['hurry']) } else if (said.rerolling) talk(['reroll'])
    else {
      const dice = diceFor(terms)
      talk(startMoments({
        first: said.first,
        dice: dice.length,
        hasD20: terms.some(t => t.sides === 20),
        keepsSome: terms.some(t => t.sides === 20 && t.keep < t.count)
      }))
    }
    said.first = false
    said.rerolling = false
  },
  onSettle: (dice) => {
    $('again').hidden = false
    if (isSymbols(terms)) return settleSymbols(dice)
    const r = totalOf(terms, dice.map(d => d.value))
    const roll = notation(terms)
    $('roll').textContent = roll
    $('total').textContent = r.total
    $('total').className = r.crit || ''
    $('text').textContent = diceFor(terms).length > 1 || terms.length > 1 ? r.text : ''
    hint(history.length || staged ? '' : 'Tap the table to roll again, or one die to reroll it')
    showResults(dice, r.crit)
    history.unshift({ roll, total: r.total, text: r.text })
    history = history.slice(0, 100)
    send({ type: 'result', total: r.total, text: r.text, roll, crit: r.crit })
    let range = { min: r.total, max: r.total }
    try { range = odds(roll) } catch {}
    talk(settleMoments({
      crit: r.crit,
      lastCrit: said.lastCrit,
      total: r.total,
      lastTotal: said.lastTotal,
      min: range.min,
      max: range.max,
      dice: diceFor(terms).length,
      hasD20: terms.some(t => t.sides === 20)
    }), { interrupt: !!r.crit })
    said.lastCrit = r.crit
    said.lastTotal = r.total
    if (staging) { const then = staging; staging = null; then() }
  }
})

// Symbol dice show what is left after cancelling, not a total.
function settleSymbols (dice) {
  const r = resultOf(dice.map(d => d.label))
  const roll = notation(terms)
  $('roll').textContent = roll
  $('total').className = 'symbols' + (r.left.length > 3 ? ' four' : '')
  $('total').innerHTML = r.left.map(([s, many]) => `<span aria-hidden="true" class="${isGood(s) ? 'good' : ''}">${many}${symbolIcon(s)}</span>`).join('')
  $('text').textContent = r.text
  hint(history.length ? '' : 'Tap the table to roll again, or one die to reroll it')
  showResults(dice, r.crit)
  history.unshift({ roll, total: '', text: r.text })
  history = history.slice(0, 100)
  send({ type: 'result', text: r.text, roll, crit: r.crit })
  // The lines for a natural 20 fit GG; some for a natural 1 say "one".
  talk(r.crit ? [r.crit === 'gg' ? 'nat20' : 'nore', 'any'] : ['any'], { interrupt: !!r.crit })
  said.lastCrit = said.lastTotal = null
}

// Put a roll on the table and throw it.
function start (next) {
  terms = next
  if (terms.length) showTray(isSymbols(terms))
  table.setDice(diceFor(terms).map(d => d.kind))
  $('roll').textContent = notation(terms)
  if (terms.length && diceFor(terms).length) table.roll()
}

function hint (text, error) {
  $('hint').textContent = text
  $('hint').className = error ? 'error' : ''
}

function trayButton (name, add) {
  const b = document.createElement('button')
  b.setAttribute('aria-label', 'Add a ' + name)
  b.onclick = () => {
    const next = add()
    if (next === terms) return hint('Up to 20 dice fit on the table', true)
    start(next)
  }
  return b
}
const numberTray = TRAY.map(sides => {
  const name = sides === 100 ? 'd%' : 'd' + sides
  const b = trayButton(name, () => addDie(terms, sides))
  b.textContent = name
  return b
})
const symbolTray = Object.keys(SYMBOL_DICE).map(kind => {
  const b = trayButton(kind + ' die', () => addSymbolDie(terms, kind))
  b.className = 'die'
  b.innerHTML = dieIcon(kind)
  return b
})
const clear = document.createElement('button')
clear.className = 'clear'
clear.innerHTML = ICON.clear
clear.setAttribute('aria-label', 'Clear the table')
clear.onclick = () => {
  if (terms.length) talk(['clear'])
  $('again').hidden = true
  start([])
  clearEffects()
  $('roll').textContent = ''
  $('total').textContent = ''
  $('text').textContent = ''
  hint('')
}

// The tray holds numbered dice or symbol dice; the button beside the roll box
// switches, and so does a typed or saved roll of the other sort.
function showTray (symbols) {
  $('tray').replaceChildren(...(symbols ? symbolTray : numberTray), clear)
  $('switch').setAttribute('aria-pressed', symbols)
  $('type').placeholder = symbols ? '2 green, 1 red' : 'Roll: 2d6+3'
  if (!staged) try { localStorage.setItem(TRAY_KEY, symbols ? 'symbols' : 'numbers') } catch {}
}
$('switch').onclick = () => showTray($('switch').getAttribute('aria-pressed') !== 'true')
let lastTray = null
try { lastTray = localStorage.getItem(TRAY_KEY) } catch {}
showTray(lastTray === 'symbols')

$('typed').onsubmit = (e) => {
  e.preventDefault()
  const text = $('type').value.trim()
  if (!text) return
  try {
    start(rollFrom(text))
    $('type').blur()
  } catch (err) {
    hint(err.message, true)
  }
}

// Saved rolls stay on this device.
function loadSaved () {
  if (staged) return CANNED_SAVED
  try { return JSON.parse(localStorage.getItem(SAVED_KEY)) || [] } catch { return [] }
}
function storeSaved (list) {
  if (staged) return
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(list)) } catch {}
}

function showSaved () {
  const list = loadSaved()
  const box = $('saved-list')
  box.replaceChildren()
  if (!list.length) box.innerHTML = '<div class="empty">Nothing saved yet. Give a roll a name above.</div>'
  list.forEach((s, i) => {
    const row = item(s.name, s.roll, '', () => { close(); tryRoll(s.roll) })
    const del = document.createElement('button')
    del.className = 'del wide'
    del.textContent = 'Delete'
    del.setAttribute('aria-label', 'Delete ' + s.name)
    del.onclick = () => ask('Delete \u201c' + s.name + '\u201d?', 'Delete', () => {
      const next = loadSaved()
      next.splice(i, 1)
      storeSaved(next)
      showSaved()
      $('saved').focus({ preventScroll: true }) // its Delete button is gone
    })
    row.appendChild(del)
    box.appendChild(row)
  })
}

$('save-form').onsubmit = (e) => {
  e.preventDefault()
  const roll = $('save-roll').value.trim()
  try { rollFrom(roll) } catch (err) { return ask(err.message) }
  const name = $('save-name').value.trim() || roll
  storeSaved(loadSaved().concat({ name, roll }))
  talk(['save'])
  $('save-name').value = ''
  $('save-roll').value = ''
  showSaved()
}

function showHistory () {
  const box = $('history-list')
  box.replaceChildren()
  if (!history.length) box.innerHTML = '<div class="empty">No rolls yet.</div>'
  for (const h of history) box.appendChild(item(h.roll, h.text, h.total, () => { close(); tryRoll(h.roll) }))
}

function item (name, sub, sum, onTap) {
  const row = document.createElement('div')
  row.className = 'item'
  row.innerHTML = '<button type="button"><div class="what"><div class="name"></div><div class="sub"></div></div><div class="sum"></div></button>'
  row.querySelector('.name').textContent = name
  row.querySelector('.sub').textContent = sub
  row.querySelector('.sum').textContent = sum
  row.querySelector('button').onclick = onTap
  return row
}

function tryRoll (text) {
  try { start(rollFrom(text)) } catch (err) { hint(err.message, true) }
}

function open (id) {
  if (id === 'saved') {
    $('save-roll').value = terms.length ? notation(terms) : ''
    showSaved()
  } else if (id === 'history') {
    showHistory()
  }
  openPanel($(id))
}
$('open-saved').onclick = () => open('saved')
$('open-history').onclick = () => open('history')
$('said').querySelector('img').src = art
$('show-art').src = art
// Every button, switch and link gives a light tap on the phone.
document.addEventListener('click', e => {
  if (e.target.closest('button, a')) send({ type: 'tap' })
}, true)

// Links open outside the app: the phone app opens them itself.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="https://"]')
  if (!a || !window.ReactNativeWebView) return
  e.preventDefault()
  send({ type: 'open', url: a.href })
})

// Dice skin, table, dice sounds, voice lines, shake to roll, episode alerts and
// update checks, kept on this device.
let style = { dice: 'bone', table: 'pine', sound: true, voices: 5, shake: true, episodes: true, updates: true }
try { style = { ...style, ...JSON.parse(localStorage.getItem(STYLE_KEY)) } } catch {}
if (typeof style.voices === 'boolean') style.voices = style.voices ? 5 : 0 // it was an on/off switch at first

// What the knob says at each level. Words, as 0 to 11 reads like a volume.
const HOW_OFTEN = ['Never', 'Hardly ever', 'Rarely', 'Now and then', 'Sometimes', 'Regularly', 'Often', 'Very often', 'A lot', 'A whole lot', 'Nearly nonstop', 'They won\u2019t shut up']
const setKnob = createKnob($('style-voices'), level => { style.voices = level; applyStyle(); send({ type: 'knob', level }) }, setLaughing)

function applyStyle () {
  table.setStyle(style)
  setSound(style.sound)
  setVoices(style.voices)
  if (!staged) try { localStorage.setItem(STYLE_KEY, JSON.stringify(style)) } catch {}
  for (const b of document.querySelectorAll('#style-dice button')) b.classList.toggle('on', b.dataset.id === style.dice)
  for (const b of document.querySelectorAll('#style-table button')) b.classList.toggle('on', b.dataset.id === style.table)
  $('style-sound').setAttribute('aria-checked', style.sound)
  $('style-shake').setAttribute('aria-checked', style.shake)
  send({ type: 'shake', on: style.shake }) // the phone app reads the sensor
  $('style-episodes').setAttribute('aria-checked', style.episodes)
  $('style-updates').setAttribute('aria-checked', style.updates)
  if (window.ggnoreUpdates) window.ggnoreUpdates.setOn(style.updates)
  setKnob(style.voices)
  $('voices-level').textContent = HOW_OFTEN[style.voices]
  $('style-voices').setAttribute('aria-valuetext', HOW_OFTEN[style.voices])
  $('sum-dice').textContent = skinById(style.dice).name
  $('sum-table').textContent = tableById(style.table).name
  $('sum-sound').textContent = style.sound && style.voices ? 'Dice and voices' : style.sound ? 'Dice only' : style.voices ? 'Voices only' : 'Off'
}

// Settings sections fold open one at a time.
for (const sec of document.querySelectorAll('.sec')) {
  const head = sec.querySelector('button')
  head.onclick = () => {
    const opening = !sec.classList.contains('open')
    for (const other of document.querySelectorAll('.sec')) {
      other.classList.remove('open')
      other.querySelector('button').setAttribute('aria-expanded', 'false')
    }
    sec.classList.toggle('open', opening)
    head.setAttribute('aria-expanded', String(opening))
  }
}

function chip (box, id, name, swatch, onPick) {
  const b = document.createElement('button')
  b.type = 'button'
  b.dataset.id = id
  b.innerHTML = '<i></i><span></span>'
  b.querySelector('i').style.background = swatch
  b.querySelector('span').textContent = name
  b.onclick = onPick
  $(box).appendChild(b)
}
for (const k of SKINS) {
  const swatch = k.colors.length > 1 ? 'linear-gradient(135deg,' + k.colors.slice(0, 4).join(',') + ')' : k.colors[0]
  chip('style-dice', k.id, k.name, swatch, () => { style.dice = k.id; applyStyle() })
}
for (const t of TABLES) {
  let url = t.image
  if (!url) {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 64
    t.paint(cv.getContext('2d'), 64)
    url = cv.toDataURL()
  }
  chip('style-table', t.id, t.name, 'url(' + url + ') center/cover', () => { style.table = t.id; applyStyle() })
}
$('style-sound').onclick = () => { style.sound = !style.sound; applyStyle() }
$('style-shake').onclick = () => { style.shake = !style.shake; applyStyle() }
if (!window.ReactNativeWebView) $('style-shake').style.display = 'none' // phones only
$('style-episodes').onclick = () => { style.episodes = !style.episodes; applyStyle(); checkEpisodes() }
$('style-updates').onclick = () => { style.updates = !style.updates; applyStyle() }
if (!window.ggnoreUpdates) $('style-updates').style.display = 'none' // desktop only
applyStyle()

// A new episode of the show: a card over the table and a voice line. Waits for
// the intro to close.
const card = $('episode')
card.querySelector('img').src = art
card.querySelector('button').onclick = card.querySelector('a').onclick = () => { card.hidden = true }
async function tellEpisode ({ title, url }) {
  while (document.getElementById('intro') || $('notes').classList.contains('open')) await new Promise(resolve => setTimeout(resolve, 500))
  card.querySelector('span').textContent = title
  card.querySelector('a').href = url
  card.hidden = false
  // iPhone plays no sound before the first tap, so the line waits for one.
  const say = () => {
    const id = speak(['episode'])
    if (id) said.line = lineInfo(id).text
    return id
  }
  unlock()
  setTimeout(() => {
    if (!say()) window.addEventListener('click', () => setTimeout(say, 100), { once: true })
  }, 300)
}
const checkEpisodes = watchEpisodes(() => style.episodes && !staged, tellEpisode)

$('open-style').onclick = () => { open('style'); talk(['shop']) }
$('open-odds').onclick = () => openOdds(terms.length ? notation(terms) : $('type').value.trim() || ($('switch').getAttribute('aria-pressed') === 'true' ? '2 green, 1 purple' : 'd20'))
for (const b of document.querySelectorAll('[data-close]')) b.onclick = close

function roll () {
  if (document.getElementById('intro')) return // space or a shake behind the intro
  if (table.count && !table.rolling) table.roll()
}

$('table').addEventListener('click', (e) => {
  if (!table.count || table.rolling) return
  close()
  const i = table.pick(e.clientX, e.clientY)
  if (i >= 0) { said.rerolling = true; table.rollOne(i) }
  else table.roll()
})
// For screen readers, which cannot use the table: an unseen button over the result.
$('again').onclick = () => { if (table.count && !table.rolling) { close(); table.roll() } }
// Sound may only start after a tap or a key press (iOS counts the end of a
// touch or a click, not the start).
window.addEventListener('pointerdown', unlock)
window.addEventListener('touchend', unlock)
window.addEventListener('click', unlock, true)
window.addEventListener('keydown', unlock)
// Enter and space press the button reached with Tab, and otherwise roll: a
// button that was clicked keeps the focus, but space after it still rolls.
let tabbed = false
window.addEventListener('pointerdown', () => { tabbed = false })
window.addEventListener('keydown', e => {
  if (e.code === 'Tab') tabbed = true
  if (e.code !== 'Space' && e.code !== 'Enter') return
  if (e.target.tagName === 'INPUT' || document.querySelector('#intro, .sheet.open')) return
  if (tabbed && e.target.closest('button, a')) return
  e.preventDefault()
  roll()
})
window.dispatchEvent(new Event('resize'))

// The first screen can turn the voices off, and back on as they were.
const voices = {
  level: 5,
  get on () { return style.voices > 0 },
  toggle () {
    if (style.voices) voices.level = style.voices
    style.voices = style.voices ? 0 : voices.level
    applyStyle()
  }
}
const intro = (replay) => showIntro({ talk: (m) => talk(m), replay, voices })
$('replay-intro').onclick = () => { close(); intro(true) }
$('open-about').onclick = () => open('about')
$('licenses').querySelector('.list').textContent = licenses
$('open-licenses').onclick = () => open('licenses')
// Donation links are left out on iPhone (App Store guideline 3.1.1), as in the
// other PeerLoom apps.
if (window.ggnorePlatform === 'ios') $('support').remove()
// The release notes, once after an update: they wait for the table to be free.
startNotes({
  box: $('notes'),
  link: $('open-notes'),
  version: VERSION,
  used: introDone(),
  open: () => openPanel($('notes')),
  free: () => !staged && !table.rolling && card.hidden && !document.querySelector('#intro, .sheet.open')
})
if (!introDone()) intro(false)
startUpdateBar($('update'))

// iPhone: the keyboard covers the page instead of shrinking it, so lift the
// roll box and panels by the part it covers. Ignore viewport updates while
// zoomed in, and reset the scroll position once a zoom ends (Android WebView
// can otherwise stay shifted under the status bar).
let zoomed = false
let resetTimer = 0
function lift () {
  const v = window.visualViewport
  if (!v) return
  if (v.scale > 1.01) {
    zoomed = true
    clearTimeout(resetTimer)
    return
  }
  if (zoomed) {
    zoomed = false
    clearTimeout(resetTimer)
    resetTimer = setTimeout(() => { document.documentElement.scrollIntoView() }, 300)
  }
  const covered = Math.max(0, window.innerHeight - v.height - v.offsetTop)
  document.documentElement.style.setProperty('--kb', covered + 'px')
  if (v.offsetTop) window.scrollTo(0, 0)
}
window.visualViewport && window.visualViewport.addEventListener('resize', lift)
window.visualViewport && window.visualViewport.addEventListener('scroll', lift)

function send (msg) {
  const s = JSON.stringify(msg)
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s)
  if (window.ggnoreDesktop) window.ggnoreDesktop.send(msg)
}

// state, showResults, soundsPlayed and line are for tests.
// Android's Back: close the pop-up, step back in the intro, else close the open
// panel. False when there is nothing to close, so the phone app can leave.
function back () {
  const pop = document.querySelector('#ask [data-no]')
  if (pop) { pop.click(); return true }
  const intro = document.getElementById('intro')
  if (intro) { intro.dispatchEvent(new Event('back')); return true }
  const closer = document.querySelector('.sheet.open [data-close]')
  if (!closer) return false
  closer.click()
  return true
}

// Screenshot mode, for the store screenshots (scripts/android-screenshots.sh
// and ios-screenshots.sh): the test builds open scene N. Each scene sets the
// looks, rolls with the dice landing on set values and opens a panel. Nothing
// is saved.
const CANNED_SAVED = [
  { name: 'Longsword', roll: 'd20+5' },
  { name: 'Sneak attack', roll: '3d6+4' },
  { name: 'Fireball', roll: '8d6' },
  { name: 'Healing potion', roll: '2d4+2' },
  { name: 'New character stats', roll: '4d6 drop lowest' }
]
const SCENES = {
  1: { dice: 'classic', table: 'leather', roll: 'd20', faces: [20], line: 'c057' },
  2: { dice: 'ruby', table: 'hexes', roll: '4d6 drop lowest', faces: [6, 5, 2, 6] },
  3: { dice: 'sapphire', table: 'leather', roll: 'd20 advantage', faces: [17, 6], then: () => openOdds('d20 advantage') },
  4: { dice: 'gold', table: 'pine', roll: '2d6+3', faces: [4, 6], then: () => { $('open-style').click(); $('sec-dice').querySelector('button').click() } },
  5: { dice: 'obsidian', table: 'squares', roll: '3d6+4', faces: [5, 3, 6], then: () => open('saved') },
  6: { dice: 'marble', table: 'pine', roll: 'd20', faces: [1], line: 'c019' }
}
function scene (n) {
  const s = SCENES[n]
  if (!s) return
  staged = true
  const shown = document.getElementById('intro')
  if (shown) shown.remove()
  card.hidden = true
  close()
  style = { ...style, dice: s.dice, table: s.table }
  applyStyle()
  staging = () => {
    if (s.line) caption(lineInfo(s.line))
    if (s.then) s.then()
  }
  table.rig(s.faces)
  tryRoll(s.roll)
}

window.ggnore = { scene, roll, back, get state () { return table.state }, showResults, soundsPlayed, get line () { return said.line } }
