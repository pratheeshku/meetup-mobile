# Release the production Android app (owner steps)

CI builds and signs the production bundle (AAB) and uploads it to the Play internal testing track. Promotion to production users stays yours, by hand in the Play Console. Workflow: `.github/workflows/android-production-release.yml` (manual, `main` only, environment `production`). Design: `DES-MEETUP-ADDENDUM-staging-pipeline` (AD-9, OI-3, A-21) in the backend repo and `DES-MEETUP-MOBILE-ADDENDUM-pipeline-phone-build` here.

## One-time setup
1. In GitHub, open Settings, Environments, `production` of this repository.
2. Add these four secrets (names only here; never paste values into issues, chats or files):
   - `ANDROID_KEYSTORE_B64` (the upload keystore, base64)
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_GOOGLE_SERVICES_JSON_B64` (the `google-services.json` that has clients for both `org.duckdns.meetups` and `org.duckdns.meetups.staging`, base64)
3. Optional: add `ANDROID_KEY_PASSWORD` if the key password differs from the keystore password. If you leave it out, the keystore password is used for both.
4. For the automatic upload: add `PLAY_SERVICE_ACCOUNT_JSON_B64` (the production Play service account key, base64). Without it the build still works and the upload is skipped.
5. Check that the `production` environment is limited to the `main` branch (the same for `testflight`). The owner is the required reviewer of both for now (addendum v1.2, decision 3 set aside), so every run waits for his approval in GitHub before it builds; approve it on the run's page.

## Each release
1. For a patch build, run `python3 scripts/set-patch-version.py` in the pull request that carries the patch: it sets the next numbers for Android and iOS. For a feature release, the architect assigns the new `versionName` and `versionCode`. In a pull request, set them in `android/version.properties` (and the iOS values in `config/appConfig.json` if the iOS app ships too). The `versionCode` must be higher than the last one released.
2. Merge the pull request into `main`.
3. In GitHub, open Actions, `Android production release`, Run workflow, branch `main`. Leave `run_number` empty: it is for the Workflow app.
4. Wait for it to finish. The run summary shows the version, the guard decision, the signing certificate fingerprint (SHA-256) and, last, the result file.
5. Compare the certificate fingerprint in the run summary with the upload key fingerprint in the Play Console (App integrity, App signing, Upload key certificate). If they differ, stop and do not promote or upload anything.
6. Read `upload_result` in the result file. `uploaded`: the build is on the internal testing track. `failed` or `skipped`: `upload_reason` says why; download the artefact `android-production-<versionName>-<versionCode>` from the run page (kept 30 days), unzip it to get `app-production-release.aab`, and upload that by hand to internal testing in the Play Console.
7. Promote to production users by hand in the Play Console when you are satisfied.
8. After you have promoted the build to users, start the report workflow (or set the value in Admin): Actions, `Report store release`, Run workflow, branch `main`, platform `android`, the `versionCode` as `build_number`. Until then users on older builds get no update prompt, because the build itself reports nothing. The run is red when the report was not accepted, and its summary says why.

iOS: building ends at TestFlight, and you submit the build to the App Store yourself. After Apple has approved it and you have released the build to users, start the report workflow (or set the value in Admin), with platform `ios` and the iOS build number.

## The result file
Every run that gets past its first job stores the artefact `phone-build-result` (`phone-build-result.json`, kept 30 days), also when the build failed or was cancelled. The run's own green tick is not enough: a failed Play upload does not fail the run.
- `build_result`: `pass` or `fail`, with the step in `failed_step` when it failed.
- `upload_result`: `uploaded`, `failed` or `skipped`, with the reason in `upload_reason`.
- `tag`: the git tag that was created, empty (`null`) when none was.
- Also the run number, commit, version name, build number, the bundle's SHA-256 and the start and finish times (UTC in the file, Singapore time in the run summary).
- The iOS workflow stores the same file without the bundle's SHA-256 and the tag. There a failed TestFlight upload is a failed build, because building and uploading are one job.

## Good to know
- The workflow creates the git tag `android-prod-v<versionName>-<versionCode>` only after the bundle is built, signed, verified and stored. A failed or cancelled run creates no tag.
- Running it again for a version that already has a tag fails on purpose. Take new numbers (step 1) instead of editing or deleting tags.
- The workflow never changes a version number by itself.
