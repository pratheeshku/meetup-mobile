#!/usr/bin/env bash
# Manual iOS signing for the GitHub Actions iOS jobs (staging-release.yml job "ios" and
# ios-testflight.yml). Both workflows call this one script so a signing change is made once.
#
# Signing uses ONE stored Apple Distribution certificate and ONE stored App Store provisioning
# profile per bundle id. Nothing asks Apple for a certificate, so the account's certificate cap is
# never hit. The App Store Connect API key is used only for the upload (export) step.
#
# Usage (GitHub Actions, macOS runner only):
#   scripts/ios-signing.sh install
#     env in:  IOS_DIST_CERT_P12_B64   base64 .p12 (Apple Distribution certificate + private key)
#              IOS_DIST_CERT_PASSWORD  password of that .p12
#              IOS_PROFILE_B64         base64 App Store .mobileprovision for IOS_BUNDLE_ID
#              APPLE_TEAM_ID           Apple Developer Team ID
#              IOS_BUNDLE_ID           bundle id this run builds (read from the Xcode project)
#              RUNNER_TEMP, GITHUB_ENV
#     env out (appended to GITHUB_ENV): IOS_SIGNING_KEYCHAIN, IOS_PROFILE_NAME, IOS_PROFILE_UUID
#   scripts/ios-signing.sh cleanup
#     Deletes the temporary keychain and the installed profile. Safe to run when install never ran.
#
# Fails with an ::error:: line when the profile is for another app id, is expired, or does not
# contain the imported certificate. No secret, password or decoded file content is ever printed.
set -euo pipefail

PROFILE_DIRS=(
  "$HOME/Library/MobileDevice/Provisioning Profiles"
  # Xcode 16 and later read installed profiles from here.
  "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
)

fail() {
  echo "::error::$1"
  exit 1
}

b64_decode_to() {
  # $1 = name of the env var holding base64, $2 = output path. Reads the value from the
  # environment so it never appears on a command line.
  B64_VAR="$1" python3 -c 'import base64, os, sys; sys.stdout.buffer.write(base64.b64decode(os.environ[os.environ["B64_VAR"]]))' > "$2"
}

