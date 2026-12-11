/**
 * Google Sign-In (DES-MEETUP-MOBILE.md §3.5, §5.1, §5.2; R-010, R-013,
 * R-030).
 *
 * DEVIATION FROM §3.5 — see the Implementation Report's Deviations
 * section for the full write-up and required architect ratification.
 * Summary: §3.5 specifies Android Credential Manager
 * (`androidx.credentials`) "through the Universal Sign-In API of
 * `@react-native-google-signin/google-signin`", describing that as the
 * non-deprecated replacement for the package's classic `GoogleSignin`
 * module. Verified empirically against the actual installed package
 * (v16.1.5, the exact package the task brief names):
 *   - Its own README states: "This is the free (public) version...
 *     It uses the legacy Google Sign-In SDK on Android."
 *   - Its Android native source
 *     (`RNGoogleSigninModule.java`) imports
 *     `com.google.android.gms.auth.api.signin.GoogleSignInClient` /
 *     `GoogleSignInOptions` — not `androidx.credentials.CredentialManager`.
 *   - The Credential-Manager-backed flow the design describes is only
 *     available via "Universal Sign In" (universal-sign-in.com), a
 *     separate commercial product from the same author — not a mode of
 *     the free `@react-native-google-signin/google-signin` package, and
 *     not the package this task installed.
 * This module therefore uses the free package's classic
 * `GoogleSignin.configure()/signIn()/signOut()` API. It still fully
 * satisfies R-010's actual behavioural requirement (native
 * account-picker completion, no browser redirect, no WebView) at zero
 * added cost. User-confirmed 2026-09-13: proceed on this basis, deviation
 * recorded for the architect to formally ratify against §3.5's wording.
 *
 * Security (R-111, P10): the ID token and access/refresh tokens are
 * never logged here.
 */
import {
  GoogleSignin,
  isSuccessResponse,
  isCancelledResponse,
} from '@react-native-google-signin/google-signin';

import { Platform } from 'react-native';

import { getTermsVersion } from './terms';
import { ENV } from '../../config/env';
import { apiClient } from '../api/client';
import { clearAttributionCode, getAttributionFields } from '../attribution/installReferrer';
import { getInvitationFields, noteJoinedGroup } from '../links/linkStore';
import { clearCookieJar } from '../api/cookies';
import { saveTokens, clearTokens } from '../storage/tokens';
import { withCorrelationId } from '../api/correlationId';
import { deregisterDeviceToken } from '../notifications/fcm';
import { describeError } from '../utils/logSafeError';
import { isGoogleSignInAvailable } from './googleSupport';
import { isSignupRequired } from './types';
import type { AuthResponse, SignupRequiredResponse, SocialSignInResult } from './types';
import { identifyAccount, trackGroupJoinedByInvite } from '../capture/capture';

let isConfigured = false;

/**
 * Configures the native Google Sign-In module. Idempotent — safe to call
 * on every app start (`AuthContext`'s session-restore effect) as well as
 * lazily before the first sign-in attempt.
 */
export function configureGoogleSignIn(): void {
  if (isConfigured) {
    return;
  }
  if (!ENV.GOOGLE_WEB_CLIENT_ID) {
    console.error('[auth] Google sign-in configuration skipped: GOOGLE_WEB_CLIENT_ID is not configured');
    return;
  }
  GoogleSignin.configure({
    webClientId: ENV.GOOGLE_WEB_CLIENT_ID,
    iosClientId: ENV.GOOGLE_IOS_CLIENT_ID || undefined,
  });
  isConfigured = true;
}

export function _resetGoogleSignInConfiguredForTesting(): void {
  isConfigured = false;
}

/**
 * Thrown when the user dismisses the native account picker. Distinct
 * from a real failure so callers (`AuthContext`, `LoginScreen`) can treat
 * it as a silent no-op instead of surfacing an inline error.
 */
export class GoogleSignInCancelledError extends Error {
  constructor() {
    super('Google sign-in was cancelled');
    this.name = 'GoogleSignInCancelledError';
  }
}

/**
 * Signs the user in with Google (R-010) and converges onto the same
 * session-establishment sequence as email/password (§3.5): exchange the
 * Google ID token for platform tokens, store them, return the profile.
 */
