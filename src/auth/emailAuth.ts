/**
 * Email/password auth (DES-MEETUP-MOBILE.md §3.5, §4.2; R-012;
 * DES-MEETUP-ADDENDUM-email-auth AD-1, AD-2, AD-3, AD-5).
 *
 * Passwords, codes, and tokens are passed directly through to the API call
 * and are never stored, logged, or held anywhere beyond the call itself (R-111, P10).
 */
import { apiClient } from '../api/client';
import { clearAttributionCode, getAttributionFields } from '../attribution/installReferrer';
import { saveTokens } from '../storage/tokens';
import { getTermsVersion } from './terms';
import { getInvitationFields, noteJoinedGroup } from '../links/linkStore';
import type { AuthResponse } from './types';
import { identifyAccount, trackGroupJoinedByInvite, trackKeyAction } from '../capture/capture';
import type { UserProfile } from '../types/user';

export interface SignupParams {
  email: string;
  password: string;
  display_name: string;
  nickname: string;
  terms_version?: string;
  /**
   * NE-01: E.164 number and the consent version it was given under. Sent only when both are given; with the admin flag off the screen gives
   * neither and the body is exactly as before. PII: never logged.
   */
  mobile_number?: string;
  mobile_consent_version?: string;
  /** Task 1.7: the `phone_proof` of a verified WhatsApp code, sent only while verification is active. A secret: never logged. */
  mobile_verification?: string;
}

/** Signs in with email/password (R-012) and stores the returned tokens. */
export async function login(email: string, password: string): Promise<UserProfile> {
  const { data } = await apiClient.post<AuthResponse>('/auth/login', { email, password });
  await saveTokens(data.access_token, data.refresh_token);
  return data.user;
}

/**
 * Signs up a new account (DES-MEETUP-ADDENDUM-email-auth AD-5, D1).
 * Returns no tokens; user must verify email.
 *
 * Deep-links AD-8 (supersedes D1): when a link supplied them, the optional UUIDs `invitation_token`,
 * `ref`, `event_id` and `invite` are sent here (account creation only; never at ordinary sign-in).
 * With no link the body is exactly as before. When the response carries `joined_group_id` the person
 * is opened into that group after they sign in (AD-10).
 */
export async function signup(params: SignupParams): Promise<void> {
  const termsVersion = params.terms_version ?? (await getTermsVersion());
  const { data } = await apiClient.post<{ joined_group_id?: string | null } | undefined>('/auth/signup', {
    ...getInvitationFields(),
    // Android install attribution (AD-9): present only when the Play referrer supplied a code.
    ...getAttributionFields(),
    email: params.email,
    password: params.password,
    display_name: params.display_name,
    nickname: params.nickname,
    terms_version: termsVersion,
    ...(params.mobile_number && params.mobile_consent_version
      ? {
          mobile_number: params.mobile_number,
          mobile_consent_version: params.mobile_consent_version,
          ...(params.mobile_verification ? { mobile_verification: params.mobile_verification } : {}),
        }
      : {}),
  });
  clearAttributionCode();
  noteJoinedGroup(data?.joined_group_id);
  // capture-onboarding CO-03: the account exists once POST /auth/signup answered 2xx (no session yet: verification comes next).
  trackKeyAction('account.signed_up', { method: 'email' });
  trackGroupJoinedByInvite(data?.joined_group_id);
}

/**
 * `POST /auth/complete-signup` (NE-01, AD-3): turns a social `signup_ticket` and the person's number into an account and a session, and stores
 * the tokens. The ticket and the number go only into the request body: never logged, never kept. A 400 means the ticket is invalid, expired
 * or used (sign in again); a 422 or 409 does not use the ticket up.
 */
export async function completeSignup(params: {
  ticket: string;
  mobile_number: string;
  mobile_consent_version: string;
  mobile_verification?: string;
}): Promise<UserProfile> {
  const { data } = await apiClient.post<AuthResponse>('/auth/complete-signup', {
    ticket: params.ticket,
    mobile_number: params.mobile_number,
    mobile_consent_version: params.mobile_consent_version,
    ...(params.mobile_verification ? { mobile_verification: params.mobile_verification } : {}),
  });
  await saveTokens(data.access_token, data.refresh_token);
  // The invitation fields travelled in the sign-up ticket (sent on the social callback only).
  noteJoinedGroup(data.joined_group_id);
  // capture-onboarding CO-02, CO-03: the session exists; a group joined at account creation is recorded under it.
  identifyAccount(data.user?.id);
  trackGroupJoinedByInvite(data.joined_group_id);
  return data.user;
}

/**
 * Completes email verification with the 6-digit code.
 * (DES-MEETUP-ADDENDUM-email-auth AD-5).
 */
export async function verifyEmail(email: string, code: string): Promise<void> {
  await apiClient.post('/auth/verify-email', { email, code });
}

/**
 * Resends a verification code for an unverified account.
 * (DES-MEETUP-ADDENDUM-email-auth AD-1, AD-5).
 */
export async function resendVerification(email: string): Promise<void> {
  await apiClient.post('/auth/resend-verification', { email });
}

export interface PasswordResetRequestResponse {
  detail?: string;
  code?: string;
}

/**
 * Requests a password reset link sent to the user's email.
 * (DES-MEETUP-ADDENDUM-email-auth AD-2, AD-5, AD-7).
 * For Google-only accounts, returns { detail, code: 'oauth_only' }.
 */
export async function requestPasswordReset(
  email: string,
): Promise<PasswordResetRequestResponse | undefined> {
  const { data } = await apiClient.post<PasswordResetRequestResponse>(
    '/auth/reset-password-request',
    { email },
  );
  return data;
}

/**
 * `POST /auth/reset-password-with-token` (email-auth AD-3, deep-links AD-7). 200 `Password updated`;
 * every failure is 400 `This link is invalid or has expired.` (or 429). The token and the password go
 * only into the request body: never logged, never kept.
 */
export async function resetPasswordWithToken(token: string, newPassword: string): Promise<void> {
  await apiClient.post('/auth/reset-password-with-token', { token, new_password: newPassword });
}
