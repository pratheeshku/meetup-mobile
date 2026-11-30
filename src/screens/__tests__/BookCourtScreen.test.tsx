/**
 * Book court tab (DES-MEETUP-ADDENDUM-priority-changes-nov30 AD-5): every active provider from `GET /home/court-booking`
 * in admin order as the existing court booking rows, a name search on the device, an empty state, and the per-provider
 * full-logo option. Book opens the provider link in the system browser (tournament-experience AD-T2, carried over from
 * the former Home block test). The REAL screen and rows are rendered; only the API boundary is mocked.
 */
import React from 'react';
import { Image, Linking, StyleSheet } from 'react-native';

import { getCourtBooking } from '../../api/home';
import { act, renderAsync, texts } from '../../test-utils/render';
import type { Instance } from '../../test-utils/render';
import { colors } from '../../theme/tokens';
import BookCourtScreen, { filterProviders } from '../BookCourtScreen';

jest.mock('../../api/home', () => ({ getCourtBooking: jest.fn() }));

const PROVIDERS = [
  { id: 'p1', name: 'CourtHub', description: 'Book badminton and tennis courts.', booking_url: 'https://courthub.example/book', logo_url: null },
  { id: 'p2', name: 'CourtNow', description: 'Hourly court rentals.', booking_url: 'https://courtnow.example', logo_url: null },
];

async function mount(): Promise<Instance> {
  // A focused screen loads on mount (useRefetchOnFocus).
  const navigation = { addListener: jest.fn(() => jest.fn()), isFocused: () => true };
  const props = { navigation, route: { key: 'k', name: 'BookCourtHome' } } as unknown as React.ComponentProps<
    typeof BookCourtScreen
  >;
  return renderAsync(<BookCourtScreen {...props} />);
}
const search = (root: Instance): Instance => root.find(n => n.props.testID === 'book-court-search' && typeof n.props.onChangeText === 'function');

beforeEach(() => {
  (getCourtBooking as jest.Mock).mockReset().mockResolvedValue(PROVIDERS);
});

describe('Book court tab', () => {
  it('shows the court booking title, then each provider in admin order with its description and a Book link', async () => {
    const all = texts(await mount());
    expect(all).toContain('Book a court');
    expect(all).toContain('Reserve a court with one of our booking partners.');
    expect(all.indexOf('CourtHub')).toBeLessThan(all.indexOf('CourtNow'));
    expect(all).toContain('Book badminton and tennis courts.');
    expect(all).toContain('Opens in your browser');
    expect(all.filter(x => x === 'Book')).toHaveLength(2);
  });

  it('every Book button is the call-to-action blue with white text (tournament-registration AD-8)', async () => {
    const root = await mount();
    const backgrounds = ['p1', 'p2'].map(id => {
      const node = root.findAll(n => n.props.testID === `court-book-${id}` && typeof n.props.onPress === 'function')[0];
      const style = typeof node.props.style === 'function' ? node.props.style({ pressed: false }) : node.props.style;
      return StyleSheet.flatten(style).backgroundColor;
    });
    expect(new Set(backgrounds)).toEqual(new Set([colors.ctaBlue]));
  });

  it('Book opens the provider link in the system browser and sends nothing about the user', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const root = await mount();
    const button = root.findAll(n => n.props.testID === 'court-book-p1' && typeof n.props.onPress === 'function')[0];
    expect(button.props.accessibilityLabel).toBe('Book a court with CourtHub');
    await act(async () => {
      button.props.onPress();
    });
    expect(open).toHaveBeenCalledWith('https://courthub.example/book');
    open.mockRestore();
  });

  it('the search box filters by provider name on the device, with an empty state for no match', async () => {
    const root = await mount();
    await act(async () => search(root).props.onChangeText('now'));
    expect(texts(root)).toContain('CourtNow');
    expect(texts(root)).not.toContain('CourtHub');
    await act(async () => search(root).props.onChangeText('zzz'));
    expect(texts(root)).toContain('No booking partners match "zzz"');
    expect(getCourtBooking).toHaveBeenCalledTimes(1); // filtering asks the server nothing
  });

  it('shows the empty state when no provider is active (the tab stays), and an error with Retry when the read fails', async () => {
    (getCourtBooking as jest.Mock).mockResolvedValue([]);
    expect(texts(await mount())).toContain('No booking partners right now.');
    (getCourtBooking as jest.Mock).mockRejectedValueOnce(new Error('down'));
    const failed = await mount();
    expect(texts(failed)).toContain('Could not load booking partners.');
  });

  it('a provider set to full logo shows the whole logo fitted in the tile; the default stays cropped', async () => {
    (getCourtBooking as jest.Mock).mockResolvedValue([
      { ...PROVIDERS[0], logo_url: 'https://cdn.example/a.png', logo_display: 'full' },
      { ...PROVIDERS[1], logo_url: 'https://cdn.example/b.png', logo_display: 'cropped' },
    ]);
    const root = await mount();
    const images = root.findAllByType(Image);
    expect(images.map(image => image.props.resizeMode)).toEqual(['contain', 'cover']);
    expect(images.map(image => image.props.testID)).toEqual(['court-provider-logo-full', 'court-provider-logo']);
  });
});

describe('filterProviders', () => {
  it('matches the name case-insensitively and keeps everything for a blank query', () => {
    expect(filterProviders(PROVIDERS, '  ').map(p => p.id)).toEqual(['p1', 'p2']);
    expect(filterProviders(PROVIDERS, 'HUB').map(p => p.id)).toEqual(['p1']);
  });
});
