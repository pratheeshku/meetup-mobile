/**
 * capture-onboarding (task 3.1): the app's one adapter to @pratheeshku/capture-core-rn
 * (mocked centrally in jest.setup.js; no event leaves the test).
 * CO-09 start from GET /public/capture-config values, CO-02 identify/reset, CO-03 attribute rules,
 * CO-04 notification_type only, CO-11/AD-6 consent through the SDK only, CO-13 no free text.
 */
import { TurboModuleRegistry } from 'react-native';
import * as sdk from '@pratheeshku/capture-core-rn';

import {
  _resetCaptureForTests,
  captureNavigationState,
  identifyAccount,
  isAnalyticsOptedOut,
  isCaptureOn,
  resetAccount,
  setAnalyticsOptOut,
  startCapture,
  trackGroupJoinedByInvite,
  trackKeyAction,
  trackNotification,
} from '../capture';

const mockInit = sdk.init as jest.Mock;
const mockTrack = sdk.track as jest.Mock;
const mockIdentify = sdk.identify as jest.Mock;
const mockReset = sdk.reset as jest.Mock;
const mockConsent = sdk.consent as jest.Mock;
const mockNav = sdk.navigationStateChanged as jest.Mock;

// Obvious fakes only: no real key or collector in the repository.
const SETTINGS = {
  app_site_id: 'site-not-real',
  write_key: 'test-write-key-not-real',
  collector_url: 'https://collector.invalid',
};
const ACCOUNT = '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const GAME = '9a8b7c6d-5e4f-4321-8765-0fedcba98765';

beforeEach(() => {
  jest.clearAllMocks();
  _resetCaptureForTests();
});

describe('start (CO-08, CO-09)', () => {
  it('does not start the SDK when the write key is empty', () => {
    expect(startCapture({ ...SETTINGS, write_key: '' })).toBe(false);
    expect(mockInit).not.toHaveBeenCalled();
    expect(isCaptureOn()).toBe(false);
  });

  it('does not start the SDK when the capture object is missing (older server)', () => {
    expect(startCapture(undefined)).toBe(false);
    expect(mockInit).not.toHaveBeenCalled();
  });

  it('does not start the SDK when the write key is only spaces', () => {
    expect(startCapture({ ...SETTINGS, write_key: '   ' })).toBe(false);
    expect(mockInit).not.toHaveBeenCalled();
  });

  it('with capture off, every later call is a no-op (no SDK call at all)', () => {
    startCapture({ app_site_id: '', write_key: '', collector_url: '' });
    identifyAccount(ACCOUNT);
    trackKeyAction('game.left', { game_id: GAME });
    trackNotification('notification.received', 'event_invite');
    resetAccount();
    setAnalyticsOptOut(true);
    captureNavigationState({ index: 0, routes: [{ name: 'Home' }] });
    expect(mockIdentify).not.toHaveBeenCalled();
    expect(mockTrack).not.toHaveBeenCalled();
    expect(mockReset).not.toHaveBeenCalled();
    expect(mockConsent).not.toHaveBeenCalled();
    expect(mockNav).not.toHaveBeenCalled();
  });

  it('starts once with the write key, collector, site and every auto-capture family on', () => {
    expect(startCapture(SETTINGS)).toBe(true);
    startCapture(SETTINGS);
    expect(mockInit).toHaveBeenCalledTimes(1);
    expect(mockInit).toHaveBeenCalledWith({
      writeKey: 'test-write-key-not-real',
      collectorUrl: 'https://collector.invalid',
      siteId: 'site-not-real',
      autoCapture: { taps: true, errors: true, network: true, performance: true },
    });
    expect(isCaptureOn()).toBe(true);
  });

  it('leaves siteId out when the server sends none', () => {
    startCapture({ ...SETTINGS, app_site_id: '' });
    expect(mockInit.mock.calls[0][0]).not.toHaveProperty('siteId');
  });
});

