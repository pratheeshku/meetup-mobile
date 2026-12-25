# Meetup Mobile (GameonSG)

React Native app (bare workflow, TypeScript) for creating and joining sports games, groups and tournaments. It consumes the Meetup backend API, which lives in a separate repo: `~/meetup` (backend + web). Android is the main target; iOS is covered by docs/DES-MEETUP-ADDENDUM-IOS-App.md.

## Commands (state the machine, then `cd ~/Developer/meetup-mobile && pwd`, in every command you give; see docs/ENVIRONMENTS.md)
- Test: while working, only the test files of the modules you changed, once: `npx jest <test files>`. Never the full suite while working; the full suite (`npx jest`) runs once, at release close, when the brief has a release-close task.
- Lint: `npm run lint`. Type-check: `npx tsc --noEmit`. Labels: `npm run check:labels`.
- Run: `npm run android` (emulator or device) or `npm run ios`.
- Release AAB: `npm run build:aab`. It bumps `versionCode` on every run; to keep a manually set value use `SKIP_VERSION_BUMP=1 npm run build:aab`.
- Numbers of a patch build: `python3 scripts/set-patch-version.py`, once, inside the pull request that carries the patch. It sets Android and iOS together (1.14 becomes 1.14.1, then 1.14.2; both build numbers plus one) and refuses when the version files disagree. Never run it from a workflow.
- Lock files: refresh in the same pull request as a deliberate version change, never to make a failing build pass. Commit every changed lock file.
  - Gradle (after changing a version in `android/`, or an npm package with Android code; needs `npm ci`, JDK 17 and the Android SDK): `cd android && ./gradlew resolveAllConfigurations --write-locks`. The same command without `--write-locks` checks the committed files. Locking is strict: a build fails on any version the lock files do not hold. A new or removed autolinked library adds or removes a folder in `android/locks/` (delete the folder of a removed one).
  - Ruby gems (after changing `Gemfile`, or for a newer gem): `bundle lock --update <gem>` (`bundle lock` alone after a `Gemfile` change), with the Bundler version named at the end of `Gemfile.lock`. Keep the platforms `arm64-darwin` and `ruby`. The iOS workflows install exactly from it.
  - Play upload libraries (after changing a version in `scripts/requirements-play-upload.in`; needs `uv`): `uv pip compile --generate-hashes --python-version 3.14 --python-platform linux scripts/requirements-play-upload.in -o scripts/requirements-play-upload.txt`. It keeps every other locked version unless the change needs a newer one. Never edit the `.txt` by hand. Both Android upload workflows install exactly from it, with hash checking.
- Migrate: not applicable (no local database).

## Modules under `src/`
api (Axios client, correlation IDs, auth event bus) · auth · storage (Keychain tokens) · navigation (Auth/App stacks, tabs) · screens · components · hooks · notifications (FCM) · onboarding · sports · labels · theme · diagnostics · types · utils · test-utils. `config/` holds environment config (no secrets). Zero sibling imports between `src/api`, `src/storage` and `src/notifications` beyond documented dependencies.

## Hard rules
- Main holds only released or release-ready work. A release is built on its own branch (`release/<name>`): task PRs go into that branch, never into main, and it merges to main once, at release close. Design documents and addenda go straight to main.
- The backend contract comes from `~/meetup`. Do not invent endpoints or fields. If one is missing, stop and ask.
- Never commit secrets: `android/key.properties`, `google-services.json`, any populated `.env`.
- `docs/` holds the governing baselines. Do not edit it during implementation; report drift in your implementation report. Never choose version numbers. One exception, for patch builds only: running `scripts/set-patch-version.py` is not choosing, because its rule sets the numbers (DES-MEETUP-MOBILE-ADDENDUM-pipeline-phone-build PB-05).
- The approved design doc is the source of truth. A CRITICAL/HIGH gap means a Blocked Report, not an invented solution.
- GitHub Actions are pinned by full commit, with the version as a trailing comment (`uses: actions/checkout@<commit> # v7.0.1`), in every workflow file. Never by tag or branch.
- Tokens live in Keychain only, never AsyncStorage or logs.
- One correlation ID (UUIDv4) per logical user action via `withCorrelationId()`, not per HTTP call.
- Role and permission checks in the UI are UX only; the backend is the authority. Never recompute anything the backend returns (for example standings).
- Theme tokens only: no literal colours. Fixed-size boxes for any icon-plus-text row.
- UI work must match its board. If the board and the design doc disagree, or no board exists, stop and ask. Do not invent.
- Never self-certify. Reports carry raw test output, coverage delta and screenshots next to the board.
- Stay inside your task ID. No conformance review or testing-agent dispatch unless the owner asks.

## Read before acting (open the file when the trigger matches)
| When you are about to... | Read first |
|---|---|
| Give or run any command, path, build or release step | docs/ENVIRONMENTS.md |
| Debug a crash, failing test, build or API problem | docs/DEBUG-FAQ.md |
| Add a dependency, touch native config, tests or env handling | docs/STACK-GOTCHAS.md |
| Build or change a feature (task ID) | docs/INDEX.md, then the DES addendum and the brief in `~/meetup/docs/briefs/` for that task |
| Build or change any screen, form or navigation | docs/INDEX.md, section "Design reference (UI)": open the matching board (png for look, html for sizes) before writing UI |
| Build or change profile stats (Played, Won, Hosted), game or tournament status chips, the Upcoming games count or list, the Games list filter, past-date validation, or anything after a game's end time | docs/DES-MEETUP-ADDENDUM-closure-report.md (approved 2026-10-20; the source of truth) |
| Build or change Accept, Decline, Join or Withdraw on a game or tournament, the Declined state, the organizer response list, or the invitation push buttons | docs/DES-MEETUP-ADDENDUM-decline-response.md (approved 2026-10-20; the source of truth) |
| Change anything a person sees (a screen, a label, a message) | docs/user-manual/README.md: change the manual in the same pull request, then run its check, `npx jest __tests__/userManual.test.ts` |
| Check what a requirement or design says | docs/INDEX.md |
| Need a doc's amendment history | docs/CHANGELOG-DOCS.md |

## Code index (use before opening source)
This repository has a generated index of its code on the `code-index` branch.
1. Refresh the local copy: `mkdir -p .code-index && git fetch -q origin code-index && git archive FETCH_HEAD | tar -x -C .code-index`
2. Read `.code-index/STAMP`. Files changed since that commit are not covered: read source for those.
3. Find the symbol, table or route by searching `.code-index/` by its path. The folder is
   git-ignored, so search tools skip it unless given the path, for example
   `grep -rn "<name>" .code-index/`. With no name to search, start at `.code-index/INDEX.md`.
4. Open only the file and line range the index gives. Do not read a source file of more than
   150 lines in full before checking the index.
5. Never edit `.code-index/` or the `code-index` branch. CI rebuilds it after every merge to main.

Library impact is configured in `.index-core.toml` by `entry_files` (`index.js`, `App.tsx`: start-up files outside `src`) and `test_tools` (jest and its helpers). `sadhana_vendor` is not set: the one sadhana package is recognised by its npm scope.
