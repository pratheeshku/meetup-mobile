/**
 * Home (tournament-experience AD-T2, board HomeBooking): the "Create a game in seconds" card is gone. Create game stays
 * on the centre + of the bottom bar (CreateTabButton), not on Home. Since priority-changes-nov30 AD-2 the Book a court
 * block is not on Home either: the providers are the Book court tab (BookCourtScreen.test.tsx).
 */
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getCourtBooking } from '../../api/home';
import { getEvents } from '../../api/events';
import { getGroups } from '../../api/groups';
import { getProfile, getProfileSummary } from '../../api/profile';
import { getSports } from '../../api/sports';
import { renderAsync, texts } from '../../test-utils/render';
import type { Instance } from '../../test-utils/render';
import HomeScreen from '../HomeScreen';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useScrollToTop: jest.fn(),
  useFocusEffect: jest.fn(),
}));
jest.mock('../../api/events', () => ({ getEvents: jest.fn() }));
jest.mock('../../api/groups', () => ({ getMyGroups: jest.fn(), getGroups: jest.fn() }));
jest.mock('../../api/profile', () => ({ getProfile: jest.fn(), getProfileSummary: jest.fn() }));
jest.mock('../../api/sports', () => ({ getSports: jest.fn() }));
// Greeting AD-16: Home reads GET /config/client on every open; no network in tests (switch off by default).
jest.mock('../../api/config', () => ({
  ...jest.requireActual('../../api/config'),
  getClientConfig: jest.fn().mockResolvedValue({}),
}));
jest.mock('../../api/home', () => ({
  gameItem: (event: { id: string }) => ({ kind: 'game', id: event.id, event }),
  listItemKey: (item: { kind: string; id: string }) => `${item.kind}-${item.id}`,
  BUNDLED_FALLBACK_BANNER: { fallback: { id: 'fb', alt_text: 'fallback' }, banners: [], interval_seconds: 5 },
  getCachedBanners: jest.fn().mockResolvedValue(null),
  getCachedMenu: jest.fn().mockResolvedValue(null),
  getHomeBanners: jest.fn().mockRejectedValue(new Error('offline')),
  getHomeMenu: jest.fn().mockResolvedValue(null),
  getHomeSummary: jest.fn().mockRejectedValue(new Error('offline')),
  getCourtBooking: jest.fn(),
  getPublicGames: jest.fn().mockResolvedValue({ items: [], total: 0, window_days: 30 }),
}));
jest.mock('../../hooks/useUnreadCount', () => ({ refreshUnreadCount: jest.fn(), useUnreadBadgeCount: () => 0 }));
jest.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me', nickname: 'sam', display_name: 'Sam' } }) }));

const METRICS = { frame: { x: 0, y: 0, width: 360, height: 640 }, insets: { top: 24, left: 0, right: 0, bottom: 0 } };
const navigate = jest.fn();

const PROVIDERS = [
  { id: 'p1', name: 'CourtHub', description: 'Book badminton and tennis courts.', booking_url: 'https://courthub.example/book', logo_url: null },
  { id: 'p2', name: 'CourtNow', description: 'Hourly court rentals.', booking_url: 'https://courtnow.example', logo_url: null },
];

async function mount(): Promise<Instance> {
  const props = {
    navigation: { navigate, addListener: jest.fn(() => jest.fn()) },
    route: { key: 'k', name: 'EventsList', params: undefined },
  } as unknown as React.ComponentProps<typeof HomeScreen>;
  return renderAsync(
    <SafeAreaProvider initialMetrics={METRICS}>
      <HomeScreen {...props} />
    </SafeAreaProvider>,
  );
}
const block = (root: Instance): Instance[] => root.findAll(n => n.props.testID === 'court-booking-block' && typeof n.type === 'string');

beforeEach(() => {
  navigate.mockReset();
  (getEvents as jest.Mock).mockReset().mockResolvedValue({ items: [], total: 0, page: 1, page_size: 2 });
  (getGroups as jest.Mock).mockReset().mockResolvedValue({ items: [], total: 0, page: 1, page_size: 3 });
  (getSports as jest.Mock).mockReset().mockResolvedValue([]);
  (getProfile as jest.Mock).mockReset().mockResolvedValue({ id: 'me', email: 'a@b.c', nickname: 'sam', display_name: 'Sam', avatar_url: null, skill_levels: [] });
  (getProfileSummary as jest.Mock).mockReset().mockResolvedValue({ games_played: 0, games_hosted: 0, groups_count: 0, recent_games: [] });
  (getCourtBooking as jest.Mock).mockReset().mockResolvedValue(PROVIDERS);
});

describe('Home: Create a game card removed, Book a court moved to its tab', () => {
  it('has no "Create a game in seconds" card and no Create Game button on the page', async () => {
    const root = await mount();
    const all = texts(root);
    expect(all.join(' ')).not.toMatch(/Create a game in seconds/i);
    expect(all).not.toContain('Create Game');
    expect(root.findAll(n => n.props.testID === 'create-game-card')).toHaveLength(0);
  });

  it('has no Book a court block, whatever the providers (priority-changes-nov30 AD-2: it is the Book court tab)', async () => {
    const root = await mount();
    expect(block(root)).toHaveLength(0);
    expect(texts(root)).not.toContain('Book a court');
    expect(getCourtBooking as jest.Mock).not.toHaveBeenCalled();
  });
});
