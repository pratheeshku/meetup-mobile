#!/usr/bin/env bash
# Checks the platform and the build number a store release is reported with, before anything is sent
# (DES-MEETUP-MOBILE-ADDENDUM-pipeline-phone-build PB-08). Used by .github/workflows/report-store-release.yml.
#
# PLATFORM and BUILD_NUMBER come from the environment only; a value of the wrong form is never printed.
# Android: the tags android-prod-v<versionName>-<versionCode> are the record of the production builds, so a number no
# tag ends in is refused (needs all tags locally, checkout with fetch-depth 0). iOS builds leave no tag to check.
set -euo pipefail

fail() {
  echo "::error::$*"
  exit 1
}

platform="${PLATFORM:-}"
build="${BUILD_NUMBER:-}"

case "$platform" in
  android | ios) ;;
  *) fail "platform must be android or ios." ;;
esac
[[ "$build" =~ ^[1-9][0-9]*$ ]] || fail "build_number must be digits only, with no zero in front."

if [ "$platform" = "android" ] && [ -z "$(git tag -l "android-prod-v*-$build")" ]; then
  fail "No production Android build has the number $build (no tag android-prod-v<version>-$build)."
fi