install() {
  for name in IOS_DIST_CERT_P12_B64 IOS_DIST_CERT_PASSWORD IOS_PROFILE_B64 APPLE_TEAM_ID IOS_BUNDLE_ID RUNNER_TEMP GITHUB_ENV; do
    if [ -z "${!name:-}" ]; then
      fail "ios-signing.sh install: $name is empty."
    fi
  done

  umask 077
  local keychain="$RUNNER_TEMP/gameon-signing.keychain-db"
  local p12="$RUNNER_TEMP/gameon-dist-cert.p12"
  local profile_raw="$RUNNER_TEMP/gameon-profile.mobileprovision"
  local profile_plist="$RUNNER_TEMP/gameon-profile.plist"
  local keychain_password
  keychain_password="$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')"
  echo "::add-mask::$keychain_password"
  echo "::add-mask::$IOS_DIST_CERT_PASSWORD"
  # Record the keychain path first, so cleanup finds it even if a later line fails.
  echo "IOS_SIGNING_KEYCHAIN=$keychain" >> "$GITHUB_ENV"

  # 1. Temporary keychain: default, unlocked, on the search list.
  security create-keychain -p "$keychain_password" "$keychain"
  security set-keychain-settings -lut 21600 "$keychain"
  security unlock-keychain -p "$keychain_password" "$keychain"
  local existing=()
  while IFS= read -r line; do
    line="${line#"${line%%[![:space:]]*}"}"
    line="${line#\"}"; line="${line%\"}"
    if [ -n "$line" ] && [ "$line" != "$keychain" ]; then existing+=("$line"); fi
  done < <(security list-keychains -d user)
  security list-keychains -d user -s "$keychain" ${existing[@]+"${existing[@]}"}
  security default-keychain -d user -s "$keychain"

  # 2. Import the Apple Distribution certificate and its private key; codesign may use the key.
  b64_decode_to IOS_DIST_CERT_P12_B64 "$p12"
  if ! security import "$p12" -k "$keychain" -f pkcs12 -P "$IOS_DIST_CERT_PASSWORD" \
      -T /usr/bin/codesign -T /usr/bin/security > /dev/null; then
    rm -f "$p12"
    fail "IOS_DIST_CERT_P12_B64 could not be imported (not a .p12, or IOS_DIST_CERT_PASSWORD is wrong)."
  fi
  rm -f "$p12"
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$keychain_password" "$keychain" > /dev/null

  # SHA-1 of every Apple Distribution identity now in the temporary keychain.
  local identity_hashes
  identity_hashes="$(security find-identity -p codesigning "$keychain" \
    | awk '/"Apple Distribution: / {print toupper($2)}' | sort -u)"
  if [ -z "$identity_hashes" ]; then
    fail "IOS_DIST_CERT_P12_B64 holds no Apple Distribution certificate with its private key."
  fi

  # 3. Decode the provisioning profile and read its facts.
  b64_decode_to IOS_PROFILE_B64 "$profile_raw"
  if ! security cms -D -i "$profile_raw" -o "$profile_plist" 2> /dev/null; then
    rm -f "$profile_raw" "$profile_plist"
    fail "The provisioning profile secret is not a valid .mobileprovision file."
  fi
  local facts
  facts="$(IDENTITY_HASHES="$identity_hashes" python3 - "$profile_plist" <<'PY'
import datetime, hashlib, os, plistlib, sys
with open(sys.argv[1], "rb") as f:
    p = plistlib.load(f)
ents = p.get("Entitlements") or {}
teams = p.get("TeamIdentifier") or [""]
expiry = p.get("ExpirationDate")
now = datetime.datetime.now(datetime.timezone.utc)
if isinstance(expiry, datetime.datetime) and expiry.tzinfo is None:
    expiry = expiry.replace(tzinfo=datetime.timezone.utc)
wanted = set(h for h in os.environ["IDENTITY_HASHES"].split() if h)
certs = set(hashlib.sha1(c).hexdigest().upper() for c in p.get("DeveloperCertificates") or [])
print("NAME=" + str(p.get("Name", "")))
print("UUID=" + str(p.get("UUID", "")))
print("TEAM=" + str(teams[0]))
print("APPID=" + str(ents.get("application-identifier", "")))
print("EXPIRES=" + (expiry.strftime("%Y-%m-%d") if isinstance(expiry, datetime.datetime) else ""))
print("EXPIRED=" + ("yes" if not isinstance(expiry, datetime.datetime) or expiry <= now else "no"))
print("HAS_CERT=" + ("yes" if wanted & certs else "no"))
PY
)"
  rm -f "$profile_plist"
  local name uuid team appid expires expired has_cert
  name="$(printf '%s\n' "$facts" | sed -n 's/^NAME=//p')"
  uuid="$(printf '%s\n' "$facts" | sed -n 's/^UUID=//p')"
  team="$(printf '%s\n' "$facts" | sed -n 's/^TEAM=//p')"
  appid="$(printf '%s\n' "$facts" | sed -n 's/^APPID=//p')"
  expires="$(printf '%s\n' "$facts" | sed -n 's/^EXPIRES=//p')"
  expired="$(printf '%s\n' "$facts" | sed -n 's/^EXPIRED=//p')"
  has_cert="$(printf '%s\n' "$facts" | sed -n 's/^HAS_CERT=//p')"

  local expected_appid="$APPLE_TEAM_ID.$IOS_BUNDLE_ID"
  if [ -z "$name" ] || [ -z "$uuid" ]; then
    rm -f "$profile_raw"
    fail "The provisioning profile has no Name or UUID."
  fi
  if [ "$team" != "$APPLE_TEAM_ID" ] || [ "$appid" != "$expected_appid" ]; then
    rm -f "$profile_raw"
    fail "Provisioning profile '$name' is for application-identifier '$appid', expected '$expected_appid' (APPLE_TEAM_ID.$IOS_BUNDLE_ID)."
  fi
  if [ "$expired" != "no" ]; then
    rm -f "$profile_raw"
    fail "Provisioning profile '$name' expired on ${expires:-an unknown date}. Create a new App Store profile and update the secret."
  fi
  if [ "$has_cert" != "yes" ]; then
    rm -f "$profile_raw"
    fail "Provisioning profile '$name' does not contain the Apple Distribution certificate from IOS_DIST_CERT_P12_B64. Regenerate the profile with that certificate."
  fi

  # 4. Install the profile as <UUID>.mobileprovision.
  local dir
  for dir in "${PROFILE_DIRS[@]}"; do
    mkdir -p "$dir"
    cp "$profile_raw" "$dir/$uuid.mobileprovision"
  done
  rm -f "$profile_raw"

  {
    echo "IOS_PROFILE_NAME=$name"
    echo "IOS_PROFILE_UUID=$uuid"
  } >> "$GITHUB_ENV"
  echo "Signing ready: Apple Distribution certificate imported; profile '$name' ($uuid) for $IOS_BUNDLE_ID, expires $expires."
}

cleanup() {
  local keychain="${IOS_SIGNING_KEYCHAIN:-}"
  if [ -n "$keychain" ] && [ -e "$keychain" ]; then
    security delete-keychain "$keychain" || true
  fi
  local login="$HOME/Library/Keychains/login.keychain-db"
  if [ -e "$login" ]; then
    security default-keychain -d user -s "$login" || true
  fi
  local uuid="${IOS_PROFILE_UUID:-}"
  if [ -n "$uuid" ]; then
    local dir
    for dir in "${PROFILE_DIRS[@]}"; do
      rm -f "$dir/$uuid.mobileprovision"
    done
  fi
  rm -f "${RUNNER_TEMP:-/nonexistent}/gameon-dist-cert.p12" \
    "${RUNNER_TEMP:-/nonexistent}/gameon-profile.mobileprovision" \
    "${RUNNER_TEMP:-/nonexistent}/gameon-profile.plist"
  echo "Signing keychain and provisioning profile removed."
}

case "${1:-}" in
  install) install ;;
  cleanup) cleanup ;;
  *) fail "usage: scripts/ios-signing.sh <install|cleanup>" ;;
esac
