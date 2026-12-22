# Full suite run: release/auto-build-stage-3 (GSG-18, GSG-21)

- Commit tested: `68d65b21634b7d16e20da18fe9c9b4e118c617e7`, the head of `release/auto-build-stage-3`.
- Run: 22-Dec-2026 02:31 PM to 02:49 PM, Singapore time.
- Each command was run once, in this order. No code, test, version number or lock file was changed.

| # | Command | Where | Start (Singapore time) | Exit code | Passed | Failed | Skipped |
|---|---|---|---|---|---|---|---|
| 1 | `npm ci` | cloud container | 22-Dec-2026 02:31 PM | 0 | 1,036 packages installed | 0 | n/a |
| 2 | `npx jest` | cloud container | 22-Dec-2026 02:32 PM | 0 | 3,941 tests, 301 suites | 0 | 0 |
| 3 | `npm run lint` | cloud container | 22-Dec-2026 02:33 PM | 0 | no problem reported | 0 errors, 0 warnings | n/a |
| 4 | `npx tsc --noEmit` | cloud container | 22-Dec-2026 02:33 PM | 0 | no output | 0 errors | n/a |
| 5 | `npm run check:labels` | cloud container | 22-Dec-2026 02:33 PM | 0 | 374 files, 2,235 default labels | 0 | n/a |
| 6 | `python3 -B -m unittest discover -s scripts/tests -v` | cloud container | 22-Dec-2026 02:33 PM | 0 | 70 tests | 0 | 0 |
| 7 | `cd android && ./gradlew resolveAllConfigurations --no-daemon --console=plain` | Hetzner server | 22-Dec-2026 02:48 PM | 0 | 24 modules resolved (root, app, 22 libraries) | 0 | n/a |

## Environment
- Commands 1 to 6: Linux cloud container, Node 22.24.0, npm 10.9.9, Python 3.13.18.
- Command 7: `/root/meetup-mobile` on the Hetzner server at the same commit, in a throwaway container of the image `akpm-android-build:latest` (JDK 17), without `--write-locks`. The working tree was clean afterwards, so no lock file was written.

## Raw output

### 1. `npm ci`

```text
npm warn deprecated rimraf@3.0.2: Rimraf versions prior to v4 are no longer supported
npm warn deprecated text-encoding@0.7.0: no longer maintained
npm warn deprecated inflight@1.0.6: This module is not supported, and leaks memory. Do not use it. Check out lru-cache if you want a good and tested way to coalesce async requests by a key value, which is much more comprehensive and powerful.
npm warn deprecated glob@7.2.3: Old versions of glob are not supported, and contain widely publicized security vulnerabilities, which have been fixed in the current version. Please update. Support for old versions may be purchased (at exorbitant rates) by contacting i@izs.me
npm warn deprecated @humanwhocodes/config-array@0.13.0: Use @eslint/config-array instead
npm warn deprecated @humanwhocodes/object-schema@2.0.3: Use @eslint/object-schema instead
npm warn deprecated uuid@7.0.3: uuid@10 and below is no longer supported.  For ESM codebases, update to uuid@latest.  For CommonJS codebases, use uuid@11 (but be aware this version will likely be deprecated in 2028).
npm warn deprecated eslint@8.57.1: This version is no longer supported. Please see https://eslint.org/version-support for other options.

added 1036 packages, and audited 1037 packages in 1m

188 packages are looking for funding
  run `npm fund` for details

45 vulnerabilities (6 low, 15 moderate, 21 high, 3 critical)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
npm notice
npm notice New major version of npm available! 10.9.9 -> 12.2.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
npm notice To update run: npm install -g npm@12.2.3
npm notice
```

### 2. `npx jest`

