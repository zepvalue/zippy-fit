#!/bin/bash
# Build the development app, then install and open it on a paired iPhone (cable or Wi-Fi).
# Set IOS_DEVICE to a UDID when more than one iPhone is available.
set -euo pipefail

BUNDLE_ID="com.zepvalue.zippyfit"
TEAM="${IOS_TEAM_ID:-KT3AQHFLL3}"
METRO_PORT=8081
# CocoaPods stops with an encoding error without a UTF-8 locale
export LANG="${LANG:-en_US.UTF-8}"

cd "$(dirname "$0")/../../mobile"
TMP="$(mktemp -d -t zippyfit-ios)"
trap 'rm -rf "$TMP"' EXIT

xcrun devicectl list devices --json-output "$TMP/devices.json" > /dev/null
UDID="$(node -e '
  const { result } = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  const wanted = process.argv[2];
  const phones = result.devices.filter((d) =>
    d.hardwareProperties?.platform === "iOS" &&
    (d.hardwareProperties.reality ?? "physical") === "physical" &&
    d.connectionProperties?.pairingState === "paired" &&
    d.connectionProperties.tunnelState !== "unavailable" &&
    (!wanted || d.hardwareProperties.udid === wanted));
  if (phones.length === 1) {
    console.log(phones[0].hardwareProperties.udid);
  } else {
    console.error(phones.length
      ? "More than one iPhone is available. Set IOS_DEVICE to one of:\n" + phones.map((d) => "  " + d.hardwareProperties.udid + "  " + d.deviceProperties?.name).join("\n")
      : "No iPhone found. Unlock it and use the same Wi-Fi as this Mac, or connect the cable.");
    process.exit(1);
  }
' "$TMP/devices.json" "${IOS_DEVICE:-}")"

npx expo prebuild -p ios --clean --no-install
(cd ios && pod install)

LOG="${TMPDIR:-/tmp}/zippyfit-ios-build.log"
echo "Building for iPhone $UDID. The first build takes some minutes. Log: $LOG"
if ! RCT_NO_LAUNCH_PACKAGER=true xcodebuild -workspace ios/ZippyFit.xcworkspace -scheme ZippyFit \
  -configuration Debug -destination "id=$UDID" -derivedDataPath build/ios-device \
  -allowProvisioningUpdates -allowProvisioningDeviceRegistration \
  DEVELOPMENT_TEAM="$TEAM" CODE_SIGN_STYLE=Automatic -quiet build > "$LOG" 2>&1; then
  echo "❌ The iPhone build failed:" >&2
  grep -E "(^|[ :])error:|BUILD FAILED" "$LOG" | sort -u | head -20 >&2 || true
  exit 1
fi

xcrun devicectl device install app --device "$UDID" build/ios-device/Build/Products/Debug-iphoneos/ZippyFit.app

IP="$(ipconfig getifaddr "$(route -n get default | awk '/interface:/{print $2}')" || true)"
METRO_URL="zippyfit://expo-development-client/?url=http%3A%2F%2F${IP}%3A${METRO_PORT}"
if xcrun devicectl device process launch --device "$UDID" --terminate-existing --payload-url "$METRO_URL" "$BUNDLE_ID" > /dev/null 2>&1; then
  echo "✅ ZippyFit is installed and open"
else
  echo "✅ ZippyFit is installed. Unlock the iPhone and open the app."
fi
curl -s --max-time 2 "http://localhost:$METRO_PORT/status" | grep -q running || echo "The app server is not running. Start it with: make mobile-lan"
