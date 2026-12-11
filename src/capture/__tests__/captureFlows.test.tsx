/**
 * capture-onboarding (task 3.1) through the REAL apiClient (only the transport, Keychain and cookie
 * jar are faked, src/test-utils/apiHarness) and the real AuthProvider:
 * - CO-02: identify(users.id) on sign-in and on start with a stored session; reset() on sign-out
 *   (account deletion signs out) and when the session ends.
 * - CO-03: key actions only after the server's 2xx, never after a 4xx or 5xx.
 * The SDK is the central jest.setup.js mock.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import * as sdk from '@pratheeshku/capture-core-rn';

import { clearCookieJar } from '../../api/cookies';
import { createEvent, declineEvent, respondToEventInvitation, rsvpEvent, withdrawEvent } from '../../api/events';
import { joinGroupByInvitation } from '../../api/groups';
import { registerForTournament } from '../../api/tournaments';
import { signup } from '../../auth/emailAuth';
import { clearTokens } from '../../storage/tokens';
import { ACCESS_SERVICE, installFakeBackend } from '../../test-utils/apiHarness';
import type { FakeBackend, FakeReply } from '../../test-utils/apiHarness';
import { act } from '../../test-utils/render';
import { AuthProvider, useAuth } from '../../auth/AuthContext';
import type { CreateEventInput } from '../../types/event';
import { _resetCaptureForTests, startCapture } from '../capture';

jest.mock('../../utils/delay', () => {
  const actual = jest.requireActual('../../utils/delay') as typeof import('../../utils/delay');
  return { ...actual, delay: jest.fn(() => Promise.resolve()) };
});
jest.mock('../../api/cookies', () => ({ clearCookieJar: jest.fn() }));
jest.mock('../../notifications/fcm', () => ({
  deregisterDeviceToken: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../notifications/pushRegistration', () => ({
  startPushRegistration: jest.fn(() => jest.fn()),
}));

const mockTrack = sdk.track as jest.Mock;
const mockIdentify = sdk.identify as jest.Mock;
const mockReset = sdk.reset as jest.Mock;

const ACCOUNT = '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const USER = { id: ACCOUNT, email: 'ann@example.com', nickname: 'ann', display_name: 'Ann Lee' };
const GAME = '9a8b7c6d-5e4f-4321-8765-0fedcba98765';
const TOURNAMENT = '1b2c3d4e-5f60-4718-9a0b-1c2d3e4f5a6b';
const GROUP = '7e6d5c4b-3a29-4180-b7c6-d5e4f3a2b1c0';

let backend: FakeBackend;
let auth: ReturnType<typeof useAuth>;
function Probe(): null {
  auth = useAuth();
  return null;
}
let mounted: ReactTestRenderer.ReactTestRenderer | null = null;
const mount = async (): Promise<void> => {
  await ReactTestRenderer.act(async () => {
    mounted = ReactTestRenderer.create(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
  });
};

/** Every call the SDK mock received, in order, as [name, args]. */
function sdkCalls(): Array<[string, unknown[]]> {
  const all: Array<[string, unknown[], number]> = [];
  for (const [name, fn] of [
    ['identify', mockIdentify],
    ['track', mockTrack],
    ['reset', mockReset],
  ] as const) {
    fn.mock.calls.forEach((args, i) => all.push([name, args, fn.mock.invocationCallOrder[i]]));
  }
  return all.sort((a, b) => a[2] - b[2]).map(([name, args]) => [name, args]);
}

/** No personal data of USER in any SDK call (CO-02, CO-13). */
function expectNoPersonalData(): void {
  const text = JSON.stringify(sdkCalls());
  for (const value of [USER.email, USER.nickname, USER.display_name]) {
    expect(text).not.toContain(value);
  }
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  (clearCookieJar as jest.Mock).mockResolvedValue(true);
  _resetCaptureForTests();
  startCapture({ app_site_id: 'site-not-real', write_key: 'test-write-key-not-real', collector_url: 'https://collector.invalid' });
  backend = installFakeBackend();
  await clearTokens();
});

afterEach(() => {
  ReactTestRenderer.act(() => {
    mounted?.unmount();
  });
  mounted = null;
  jest.restoreAllMocks();
});

