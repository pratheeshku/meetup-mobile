/**
 * capture-onboarding (task 3.1):
 * - CO-04: notification.received from the Firebase foreground handler and notification.opened from a
 *   tap carry notification_type only (never title, body, sender or entity ID).
 * - CO-11 / AD-6: the Settings switch "Do not collect usage analytics" calls the SDK's consent only,
 *   with the privacy line; both are hidden while capture is off.
 * The SDK is the central jest.setup.js mock.
 */
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import * as firebaseMessaging from '@react-native-firebase/messaging';
import * as sdk from '@pratheeshku/capture-core-rn';

import { getNotificationSettings } from '../../api/profile';
import NotificationBanner from '../../components/NotificationBanner';
import { onMessage } from '../../notifications/fcm';
import { dismissBanner, showBanner } from '../../notifications/notificationBannerStore';
import { navigationRef } from '../../notifications/notificationRouting';
import SettingsScreen from '../../screens/SettingsScreen';
import { act, pressableWithText, renderAsync, texts } from '../../test-utils/render';
import type { Instance } from '../../test-utils/render';
import { _resetCaptureForTests, startCapture } from '../capture';

jest.mock('../../api/client', () => ({ apiClient: { post: jest.fn(), delete: jest.fn(), get: jest.fn() } }));
jest.mock('../../hooks/useUnreadCount', () => ({ refreshUnreadCount: jest.fn() }));
jest.mock('../../api/profile', () => ({
  getNotificationSettings: jest.fn(),
  updateNotificationSettings: jest.fn(),
  requestDeletion: jest.fn(),
  parseOwnsGroupsError: jest.fn(),
}));

const mockTrack = sdk.track as jest.Mock;
const mockConsent = sdk.consent as jest.Mock;
const mockOnMessage = firebaseMessaging.onMessage as jest.Mock;

const SETTINGS = { app_site_id: 'site-not-real', write_key: 'test-write-key-not-real', collector_url: 'https://collector.invalid' };
const NOTICE =
  'GameOn SG records how the app is used and any errors, linked to your account ID (not your name, email or phone), to fix problems you report. It is stored in Singapore. To opt out, turn on Do not collect usage analytics.';
const METRICS = { frame: { x: 0, y: 0, width: 360, height: 640 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  _resetCaptureForTests();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('notifications (CO-04)', () => {
  it('the foreground handler hands over the notification_type only', () => {
    startCapture(SETTINGS);
    let deliver: (message: unknown) => void = () => {};
    mockOnMessage.mockImplementation((_m: unknown, cb: (message: unknown) => void) => {
      deliver = cb;
      return () => {};
    });
    const received: string[] = [];
    onMessage(type => received.push(type));
    deliver({
      messageId: 'm1',
      data: { notification_type: 'event_invite', entity_id: 'evt-7', title: 'Ann invited you', body: 'Friday futsal' },
      notification: { title: 'Ann invited you', body: 'Friday futsal' },
    });
    expect(received).toEqual(['event_invite']);
    dismissBanner();
  });

  it('a tap on the in-app banner records notification.opened {notification_type} and nothing else', () => {
    startCapture(SETTINGS);
    jest.spyOn(navigationRef, 'isReady').mockReturnValue(false);
    let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
    ReactTestRenderer.act(() => {
      showBanner({ notification_type: 'event_invite', entity_id: 'evt-1', title: 'New invite', body: 'Ann invited you' });
    });
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={METRICS}>
          <NotificationBanner />
        </SafeAreaProvider>,
      );
    });
    const tree = renderer as ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      pressableWithText(tree.root, 'New invite').props.onPress();
    });
    expect(mockTrack.mock.calls).toEqual([['notification.opened', { notification_type: 'event_invite' }]]);
    ReactTestRenderer.act(() => {
      tree.unmount();
      dismissBanner();
    });
  });
});

describe('Settings: Do not collect usage analytics (CO-11, AD-6)', () => {
  async function mount(): Promise<Instance> {
    (getNotificationSettings as jest.Mock).mockResolvedValue({ push_enabled: true, email_enabled: true });
    const props = { navigation: { goBack: jest.fn(), navigate: jest.fn() } } as unknown as React.ComponentProps<typeof SettingsScreen>;
    return renderAsync(
      <SafeAreaProvider initialMetrics={METRICS}>
        <SettingsScreen {...props} />
      </SafeAreaProvider>,
    );
  }
  const toggle = (root: Instance): Instance | undefined =>
    root.findAll(n => n.props.testID === 'settings-analytics-opt-out' && typeof n.props.onValueChange === 'function')[0];

  it('is hidden, with its privacy line, while capture is off (no write key)', async () => {
    startCapture({ app_site_id: '', write_key: '', collector_url: '' });
    const root = await mount();
    expect(toggle(root)).toBeUndefined();
    expect(texts(root)).not.toContain(NOTICE);
  });

  it('shows the switch and the privacy line; on calls consent denied, off calls consent granted', async () => {
    startCapture(SETTINGS);
    const root = await mount();
    const all = texts(root);
    expect(all).toContain('Do not collect usage analytics');
    expect(all).toContain(NOTICE);
    expect(toggle(root)?.props.value).toBe(false);

    await act(async () => {
      toggle(root)?.props.onValueChange(true);
    });
    expect(mockConsent).toHaveBeenLastCalledWith('denied');
    expect(toggle(root)?.props.value).toBe(true);

    await act(async () => {
      toggle(root)?.props.onValueChange(false);
    });
    expect(mockConsent).toHaveBeenLastCalledWith('granted');
    expect(mockConsent).toHaveBeenCalledTimes(2);
  });
});
