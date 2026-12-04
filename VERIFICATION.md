# VERIFICATION — what is proven where

Astrum's verification has three tiers. Everything in tiers 1–2 runs on
every push (see `.github/workflows/test.yml`); tier 3 is the honest
boundary: things only a physical device can prove, kept feature-detected
and fail-safe so the app degrades gracefully wherever they are absent.

## Tier 1 — unit & property tests (`npx vitest run`)

~496 tests across 39 files, run twice in CI — once on the runner's UTC
clock and once with `TZ=America/Los_Angeles`. The load-bearing ones:

- **Timekeeping** (`src/engine/timekeeping.test.js`): planetary hours, the
  day ruler, sect, and next ingresses checked in eight cities (Los Angeles
  to Sydney, Reykjavik for high latitude) against an oracle that shares
  none of the engine's day-selection logic — sunrises found by scanning the
  Sun's altitude, the weekday read from each city's IANA time zone. Pins the
  fix for hours and sect that were a day off wherever the place's date
  differed from the UTC date, a Moon ingress a month late, and a phantom
  Saturn ingress at 60 days; also that the election scorer reads the same
  true unequal hour and sunrise-based day ruler the castings record. Also
  covers the bent date line (Samoa, Tonga, Kiribati, Chatham, eastern Fiji,
  the western Aleutians — American Samoa as the control, and Samoa's pre-2011
  calendar), polar day/night (equal hours from the place's own 06:00), the
  no-place fallback across DST changes, a latitude or longitude of exactly 0,
  and castings recorded under the old hour models being re-derived on read.

- **Engines**: ephemeris vs Swiss Ephemeris; Hermetic Lots (sect reversal,
  Fortune+Spirit=2·Asc, Paulus/Valens); zodiacal releasing (Valens table
  summing 211, 360-day years, loosing of the bond at exactly 211 months,
  peaks from Fortune); profections (birthday turn); heliacal risings
  (catalogue RA/Dec recovery proves every star latitude; Sirius anchors at
  Cairo/London latitudes); geomancy (shield derivation, the four modes of
  perfection, company); weighted dignity (bounds cover 0–30 gaplessly per
  sign, sect flips, reception truth-table, almuten rankings).
- **Sync**: merge core idempotent/commutative/convergent over 50 seeded
  3-device simulations; tombstone semantics incl. the pure-deletion
  regression; corrupt-peer drills; engine integration over an in-memory
  folder.
- **Data safety**: export→import round trip byte-identical; merge-import
  LWW + tombstones; migration backfills.
- **Architecture guard** (`src/architecture.test.js`): nothing imports
  App.jsx but main.jsx; foundation layers never import screens; the
  import graph is acyclic. The 6,500-line hub cannot silently re-form.
- **Roots regression** (`src/engine/roots.test.js`): every fix from the
  Aug 2026 primary-source audit pinned — firdaria years belong to
  planets not positions (the night-chart bug), VoC has no phantom orb
  cap and both doctrines hold (hellenistic void ⇒ lilly void, swept
  hourly over a lunar month), besiegement survives 0° Aries, exaltation
  degrees use the ordinal convention, Lilly combustion orbs, mansion
  windows are coherent for all 28 stations, clean-window moments
  re-verified against the engine's own checks. Plus data integrity for
  the enrichment tables: 28 Picatrix IV.9 mansion talismans, 36
  Picatrix II.11 decan images/significations, the five corrected
  mansion elect/avoid fields.
- **Fallback envelope** (`src/engine/fallback.test.js`): the Meeus
  approximation's worst-case error per body vs Swiss Ephemeris is a
  measured, tested contract over 1950–2100 (Sun 0.007° … Venus 3.53°);
  sunrise geometry by property; the app's own ASC/MC/houses within 0.2°
  of Swiss over a 400-point random sweep.
- **Kameas** (`src/data/kamea.test.js`): all seven planetary squares
  proven true magic squares cell by cell (orders 3–9, planet totals
  45…3321).

## Tier 2 — browser E2E (`bash e2e/run.sh`, Playwright Chromium)

- `smoke.mjs` — all 34 nav rooms open with zero pageerrors AND zero
  error-boundary cards (the boundary check catches breakage that
  pageerror monitoring cannot see).
- `offline.mjs` — service worker installs, precaches, and the app fully
  mounts with the server dead; storage-health card renders.
- `sync.mjs` — the real File System Access transport over an OPFS
  directory: a planted peer envelope folds in, its tombstone deletes,
  our snapshot is written, second pass is a no-op.
- `ux.mjs` — first-run welcome seeds and persists the profile; switching
  the tint preset actually recolors computed styles; grouped nav; tab
  persistence across reload.
- `roots.mjs` — the primary-source material renders where practice
  happens: the mansion talisman block with its next-window card and
  commit button, both decan translation witnesses plus signification,
  the almanac day-detail "could be made today" line, the grown SRS
  daily card, and the VoC doctrine toggle persisting across reload.

## Tier 3 — on-device (iPad / Mac), the honest boundary

These paths are feature-detected in code and cannot be exercised in CI.
Checklist for a physical-device pass, in order:

1. **Bootstrap** `npm run cap:bootstrap` (generates `ios/`), open Xcode.
2. **Capabilities**: Signing & Capabilities → +iCloud → check *iCloud
   Documents* → container `iCloud.com.astrum.app`. Push Notifications not
   required (local notifications only).
3. **Info.plist**: add `NSUbiquitousContainers` →
   `iCloud.com.astrum.app` with `NSUbiquitousContainerIsDocumentScopePublic
   = YES`, `NSUbiquitousContainerName = Astrum`,
   `SupportedFolderLevels = Any` (makes `astrum-sync/` visible in Files).
4. **Sync plugin**: copy `native/ios/ICloudFolderPlugin.swift` into
   `ios/App/App/`, add to the Xcode target. Capacitor auto-registers
   `CAPBridgedPlugin` classes.
5. **Verify on device**: local notifications fire (hour changes, VoC,
   observances, vigil windows); `astrum-autobackup-<day>.json` rotates in
   the app's Documents after backgrounding; camera capture lands in the
   photo vault; the drum and hour bell sound; wake lock holds the screen
   in Altar Mode and a running Rite; the Sync card shows "iCloud (this
   iPad)".
