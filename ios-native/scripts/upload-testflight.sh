#!/bin/bash
# Archive the native app and upload it to App Store Connect (TestFlight).
#
# Run on the Mac mini, from a checkout of main:
#
#   ios-native/scripts/upload-testflight.sh              test, archive, upload
#   ios-native/scripts/upload-testflight.sh --no-upload  test, archive, export an .ipa only
#
# Options:
#   --no-upload      stop after exporting the .ipa locally (checks signing; sends nothing)
#   --skip-tests     skip the unit tests (the MySetlists scheme's Test action)
#   --build N        use build number N instead of letting Xcode pick one
#   --any-commit     allow a commit other than origin/main, or uncommitted changes
#
# The build number: by default Xcode asks App Store Connect for the next one
# when it uploads (manageAppVersionAndBuildNumber, as in Organizer), so the
# project's CURRENT_PROJECT_VERSION of 1 is never what ships. The version is
# MARKETING_VERSION from the project, so the upload is whatever main says.
#
# Signing is automatic (team 66N4YR3VP9) and uses the Apple account signed in
# to Xcode → Settings → Accounts. No API key is stored anywhere.
#
# docs/ios-native/BUILDS.md has the whole release routine.
set -euo pipefail

TEAM_ID="66N4YR3VP9"
BUNDLE_ID="com.mysetlists.app"
SCHEME="MySetlists"
SIMULATOR="${SIMULATOR:-iPhone 18 Pro Max}"

UPLOAD=1
TESTS=1
BUILD_NUMBER=""
ANY_COMMIT=0

while [ $# -gt 0 ]; do
  case "$1" in
    --no-upload) UPLOAD=0 ;;
    --skip-tests) TESTS=0 ;;
    --build)
      shift
      BUILD_NUMBER="${1:-}"
      if ! [[ "$BUILD_NUMBER" =~ ^[0-9]+$ ]]; then
        echo "error: --build needs a whole number" >&2
        exit 2
      fi
      ;;
    --any-commit) ANY_COMMIT=1 ;;
    -h|--help) sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "error: unknown option $1 (try --help)" >&2; exit 2 ;;
  esac
  shift
done

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
NATIVE="$ROOT/ios-native"
WORKSPACE="$NATIVE/MySetlists.xcworkspace"
PBXPROJ="$NATIVE/MySetlists.xcodeproj/project.pbxproj"
cd "$ROOT"

step() { printf '\n==> %s\n' "$*"; }

# ---------------------------------------------------------------- checks
step "Checking the checkout"