```text
PASS src/screens/__tests__/EventDetailScreen.test.tsx (12.599 s)
  ● Console

    console.warn
      Clipboard has been extracted from react-native core and will be removed in a future release. It can now be installed and imported from '@react-native-clipboard/clipboard' instead of 'react-native'. See https://github.com/react-native-clipboard/clipboard

      984 |
      985 |   it('Copy Link copies the app share URL (FEEDBACK-001 AD-6) and shows the confirmation toast', async () => {
    > 986 |     const setStringSpy = jest.spyOn(Clipboard, 'setString');
          |                                     ^
      987 |     const root = await mount(rawEvent({ organizer_id: 'user-me' }), CONFIG);
      988 |
      989 |     await pressLabelled(root, 'Share app link');

      at warn (node_modules/react-native/Libraries/Utilities/warnOnce.js:27:11)
      at Object.warnOnce [as Clipboard] (node_modules/react-native/index.js:218:5)
      at Object.Clipboard (src/screens/__tests__/EventDetailScreen.test.tsx:986:37)
      at asyncGeneratorStep (node_modules/@babel/runtime/helpers/asyncToGenerator.js:3:17)
      at _next (node_modules/@babel/runtime/helpers/asyncToGenerator.js:17:9)
      at node_modules/@babel/runtime/helpers/asyncToGenerator.js:22:7
      at Object.<anonymous> (node_modules/@babel/runtime/helpers/asyncToGenerator.js:14:12)

PASS src/screens/__tests__/TournamentTabBodies.test.tsx (12.682 s)
PASS src/screens/__tests__/TournamentWizardScreen.test.tsx
PASS src/screens/__tests__/CreateGameScreen.test.tsx
PASS src/screens/__tests__/ProfileScreen.test.tsx
PASS src/screens/__tests__/TournamentRegistrationFlow.test.tsx
PASS src/screens/__tests__/TournamentDetailV2.test.tsx
PASS src/components/__tests__/ForceUpdateGate.test.tsx
PASS src/screens/__tests__/HomeScreen.test.tsx (19.697 s)
PASS src/utils/__tests__/tournamentWizard.test.ts
PASS src/notifications/__tests__/pushActions.test.ts
PASS src/components/user/__tests__/UserMenu.test.tsx
PASS src/screens/__tests__/TournamentFixturesSetup.test.tsx
PASS src/screens/__tests__/TournamentParticipantsPayments.test.tsx
PASS src/utils/__tests__/tournamentTabs.test.ts
PASS src/components/home/__tests__/homeComponents.test.tsx
PASS src/screens/__tests__/VenuePayloadContracts.test.tsx
PASS src/screens/__tests__/AccessActionNotFound.test.tsx
PASS src/api/__tests__/events.test.ts
PASS src/screens/__tests__/NotificationHistoryScreen.test.tsx
PASS src/screens/__tests__/TournamentWizardPolish.test.tsx
PASS src/screens/__tests__/GamesScreen.test.tsx
PASS src/screens/__tests__/OnboardingScreen.test.tsx
PASS src/notifications/eventNotificationHandler.test.ts
PASS src/screens/__tests__/LegacyVenuePayloadContracts.test.tsx
PASS src/hooks/__tests__/useHomeGreeting.test.tsx
PASS src/utils/__tests__/gameLists.test.ts
PASS src/components/__tests__/UserSearchPicker.test.tsx
  ● Console

    console.error
      An update to UserSearchPicker inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      185 |             defaultCache.current = Array.isArray(found) ? found : [];
      186 |           }
    > 187 |           setResults(Array.isArray(found) ? found : []);
          |           ^
      188 |           setHasSearched(true);
      189 |           setIsSearching(false);
      190 |         },

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setResults (src/components/UserSearchPicker.tsx:187:11)

    console.error
      An update to UserSearchPicker inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      186 |           }
      187 |           setResults(Array.isArray(found) ? found : []);
    > 188 |           setHasSearched(true);
          |           ^
      189 |           setIsSearching(false);
      190 |         },
      191 |         () => {

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setHasSearched (src/components/UserSearchPicker.tsx:188:11)

    console.error
      An update to UserSearchPicker inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      187 |           setResults(Array.isArray(found) ? found : []);
      188 |           setHasSearched(true);
    > 189 |           setIsSearching(false);
          |           ^
      190 |         },
      191 |         () => {
      192 |           if (thisSearch !== latestSearch.current) {

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setIsSearching (src/components/UserSearchPicker.tsx:189:11)

    console.error
      An update to UserSearchPicker inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      185 |             defaultCache.current = Array.isArray(found) ? found : [];
      186 |           }
    > 187 |           setResults(Array.isArray(found) ? found : []);
          |           ^
      188 |           setHasSearched(true);
      189 |           setIsSearching(false);
      190 |         },

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setResults (src/components/UserSearchPicker.tsx:187:11)

    console.error
      An update to UserSearchPicker inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      186 |           }
      187 |           setResults(Array.isArray(found) ? found : []);
    > 188 |           setHasSearched(true);
          |           ^
      189 |           setIsSearching(false);
      190 |         },
      191 |         () => {

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setHasSearched (src/components/UserSearchPicker.tsx:188:11)

    console.error
      An update to UserSearchPicker inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      187 |           setResults(Array.isArray(found) ? found : []);
      188 |           setHasSearched(true);
    > 189 |           setIsSearching(false);
          |           ^
      190 |         },
      191 |         () => {
      192 |           if (thisSearch !== latestSearch.current) {

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setIsSearching (src/components/UserSearchPicker.tsx:189:11)

    console.error
      An update to UserSearchPicker inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      185 |             defaultCache.current = Array.isArray(found) ? found : [];
      186 |           }
    > 187 |           setResults(Array.isArray(found) ? found : []);
          |           ^
      188 |           setHasSearched(true);
      189 |           setIsSearching(false);
      190 |         },

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setResults (src/components/UserSearchPicker.tsx:187:11)

    console.error
      An update to UserSearchPicker inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      186 |           }
      187 |           setResults(Array.isArray(found) ? found : []);
    > 188 |           setHasSearched(true);
          |           ^
      189 |           setIsSearching(false);
      190 |         },
      191 |         () => {

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setHasSearched (src/components/UserSearchPicker.tsx:188:11)

    console.error
      An update to UserSearchPicker inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      187 |           setResults(Array.isArray(found) ? found : []);
      188 |           setHasSearched(true);
    > 189 |           setIsSearching(false);
          |           ^
      190 |         },
      191 |         () => {
      192 |           if (thisSearch !== latestSearch.current) {

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setIsSearching (src/components/UserSearchPicker.tsx:189:11)

PASS src/screens/__tests__/TeamDetail.test.tsx
PASS src/api/__tests__/refresh.test.ts
PASS src/notifications/__tests__/pushRegistration.test.ts
PASS src/api/__tests__/tournaments.test.ts
PASS src/screens/__tests__/TournamentEdit.test.tsx
PASS src/components/__tests__/KeyboardAwareScreen.test.tsx
PASS src/screens/__tests__/PhoneCodeStep.test.tsx
PASS src/auth/__tests__/silentRefresh.test.tsx
PASS src/notifications/participantHandler.test.ts
PASS src/screens/__tests__/LoginScreen.test.tsx
PASS src/screens/__tests__/TournamentFeeEdit.test.tsx
PASS src/screens/__tests__/GroupDetailMembers.test.tsx
PASS src/screens/__tests__/VerifyScreen.test.tsx
PASS src/screens/__tests__/EventDetailGameView.test.tsx
PASS src/auth/__tests__/sessionExpiry.test.tsx
PASS src/api/__tests__/groups.test.ts
PASS src/screens/__tests__/AccessRefetchLists.test.tsx
PASS src/screens/__tests__/CreateGroupScreen.test.tsx
PASS src/screens/__tests__/EventSeries.test.tsx
PASS src/screens/__tests__/TournamentDetailCommittee.test.tsx
PASS src/screens/__tests__/TournamentParticipantsInvite.test.tsx
PASS src/screens/__tests__/ForgotPasswordScreen.test.tsx
PASS src/screens/__tests__/RegisterScreen.test.tsx
PASS src/notifications/__tests__/pushActionsRegister.test.ts
PASS src/screens/__tests__/TournamentInvite.test.tsx
PASS src/screens/__tests__/HomeStatsStrip.test.tsx
PASS src/components/responses/__tests__/ResponsesSection.test.tsx
PASS src/utils/__tests__/fixturesSetup.test.ts
PASS src/api/__tests__/venues.test.ts
PASS src/screens/__tests__/TournamentScoringScreen.test.tsx
PASS src/screens/__tests__/HomeGamesListScreen.test.tsx
PASS src/screens/__tests__/TournamentGameView.test.tsx
PASS src/capture/__tests__/captureFlows.test.tsx
PASS src/screens/__tests__/GroupDetailScreen.test.tsx
PASS src/screens/__tests__/AccessRefetchDetails.test.tsx
PASS src/components/__tests__/GroupCard.test.tsx
PASS src/components/responses/__tests__/ResponsesSectionRemind.test.tsx
PASS src/screens/__tests__/EventDetailBannerVenues.test.tsx
PASS src/notifications/__tests__/pushActionsIosPress.test.ts
PASS src/screens/__tests__/GroupsScreen.test.tsx
PASS src/screens/__tests__/HomeTabs.test.tsx
PASS src/screens/__tests__/EventDetailPlayers.test.tsx
PASS src/notifications/__tests__/notificationRouting.test.ts
PASS src/screens/__tests__/GameFeeJoin.test.tsx
PASS src/components/__tests__/EventCard.test.tsx
PASS src/api/__tests__/pagedLists.test.ts
PASS src/components/venue/__tests__/VenuePicker.test.tsx
PASS src/utils/__tests__/tournamentExperience.test.ts
PASS src/api/__tests__/versionPolicy.test.ts
PASS src/utils/__tests__/tournamentEdit.test.ts
PASS src/links/__tests__/resolveLink.test.ts
PASS src/components/home/__tests__/ListCards.test.tsx
  ● Console

    console.error
      An update to UnifiedTournamentCard inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      80 |       () => {
      81 |         if (!cancelled) {
    > 82 |           setSports([]);
         |           ^
      83 |         }
      84 |       },
      85 |     );

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setSports (src/sports/catalog.ts:82:11)

    console.error
      An update to UnifiedTournamentCard inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      80 |       () => {
      81 |         if (!cancelled) {
    > 82 |           setSports([]);
         |           ^
      83 |         }
      84 |       },
      85 |     );

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setSports (src/sports/catalog.ts:82:11)

    console.error
      An update to UnifiedTournamentCard inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      80 |       () => {
      81 |         if (!cancelled) {
    > 82 |           setSports([]);
         |           ^
      83 |         }
      84 |       },
      85 |     );

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setSports (src/sports/catalog.ts:82:11)

    console.error
      An update to UnifiedTournamentCard inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      80 |       () => {
      81 |         if (!cancelled) {
    > 82 |           setSports([]);
         |           ^
      83 |         }
      84 |       },
      85 |     );

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setSports (src/sports/catalog.ts:82:11)

PASS src/components/__tests__/DateTimePickerField.test.tsx
PASS src/screens/__tests__/InviteMembersScreen.test.tsx
PASS src/screens/__tests__/SettingsAppVersion.test.tsx
PASS src/components/__tests__/NotificationBanner.test.tsx
PASS src/screens/__tests__/CreateGameRepeat.test.tsx
PASS src/screens/__tests__/CreateGameBannerVenues.test.tsx
PASS src/screens/__tests__/GamePaymentsPanel.test.tsx
PASS src/components/invite/__tests__/InviteTypeRow.test.tsx
PASS src/components/venue/__tests__/VenuePickerMyVenues.test.tsx
PASS src/api/__tests__/tournamentRegistrationApi.test.ts
PASS src/screens/__tests__/SkillRequirementPills.test.tsx
PASS src/screens/__tests__/EventDetailGroups.test.tsx
PASS src/capture/__tests__/capture.test.ts
PASS src/navigation/__tests__/CreateTabButton.test.tsx
PASS src/screens/__tests__/EventDetailShareInvite.test.tsx
PASS src/components/home/__tests__/HomeTopBarGreeting.test.tsx
PASS src/utils/__tests__/responseGroups.test.ts
PASS src/components/__tests__/NotificationCard.test.tsx
PASS src/utils/__tests__/tournamentScoringContract.test.ts
PASS src/components/__tests__/MobileNumberCard.test.tsx
PASS src/utils/__tests__/appUpdate.test.ts
PASS src/labels/__tests__/LabelsContext.test.tsx
PASS src/screens/__tests__/EventDetailRsvpError.test.tsx
PASS src/notifications/__tests__/fcmForeground.test.ts
PASS src/screens/__tests__/CreateGameEmailInvites.test.tsx
PASS src/screens/__tests__/HomeUpcomingJoin.test.tsx
PASS src/screens/__tests__/RegisterScreenTerms.test.tsx
PASS src/screens/__tests__/CreateGameDurationRow.test.tsx
PASS src/screens/__tests__/EventDetailPriority1.test.tsx
  ● Console

    console.warn
      [share-status] share failed

      112 |     } catch (e) {
      113 |       if (!isDismissal(e)) {
    > 114 |         console.warn('[share-status] share failed');
          |                 ^
      115 |         setError(t('mob.share_status.error'));
      116 |       }
      117 |     } finally {

      at Object.warn (src/hooks/useStatusShare.ts:114:17)
          at Generator.throw (<anonymous>)
      at asyncGeneratorStep (node_modules/@babel/runtime/helpers/asyncToGenerator.js:3:17)
      at _throw (node_modules/@babel/runtime/helpers/asyncToGenerator.js:20:9)

PASS src/api/__tests__/tournamentExperienceApi.test.ts
PASS src/notifications/__tests__/pushActionsGameFee.test.ts
PASS src/components/__tests__/CommitteeInvitationCard.test.tsx
PASS src/screens/__tests__/TournamentRespond.test.tsx
PASS src/api/__tests__/greeting.test.ts
PASS src/screens/__tests__/CreateGameMultiGroup.test.tsx
PASS src/screens/__tests__/CreateGameInviteeVisibility.test.tsx
PASS src/components/__tests__/AddRemoveControl.test.tsx
PASS src/screens/__tests__/RegisterPhone.test.tsx
PASS src/notifications/__tests__/iosPush.test.ts
PASS src/components/venue/__tests__/OthersVenueModal.test.tsx
PASS src/links/__tests__/linking.test.ts
PASS src/screens/__tests__/CreateGameDuration.test.tsx
PASS src/components/venue/__tests__/VenueDetailCard.test.tsx
PASS src/screens/__tests__/ResetPasswordScreen.test.tsx
PASS src/hooks/__tests__/useSportFilter.test.tsx
PASS src/utils/__tests__/tournamentWizardFee.test.ts
PASS src/auth/__tests__/AuthContext.push.test.tsx
  ● Console

    console.log
      [auth] routing to login cause=refresh-no-session status=200

      at log (src/api/loginRouteLog.ts:12:11)
          at Generator.throw (<anonymous>)

    console.log
      [auth] session check paused; session kept server Error

      at log (src/auth/AuthContext.tsx:333:17)

    console.log
      [auth] routing to login cause=refresh-no-session status=200

      at log (src/api/loginRouteLog.ts:12:11)
          at Generator.throw (<anonymous>)

PASS src/utils/__tests__/tournamentScoring.test.ts
PASS src/auth/__tests__/socialSignupTicket.test.tsx
PASS src/screens/__tests__/linkScreens.test.tsx
PASS src/auth/__tests__/signInNoRefreshToken.test.tsx
  ● Console

    console.log
      [auth] routing to login cause=refresh-no-session status=200

      at log (src/api/loginRouteLog.ts:12:11)
          at Generator.throw (<anonymous>)

    console.log
      [auth] session check paused; session kept server TypeError

      at log (src/auth/AuthContext.tsx:333:17)

    console.log
      [auth] session check paused; session kept server TypeError

      at log (src/auth/AuthContext.tsx:333:17)

    console.log
      [auth] routing to login cause=refresh-no-session status=200

      at log (src/api/loginRouteLog.ts:12:11)
          at Generator.throw (<anonymous>)

    console.log
      [auth] session check paused; session kept server TypeError

      at log (src/auth/AuthContext.tsx:333:17)

    console.log
      [auth] session check paused; session kept server TypeError

      at log (src/auth/AuthContext.tsx:333:17)

PASS src/capture/__tests__/captureNotificationsSettings.test.tsx
PASS src/screens/__tests__/GroupsTeamsSwitch.test.tsx
PASS src/components/skills/__tests__/LevelPerSportCard.test.tsx
PASS src/components/__tests__/TeamsPending.test.tsx
PASS src/utils/__tests__/registration.test.ts
PASS src/screens/__tests__/CreateGameFee.test.tsx
PASS src/screens/__tests__/EditProfileMobileNumber.test.tsx
PASS src/api/__tests__/mobileNumber.test.ts
PASS src/screens/__tests__/GroupInviteJoinScreen.test.tsx
PASS src/api/__tests__/config.test.ts
PASS src/screens/__tests__/TournamentResponses.test.tsx
PASS src/screens/__tests__/BookCourtScreen.test.tsx
PASS src/screens/__tests__/CompleteAccountScreen.test.tsx
PASS src/auth/__tests__/invitationFields.test.ts
PASS src/auth/__tests__/appleAuth.test.ts
PASS src/api/__tests__/nov24Enhancements.test.ts
PASS src/components/__tests__/keyboardInventory.test.ts
PASS src/components/skills/__tests__/SkillLevelFlow.test.tsx
PASS src/screens/__tests__/EventDetailResponses.test.tsx
PASS src/screens/__tests__/TournamentShare.test.tsx
  ● Console

    console.warn
      Clipboard has been extracted from react-native core and will be removed in a future release. It can now be installed and imported from '@react-native-clipboard/clipboard' instead of 'react-native'. See https://github.com/react-native-clipboard/clipboard

      61 |     expect(has(root, 'Copy Link')).toBe(true);
      62 |
    > 63 |     const setString = jest.spyOn(Clipboard, 'setString');
         |                                  ^
      64 |     await act(async () => pressableLabelled(root, 'Copy Link').props.onPress());
      65 |     expect(setString).toHaveBeenCalledWith(getShareUrl());
      66 |

      at warn (node_modules/react-native/Libraries/Utilities/warnOnce.js:27:11)
      at Object.warnOnce [as Clipboard] (node_modules/react-native/index.js:218:5)
      at Object.Clipboard (src/screens/__tests__/TournamentShare.test.tsx:63:34)
      at asyncGeneratorStep (node_modules/@babel/runtime/helpers/asyncToGenerator.js:3:17)
      at _next (node_modules/@babel/runtime/helpers/asyncToGenerator.js:17:9)

PASS src/hooks/__tests__/useAppShare.test.tsx
PASS src/screens/__tests__/emailAuthSecurityAndAudit.test.tsx
PASS src/auth/__tests__/signOut.test.ts
PASS src/components/home/__tests__/TournamentListRows.test.tsx
PASS config/__tests__/environment.test.ts
PASS src/components/__tests__/MobileNumberInput.test.tsx
PASS src/components/__tests__/TeamsDiscover.test.tsx
PASS src/screens/__tests__/HomeCourtBooking.test.tsx
PASS src/components/scoring/__tests__/ScoringMatchCard.test.tsx
PASS src/screens/__tests__/CreateGameInviteeList.test.tsx
PASS src/api/__tests__/refreshForAction.test.ts
PASS __tests__/AppForceUpdate.test.tsx
PASS src/attribution/__tests__/installReferrer.test.ts
PASS src/hooks/__tests__/useStatusShare.test.tsx
PASS src/screens/__tests__/ProfileShareApp.test.tsx
PASS src/components/icons/__tests__/DashboardIcons.test.tsx
PASS src/hooks/__tests__/useCommitteeInvitationResponse.test.tsx
PASS src/utils/__tests__/localDateTime.test.ts
PASS src/api/__tests__/teams.test.ts
PASS src/utils/__tests__/refusal.test.ts
PASS src/components/__tests__/Button.test.tsx
PASS src/components/venue/__tests__/VenueRow.test.tsx
  ● Console

    console.warn
      Clipboard has been extracted from react-native core and will be removed in a future release. It can now be installed and imported from '@react-native-clipboard/clipboard' instead of 'react-native'. See https://github.com/react-native-clipboard/clipboard

      23 | beforeEach(() => {
      24 |   openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    > 25 |   copy = jest.spyOn(Clipboard, 'setString').mockImplementation(() => undefined);
         |                     ^
      26 | });
      27 | afterEach(() => {
      28 |   openUrl.mockRestore();

      at warn (node_modules/react-native/Libraries/Utilities/warnOnce.js:27:11)
      at Object.warnOnce [as Clipboard] (node_modules/react-native/index.js:218:5)
      at Object.Clipboard (src/components/venue/__tests__/VenueRow.test.tsx:25:21)

PASS src/utils/__tests__/playStoreUrl.test.ts
PASS src/utils/__tests__/labels.test.tsx
PASS src/screens/__tests__/DetailGroupRow.test.tsx
PASS src/api/__tests__/profile.test.ts
PASS src/hooks/__tests__/useMobileNumberConfig.test.tsx
PASS src/components/__tests__/inviteControlsStatic.test.ts
PASS src/components/tournament/wizard/__tests__/DateTimeDisplay.test.tsx
PASS src/screens/__tests__/CreateGameOptionalInvites.test.tsx
PASS src/greeting/__tests__/fallback.test.ts
PASS src/screens/__tests__/EditProfileDisplayName.test.tsx
PASS src/utils/__tests__/phoneNumber.test.ts
PASS src/screens/__tests__/InviteSearchConsistency.test.tsx
PASS src/components/__tests__/addRemoveGlyphStatic.test.ts
PASS src/utils/__tests__/committeeInvitation.test.ts
PASS src/notifications/__tests__/notificationEventDispatcher.test.ts
PASS src/links/__tests__/parseLink.test.ts
PASS src/screens/__tests__/EditSkillLevelsScreen.test.tsx
PASS src/notifications/__tests__/fcm.test.ts
PASS src/notifications/__tests__/pushActionsDisplay.test.ts
PASS src/utils/__tests__/shareLink.test.ts
  ● Console

    console.warn
      Clipboard has been extracted from react-native core and will be removed in a future release. It can now be installed and imported from '@react-native-clipboard/clipboard' instead of 'react-native'. See https://github.com/react-native-clipboard/clipboard

      86 |   describe('copyLinkToClipboard', () => {
      87 |     it('calls Clipboard.setString with the provided URL', () => {
    > 88 |       const setStringSpy = jest.spyOn(Clipboard, 'setString');
         |                                       ^
      89 |       copyLinkToClipboard('https://meetups.duckdns.org/#event-detail/123');
      90 |       expect(setStringSpy).toHaveBeenCalledWith('https://meetups.duckdns.org/#event-detail/123');
      91 |     });

      at warn (node_modules/react-native/Libraries/Utilities/warnOnce.js:27:11)
      at Object.warnOnce [as Clipboard] (node_modules/react-native/index.js:218:5)
      at Object.Clipboard (src/utils/__tests__/shareLink.test.ts:88:39)

PASS src/screens/__tests__/StatGamesScreen.test.tsx
PASS src/screens/__tests__/CreateTournamentEntry.test.tsx
PASS src/api/__tests__/notifications.test.ts
PASS src/utils/__tests__/reminderError.test.ts
PASS src/screens/__tests__/EventDetailReminder.test.tsx
PASS src/storage/__tests__/tokens.test.ts
PASS src/screens/__tests__/TournamentRegistrationsMenu.test.tsx
PASS src/screens/__tests__/TournamentRemarks.test.tsx
PASS src/components/closure/__tests__/ClosureComponents.test.tsx
PASS src/navigation/__tests__/OnboardingOverlay.test.tsx
PASS src/auth/__tests__/signOutSession.test.ts
PASS src/components/__tests__/OptionChips.test.tsx
PASS src/screens/__tests__/ProfileScreenSkillLevel.test.tsx
PASS src/screens/__tests__/ProfileScreenLinks.test.tsx
PASS src/auth/__tests__/googleSignInPlatform.test.tsx
  ● Console

    console.log
      [auth] session check paused; session kept server Error

      at log (src/auth/AuthContext.tsx:333:17)

    console.log
      [auth] session check paused; session kept server Error

      at log (src/auth/AuthContext.tsx:333:17)

PASS src/components/venue/__tests__/VenueMapFallback.test.tsx
PASS src/components/__tests__/Badge.test.tsx
PASS src/screens/__tests__/TournamentDetailScreen.test.tsx
PASS src/screens/__tests__/ProfileScreenReportRow.test.tsx
PASS src/hooks/__tests__/useUnreadCount.test.ts
PASS config/__tests__/appLinks.test.ts
PASS src/screens/__tests__/RegisterScreenKeyboard.test.tsx
PASS src/utils/__tests__/calendar.test.ts
PASS src/screens/__tests__/EventDetailRemarks.test.tsx
PASS config/__tests__/iosSceneLifecycle.test.ts
PASS src/hooks/__tests__/useFieldChain.test.tsx
PASS src/utils/__tests__/shareInvite.test.ts
PASS src/hooks/__tests__/useRefetchOnFocus.test.tsx
PASS src/hooks/__tests__/useResource.test.tsx
PASS src/screens/__tests__/ProfileScreenTerms.test.tsx
PASS src/screens/__tests__/NotificationPreferencesScreen.test.tsx
PASS src/hooks/__tests__/useOnboardingRequired.test.tsx
PASS config/__tests__/appConfig.test.ts
PASS src/utils/__tests__/displayName.test.ts
PASS src/components/icons/__tests__/RegistryIcons.test.tsx
PASS src/screens/__tests__/RegisterScreenPrivacy.test.tsx
PASS src/components/skills/__tests__/SportPicker.test.tsx
PASS src/components/__tests__/ShareActionSheet.test.tsx
PASS src/components/__tests__/DropdownField.test.tsx
PASS src/greeting/__tests__/styledLine.test.ts
PASS src/api/__tests__/committeeInvitationApi.test.ts
PASS src/labels/__tests__/registrationLabels.test.ts
PASS src/api/__tests__/cookies.test.ts
PASS src/components/auth/__tests__/SocialTermsNotice.test.tsx
PASS src/api/__tests__/tournamentStandings.test.ts
PASS src/navigation/__tests__/tabIcons.test.tsx
PASS src/notifications/__tests__/deviceIdIos.test.ts
PASS src/components/__tests__/RegistrationStepFee.test.tsx
PASS src/api/__tests__/profileNormalizer.test.ts
PASS src/api/__tests__/phoneOtp.test.ts
PASS src/api/__tests__/tournamentWizardApi.test.ts
PASS src/components/home/__tests__/HomeTopBarBadge.test.tsx
PASS config/__tests__/iosPodDeploymentTarget.test.ts
PASS src/screens/__tests__/CreateGameRemarks.test.tsx
PASS src/utils/__tests__/notificationDateUtils.test.ts
PASS src/links/__tests__/shareLinks.test.ts
PASS src/components/__tests__/LifecycleStatusChip.test.tsx
PASS src/components/home/__tests__/UnifiedCardAvatars.test.tsx
PASS src/components/venue/__tests__/VenueRowAddress.test.tsx
PASS src/onboarding/__tests__/steps.test.ts
PASS src/api/__tests__/labels.test.ts
PASS src/theme/__tests__/tokens.test.ts
PASS src/utils/__tests__/tournamentInviteRefusal.test.ts
PASS src/api/__tests__/publicLinks.test.ts
PASS src/utils/__tests__/avatar.test.ts
PASS src/api/__tests__/users.test.ts
PASS src/hooks/__tests__/useResourceFresh.test.tsx
PASS src/navigation/__tests__/CreateMenu.test.tsx
PASS src/screens/__tests__/SettingsNotificationsRow.test.tsx
PASS src/components/__tests__/GroupNamesRow.test.tsx
PASS src/utils/__tests__/participants.test.ts
PASS src/labels/__tests__/nov24Labels.test.ts
PASS src/screens/__tests__/ProfileNoStats.test.tsx
PASS src/api/__tests__/sports.test.ts
PASS src/api/__tests__/groupsNoCache.test.ts
PASS src/components/skills/__tests__/MySportRow.test.tsx
  ● Console

    console.error
      An update to MySportRow inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      80 |       () => {
      81 |         if (!cancelled) {
    > 82 |           setSports([]);
         |           ^
      83 |         }
      84 |       },
      85 |     );

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setSports (src/sports/catalog.ts:82:11)

    console.error
      An update to MySportRow inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      80 |       () => {
      81 |         if (!cancelled) {
    > 82 |           setSports([]);
         |           ^
      83 |         }
      84 |       },
      85 |     );

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setSports (src/sports/catalog.ts:82:11)

    console.error
      An update to MySportRow inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      80 |       () => {
      81 |         if (!cancelled) {
    > 82 |           setSports([]);
         |           ^
      83 |         }
      84 |       },
      85 |     );

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setSports (src/sports/catalog.ts:82:11)

    console.error
      An update to MySportRow inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      80 |       () => {
      81 |         if (!cancelled) {
    > 82 |           setSports([]);
         |           ^
      83 |         }
      84 |       },
      85 |     );

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setSports (src/sports/catalog.ts:82:11)

    console.error
      An update to MySportRow inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      80 |       () => {
      81 |         if (!cancelled) {
    > 82 |           setSports([]);
         |           ^
      83 |         }
      84 |       },
      85 |     );

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setSports (src/sports/catalog.ts:82:11)

    console.error
      An update to MySportRow inside a test was not wrapped in act(...).
      
      When testing, code that causes React state updates should be wrapped into act(...):
      
      act(() => {
        /* fire events that update state */
      });
      /* assert on the output */
      
      This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

      80 |       () => {
      81 |         if (!cancelled) {
    > 82 |           setSports([]);
         |           ^
      83 |         }
      84 |       },
      85 |     );

      at node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14402:19
      at runWithFiberInDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:2315:13)
      at warnIfUpdatesNotWrappedWithActDEV (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:14401:9)
      at scheduleUpdateOnFiber (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:12086:9)
      at dispatchSetStateInternal (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6208:13)
      at dispatchSetState (node_modules/react-test-renderer/cjs/react-test-renderer.development.js:6165:7)
      at setSports (src/sports/catalog.ts:82:11)

PASS src/components/__tests__/NotificationPreferencesScoring.test.tsx
PASS src/components/__tests__/GroupInviteListLogo.test.tsx
PASS src/components/scoring/__tests__/TournamentScoringEntry.test.tsx
PASS src/api/__tests__/reminders.test.ts
PASS src/utils/__tests__/mapsUrl.test.ts
PASS src/utils/__tests__/apiError.test.ts
PASS src/utils/__tests__/formatGameTime.test.ts
PASS src/screens/__tests__/CreateGameGroupCount.test.tsx
PASS src/api/__tests__/captureConfig.test.ts
PASS src/screens/__tests__/CompletionNotice.test.tsx
PASS src/utils/__tests__/installedVersion.test.ts
PASS src/navigation/__tests__/accessNotice.test.ts
PASS src/screens/__tests__/VerifyScreenOneTimeCode.test.tsx
PASS src/utils/__tests__/shuffle.test.ts
PASS src/utils/__tests__/formatRelativeTime.test.ts
PASS src/notifications/__tests__/deviceId.test.ts
PASS src/utils/__tests__/logSafeError.test.ts
PASS src/components/__tests__/Toast.test.tsx
PASS src/utils/__tests__/formatEventDateTime.test.ts
PASS src/utils/__tests__/supportLink.test.ts
PASS src/utils/__tests__/gameGroups.test.ts
PASS src/components/__tests__/SessionCheckRetry.test.tsx
PASS src/utils/__tests__/paging.test.ts
PASS src/sports/__tests__/style.test.ts
PASS src/utils/__tests__/httpsUrl.test.ts
PASS src/components/__tests__/iosPickerTheme.test.ts
PASS src/navigation/__tests__/RootNavigatorHomeTab.test.tsx
PASS src/screens/__tests__/GroupsHeaderNavigation.test.tsx
PASS __tests__/index.test.ts
PASS src/components/__tests__/HeaderAddButton.test.tsx
PASS src/utils/__tests__/badgeCount.test.ts
PASS __tests__/App.test.tsx
  ● Console

    console.log
      [update] version policy unavailable; not blocking malformed

      at log (src/api/versionPolicy.ts:153:11)

    console.log
      [auth] routing to login cause=refresh-no-session status=200

      at log (src/api/loginRouteLog.ts:12:11)
          at Generator.throw (<anonymous>)

A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.

Test Suites: 301 passed, 301 total
Tests:       3941 passed, 3941 total
Snapshots:   0 total
Time:        54.792 s
Ran all test suites.
```

