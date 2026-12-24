# DES-MEETUP-MOBILE-ADDENDUM-pipeline-phone-build — Phone builds the Workflow app can start

| | |
|---|---|
| **Doc ID** | DES-MEETUP-MOBILE-ADDENDUM-pipeline-phone-build |
| **Version** | v1.3 |
| **Status** | **FOLDED 24-Dec-2026 into DES-MEETUP-MOBILE.md chapter 11, which governs.** This file is kept for its history. Before that: APPROVED when written, 22-Dec-2026 (the owner agreed the decisions in section 1 in chat; v1.1 agreed in chat the same day). |
| **Parent** | DES-MEETUP-MOBILE (baseline); DES-MEETUP-ADDENDUM-staging-pipeline AD-9 and A-21 (the production Android workflow and its Play upload, in `pratheeshku/meetup`); DES-MEETUP-ADDENDUM-IOS-App section 5 (the TestFlight workflow) |
| **Amends** | DES-MEETUP-ADDENDUM-app-update-prompt v1.1 AD-4, in `pratheeshku/meetup` (v1.1 of this addendum, D-3): the latest build is recorded when the store release has gone out, not when the build is made. |
| **Owner / Author** | Pratheesh / Architect (Claude) |
| **Scale Tier** | T1 |
| **Governing documents** | `Enterprise_Design_Principles.md` v1.1, `design-best-practices.md` v1.0 (read in full from sadhana `shared/`) |
| **Tracker** | GSG-18 (Stage 3 of the plan "Automated build and deployment", STR-1). Needed by the Workflow app's phone path (PIP-6). |
| **Changes** | The production Android and iOS builds can be started by the Workflow app through GitHub with no click in between, and each run leaves a result the Workflow app can read. A patch build gets its numbers without a person choosing them. |

## Changelog

| Version | Date | Change |
|---|---|---|
| v1.0 | 22-Dec-2026 | First version. |
| v1.1 | 22-Dec-2026 | OI-1 decided by the owner: a build that only reaches the test track no longer reports itself as the latest build; the report is made when the store release has gone out. Decision 6, PB-07 rewritten, PB-08 added, D-3 added, OI-1 closed; sections 2, 4, 5 and 7 follow. Written after the first build (PR 160) and before any release, so the addendum is edited in place. |
| v1.2 | 22-Dec-2026 | Decision 3 set aside by the owner for now: he stays the required reviewer of `production` and `testflight`, so every run still waits for his approval. PB-02 and D-1 do not apply until he removes the reviewer; OI-3 rewritten as the condition for unattended phone builds. Written after the first real runs on main (Android run 15, iOS run 88), which he approved by hand. |
| v1.3 | 22-Dec-2026 | The owner confirmed that his approval of each phone run is the intended arrangement for the initial phase, not a gap: OI-3 closed, D-4 added. |

## 1. Decisions (owner, 22-Dec-2026)

1. GameOn's phone builds stay on GitHub Actions. The Workflow app starts the existing workflows and reads their result (DES-WORKFLOW C-4, section 2.5).
2. The two production workflows gain a run number input and a result file that states the outcome of the build and of the upload separately.
3. (Set aside in v1.2.) The owner was to be removed as required reviewer of this repository's GitHub environments `production` and `testflight`, so a run does not wait for a click. On 22-Dec-2026, after the first real runs, he decided to keep his approval for now and to leave its removal out of scope. The environments stay, limited to `main`. His standing rule therefore holds: no iOS build, and no production Android build, runs without his approval of that specific run.
4. A patch build takes its numbers by rule: Android `versionCode` plus one, iOS `buildNumber` plus one, and the version name gains or raises a third number (1.14 becomes 1.14.1, then 1.14.2) on both platforms. Feature releases keep version names assigned by the Architect.
5. A build ends at the test track: Play internal testing for Android, TestFlight for iOS. Releasing to store users is not part of this addendum.
6. (v1.1) A build that only reaches the test track does not report itself as the latest build for the update prompt. The report is made when the store release has gone out to users, not when it is submitted: Apple reviews every submission, so submitted can be days before users can get the build. The delay set in Admin then covers the store's own rollout lag, as it does today.

## 2. Scope and Constraints

**In scope:** what this repository provides so that the Workflow app's "Build phone app" and "Upload to test track" blocks can start a production build of a commit of `main` and read what happened.

