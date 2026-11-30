/**
 * priority1-nov23 P1-06, amended by priority-changes-nov30 AD-4: Android hands the Status picture straight to WhatsApp
 * when it is installed, and the message carries the item's link from the share-link builder.
 */
import React from 'react';
import { Platform } from 'react-native';
import { act, create } from 'react-test-renderer';

import { useStatusShare } from '../useStatusShare';
import type { StatusShare } from '../useStatusShare';
import type { ShareTarget } from '../../links/shareLinks';

jest.mock('../../api/config', () => ({
  getClientConfig: jest.fn(),
}));

const { getClientConfig } = jest.requireMock('../../api/config') as { getClientConfig: jest.Mock };

const share = (jest.requireMock('react-native-share') as {
  default: { open: jest.Mock; shareSingle: jest.Mock; isPackageInstalled: jest.Mock };
}).default;

const viewShot = jest.requireMock('react-native-view-shot') as { captureRef: jest.Mock };

const GAME: ShareTarget = { kind: 'game', eventId: 'g1' };

function mountHook(target: ShareTarget | null = GAME): () => StatusShare {
  let latest: StatusShare | undefined;
  const ref = { current: {} };
  function Probe(): null {
    latest = useStatusShare(ref, 'Friday doubles', target);
    return null;
  }
  act(() => {
    create(<Probe />);
  });
  return () => latest as StatusShare;
}

const setOS = (os: 'ios' | 'android'): void => {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
};

beforeEach(() => {
  share.open.mockClear();
  share.shareSingle.mockClear();
  share.isPackageInstalled.mockReset().mockResolvedValue({ isInstalled: false });
  getClientConfig.mockReset().mockResolvedValue({ link_base_url: 'https://example.test', app_links_enabled: true });
});

it('Android with WhatsApp: shareSingle to WhatsApp with the image and the link message', async () => {
  setOS('android');
  share.isPackageInstalled.mockImplementation((pkg: string) => Promise.resolve({ isInstalled: pkg === 'com.whatsapp' }));
  const hook = mountHook();
  await act(async () => {
    await hook().share();
  });
  expect(share.shareSingle).toHaveBeenCalledWith(
    expect.objectContaining({
      social: 'whatsapp',
      url: 'file:///tmp/status.png',
      type: 'image/png',
      message: 'Friday doubles: tap to respond https://example.test/l/game/g1',
    }),
  );
  expect(share.open).not.toHaveBeenCalled();
});

it('the tournament link uses the tournament path; the hash form is used when app links are off', async () => {
  setOS('ios');
  const tournament = mountHook({ kind: 'tournament', tournamentId: 't9' });
  await act(async () => {
    await tournament().share();
  });
  expect(share.open).toHaveBeenLastCalledWith(
    expect.objectContaining({ message: 'Friday doubles: tap to respond https://example.test/l/tournament/t9' }),
  );
  getClientConfig.mockResolvedValue({ link_base_url: 'https://example.test', app_links_enabled: false });
  const game = mountHook();
  await act(async () => {
    await game().share();
  });
  expect(share.open).toHaveBeenLastCalledWith(
    expect.objectContaining({ message: 'Friday doubles: tap to respond https://example.test/#event-detail/g1' }),
  );
});

it('no link base (or a failed config read): the message is the title alone and the share still goes ahead', async () => {
  setOS('ios');
  getClientConfig.mockRejectedValue(new Error('offline'));
  const hook = mountHook();
  await act(async () => {
    await hook().share();
  });
  expect(share.open).toHaveBeenCalledWith(expect.objectContaining({ message: 'Friday doubles', type: 'image/png' }));
  expect(hook().error).toBeNull();
});

it('Android with WhatsApp Business only: shares to WhatsApp Business', async () => {
  setOS('android');
  share.isPackageInstalled.mockImplementation((pkg: string) => Promise.resolve({ isInstalled: pkg === 'com.whatsapp.w4b' }));
  const hook = mountHook();
  await act(async () => {
    await hook().share();
  });
  expect(share.shareSingle).toHaveBeenCalledWith(expect.objectContaining({ social: 'whatsappbusiness' }));
});

it('Android without WhatsApp: falls back to the system share sheet', async () => {
  setOS('android');
  const hook = mountHook();
  await act(async () => {
    await hook().share();
  });
  expect(share.shareSingle).not.toHaveBeenCalled();
  expect(share.open).toHaveBeenCalledWith(expect.objectContaining({ url: 'file:///tmp/status.png', type: 'image/png' }));
  expect(hook().error).toBeNull();
});

it('captures the picture (a plain View) without the full-scroll option', async () => {
  setOS('ios');
  viewShot.captureRef.mockClear();
  const hook = mountHook();
  await act(async () => {
    await hook().share();
  });
  expect(viewShot.captureRef.mock.calls[0][1]).not.toHaveProperty('snapshotContentContainer');
});