### 3. `npm run lint`

```text

> MeetupMobile@0.0.1 lint
> eslint .
```

### 4. `npx tsc --noEmit`

```text
(no output)
```

### 5. `npm run check:labels`

```text

> MeetupMobile@0.0.1 check:labels
> node scripts/check-labels.js

check-labels: OK - 374 files scanned, 2235 default labels checked.
```

### 6. `python3 -B -m unittest discover -s scripts/tests -v`

```text
test_every_ios_workflow_installs_from_this_gemfile (test_gemfile_lock.GemfileLockTest.test_every_ios_workflow_installs_from_this_gemfile) ... ok
test_it_covers_the_macos_arm64_runner_and_plain_ruby (test_gemfile_lock.GemfileLockTest.test_it_covers_the_macos_arm64_runner_and_plain_ruby) ... ok
test_it_is_committed_and_the_bundler_is_named (test_gemfile_lock.GemfileLockTest.test_it_is_committed_and_the_bundler_is_named) ... ok
test_the_lock_satisfies_the_gemfile (test_gemfile_lock.GemfileLockTest.test_the_lock_satisfies_the_gemfile) ... ok
test_both_flavours_and_both_build_types_of_the_app_are_locked (test_gradle_locks.GradleLocksTest.test_both_flavours_and_both_build_types_of_the_app_are_locked) ... ok
test_every_module_that_ships_has_its_lock_files (test_gradle_locks.GradleLocksTest.test_every_module_that_ships_has_its_lock_files) ... ok
test_locking_is_strict_everywhere (test_gradle_locks.GradleLocksTest.test_locking_is_strict_everywhere) ... ok
test_no_lock_file_holds_a_moving_version (test_gradle_locks.GradleLocksTest.test_no_lock_file_holds_a_moving_version) ... ok
test_the_builds_own_plugins_are_locked (test_gradle_locks.GradleLocksTest.test_the_builds_own_plugins_are_locked) ... ok
test_duplicate_reason_says_no_number_changed (test_play_upload_production.FailureMessageTest.test_duplicate_reason_says_no_number_changed) ... ok
test_generic_reason (test_play_upload_production.FailureMessageTest.test_generic_reason) ... ok
test_other_messages_not_duplicate (test_play_upload_production.FailureMessageTest.test_other_messages_not_duplicate) ... ok
test_repeated_version_code_detected (test_play_upload_production.FailureMessageTest.test_repeated_version_code_detected) ... ok
test_package_is_the_production_app (test_play_upload_production.FixedTargetTest.test_package_is_the_production_app) ... ok
test_script_never_names_production_track_or_rollout (test_play_upload_production.FixedTargetTest.test_script_never_names_production_track_or_rollout) ... ok
test_track_is_internal_only (test_play_upload_production.FixedTargetTest.test_track_is_internal_only) ... ok
test_empty_path_gives_usage (test_play_upload_production.ParseArgsTest.test_empty_path_gives_usage) ... ok
test_main_usage_error_exits_1_on_stderr (test_play_upload_production.ParseArgsTest.test_main_usage_error_exits_1_on_stderr) ... ok
test_two_paths (test_play_upload_production.ParseArgsTest.test_two_paths) ... ok
test_wrong_count_gives_usage (test_play_upload_production.ParseArgsTest.test_wrong_count_gives_usage) ... ok
test_a_build_number_that_is_not_digits_only_is_refused_and_not_shown (test_report_store_release.InputCheckTest.test_a_build_number_that_is_not_digits_only_is_refused_and_not_shown) ... ok
test_a_built_android_number_and_any_ios_number_pass (test_report_store_release.InputCheckTest.test_a_built_android_number_and_any_ios_number_pass) ... ok
test_an_android_number_without_a_production_tag_is_refused (test_report_store_release.InputCheckTest.test_an_android_number_without_a_production_tag_is_refused) ... ok
test_any_other_platform_is_refused_and_not_shown (test_report_store_release.InputCheckTest.test_any_other_platform_is_refused_and_not_shown) ... ok
test_a_number_that_is_not_higher_is_accepted_and_changes_nothing (test_report_store_release.MustReportTest.test_a_number_that_is_not_higher_is_accepted_and_changes_nothing) ... ok
test_a_refusal_fails_the_run_and_says_so (test_report_store_release.MustReportTest.test_a_refusal_fails_the_run_and_says_so) ... ok
test_accepted (test_report_store_release.MustReportTest.test_accepted) ... ok
test_an_unreadable_answer_fails_the_run (test_report_store_release.MustReportTest.test_an_unreadable_answer_fails_the_run) ... ok
test_no_answer_fails_the_run_and_says_so (test_report_store_release.MustReportTest.test_no_answer_fails_the_run_and_says_so) ... ok
test_no_token_fails_the_run_and_nothing_is_sent (test_report_store_release.MustReportTest.test_no_token_fails_the_run_and_nothing_is_sent) ... ok
test_the_summary_never_holds_the_token (test_report_store_release.MustReportTest.test_the_summary_never_holds_the_token) ... ok
test_accepted (test_report_store_release.StagingReportTest.test_accepted) ... ok
test_nothing_fails_the_build (test_report_store_release.StagingReportTest.test_nothing_fails_the_build) ... ok
test_inputs_reach_scripts_only_as_environment_variables (test_report_store_release.WorkflowTest.test_inputs_reach_scripts_only_as_environment_variables) ... ok
test_it_checks_the_number_before_the_report_that_must_succeed (test_report_store_release.WorkflowTest.test_it_checks_the_number_before_the_report_that_must_succeed) ... ok
test_one_run_at_a_time_after_the_same_ref_check (test_report_store_release.WorkflowTest.test_one_run_at_a_time_after_the_same_ref_check) ... ok
test_staging_still_reports_in_the_way_that_never_fails (test_report_store_release.WorkflowTest.test_staging_still_reports_in_the_way_that_never_fails) ... ok
test_started_by_hand_or_api_only_with_its_three_inputs (test_report_store_release.WorkflowTest.test_started_by_hand_or_api_only_with_its_three_inputs) ... ok
test_the_production_builds_report_nothing (test_report_store_release.WorkflowTest.test_the_production_builds_report_nothing) ... ok
test_files_that_disagree_are_refused (test_set_patch_version.PatchVersionTest.test_files_that_disagree_are_refused) ... ok
test_numbers_cannot_be_chosen (test_set_patch_version.PatchVersionTest.test_numbers_cannot_be_chosen) ... ok
test_other_name_forms_are_refused (test_set_patch_version.PatchVersionTest.test_other_name_forms_are_refused) ... ok
test_three_part_name_is_raised (test_set_patch_version.PatchVersionTest.test_three_part_name_is_raised) ... ok
test_two_part_name_gains_a_third_number_and_nothing_else_changes (test_set_patch_version.PatchVersionTest.test_two_part_name_gains_a_third_number_and_nothing_else_changes) ... ok
test_any_other_reason_text_is_replaced (test_write_phone_build_result.AndroidTest.test_any_other_reason_text_is_replaced) ... ok
test_build_failed (test_write_phone_build_result.AndroidTest.test_build_failed) ... ok
test_cancelled (test_write_phone_build_result.AndroidTest.test_cancelled) ... ok
test_pass (test_write_phone_build_result.AndroidTest.test_pass) ... ok
test_tag_not_created_is_visible (test_write_phone_build_result.AndroidTest.test_tag_not_created_is_visible) ... ok
test_upload_failed_leaves_the_build_passed (test_write_phone_build_result.AndroidTest.test_upload_failed_leaves_the_build_passed) ... ok
test_upload_job_without_outputs (test_write_phone_build_result.AndroidTest.test_upload_job_without_outputs) ... ok
test_upload_skipped (test_write_phone_build_result.AndroidTest.test_upload_skipped) ... ok
test_a_failure_wins_over_a_later_cancelled_step (test_write_phone_build_result.FailedStepTest.test_a_failure_wins_over_a_later_cancelled_step) ... ok
test_asks_again_then_uses_the_job_name (test_write_phone_build_result.FailedStepTest.test_asks_again_then_uses_the_job_name) ... ok
test_build_failed (test_write_phone_build_result.IosTest.test_build_failed) ... ok
test_cancelled_before_and_during_the_upload (test_write_phone_build_result.IosTest.test_cancelled_before_and_during_the_upload) ... ok
test_pass (test_write_phone_build_result.IosTest.test_pass) ... ok
test_upload_failed_is_a_failed_build_at_that_step (test_write_phone_build_result.IosTest.test_upload_failed_is_a_failed_build_at_that_step) ... ok
test_unknown_platform_is_refused (test_write_phone_build_result.MainTest.test_unknown_platform_is_refused) ... ok
test_writes_the_file_and_the_summary (test_write_phone_build_result.MainTest.test_writes_the_file_and_the_summary) ... ok
test_bad_run_number_is_refused_and_nothing_is_written (test_write_phone_build_result.RunNumberTest.test_bad_run_number_is_refused_and_nothing_is_written) ... ok
test_hand_run_has_an_empty_run_number (test_write_phone_build_result.RunNumberTest.test_hand_run_has_an_empty_run_number) ... ok
test_unknown_commit_is_refused (test_write_phone_build_result.RunNumberTest.test_unknown_commit_is_refused) ... ok
test_actions_are_pinned_by_commit (test_write_phone_build_result.WorkflowTest.test_actions_are_pinned_by_commit)
Every workflow file of the repository: actions by full commit, with the version as a trailing comment. ... ok
test_inputs_are_never_part_of_a_command (test_write_phone_build_result.WorkflowTest.test_inputs_are_never_part_of_a_command) ... ok
test_started_by_hand_or_api_only_with_an_optional_run_number (test_write_phone_build_result.WorkflowTest.test_started_by_hand_or_api_only_with_an_optional_run_number) ... ok
test_the_play_outcome_step_gives_the_fixed_words (test_write_phone_build_result.WorkflowTest.test_the_play_outcome_step_gives_the_fixed_words) ... ok
test_the_result_job_always_runs_after_the_ref_check_without_an_environment (test_write_phone_build_result.WorkflowTest.test_the_result_job_always_runs_after_the_ref_check_without_an_environment) ... ok
test_the_run_number_step (test_write_phone_build_result.WorkflowTest.test_the_run_number_step) ... ok
test_the_script_names_the_jobs_and_steps_of_the_workflows (test_write_phone_build_result.WorkflowTest.test_the_script_names_the_jobs_and_steps_of_the_workflows) ... ok

----------------------------------------------------------------------
Ran 70 tests in 5.294s

OK
```