**Not in scope:**
- The Workflow app's blocks, its GitHub credential, its time limits and its messages (DES-WORKFLOW; PIP-6).
- The "Release to store" block: promotion in Play, App Store submission and review (DES-WORKFLOW 4.5; a later plan item). PB-08 gives it the one thing it will call here.
- Finding out from the stores whether a release has gone out (DES-MEETUP-ADDENDUM-app-update-prompt OI-2, still deferred). Whoever starts the report of PB-08 states it.
- The Workflow app's "update patches" action for this repository, which will call the numbering of PB-05 inside the patch pull request (DES-WORKFLOW 4.5).
- Lock files for Gradle and Ruby gems and pinning the two actions still on a tag (GSG-21; DES-WORKFLOW RL-33).
- The staging release workflow (`staging-release.yml`) and the iOS compile check (`ios-ci.yml`): unchanged. Staging builds keep reporting to the staging API at build time: for staging the test track is where its users get the build.
- Signing keys, store credentials and the store listings: unchanged.

**Facts this rests on** (repository `main` at `30c0126`, read on 22-Dec-2026):

| Fact | Where |
|---|---|
| `android-production-release.yml`: started by hand only (`workflow_dispatch`, no inputs), `main` only, one run at a time. Jobs: build and sign the AAB in environment `production`; create the tag `android-prod-v<versionName>-<versionCode>`; upload the AAB to the Play internal testing track. A failed upload does not fail the run: it is only written to the run summary. | the workflow file |
| The Android version guard refuses a `versionCode` that is not higher than the highest `android-prod-v*` tag, and a tag that already exists. Versions come only from `android/version.properties`; the workflow never changes a number. | the workflow file, `scripts/android-prod-version-guard.sh` |
| `ios-testflight.yml`: started by hand only, one input (`use_frameworks`), environment `testflight`, one run at a time, on the `xcode-27` runner. It archives and uploads to TestFlight in one job; version and build number come from `config/appConfig.json`, and a test keeps the Xcode project defaults in step with it. | the workflow file, `config/__tests__/appConfig.test.ts` |
| Current numbers: Android `versionName` 1.14, `versionCode` 124; iOS `marketingVersion` 1.14, `buildNumber` 69. | `android/version.properties`, `config/appConfig.json` |
| Before v1.1 both workflows reported the new build number to the production API (`POST /app/release-build`), which makes it the pending latest build for the update prompt after a delay. The API accepts the report only from this repository, branch `main` and the GitHub environment `production`. | `scripts/report-release-build.sh`; DES-MEETUP-ADDENDUM-app-update-prompt AD-4, AD-11 |
| The production `environment` is documented as having the owner as required reviewer; for `testflight` the workflow says reviewers may be added. The settings themselves could not be read on 22-Dec-2026. | `docs/RELEASE-ANDROID-PRODUCTION.md`, the workflow headers |
| This repository is public. The last production runs of both workflows were started on 12-Dec-2026 02:20 AM and succeeded. | GitHub, 22-Dec-2026 |

## 3. Behaviour

PB-01 **Started through GitHub's API.** Both production workflows stay `workflow_dispatch` on `main` only. Each takes an optional input `run_number` (digits only). A run started by hand leaves it empty. No other trigger is added.

PB-02 **No click in between (not in force, v1.2).** Once the owner removes the reviewer, a run does not wait for one (decision 3). Until then each run waits for his approval in GitHub, and the Workflow app must treat a run that is waiting for approval as still running, not as failed. Everything else that protects a production build stays: `main` only, the environments and their secrets, one run at a time per workflow, the version guard, the fingerprint check of the signed AAB.

PB-03 **Result file.** Every run that gets past its ref check ends by storing one small result file as a workflow artefact with a fixed name, written by a final job that runs whether the earlier jobs passed, failed or were cancelled. It holds: result version, run number (empty for a hand run), commit, platform, version name, build number, the build's result (`pass` or `fail`), the failed step's name when it failed, the upload's result (`uploaded`, `failed` or `skipped`, with the reason in a few fixed words), for Android the AAB's SHA-256 and the tag created, start and finish times (ISO 8601 UTC). It holds no secret, no token and no store account detail.

PB-04 **Which result counts.** The Workflow app accepts a result only when the artefact exists, parses, and its run number and commit are the ones it asked for. A run with no such artefact is a failed build. The run's own conclusion in GitHub is not enough, because a failed Play upload does not fail the Android run (section 2).

PB-05 **Numbers for a patch build.** One command in this repository sets the numbers for the next patch build by the rule of decision 4, on both platforms at once, and changes nothing else: `android/version.properties`, `config/appConfig.json` and the Xcode project defaults the test keeps in step. It refuses when the files disagree with each other before it starts. It is run inside the pull request that carries the patch, never by a workflow, so the numbers are reviewed and merged like any change and the version guard still holds. The rule "never choose version numbers" in `AGENTS.md` gains this one exception: running this command is not choosing.