describe('identify and reset (CO-02)', () => {
  it('start with a stored session identifies with the account UUID', async () => {
    backend.stored[ACCESS_SERVICE] = 'stored-access';
    backend.route = config => (config.url === '/users/me' ? { data: USER } : { status: 404 });
    await mount();
    expect(auth.user?.id).toBe(ACCOUNT);
    expect(mockIdentify).toHaveBeenCalledTimes(1);
    expect(mockIdentify).toHaveBeenCalledWith(ACCOUNT);
    expectNoPersonalData();
  });

  it('email sign-in identifies first, then records account.signed_in {method: email}; sign-out resets', async () => {
    backend.route = config => {
      if (config.url === '/auth/login') {
        return { data: { access_token: 'acc', user: USER } };
      }
      if (config.url === '/auth/refresh') {
        return { data: { access_token: null } };
      }
      return { data: {} };
    };
    await mount();
    expect(mockIdentify).not.toHaveBeenCalled();

    await act(async () => {
      await auth.signInWithEmail('ann@example.com', 'pw');
    });
    expect(sdkCalls()).toEqual([
      ['identify', [ACCOUNT]],
      ['track', ['account.signed_in', { method: 'email' }]],
    ]);

    await act(async () => {
      await auth.signOut();
    });
    expect(mockReset).toHaveBeenCalledTimes(1);
    expect(auth.user).toBeNull();
    expectNoPersonalData();
  });

  it('a wrong password (401) records nothing and identifies no one', async () => {
    backend.route = config =>
      config.url === '/auth/login' ? { status: 401, data: { detail: 'bad' } } : { data: { access_token: null } };
    await mount();
    await act(async () => {
      await expect(auth.signInWithEmail('ann@example.com', 'nope')).rejects.toBeTruthy();
    });
    expect(mockIdentify).not.toHaveBeenCalled();
    expect(mockTrack).not.toHaveBeenCalled();
    expect(mockReset).not.toHaveBeenCalled();
  });

  it('an ended session (refresh rejected on start) resets', async () => {
    backend.stored[ACCESS_SERVICE] = 'expired-access';
    backend.route = config => (config.url === '/auth/refresh' ? { status: 401 } : { status: 401 });
    await mount();
    expect(auth.user).toBeNull();
    expect(mockReset).toHaveBeenCalledTimes(1);
  });
});

describe('email sign-up (CO-03)', () => {
  it('records account.signed_up {method: email} and a group joined by the invitation after the 2xx', async () => {
    backend.route = () => ({ data: { joined_group_id: GROUP } });
    await signup({ email: 'ann@example.com', password: 'pw', display_name: 'Ann Lee', nickname: 'ann', terms_version: 'v1' });
    expect(mockTrack.mock.calls).toEqual([
      ['account.signed_up', { method: 'email' }],
      ['group.joined', { group_id: GROUP, via: 'invite' }],
    ]);
    expectNoPersonalData();
  });

  it('records nothing when the server refuses the sign-up (409)', async () => {
    backend.route = () => ({ status: 409, data: { detail: 'taken' } });
    await expect(
      signup({ email: 'ann@example.com', password: 'pw', display_name: 'Ann Lee', nickname: 'ann', terms_version: 'v1' }),
    ).rejects.toBeTruthy();
    expect(mockTrack).not.toHaveBeenCalled();
  });
});

describe('key actions only after a 2xx (CO-03)', () => {
  const ok = (data: unknown = {}): FakeReply => ({ data });

  it.each<[string, () => Promise<unknown>, FakeReply, [string, Record<string, string>]]>([
    ['create a game', () => createEvent({ title: 't' } as unknown as CreateEventInput), ok({ id: GAME, title: 't' }), ['game.created', { game_id: GAME }]],
    ['join a game (going)', () => rsvpEvent(GAME), ok({ status: 'going' }), ['game.joined', { game_id: GAME, status: 'going' }]],
    ['join a full game (waitlisted)', () => rsvpEvent(GAME), ok({ status: 'waitlisted' }), ['game.joined', { game_id: GAME, status: 'waitlisted' }]],
    ['accept a game invitation', () => respondToEventInvitation(GAME, true), ok({ participation_status: 'waitlisted' }), ['game.joined', { game_id: GAME, status: 'waitlisted' }]],
    ['refuse a game invitation', () => respondToEventInvitation(GAME, false), ok({ participation_status: null }), ['game.declined', { game_id: GAME }]],
    ['leave a game', () => withdrawEvent(GAME), ok(), ['game.left', { game_id: GAME }]],
    ['decline a game', () => declineEvent(GAME), ok({ declined: true }), ['game.declined', { game_id: GAME }]],
    ['register for a tournament', () => registerForTournament(TOURNAMENT), ok(), ['tournament.registered', { tournament_id: TOURNAMENT }]],
    ['join a group by invitation', () => joinGroupByInvitation('tok'), ok({ group_id: GROUP, outcome: 'joined' }), ['group.joined', { group_id: GROUP, via: 'invite' }]],
  ])('%s: tracked after the 2xx', async (_name, call, reply, expected) => {
    backend.route = () => reply;
    await call();
    expect(mockTrack.mock.calls).toEqual([expected]);
  });

  it.each<[string, () => Promise<unknown>]>([
    ['create a game', () => createEvent({ title: 't' } as unknown as CreateEventInput)],
    ['join a game', () => rsvpEvent(GAME)],
    ['accept a game invitation', () => respondToEventInvitation(GAME, true)],
    ['leave a game', () => withdrawEvent(GAME)],
    ['decline a game', () => declineEvent(GAME)],
    ['register for a tournament', () => registerForTournament(TOURNAMENT)],
    ['join a group by invitation', () => joinGroupByInvitation('tok')],
  ])('%s: nothing tracked after a 409 or a 500', async (_name, call) => {
    for (const status of [409, 500]) {
      backend.route = () => ({ status, data: { detail: 'refused' } });
      await expect(call()).rejects.toBeTruthy();
    }
    expect(mockTrack).not.toHaveBeenCalled();
  });

  it('an invitation link for a group the person is already in is not a join', async () => {
    backend.route = () => ({ data: { group_id: GROUP, outcome: 'already_member' } });
    await joinGroupByInvitation('tok');
    expect(mockTrack).not.toHaveBeenCalled();
  });
});
