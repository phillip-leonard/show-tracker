# UI tests

`MySetlistsUITests` drives the app in the simulator against the local
Firebase emulators, as a guest, with test shows written straight into the
Firestore emulator. It never reaches Firebase itself: the Debug build points
at the emulators when launched with `MYSETLISTS_EMULATORS` (`AppBootstrap`),
and each test is skipped when the emulators aren't running.

It has its own scheme, `MySetlistsUITests`. The `MySetlists` scheme, whose tests
`ios-native/scripts/upload-testflight.sh` runs before every upload, doesn't
include it.

## Run

From the repo root, start the emulators (they need Java 21):

```bash
firebase emulators:start --only auth,firestore --project show-tracker-d7a4d
```

Then, in another terminal:

```bash
xcodebuild test -workspace ios-native/MySetlists.xcworkspace -scheme MySetlistsUITests -destination 'platform=iOS Simulator,name=iPhone 18 Pro Max'
```

Or pick the `MySetlistsUITests` scheme in Xcode and press ⌘U.

## Tests

- `SearchOpensShowUITests`: the Search tab opens with its field showing
  (native 4.0.91), and a show picked from Search opens in front, with the
  search closed (native 4.0.86).
