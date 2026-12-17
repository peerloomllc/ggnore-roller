# GGNORE Roller - plan

Working name. A phone dice roller for tabletop RPG players with real 3D dice, the
odds behind every roll and theme packs from the gg no re podcast
(https://ggnorecast.com/). Standalone app for phones (iPhone and Android) and desktop (Mac, Windows and
Linux), no accounts and no sharing in v1.

Idea from a chat with Phronemon on 2026-12-16: there is no good dice roller that
also does AnyDice-style odds and graphs, and having both in one app with fun
3D dice would sell.

## Permission

The app was Daniel's idea (he runs the show), and he has given permission to use
the show's clips, quotes and name (confirmed by Tim 2026-12-16). Still to agree
with him before release: which clips go in, use of show art and, if the app is
sold, how the hosts are paid.

## v1 features

### Rolling

- 3D dice with physics: they bounce, collide and settle on a table. The number
  shown is the face that lands up.
- Shake the phone to roll or reroll. Tap to roll as well.
- Dice: d4, d6, d8, d10, d12, d20 and d% (two d10s).
- Build a roll from the dice tray at the bottom or type it: `2d6+3`, `d20+5`,
  `4d6 drop lowest`, `d20 advantage`, `d20 disadvantage`.
- The total and each die's value show at the top, the way the roll was built
  (for example `d8 + d6 + d20 = 23`).
- Tap one die to reroll only that die.
- Roll history for the session.
- Saved rolls ("Longsword attack", "Fireball") one tap away.

### Odds and graphs

- For any roll: the chance of each total, shown as a bar graph with the bell
  curve laid over it.
- "At least" and "at most" graphs, the two views Phronemon uses most on AnyDice.
- Quick answers: "chance to hit 15 or more", average, lowest and highest.
- Odds are worked out exactly (every combination counted), not by simulating
  thousands of rolls, so the numbers match AnyDice.
- Compare two rolls on one graph (for example `2d6` against `d12`).

### Looks

- Dice skins: colours, materials (stone, metal, glass, wood) and number styles.
- Tables: backgrounds the dice roll on (felt, wood, stone, a dungeon floor).
- Sounds for dice hitting the table and each other.
- Our own original designs throughout.

### gg no re packs (after permission)

- A quote or a short audio clip plays on a natural 20 or a natural 1, with the
  line shown as a caption.
- Packs by campaign or theme (for example Hornless goblins, Roll Tide or Naw).
- Show-themed dice skins and tables built from the show's art, with the hosts'
  approval.
- A link to the episode each clip comes from.

## Getting clips from the podcast

The show has 164 episodes, about 181 hours, all downloadable from its public
feed (https://anchor.fm/s/1f001bc/podcast/rss). The show publishes no
transcripts.

1. Transcribe each episode on this machine with Whisper (free, nothing leaves
   the machine). Output: text with a timestamp on every line.
2. Search the transcripts for good moments: "nat 20", "natural one", "crit",
   big laughs, catchphrases.
3. Tim (and the hosts, if they want) pick the clips.
4. Cut each clip from the audio, level the volume and keep each one short
   (2 to 8 seconds).
5. Bundle each pack with its captions and episode links.

### Sample run (2026-12-16, "Down, Down to Goblin Town", 1 h 56 min)

Two ways to get transcripts, both tried on the same episode (files in
`research/transcripts/`):

- **YouTube captions.** 137 of the 164 episodes are on
  https://www.youtube.com/@ggnorecast/videos with automatic English captions.
  They mark each change of speaker and laughter, which helps find funny
  moments. Free, no audio download needed.
- **Whisper on this machine.** Transcribed the whole episode in about 3
  minutes on the graphics card, so all 181 hours would take about 5 hours.
  Cleaner sentences and exact timestamps, but no speaker changes or laughter.

Plan: use the YouTube captions to find moments, the podcast audio for the
clips and Whisper for the 27 episodes not on YouTube. A first clip cut and
levelled from the audio is in `research/clips/sample-crit.mp3` ("Crit. Bonk
him.", 7 seconds).

The tools live in `research/` (`transcribe.py`, Python 3.12 in
`research/.venv`).

## How it would be built

Same base as the other PeerLoom apps, so the release scripts and store setup
carry over:

- Expo React Native app for iPhone and Android.
- Electron app for Mac, Windows and Linux, showing the same dice table page.
  Click or press the space bar to roll.
- The dice table runs in a 3D web view (three.js for the graphics, a physics
  library such as cannon-es or Rapier for the bouncing).
- The phone's motion sensor detects a shake.
- The odds engine is plain JavaScript and can be tested on its own.
- No network use at all in v1. Packs ship inside the app.

## Build order

1. Odds engine with tests (dice notation in, exact chances out).
2. Dice table: physics, reading the face that lands up, shake to roll.
3. Dice tray, typed rolls, totals and history.
4. Graphs screen.
5. Skins, tables and sounds.
6. gg no re packs (only once permission is in hand).
7. Store listings and release.

## Open questions

- Name. "GGNORE Roller" only works with Daniel's blessing; otherwise pick our own.
- Free, paid or free with paid packs? Phronemon thinks it could make money.
- Does Daniel want a say in which clips go in?
- Shared table rolls (everyone sees each roll) as a later P2P feature?
