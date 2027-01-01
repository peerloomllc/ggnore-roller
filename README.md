# 🎲 GGNORE Roller

A 3D dice roller for tabletop RPGs, with the exact odds behind every roll and
commentary from the [gg no re](https://ggnorecast.com) podcast crew. For
Android, iPhone, Mac, Windows and Linux. No account, no ads and no tracking.

## Download

- **Android:** [Google Play](https://play.google.com/store/apps/details?id=com.peerloom.ggnoreroller),
  [Zapstore](https://zapstore.dev/apps/com.peerloom.ggnoreroller) or the APK from [GitHub Releases](https://github.com/peerloomllc/ggnore-roller/releases/latest)
- **Mac:** the .dmg for Apple silicon (arm64) or Intel (x64) from
  [GitHub Releases](https://github.com/peerloomllc/ggnore-roller/releases/latest)
- **Windows:** GGNORE-Roller-Setup from
  [GitHub Releases](https://github.com/peerloomllc/ggnore-roller/releases/latest).
  Windows may warn that the app is from an unknown publisher; choose More info,
  then Run anyway
- **Linux:** the AppImage, or the .deb for Debian and Ubuntu, from
  [GitHub Releases](https://github.com/peerloomllc/ggnore-roller/releases/latest)
- **App Store:** coming soon

## Features

- **Real 3D dice.** d4, d6, d8, d10, d12, d20 and d% bounce, collide and
  settle on the table. The number you see is the face that lands up.
- **Symbol dice.** Six colored dice for story games: successes and failures
  cancel out, and the rare faces are GG and NO RE.
- **Roll your way.** Tap dice to add them or type a roll: `2d6+3`,
  `d20 advantage`, `4d6 drop lowest`, `4d6kh3`. Tap the table, press the
  arrow, shake your phone or press space on a computer. Tap one die to
  reroll just that die.
- **Know your odds.** For any roll: the chance of each total as a graph
  (exactly, at least and at most), the average, the range and "chance of N
  or more".
- **Saved rolls and history.** Keep the rolls you use a lot and see every
  roll this session.
- **gg no re voices.** Natural 20s, natural 1s and other big moments get a
  line from the show. Tap the caption to hear the episode it came from.
  Turn them off in Settings.
- **New episode alerts.** The app tells you when a new episode of the show is
  out. Turn it off in Settings.
- **Make it yours.** 8 dice skins and 9 tables, including a leather battle
  mat, pine planks, felt and hex or square battle maps.

## Privacy

GGNORE Roller collects nothing. There is no account and no analytics.
The desktop app asks GitHub once an hour if a new version is out. When the
app opens it reads the show's podcast feed to tell you about a new episode.
You can turn both off in Settings.
Your settings and saved rolls stay on your device. Links (an episode, the
show's website or its donation page) open in your browser.

## Permissions

Android: internet (the new episode check) and vibration (the buzz when dice
land). Shake to roll uses the motion sensor, which needs no permission on
Android or iPhone.

## Support the show

gg no re is free. If the voices made you laugh, you can support the show at
[ggnorecast.com/support](https://ggnorecast.com/support/). (The donate
button is in the app's About page on Android and desktop.)

## For developers

Expo (React Native) shell with the dice table in a web view, and the same
page in an Electron window on desktop. three.js draws the dice and
cannon-es moves them.

```
npm install
npm test                 # odds engine and voice line tests
npm run desktop          # desktop window
npm run android          # Android (debug, standalone)
npm run dist:linux       # AppImage and deb; also dist:win, dist:mac
```

## License

The code is MIT licensed (see [LICENSE](LICENSE)). The gg no re voice
clips, show art and name are not: they belong to the show and are used with
permission. See [NOTICE.md](NOTICE.md) and
[THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

Made by [PeerLoom](https://peerloomllc.com).
