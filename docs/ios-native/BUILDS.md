# Building and uploading the native app

**Since 2026-12-06 every native build is made by hand on the Mac mini.** Xcode Cloud is no longer used: the same archive and upload are free from Xcode. So nothing reaches TestFlight on its own when a PR merges. A build reaches TestFlight only when someone runs the upload below. (This file replaces `XCODE-CLOUD.md`; its history is in git.)

The last build Xcode Cloud uploaded was 4.0.78 (430). The first manual App Store build was **4.0.0 (460)**, archived from `main` at #519 (native 4.0.86) with the version set to 4.0.0 by hand, and approved by App Review on 2026-12-07.

## Upload a build

On the Mac mini, signed in to Xcode → Settings → Accounts with the team's Apple account:

```bash
cd ~/show-tracker && git checkout main && git pull
ios-native/scripts/upload-testflight.sh
```

The script:

1. refuses to run unless the checkout is clean and exactly `origin/main` (`--any-commit` overrides);
2. checks that `GoogleService-Info.plist` is for `com.mysetlists.app`, that `Package.resolved` is committed, and that every build configuration has the same `MARKETING_VERSION`;
3. runs the `MySetlists` scheme's unit tests on the iPhone 18 Pro Max simulator (`--skip-tests` skips them; `SIMULATOR="…"` picks another);
4. archives the Release configuration into Xcode's Archives folder, so Organizer lists it, and the archive's **Upload dSYM to Crashlytics** phase sends the symbols to Firebase;
5. uploads to App Store Connect with automatic signing (team `66N4YR3VP9`).

`--no-upload` stops after exporting a signed `.ipa` locally, which checks signing without sending anything. The archive step may print `error: the following command failed with exit code 0 but produced no further output`. That's Xcode's quiet mode reporting a build phase that printed nothing; the archive goes on. A real failure ends with `** ARCHIVE FAILED **` and stops the script.

**Build numbers.** By default Xcode asks App Store Connect for the next build number at upload ("Manage Version and Build Number", as in Organizer), so it's always above the last one, 460 and up. The project's `CURRENT_PROJECT_VERSION` stays 1 and is never what ships. `--build N` sets one by hand instead.

**The version** is `MARKETING_VERSION` from `main`, which every native PR bumps. App Store Connect needs each version and build pair to be unique, so two uploads of the same commit just take two build numbers.

**Export compliance** is answered by `ITSAppUsesNonExemptEncryption = NO` in `ios-native/Config/Info.plist` (the app uses only the system's HTTPS), so TestFlight doesn't ask.

## After the upload (App Store Connect)

1. Wait for the build to finish processing (5 to 30 minutes; Apple sends an email).
2. **TestFlight:** add the build to the internal group. Xcode Cloud's post-action used to do this. A group set to distribute new builds automatically needs nothing.
3. Paste **What to Test** for that build.

## Releasing to the App Store

1. Upload the build as above.
2. App Store Connect → MySetlists → **+ Version**, with the same number as `MARKETING_VERSION` (for example 4.0.93). It must be higher than the last approved version.
3. Choose the build, write **What's New** (only what changed since the last App Store build, not since the last TestFlight build), and submit for review.
   The app's own What's New is `public/native/whats-new.json`. Before you upload, check that the entry in `laterReleases` lists everything since the last App Store build, and that its version isn't higher than the one you're releasing. Add the next release's entry above it.
4. The app uses **manual release**: after approval, release it from the version page. While a version is "Pending Developer Release", App Store Connect won't create the next one, so release it (or cancel that release) before starting another.
5. **Publish the held guide topics.** Once the version is live in the App Store, move the topics it unlocks from the list below into `public/native/how-to-use.json`, each with its `since`, and merge that PR.

### Held guide topics

The app reads its guide (Me → Settings → How to use MySetlists) from the website, so a deploy changes it in every installed version at once. A topic can carry `"since": "4.2.22"`, and the app hides it when its own version is older. **Only 4.2.24 and later understand `since`.** Earlier versions ignore it and show the topic, so keep a new topic here until the version it needs is live, even with `since`.

| `since` | Section id | Topic | Text |
|---|---|---|---|
| 4.2.18 | `upcoming` | Map, directions and nearby (replaces the current one) | Tap an upcoming show to see its venue on a map, with “Directions” and the bars and restaurants nearby. If we don’t know where it is, add its city. |
| 4.2.19 | `upcoming` | Scan a ticket for an upcoming show | On Shows, tap +, then “Scan a ticket”. If the date hasn’t happened yet, the show goes to Upcoming. You need an account. |
| 4.2.19 | `upcoming` | I’m going | In Tour dates, tap a date, then “I’m going”, to add it to your upcoming shows. |
| 4.2.20 | `upcoming` | Shows at your bucket-list venues | Add a venue to your bucket list and its coming shows appear in Tour dates, under “At your venues”. |
| 4.2.21 | `settings` | Light and dark mode | In Me, tap Settings, then “Appearance”. Choose Light or Dark, or System to follow your device. |
| 4.2.22 | `stats` | Find missing places | Under your show map, open the shows that aren’t on the map and tap “Find these for me”. You see what we found before you save it. |
| 4.2.22 | `stats` | Zoom in on the map | Zoom in on a city to see its venues. |

A topic that replaces one can't have the same title as the topic it replaces, so swap the text in place and leave `since` off it.

## Capacitor builds

The Capacitor app (`ios/`) has been built by hand since the native project took over, as in [`docs/build-testflight-3-1-32.md`](../build-testflight-3-1-32.md). Its versions stay on 3.x, so its build numbers never collide with native 4.x uploads (`Q07-BUILD-NUMBERS.md`).

## Stopping Xcode Cloud

While the Xcode Cloud product exists, every PR and `main` push shows a "cancelled" Xcode Cloud check. It isn't a required check and means nothing. To remove it: App Store Connect → MySetlists → Xcode Cloud → Settings, then disable the two workflows ("Native: Internal Testfilght" and "Native: PR check") or **Remove product**. Removing the product deletes the workflows and their build history; TestFlight builds, App Store versions and the app record stay.

**A device holds one build per bundle ID.** Installing a native TestFlight build replaces the Capacitor app on that phone.