if [ "$ANY_COMMIT" -eq 0 ]; then
  if [ -n "$(git status --porcelain)" ]; then
    echo "error: uncommitted changes. Commit or discard them, or pass --any-commit." >&2
    exit 1
  fi
  git fetch -q origin main
  if [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then
    echo "error: HEAD is not origin/main. Run: git checkout main && git pull" >&2
    echo "       (or pass --any-commit to upload this commit anyway)" >&2
    exit 1
  fi
fi
COMMIT="$(git rev-parse --short HEAD)"

# The Firebase config is committed; a wrong one would ship a broken app.
PLIST="$NATIVE/App/Resources/GoogleService-Info.plist"
if [ ! -f "$PLIST" ]; then
  echo "error: $PLIST is missing" >&2
  exit 1
fi
PLIST_BUNDLE="$(/usr/libexec/PlistBuddy -c 'Print :BUNDLE_ID' "$PLIST")"
if [ "$PLIST_BUNDLE" != "$BUNDLE_ID" ]; then
  echo "error: GoogleService-Info.plist is for $PLIST_BUNDLE, not $BUNDLE_ID" >&2
  exit 1
fi

if [ ! -f "$WORKSPACE/xcshareddata/swiftpm/Package.resolved" ]; then
  echo "error: Package.resolved is missing from MySetlists.xcworkspace" >&2
  exit 1
fi

# Every build configuration must carry the same version.
VERSIONS="$(grep -o 'MARKETING_VERSION = [0-9.]*;' "$PBXPROJ" | sort -u)"
if [ "$(printf '%s\n' "$VERSIONS" | wc -l | tr -d ' ')" != "1" ]; then
  echo "error: MARKETING_VERSION differs between build configurations:" >&2
  printf '%s\n' "$VERSIONS" >&2
  exit 1
fi
VERSION="$(printf '%s' "$VERSIONS" | sed 's/MARKETING_VERSION = \(.*\);/\1/')"

echo "  version:  $VERSION"
echo "  build:    ${BUILD_NUMBER:-chosen by App Store Connect at upload}"
echo "  commit:   $COMMIT"
echo "  xcode:    $(xcodebuild -version | head -1)"
echo "  upload:   $([ "$UPLOAD" -eq 1 ] && echo yes || echo 'no (--no-upload)')"

# ---------------------------------------------------------------- tests
if [ "$TESTS" -eq 1 ]; then
  step "Unit tests on $SIMULATOR"
  xcodebuild test \
    -workspace "$WORKSPACE" \
    -scheme "$SCHEME" \
    -destination "platform=iOS Simulator,name=$SIMULATOR" \
    -quiet
fi

# ---------------------------------------------------------------- archive
# Into Xcode's own Archives folder, so Organizer lists it like a hand-made one.
STAMP="$(date '+%Y-%m-%d')"
ARCHIVE="$HOME/Library/Developer/Xcode/Archives/$STAMP/MySetlists $VERSION ($COMMIT) $(date '+%H.%M.%S').xcarchive"
EXPORT_DIR="$(mktemp -d "${TMPDIR:-/tmp}/mysetlists-export.XXXXXX")"

BUILD_ARGS=()
if [ -n "$BUILD_NUMBER" ]; then
  BUILD_ARGS=("CURRENT_PROJECT_VERSION=$BUILD_NUMBER")
fi

step "Archiving (Release)"
# The Crashlytics dSYM upload runs as a build phase of this archive.
xcodebuild archive \
  -workspace "$WORKSPACE" \
  -scheme "$SCHEME" \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath "$ARCHIVE" \
  -allowProvisioningUpdates \
  -quiet \
  ${BUILD_ARGS[@]+"${BUILD_ARGS[@]}"}
echo "  archive:  $ARCHIVE"

# ---------------------------------------------------------------- export / upload
OPTIONS="$EXPORT_DIR/ExportOptions.plist"
if [ -n "$BUILD_NUMBER" ]; then MANAGE=false; else MANAGE=true; fi
if [ "$UPLOAD" -eq 1 ]; then DESTINATION=upload; else DESTINATION=export; fi

cat > "$OPTIONS" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>$DESTINATION</string>
  <key>teamID</key><string>$TEAM_ID</string>
  <key>signingStyle</key><string>automatic</string>
  <key>uploadSymbols</key><true/>
  <key>manageAppVersionAndBuildNumber</key><$MANAGE/>
</dict>
</plist>
PLIST

if [ "$UPLOAD" -eq 1 ]; then
  step "Uploading $VERSION to App Store Connect"
else
  step "Exporting the .ipa (nothing is uploaded)"
fi
xcodebuild -exportArchive \
  -archivePath "$ARCHIVE" \
  -exportPath "$EXPORT_DIR" \
  -exportOptionsPlist "$OPTIONS" \
  -allowProvisioningUpdates

step "Done"
if [ "$UPLOAD" -eq 1 ]; then
  cat <<DONE
  MySetlists $VERSION from $COMMIT is uploaded. App Store Connect takes
  5 to 30 minutes to process it. Then, in TestFlight:
    - add the build to the internal group, unless the group distributes
      new builds automatically
    - paste What to Test
  For an App Store release, choose this build on the $VERSION version page.
DONE
else
  echo "  .ipa:     $EXPORT_DIR"
fi
