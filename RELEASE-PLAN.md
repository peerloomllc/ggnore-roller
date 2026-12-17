# GGNORE Roller - release plan

The pre-release setup PearNote went through (its DONE.md, December 2026),
adjusted for GGNORE Roller. GGNORE Roller is simpler: no sync engine, no join
links (so no `assetlinks.json` entry), no worklet and no desktop tray or
login item. Steps marked **Tim** need his sign-in or a password; the rest
are PRs.

## 0. Decisions first

These change what gets set up, so settle them before step 1.

| Decision | Options | Affects |
| --- | --- | --- |
| Store name | "GGNORE Roller" if free on both stores; else e.g. "GGNORE Roller: Dice & Odds" | Store records, website, Zapstore |
| Price | Free (recommended for 1.0) or paid | Store pricing, whether the donate link stays |
| Repo | Public (like the other apps) or private | GitHub releases and desktop update checks need a public repo or a public releases repo |
| License | MIT for the code, with the voice clips and show art marked as gg no re's and not covered | LICENSE, README, third-party notices |
| First version | 1.0.0 (package.json is 0.0.1) | release.sh, store versions |

## 1. Repo and documentation

1. **LICENSE** (MIT, PeerLoom LLC) plus a NOTICE section saying the voice
   clips, show art and "gg no re" name belong to the show and are used with
   permission.
2. **Third-party notices**: three.js and cannon-es (MIT), the Raleway font in
   the icon (OFL), Expo and React Native. PearNote's `third-party-notices.js`
   generates this.
3. **README**: what it is, screenshots, download links (filled at release),
   how to build, permissions (motion sensor for shake to roll), privacy
   summary, version history.
4. **Scan the history for secrets**, then make the repo public (**Tim's
   call**, decision above).

## 2. Signing keys

1. **Android release key**: a `ggnoreroller` alias in the shared keystore
   (`~/keystore.jks`, back it up first), values in gitignored
   `scripts/.env`. **Tim** types the keystore password.
2. **Release signing plugin** from PearCare/PearNote so release builds sign
   with that key. Check the signer of a built APK.
3. **iOS**: the bundle id `com.peerloom.ggnoreroller` is already registered
   (development install, 2026-12-17). Needs an App Store distribution profile
   on the Mac, made like PearNote's.
4. **Desktop**: Mac signed and notarized with the existing Developer ID
   (release.sh does it); Windows stays unsigned like the other apps.

## 3. Scripts

1. **`scripts/release.sh` + `scripts/app.conf`** ported from PearNote,
   minus the worklet steps. Run `check-release-pipeline.sh ggnore-roller`
   until it reports conformant.
2. **Version bump** in package.json, app.json (`version`, iOS `buildNumber`,
   Android `versionCode`).
3. **`scripts/build-android-release.sh`**: signed APK and app bundle.
4. **`scripts/ios-appstore.sh`**: archive on the Mac, export with the App
   Store profile, Apple validation, upload. Includes the export-compliance
   answer (no non-exempt encryption).
5. **Desktop**: wire the existing `dist:linux`, `dist:win` and `dist:mac`
   into release.sh, with signing and notarizing for Mac and both Mac
   architectures (Apple silicon and Intel).
6. **Desktop update check** (optional for 1.0): the other apps show an update
   bar from the GitHub releases. Needs the public repo.

## 4. Store assets

1. **Screenshot mode**: a fixed table with chosen dice and results, a nat 20
   with its caption, the odds graph, Settings and About.
2. **Capture scripts** for Android, iPhone (17 Pro Max Simulator) and
   desktop, from PearNote's.
3. **Play feature graphic** (1024x500) and the 512 px icon.
4. **Store text** in `metadata/` (short and full description, keywords, App
   Review notes), plain and in the app's voice.
5. **`zapstore.yaml`** with listing text, tags and screenshots.

## 5. Website (website repo, a worktree off origin/main)

1. **/ggnore-roller/ page** with screenshots and a coming-soon line, plus a
   homepage card and footer entry.
2. **Privacy page**: no data collected, no account, nothing leaves the device;
   settings and saved rolls stay on the device; links (episodes, donate) open
   in the browser; motion sensor only for shake to roll.
3. **Support page**: how to roll, the odds panel, voices and the fun dial,
   contact.
4. Store badges added once each store is live.

## 6. Store records and forms

**Google Play** (**Tim** signs in; Play Console is Chrome account /u/1/):
1. Create the app (package `com.peerloom.ggnoreroller`, free, en-US).
2. App content declarations: privacy policy URL, no ads, no sign-in, data
   safety "no collection or sharing", no ad ID, target audience, content
   rating questionnaire.
3. Store listing: text, icon, feature graphic, screenshots, category
   (Games > Board or Tools), contact details.
4. Testers Google group and Closed testing track, like PearNote's.

**App Store Connect** (**Tim** signs in):
1. Create the record. The store name may be taken, as "PearNote" was.
2. Listing text, keywords, screenshots (6.9"), category (Games > Board or
   Utilities), copyright "2026 PeerLoom LLC".
3. Content rights: **contains third-party content** (the podcast clips and
   art), with permission.
4. Age rating: the voice lines include mild language ("pissed", "Oh my god")
   and cartoon or fantasy violence ("I rip your bones out!"), so expect
   9+ or 12+, not 4+.
5. App Privacy "Data Not Collected", price, availability, App Review contact
   and notes (shake to roll, voices, donate link hidden on iPhone).

**Zapstore**: zsp 2.2.0+ ownership proof (NIP-C1, wizard, CI/CD option, main
key as delegate), or the relay accepts the app but never lists it.

## 7. First test builds and release

1. Android 1.0.0 signed, uploaded to Play internal testing, then promoted to
   Closed testing for the testers group.
2. iPhone build 1 uploaded and processed; export compliance set.
3. Test the release builds on the TCL, the iPhone SE and Windows (the
   Windows installer has never been run on Windows).
4. Release notes (plain language, short enough for one Nostr note).
5. `scripts/release.sh v1.0.0`: GitHub release, Zapstore, Play, App Store
   submission, Nostr announcement.
6. Website badges and README download links.