6. **Corruption drill on device**: truncate one peer file in
   Files → Astrum → astrum-sync; the next sync must report the skip and
   leave local data intact.

Photos do not sync in this phase (deliberate; the Sync card says so) —
move them with Export or capture per device.

**iPad ↔ Mac desktop sync — the honest boundary within the boundary**: the
iPad build's iCloud container (`iCloud.com.astrum.app`, above) and the Mac
desktop build's sync folder (`~/Documents/AstrumSync`, below) are two
different, non-overlapping locations. A true per-app iCloud container is
provisioned by iCloud only for an app entitled and signed under a *paid*
Apple Developer account — an unsigned/ad-hoc-signed local Tauri build
cannot join that container (it could create a folder with the same name,
but iCloud would never recognize or sync it, which is worse than not
trying — it would look like syncing while silently doing nothing). Until
that account exists, bridge the two manually: turn on System Settings →
Apple ID → iCloud → iCloud Drive → "Desktop & Documents Folders" on the
Mac so `~/Documents/AstrumSync` itself becomes iCloud-synced (an OS-level
feature, unrelated to per-app containers, needing no entitlement) — the
iPad side still needs its own manual export/import bridge into that same
iCloud Drive location, since its container is separate. Real automatic
parity between the two needs a paid account to entitle both builds under
one container ID; that is out of scope until the practitioner decides
it's worth the cost.

## Desktop (Mac mini / macOS), the honest boundary

Also feature-detected/build-time-only and unverifiable from this
repository's CI (Linux, no webkit2gtk, no macOS). Checklist for the first
build on the Mac mini, in order:

1. **Prerequisites** (once): Xcode Command Line Tools (`xcode-select
   --install` — full Xcode is only needed for iOS, not this desktop
   build), Rust via rustup (`curl --proto '=https' --tlsv1.2 -sSf
   https://sh.rustup.rs | sh`, then open a new shell), Node LTS. No
   Homebrew packages are needed — macOS already ships the WKWebView
   Tauri embeds, unlike Linux.
2. **Build**: `npm install && npm run tauri:build`. `src-tauri/Cargo.lock`
   is committed and the `@tauri-apps/*` npm packages are pinned (`~`) to the
   same minor as their crates — `tauri build` refuses a major/minor
   mismatch, and without the lockfile a fresh build resolves the newest
   crates against older npm packages. Bump both sides together. Output lands at
   `src-tauri/target/release/bundle/macos/Astrum.app` and
   `.../bundle/dmg/Astrum_<version>_aarch64.dmg`. Builds Apple-Silicon-only
   by default (every Mac mini since Nov 2020) — add `-- --target
   universal-apple-darwin` only if an Intel Mac ever needs the same build.
3. **First launch**: double-click `Astrum.app` from Finder. A build made
   directly on this machine carries no Gatekeeper quarantine flag (that
   attribute is only set by apps that fetch files from outside the
   machine — a browser download, AirDrop, Mail), so no "unidentified
   developer" dialog is expected. `tauri.conf.json`'s
   `bundle.macOS.signingIdentity: "-"` makes the bundle itself ad-hoc
   signed (Tauri runs `codesign -s -`) — Apple Silicon refuses to execute
   *any* unsigned binary, and this satisfies that with no paid account.
   If Gatekeeper does intervene (e.g. after the .app crosses machines and
   picks up a quarantine flag): right-click → Open → Open in the
   confirmation dialog (this single flow has covered the full override
   since Ventura); `xattr -cr Astrum.app` in Terminal is the fallback.
4. **Notifications**: only test against the built `.app` (`npm run
   tauri:dev`'s bare unbundled binary does not reliably post/attribute
   them) — first use triggers the native "Astrum Would Like to Send You
   Notifications" prompt; if missed or denied, System Settings →
   Notifications → Astrum → toggle on.
5. **Sync folder**: Profile → Sync should show the `tauri-fs` transport
   available and create `~/Documents/AstrumSync` on first use. Verify a
   casting recorded in the app produces a JSON envelope there.
6. **Window**: confirm the 1280×860 default window looks right — the
   phone-shaped content column is fixed at ~430px and centers itself in
   any wider window (verified visually before shipping this config); the
   custom header's `Overlay`/`hiddenTitle` traffic-light area sits over
   empty background at that width, not over the header, so no visual
   collision is expected, but confirm on the real window manager.
7. **Menu-bar hour and closing the window** (compile-checked on Linux; the
   macOS-only branches are type-checked there too, except the Dock reopen,
   which only exists on macOS):
   - The menu bar shows the current ruler and minutes left, e.g. `♃︎ 42m`,
     as text with no icon, within ~30 s of launch. Its menu's first row reads
     "Hour of Jupiter · ends 13:32 · then Mars" (greyed), then **Open
     Astrum** and **Quit Astrum**. The minutes count down; at an hour change
     the glyph changes. With no birthplace set the row ends "· approximate".
   - The glyph draws as text, not a colour emoji (U+FE0E).
   - Closing the window (red button or ⌘W) hides it; the menu-bar hour keeps
     counting and a due notification still arrives. Clicking the Dock icon or
     **Open Astrum** brings the window back. ⌘Q or **Quit Astrum** quits.
