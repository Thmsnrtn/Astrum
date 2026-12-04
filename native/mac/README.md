# Astrum for Mac — native shell

A SwiftUI app around the existing web app: the system sidebar of the eight
spaces and the toolbar are native (macOS draws their Liquid Glass), and the
React app with every engine runs unchanged in one long-lived `WKWebView`.
See `docs/mac/HANDOFF.md` and `docs/mac/architecture.md` for the plan.

This is Phase 0, Test 1 (the crash test). It runs under its own identity,
`com.astrum.mac.test`, ad-hoc signed, so it never touches the practice
record of the installed app. Test 3 moves it to the shared identity.

## Build

Needs macOS 26, Xcode 26 and [XcodeGen](https://github.com/yonaskolb/XcodeGen)
(`brew install xcodegen`).

```sh
npm run build                      # in the repository root: produces dist/
cd native/mac
xcodegen generate                  # writes AstrumMac.xcodeproj (not committed)
xcodebuild -project AstrumMac.xcodeproj -scheme AstrumMac \
  -configuration Release -derivedDataPath build build
open "build/Build/Products/Release/Astrum Native Test.app"
```

If `xcodebuild` reports "A required plugin failed to load" after an Xcode
update, run `xcodebuild -runFirstLaunch` once.

## How it fits together

- `Sources/WebStore.swift` — the web view. Pages are served from the bundle's
  `web/` folder (copied from `dist/` by a build phase) through the
  `astrum://localhost/` scheme. A script injected before the page sets
  `window.__ASTRUM_NATIVE__`, so the web app hides its own sidebar and header
  and takes the desktop layout. `window.astrumGo(id)` switches rooms; the page
  posts `{type: "room"}` back so the sidebar follows, and forwards uncaught
  errors. If the web content process dies, the shell logs a fault and reloads.
- `Sources/Spaces.swift` — the eight spaces and the existing rooms they hold.
- `Sources/AstrumMacApp.swift` — the window, sidebar, toolbar and menus
  (⌘K search, ⌘1–⌘8 for the spaces).

## Watching it

Everything the shell logs is under the subsystem `com.astrum.mac`:

```sh
/usr/bin/log stream --predicate 'subsystem == "com.astrum.mac"' --info
```

`scripts/soak.sh [minutes]` records once a minute whether the shell is alive
and how many errors or faults it logged (Test 1's 30-minute soak).