PB-06 **Both platforms from one commit.** The Android and iOS runs for one Workflow run build the same commit of `main` and carry the same version name. They are started separately and report separately; one failing does not stop the other.

PB-07 **(v1.1) A build does not report itself as latest.** The production Android workflow and the TestFlight workflow no longer report the build number to the production API. Nothing else in them changes for this.

PB-08 **(v1.1) The report is its own step, made when the store release has gone out.** One workflow, started by hand or through GitHub's API and by nothing else, records one platform's build number as the pending latest build in production, through the same route as before (`POST /app/release-build`, GitHub's identity token, environment `production`, `main` only). Its inputs are the platform and the build number, each checked before use (platform one of two words, build number digits only), and the optional run number. It refuses a build number for which no production build of this repository exists (Android: no `android-prod-v*` tag ends in that number). Like the old step, it never hides its outcome: accepted, refused by the server or not reached is written to the run summary, and a refusal or no answer fails the run, because here the report is the whole purpose of the run. The server's rules are unchanged: it accepts only a higher number, and the value takes effect after the Admin delay. Until the Workflow app's "Release to store" block exists, the owner starts this workflow after he has promoted a build in the stores, or sets the value in Admin as he can today.

## 3.1 Deviations, named

D-1 **A production build without a person's approval (P5 human gates). Not in force while decision 3 is set aside (v1.2).** Until now the gate was the owner's approval of each run. It moves: a run can only start from a commit already merged to `main`, and what a run produces reaches only the internal testing track and TestFlight. The human gate for anything users receive is the Workflow app's phone flag and approval before "Release to store" (DES-WORKFLOW 4.5), and until that block exists, the owner's own promotion in the stores, as today.

D-2 **`AGENTS.md`: "never choose version numbers".** Amended by PB-05 for patch builds only.

D-3 **(v1.1) DES-MEETUP-ADDENDUM-app-update-prompt AD-4** (owner decision of 24-Nov-2026: the pipeline sets Latest build when it builds a release, and it takes effect after a delay). Amended for production: the value is set when the store release has gone out (PB-08), still by a workflow and never by editing code or the database. Reason: once builds are started unattended and stop at the test track, a build-time report would prompt users for a build the store does not offer. What becomes harder: between a store release and the report there is now a step someone must start, until the "Release to store" block does it. The pending value, its delay, Make effective now and Discard in Admin are unchanged. Staging is unchanged.

D-4 **(v1.3) The owner approves each phone build in the initial phase.** DES-WORKFLOW AD-24 treats the test track as the phone apps' staging and makes it automatic; its phone flag governs only the store release. Here the owner also approves every production Android and TestFlight build, through the required reviewer of the two GitHub environments, and he has confirmed this is what he wants for now. Two consequences, accepted by him: a phone build that the Workflow app starts waits in GitHub until he approves it there, so the Workflow app treats such a run as still running and not as failed; and switching the Workflow app's phone flag to automatic later does not remove this approval, which ends only when he removes the reviewer in GitHub.

## 4. Security and Compliance

- **Who can start a build.** Anyone who can start a workflow on `main` of this repository, which is the owner and the Workflow app's GitHub credential. The Workflow app's credential is its own design's matter (DES-WORKFLOW SEC rules); this repository adds no secret for it.
- **Secrets stay in the environments.** Signing keys, the Play service account and the App Store Connect key remain environment secrets, readable only by jobs on `main`. Removing the reviewer does not widen who can read them.
- **The repository is public.** Workflow logs and artefacts of a public repository can be downloaded by anyone. The result file therefore holds nothing that is not already public in the stores or in git (PB-03), and no step prints a secret, a token or the service account's identity. The AAB artefact is already public in this sense today; unchanged.
- **Input checks (P9).** `run_number` is accepted only as digits and is never put into a command as text.
- **Pull requests from forks** cannot start these workflows and receive no secrets; unchanged.
- **The report of PB-08 (v1.1).** It can be started by whoever can start a workflow on `main`, as the builds can. It can only propose a higher latest build for one platform in production; the server decides the effective time. It adds no secret: its identity is GitHub's short-lived token, as before.
- **Sensitive fields:** none.

## 5. Component and Integration Design

| Part | Change |
|---|---|
| `.github/workflows/android-production-release.yml` | PB-01, PB-03: the `run_number` input; a final job that writes and stores the result file, with the Play upload's outcome taken from the upload job. |
| `.github/workflows/ios-testflight.yml` | PB-01, PB-03: the same input and final job. |
| A new script for PB-05, with tests | Sets the next patch numbers on both platforms. |
| (v1.1) Both production workflows; a new workflow for PB-08, with tests of its input checks | The report step and the iOS `latest-build` job leave the build workflows (PB-07). The new workflow makes the report (PB-08) with the existing `scripts/report-release-build.sh` route. |
| `scripts/`, tests | A test of the result file's shape for pass, build failed, upload failed, upload skipped and cancelled. |
| `AGENTS.md`, `docs/ENVIRONMENTS.md`, `docs/INDEX.md`, `docs/RELEASE-ANDROID-PRODUCTION.md` | The input, the result file, PB-05, D-2; the owner steps lose "approve the run". |
| GitHub environment settings | No change for now (v1.2). When the owner takes decision 3 up again: remove the required reviewer from `production` and `testflight`. Not a repository file. |
| App code, signing, store scripts, the staging workflow | No change. |

**What this repository hands to the Workflow app:** two workflows it starts with one input; one artefact per run with a fixed name and the fields of PB-03; PB-04 for which result counts. The result file's version is tracked apart from the app's versions (BP-08); fields are only ever added (P14).

**Failure behaviour at the boundary (P7):**

| Failure | What happens |
|---|---|
| The run does not start, or GitHub is down | No run and no artefact: the Workflow app's own rule for a step that could not run (DES-WORKFLOW 4.8). |
| The build or signing fails | Result `fail` with the step's name; no tag is created (unchanged). |
| The Play upload fails or is skipped | Build `pass`, upload `failed` or `skipped` with the reason. The tag exists, so a retry needs new numbers (PB-05); the AAB artefact can still be uploaded by hand. |
| The TestFlight upload fails | Result `fail` at that step. The build number is spent only if Apple accepted the upload. |
| The run is cancelled or times out | The final job still writes the result with what is known; if even that does not run, PB-04 makes it a failed build. |
| The version guard refuses (numbers not raised) | Result `fail` at the guard, before any build. |
| (v1.1) The report of PB-08 is refused by the server or gets no answer | The run fails and says which; nothing is retried by itself. The update prompt keeps its present value, so users are prompted later, never for a build they cannot get. |
| (v1.1) Nobody starts the report after a store release | Users on older builds are not prompted. The owner sees it in Admin (the latest build is behind the store) and starts the report or sets the value there. |

No scheduled job, no table, no money change is added. The approval that is removed is recorded as D-1.

## 6. Observability and Operability

- The run summary keeps what it shows today and adds the result file's content.
- Times for people in the summary are Singapore time (`22-Dec-2026 09:04 PM`); the result file stores ISO 8601 UTC.
- A hand release works as before, minus the approval click: set the numbers in a pull request, merge, run the workflow.

## 7. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| With no reviewer, a mistaken run produces a production-signed build. | It can only build `main`, only reaches the test tracks, and spends one build number. D-1. |
| Users are prompted to update to a build the store does not offer, because an unattended build reported itself as latest. | Closed by v1.1: PB-07, PB-08. |
| (v1.1) The report is forgotten after a hand release, so the update prompt goes quiet. | The owner steps in `docs/RELEASE-ANDROID-PRODUCTION.md` end with it; the conservative side of the two failures (no prompt, not a wrong prompt). It becomes automatic with the "Release to store" block. |
| iOS builds use paid runner minutes. | The repository is public and the last runs succeeded after the account's allowance ran out on 09-Dec-2026, which suggests these runs are not billed; not verified (OI-2). |
| A patch build's version name (1.14.1) is rejected or shown oddly by a store. | Both stores accept three-part version names; the first patch build is checked on the test tracks before any promotion. |
| The Android and iOS numbers drift apart. | PB-05 sets both at once and refuses when the files disagree. |

## 8. Open Items

| ID | Item | Owner | Blocks |
|---|---|---|---|
| OI-1 | Closed 22-Dec-2026 (v1.1): the owner decided no; the report is made when the store release has gone out (decision 6, PB-07, PB-08). | Owner | Nothing |
| OI-2 | Whether runs on the `xcode-27` runner are billed for this public repository. | Architect | Nothing |
| OI-3 | Closed 22-Dec-2026 (v1.3). The owner is the approver of every production and TestFlight run in the initial phase, by his decision; see D-4 for what that means for the Workflow app. | Owner | Nothing |

## 9. Principles check

P1 no value is hardcoded beyond what the workflows already hold. P4 section 6. P5 D-1; a run is safe to start again because the guard refuses spent numbers, and the report of PB-08 is safe to repeat because the server accepts only a higher number. P7 section 5. P8 a build is of one named commit; lock files are GSG-21. P9, P10 section 4. P13 the result file's shapes and the numbering command are tested. P14 result fields are only added. P2, P3, P6, P11, P12, P15, P16, P17: not touched by this change.