### 7. `cd android && ./gradlew resolveAllConfigurations --no-daemon --console=plain`

```text
bash: line 1: git: command not found
To honour the JVM settings for this build a single-use Daemon process will be forked. For more on this, please refer to https://docs.gradle.org/9.3.1/userguide/gradle_daemon.html#sec:disabling_the_daemon in the Gradle documentation.
Daemon will be stopped at the end of the build 
> Task :gradle-plugin:settings-plugin:checkKotlinGradlePluginConfigurationErrors SKIPPED
> Task :gradle-plugin:shared:checkKotlinGradlePluginConfigurationErrors SKIPPED
> Task :gradle-plugin:shared:compileKotlin UP-TO-DATE
> Task :gradle-plugin:shared:compileJava NO-SOURCE
> Task :gradle-plugin:shared:processResources NO-SOURCE
> Task :gradle-plugin:shared:classes UP-TO-DATE
> Task :gradle-plugin:shared:jar UP-TO-DATE
> Task :gradle-plugin:settings-plugin:compileKotlin UP-TO-DATE
> Task :gradle-plugin:settings-plugin:compileJava NO-SOURCE
> Task :gradle-plugin:settings-plugin:pluginDescriptors UP-TO-DATE
> Task :gradle-plugin:settings-plugin:processResources UP-TO-DATE
> Task :gradle-plugin:settings-plugin:classes UP-TO-DATE
> Task :gradle-plugin:settings-plugin:jar UP-TO-DATE
> Task :gradle-plugin:react-native-gradle-plugin:checkKotlinGradlePluginConfigurationErrors SKIPPED
> Task :gradle-plugin:react-native-gradle-plugin:compileKotlin UP-TO-DATE
> Task :gradle-plugin:react-native-gradle-plugin:compileJava NO-SOURCE
> Task :gradle-plugin:react-native-gradle-plugin:pluginDescriptors UP-TO-DATE
> Task :gradle-plugin:react-native-gradle-plugin:processResources UP-TO-DATE
> Task :gradle-plugin:react-native-gradle-plugin:classes UP-TO-DATE
> Task :gradle-plugin:react-native-gradle-plugin:jar UP-TO-DATE

> Configure project :app
Reading env from: .env
**************************
*** Missing .env file ****
**************************

> Configure project :react-native-firebase_app
:react-native-firebase_app package.json found at /work/node_modules/@react-native-firebase/app/package.json
:react-native-firebase_app:firebase.bom using default value: 34.18.0
:react-native-firebase_app:play.play-services-auth using default value: 21.5.0
:react-native-firebase_app package.json found at /work/node_modules/@react-native-firebase/app/package.json
:react-native-firebase_app:version set from package.json: 26.4.0 (26,4,0 - 26004000)
:react-native-firebase_app:android.compileSdk using custom value: 36
:react-native-firebase_app:android.targetSdk using custom value: 36
:react-native-firebase_app:android.minSdk using custom value: 26
:react-native-firebase_app:reactNativeAndroidDir /work/node_modules/react-native

> Configure project :react-native-firebase_messaging
:react-native-firebase_messaging package.json found at /work/node_modules/@react-native-firebase/messaging/package.json
:react-native-firebase_app package.json found at /work/node_modules/@react-native-firebase/app/package.json
:react-native-firebase_messaging:firebase.bom using default value: 34.18.0
:react-native-firebase_messaging package.json found at /work/node_modules/@react-native-firebase/messaging/package.json
:react-native-firebase_messaging:version set from package.json: 26.4.0 (26,4,0 - 26004000)
:react-native-firebase_messaging:android.compileSdk using custom value: 36
:react-native-firebase_messaging:android.targetSdk using custom value: 36
:react-native-firebase_messaging:android.minSdk using custom value: 26
:react-native-firebase_messaging:reactNativeAndroidDir /work/node_modules/react-native

> Configure project :react-native-vision-camera
[VisionCamera] Thank you for using VisionCamera ❤️
[VisionCamera] If you enjoy using VisionCamera, please consider sponsoring this project: https://github.com/sponsors/mrousavy
[VisionCamera] node_modules found at /work/node_modules
[VisionCamera] VisionCamera_enableFrameProcessors is set to true!
[VisionCamera] react-native-worklets-core not found, Frame Processors are disabled!
[VisionCamera] VisionCamera_enableCodeScanner is set to false!

> Task :resolveAllConfigurations
> Task :app:resolveAllConfigurations
> Task :d11_react-native-fast-image:resolveAllConfigurations
> Task :invertase_react-native-apple-authentication:resolveAllConfigurations
> Task :pratheeshku_capture-core-rn:resolveAllConfigurations
> Task :react-native-async-storage_async-storage:resolveAllConfigurations
> Task :react-native-blob-util:resolveAllConfigurations
> Task :react-native-community_datetimepicker:resolveAllConfigurations
> Task :react-native-community_geolocation:resolveAllConfigurations
> Task :react-native-config:resolveAllConfigurations
> Task :react-native-device-info:resolveAllConfigurations
> Task :react-native-documents_picker:resolveAllConfigurations
> Task :react-native-firebase_app:resolveAllConfigurations
> Task :react-native-firebase_messaging:resolveAllConfigurations
> Task :react-native-google-signin_google-signin:resolveAllConfigurations
> Task :react-native-image-crop-picker:resolveAllConfigurations
> Task :react-native-keychain:resolveAllConfigurations
> Task :react-native-notify-kit:resolveAllConfigurations
> Task :react-native-safe-area-context:resolveAllConfigurations
> Task :react-native-screens:resolveAllConfigurations
> Task :react-native-share:resolveAllConfigurations
> Task :react-native-svg:resolveAllConfigurations
> Task :react-native-view-shot:resolveAllConfigurations
> Task :react-native-vision-camera:resolveAllConfigurations

[Incubating] Problems report is available at: file:///work/android/build/reports/problems/problems-report.html

Deprecated Gradle features were used in this build, making it incompatible with Gradle 10.

You can use '--warning-mode all' to show the individual deprecation warnings and determine if they come from your own scripts or plugins.

For more on this, please refer to https://docs.gradle.org/9.3.1/userguide/command_line_interface.html#sec:command_line_warnings in the Gradle documentation.

BUILD SUCCESSFUL in 53s
34 actionable tasks: 24 executed, 10 up-to-date
```