describe('identity (CO-02)', () => {
  beforeEach(() => {
    startCapture(SETTINGS);
  });

  it('identifies with the account UUID as a string, once per account', () => {
    identifyAccount(ACCOUNT);
    identifyAccount(ACCOUNT);
    expect(mockIdentify).toHaveBeenCalledTimes(1);
    expect(mockIdentify).toHaveBeenCalledWith(ACCOUNT);
  });

  it('never identifies with something that is not an opaque ID (an email, a name)', () => {
    identifyAccount('ann@example.com');
    identifyAccount('Ann Lee');
    expect(mockIdentify).not.toHaveBeenCalled();
  });

  it('reset clears the account, so the next sign-in identifies again', () => {
    identifyAccount(ACCOUNT);
    resetAccount();
    identifyAccount(ACCOUNT);
    expect(mockReset).toHaveBeenCalledTimes(1);
    expect(mockIdentify).toHaveBeenCalledTimes(2);
  });
});

describe('key actions (CO-03, CO-13)', () => {
  beforeEach(() => {
    startCapture(SETTINGS);
  });

  it('passes the name and the opaque ID and fixed words through', () => {
    trackKeyAction('game.joined', { game_id: GAME, status: 'waitlisted' });
    trackKeyAction('account.signed_in', { method: 'google' });
    trackGroupJoinedByInvite(GAME);
    expect(mockTrack.mock.calls).toEqual([
      ['game.joined', { game_id: GAME, status: 'waitlisted' }],
      ['account.signed_in', { method: 'google' }],
      ['group.joined', { group_id: GAME, via: 'invite' }],
    ]);
  });

  it('drops an action whose attribute holds free text or an unknown word', () => {
    trackKeyAction('game.created', { game_id: 'Friday futsal at Ann place' });
    trackKeyAction('account.signed_up', { method: 'password' as 'email' });
    trackKeyAction('game.left', { game_id: GAME, title: 'x' } as unknown as { game_id: string });
    trackGroupJoinedByInvite(null);
    expect(mockTrack).not.toHaveBeenCalled();
  });

  it('never throws into the caller when the SDK fails (AD-4)', () => {
    mockTrack.mockImplementationOnce(() => {
      throw new Error('sdk failure');
    });
    expect(() => trackKeyAction('game.left', { game_id: GAME })).not.toThrow();
  });
});

describe('notifications (CO-04)', () => {
  beforeEach(() => {
    startCapture(SETTINGS);
  });

  it('records the notification_type and nothing else', () => {
    trackNotification('notification.received', 'event_invite');
    trackNotification('notification.opened', 'tournament_invited');
    expect(mockTrack.mock.calls).toEqual([
      ['notification.received', { notification_type: 'event_invite' }],
      ['notification.opened', { notification_type: 'tournament_invited' }],
    ]);
  });

  it('drops a type that is not a fixed backend word', () => {
    trackNotification('notification.received', 'Ann invited you to Friday futsal');
    trackNotification('notification.opened', undefined);
    expect(mockTrack).not.toHaveBeenCalled();
  });
});

describe('screens (CO-08)', () => {
  it('passes the navigator state to the SDK helper', () => {
    startCapture(SETTINGS);
    const state = { index: 0, routes: [{ name: 'Home' }] };
    captureNavigationState(state);
    expect(mockNav).toHaveBeenCalledWith(state);
  });
});

describe('Do not collect usage analytics (CO-11, AD-6)', () => {
  beforeEach(() => {
    startCapture(SETTINGS);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('turning it on calls consent denied; off calls consent granted and identifies the account again', () => {
    identifyAccount(ACCOUNT);
    mockIdentify.mockClear();
    setAnalyticsOptOut(true);
    expect(mockConsent).toHaveBeenLastCalledWith('denied');
    expect(mockIdentify).not.toHaveBeenCalled();
    setAnalyticsOptOut(false);
    expect(mockConsent).toHaveBeenLastCalledWith('granted');
    expect(mockIdentify).toHaveBeenCalledWith(ACCOUNT);
  });

  it('reads the decision the SDK stored on the device (no app-side consent storage)', () => {
    const getItem = jest.fn((key: string): string | null => (key === 'cc:test-write-key-not-real:consent' ? 'denied' : null));
    jest.spyOn(TurboModuleRegistry, 'get').mockImplementation(((name: string) =>
      name === 'CaptureCore' ? { getItem } : null) as unknown as typeof TurboModuleRegistry.get);
    expect(isAnalyticsOptedOut()).toBe(true);
    getItem.mockReturnValue('granted');
    expect(isAnalyticsOptedOut()).toBe(false);
  });

  it('reads false when the native module is absent', () => {
    jest.spyOn(TurboModuleRegistry, 'get').mockReturnValue(null);
    expect(isAnalyticsOptedOut()).toBe(false);
  });
});
