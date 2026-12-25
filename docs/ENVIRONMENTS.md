# Environments
Paths, hosts and commands only. No secrets, keys or passwords here. Prefix every command you give with the machine name and `cd <path> && pwd`.

## MacBook (Apple Silicon): where mobile work happens
- Repo: `~/Developer/meetup-mobile`. Backend repo is separate: `~/meetup` (on the AWS host, not on the Mac).
- Needs Node `^20.19.4 || ^22.13.0 || ^24.3.0 || >=25` (react-native 0.86.3), Android SDK for Android runs, Xcode for iOS.
- Disk is nearly full: do not create clones or folders unless essential.
- Release signing: `android/key.properties` is local only and never committed. The upload key and its `key.properties` are in `~/secure/meetup/android-upload/`, outside the repo; `scripts/build-release-aab.sh` reads them there, and an exported `KEY_PROPERTIES_FILE` overrides the path.
- API target: set once in `config/env.ts` (`ENV.API_BASE_URL`). Leave `API_BASE_URL` in `.env` unset unless overriding. Production is https://meetupaws.duckdns.org.

## Hetzner server
- Checkout for agent work on this repo: `/root/meetup-mobile`. Scratch files go in its git-ignored `.tmp/`.

## CI (GitHub Actions, `.github/workflows/`)
- `android-production-release.yml` and `ios-testflight.yml`: the production builds (manual start or GitHub's API, `main` only). Android ends at Play internal testing, iOS at TestFlight.
  - Optional input `run_number`: the Workflow app's run number, digits only. Leave it empty when you start a run by hand; anything but digits stops the run before the build.
  - Result: every run that gets past its first job stores the artefact `phone-build-result` (one file, `phone-build-result.json`, kept 30 days) with the build's result and the upload's result stated separately. Read this and not the run's own colour: a failed Play upload does not fail the run. Fields: `scripts/write-phone-build-result.py`. The file is public, like everything a run of this repository stores.
- `report-store-release.yml` (`Report store release`; manual start or GitHub's API, `main` only, environment `production`, one run at a time): records one platform's build number as the pending latest build in production, for the update prompt. Start it when a store release has gone out to users; the production builds do not report anything themselves. Needs no secret.
  - Inputs: `platform` (`android` or `ios`), `build_number` (digits only), optional `run_number` (digits only, the Workflow app's). An Android number needs a tag `android-prod-v<versionName>-<build_number>`; an iOS number is not checked against past builds.
  - The run fails when the server refuses the report or does not answer; the run summary says which.
- `ios-ci.yml`, `label-scan.yml`, `staging-release.yml` (manual; input platform both/android/ios; builds the staging apps `org.duckdns.meetups.staging` for Play internal testing and TestFlight, pointing at the staging API).

## Opening the built app for the user manual (`docs/user-manual/`)
- Confirm a page of the manual on the staging app `org.duckdns.meetups.staging`, installed from Play internal testing (Android) or TestFlight (iOS) after a `staging-release.yml` run, with made-up accounts on the staging server. Or run the app on the MacBook: `npm run android` / `npm run ios`, with `API_BASE_URL` in `.env` set to the staging server. Never use production data.
- The staging server can hold changed labels. The manual uses the default words, so compare a name that differs with `src/labels/defaultLabels.ts`.
- A cloud container cannot open the built app: it has no `/dev/kvm` for an emulator and no macOS. A page written there keeps the line `> Not confirmed on the screen.` until someone opens it as above and removes the line.

## Lock files (how to refresh them: AGENTS.md, "Lock files")
- `package-lock.json` (npm), `ios/Podfile.lock` (pods), `Gemfile.lock` (Ruby gems of the iOS builds).
- Gradle: `android/settings-buildscript-gradle.lockfile` and `android/buildscript-gradle.lockfile` (the build's plugins), `android/app/` (the app), `android/locks/<module>/` (each autolinked React Native library). The rules are in `android/gradle/dependency-locking.gradle`.
- Play upload script (Python): `scripts/requirements-play-upload.txt`, the full lock with hashes, made from the three direct libraries in `scripts/requirements-play-upload.in`. Installed by `android-production-release.yml` and `staging-release.yml`.

## Backend environments
- The API runs on the AWS host described in `~/meetup/docs/ENVIRONMENTS.md`. Production mobile builds point at https://meetupaws.duckdns.org. A separate staging server exists at https://meetupstg.duckdns.org (staging env file and release steps: `~/meetup/docs/ENVIRONMENTS.md`); the staging apps point at it.

## Rules
- Release builds: `npm run build:aab` bumps `versionCode` every run. Commit the bump immediately, or build with `SKIP_VERSION_BUMP=1`.
- Verify backend behaviour with curl against the public URL, not localhost.