export async function signIn(): Promise<SocialSignInResult> {
  if (!isGoogleSignInAvailable()) {
    throw new Error('Google sign-in is not available on this platform');
  }
  if (!ENV.GOOGLE_WEB_CLIENT_ID) {
    console.error('[auth] Google sign-in aborted: GOOGLE_WEB_CLIENT_ID is not configured');
    throw new Error('Google sign-in failed. Please try again.');
  }
  configureGoogleSignIn();

  // Recommended precondition for the classic GoogleSignInClient flow on
  // Android — without Google Play Services, `signIn()` fails opaquely.
  if (Platform.OS === 'android') {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  }

  const response = await GoogleSignin.signIn();

  if (isCancelledResponse(response)) {
    throw new GoogleSignInCancelledError();
  }
  if (!isSuccessResponse(response) || !response.data.idToken) {
    // Fail-closed per §3.5: no usable credential means sign-in cannot
    // complete — never partially proceed.
    throw new Error('Google sign-in did not return a usable credential');
  }

  const termsVersion = await getTermsVersion();

  const { data } = await apiClient.post<AuthResponse | SignupRequiredResponse>('/auth/oauth/google/callback', {
    id_token: response.data.idToken,
    terms_version: termsVersion,
    // Deep-links AD-8: only what a link supplied (empty otherwise). Sent on this callback only.
    ...getInvitationFields(),
    // Android install attribution (AD-9): this callback only, and only when a code is held.
    ...getAttributionFields(),
  });
  clearAttributionCode();

  // NE-01: a new person while the phone is required gets a ticket and no session (tokens are saved only for a session).
  if (isSignupRequired(data)) {
    return { kind: 'signup_required', signup: data };
  }
  await saveTokens(data.access_token, data.refresh_token);
  noteJoinedGroup(data.joined_group_id);
  // capture-onboarding CO-02, CO-03: the session exists; a group joined at account creation is recorded under it.
  identifyAccount(data.user?.id);
  trackGroupJoinedByInvite(data.joined_group_id);
  return { kind: 'signed_in', user: data.user };
}

/**
 * Per-call budget for the two best-effort network steps of sign-out. The
 * shared client's default is 30 s per call, which would leave a signed-out
 * user staring at a spinner on a dead connection.
 */
const SIGN_OUT_NETWORK_TIMEOUT_MS = 5_000;

/**
 * Rejects if `promise` has not settled within `ms`. Needed for
 * `deregisterDeviceToken`, whose first step (`getToken()` from the Firebase
 * SDK) is not covered by the axios request timeout. The underlying work is
 * not cancelled; its late outcome is ignored.
 */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      value => {
        clearTimeout(timer);
        resolve(value);
      },
      error => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Signs the user out (R-013), regardless of which method they originally
 * signed in with. Order matches §3.5/§5.2: de-register the FCM device token
 * first (best-effort, R-030/OI-2), then revoke the session server-side, then
 * clear the local Google session, then clear Keystore and the cookie jar.
 *
 * Offline-safe: both network steps are best-effort and time-boxed
 * (`SIGN_OUT_NETWORK_TIMEOUT_MS`). Any failure of either is logged (status /
 * code only, never the error object) and swallowed, so the local steps —
 * `GoogleSignin.signOut()` and `clearTokens()` — always run. A dropped
 * `POST /auth/logout` leaves the server session to expire on its own; the
 * device no longer holds any token for it.
 */
export async function signOut(): Promise<void> {
  try {
    await withCorrelationId(async correlationId => {
      const requestConfig = { correlationId, timeout: SIGN_OUT_NETWORK_TIMEOUT_MS };
      try {
        await withTimeout(deregisterDeviceToken(requestConfig), SIGN_OUT_NETWORK_TIMEOUT_MS);
      } catch (error) {
        // Best-effort only — accepted T1 residual risk (§5.2, OI-2). A
        // failed de-registration must never block the rest of sign-out.
        console.log('[auth] device token de-registration skipped', describeError(error));
      }
      await apiClient.post('/auth/logout', undefined, requestConfig);
    });
  } catch (error) {
    console.log('[auth] server logout failed; clearing local session', describeError(error));
  }

  try {
    await GoogleSignin.signOut();
  } catch {
    // Harmless no-op if the current session never used Google sign-in.
  }

  await clearTokens();
  // The refresh token lives in an HttpOnly cookie only the networking layer
  // can touch. `POST /auth/logout` (above) asks the server to revoke it and
  // clear it; this drops whatever is left locally. Best-effort, never throws.
  await clearCookieJar();
}
