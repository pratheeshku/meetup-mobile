/**
 * Sign in with Apple (iOS native) per DES-MEETUP-ADDENDUM-social-login AD-6, §5.2.
 *
 * Security:
 * - Only authorizationCode is sent to POST /auth/oauth/apple/callback.
 * - identityToken or any other Apple token is NEVER sent or stored (AD-5, AD-6).
 * - Generic user-facing failure message ("Apple sign-in failed. Please try again.");
 *   cancellations are silent.
 */
import { Platform } from 'react-native';
import { appleAuth } from '@invertase/react-native-apple-authentication';

import { getTermsVersion } from './terms';
import { apiClient } from '../api/client';
import { saveTokens } from '../storage/tokens';
import { clearAttributionCode, getAttributionFields } from '../attribution/installReferrer';
import { getInvitationFields, noteJoinedGroup } from '../links/linkStore';
import type { InvitationFields } from '../links/linkStore';
import { isSignupRequired } from './types';
import type { AuthResponse, SignupRequiredResponse, SocialSignInResult } from './types';
import { identifyAccount, trackGroupJoinedByInvite } from '../capture/capture';

export class AppleSignInCancelledError extends Error {
  constructor() {
    super('Apple sign-in was cancelled');
    this.name = 'AppleSignInCancelledError';
  }
}

export function isAppleSignInAvailable(): boolean {
  return Platform.OS === 'ios' && Boolean(appleAuth?.isSupported);
}

export async function signIn(): Promise<SocialSignInResult> {
  if (Platform.OS !== 'ios') {
    throw new Error('Apple sign-in is only available on iOS');
  }

  let appleAuthResponse;
  try {
    appleAuthResponse = await appleAuth.performRequest({
      requestedOperation: appleAuth.Operation.LOGIN,
      requestedScopes: [appleAuth.Scope.EMAIL, appleAuth.Scope.FULL_NAME],
    });
  } catch (err: unknown) {
    const error = err as { code?: string | number; message?: string };
    if (
      error?.code === appleAuth.Error?.CANCELED ||
      error?.code === '1001' ||
      error?.code === 1001 ||
      error?.code === 'ERR_REQUEST_CANCELED' ||
      error?.message?.includes('ERR_REQUEST_CANCELED') ||
      error?.message?.includes('canceled') ||
      error?.message?.includes('cancelled')
    ) {
      throw new AppleSignInCancelledError();
    }
    throw new Error('Apple sign-in failed. Please try again.');
  }

  const { authorizationCode, fullName } = appleAuthResponse;
  if (!authorizationCode) {
    throw new Error('Apple sign-in failed. Please try again.');
  }

  let fullNameString: string | undefined;
  if (fullName) {
    const given = fullName.givenName?.trim();
    const family = fullName.familyName?.trim();
    if (given || family) {
      fullNameString = [given, family].filter(Boolean).join(' ');
    }
  }

  const termsVersion = await getTermsVersion();

  const payload: {
    code: string;
    client_kind: 'native';
    full_name?: string;
    terms_version: string;
  } & InvitationFields = {
    code: authorizationCode,
    client_kind: 'native',
    terms_version: termsVersion,
    // Deep-links AD-8: only what a link supplied (empty otherwise). Sent on this callback only.
    ...getInvitationFields(),
    // iOS never holds a code, so nothing is added here (AD-9); kept symmetrical with the other callbacks.
    ...getAttributionFields(),
  };

  if (fullNameString) {
    payload.full_name = fullNameString;
  }

  try {
    const { data } = await apiClient.post<AuthResponse | SignupRequiredResponse>(
      '/auth/oauth/apple/callback',
      payload,
    );
    clearAttributionCode();
    // NE-01: a new person while the phone is required gets a ticket and no session.
    if (isSignupRequired(data)) {
      return { kind: 'signup_required', signup: data };
    }
    await saveTokens(data.access_token, data.refresh_token);
    noteJoinedGroup(data.joined_group_id);
    // capture-onboarding CO-02, CO-03: the session exists; a group joined at account creation is recorded under it.
    identifyAccount(data.user?.id);
    trackGroupJoinedByInvite(data.joined_group_id);
    return { kind: 'signed_in', user: data.user };
  } catch {
    // Never expose server detail
    throw new Error('Apple sign-in failed. Please try again.');
  }
}
