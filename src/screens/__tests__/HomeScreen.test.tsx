/**
 * Home dashboard, as shipped: GameOn SG top bar, banner, profile stats and the
 * "Upcoming games" / "Open Games" folder tabs (board design-refs/home-v2;
 * priority-changes-nov30 AD-1, AD-6, AD-7, AD-10, AD-12: Open Games replaced My groups, no "Ready to play" line (the name stays, AD-10 v1.4);
 * DES-MEETUP-ADDENDUM-dashboard.md v1.9 AD-9, AD-12, AD-13, AD-20;
 * DES-MEETUP-ADDENDUM-closure-report.md AD-8). Integration test:
 * the REAL screen, hooks, selectors and child components are rendered and
 * driven (presses, refresh); only the API / auth / unread-count boundaries
 * are mocked. All cases EXECUTE the code — none is a source-string check.
 *
 * Fixture (signed-in user `user-me`; start times are relative to "now" so the
 * future/past rules stay valid whenever the suite runs).
 */
import React from 'react';
import { RefreshControl } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { getEvents } from '../../api/events';
import { fetchHomeGreeting } from '../../api/greeting';
import { FALLBACK_HOLD_MS } from '../../hooks/useHomeGreeting';
import type { GreetingFallbackConfig } from '../../greeting/fallback';
import { rememberClientConfig as storeClientConfig, resetGreetingStoreForTests } from '../../greeting/store';
import { getPublicGames, getUpcoming } from '../../api/home';
import { getProfile } from '../../api/profile';
import { getSports } from '../../api/sports';
import { makeEvent } from '../../test-utils/makeEvent';
import {
  act,
  pressableLabelled,
  renderAsync,
  texts,
} from '../../test-utils/render';
import type { Instance } from '../../test-utils/render';
import type { Event } from '../../types/event';
import type { UserProfile } from '../../types/user';
import HomeScreen from '../HomeScreen';

const mockUseScrollToTop = jest.fn();
jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    useScrollToTop: (...args: unknown[]) => mockUseScrollToTop(...args),
    useFocusEffect: jest.fn(),
  };
});
jest.mock('../../api/events', () => ({ getEvents: jest.fn() }));
jest.mock('../../api/profile', () => ({ getProfile: jest.fn(), getProfileSummary: jest.fn() }));
jest.mock('../../api/sports', () => ({ getSports: jest.fn() }));
// Greeting AD-16: GET /config/client drives the stored greeting switch; GET /home/greeting is the line.
const mockGreetingConfig: { enabled: boolean; fallback: unknown } = { enabled: false, fallback: null };
jest.mock('../../api/config', () => ({
  ...jest.requireActual('../../api/config'),
  getClientConfig: jest.fn(async () => {
    const { rememberClientConfig } = jest.requireActual('../../greeting/store');
    rememberClientConfig(mockGreetingConfig.enabled, mockGreetingConfig.fallback);
    return {};
  }),
}));
jest.mock('../../api/greeting', () => ({
  ...jest.requireActual('../../api/greeting'),
  fetchHomeGreeting: jest.fn(),
  postGreetingEvents: jest.fn().mockResolvedValue(undefined),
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
  getUpcoming: jest.fn(),
  getPublicGames: jest.fn(),
}));
const mockUnread = { count: 0 };
const mockRefreshUnread = jest.fn();
jest.mock('../../hooks/useUnreadCount', () => ({
  refreshUnreadCount: () => mockRefreshUnread(),
  useUnreadBadgeCount: () => mockUnread.count,
}));
const mockUser: { current: Record<string, unknown> } = { current: {} };
jest.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ user: mockUser.current }) }));

const mockGetEvents = getEvents as jest.MockedFunction<typeof getEvents>;
const mockGetPublicGames = getPublicGames as jest.MockedFunction<typeof getPublicGames>;
const mockGetUpcoming = getUpcoming as jest.MockedFunction<typeof getUpcoming>;
const mockGetProfile = getProfile as jest.MockedFunction<typeof getProfile>;
const mockGetSports = getSports as jest.MockedFunction<typeof getSports>;

const ME = 'user-me';
const hours = (h: number): string => new Date(Date.now() + h * 3_600_000).toISOString();

const FEED: Event[] = [
  makeEvent({ id: 'going-b', title: 'Going badminton', sport: 'badminton', current_user_rsvp_status: 'going', starts_at: hours(10) }),
  makeEvent({ id: 'wait-t', title: 'Waitlisted tennis', sport: 'tennis', current_user_rsvp_status: 'waitlisted', starts_at: hours(20) }),
  makeEvent({ id: 'host-f', title: 'Hosted football', sport: 'football', organiser_id: ME, starts_at: hours(30) }),
  makeEvent({ id: 'open-t1', title: 'Open tennis one', sport: 'tennis', starts_at: hours(5) }),
  makeEvent({ id: 'open-b2', title: 'Open badminton two', sport: 'badminton', starts_at: hours(15) }),
  makeEvent({ id: 'open-t3', title: 'Open tennis three', sport: 'tennis', starts_at: hours(25) }),
  // Never shown:
  makeEvent({ id: 'past', title: 'Past going', current_user_rsvp_status: 'going', starts_at: hours(-2) }),
  makeEvent({ id: 'cancelled', title: 'Cancelled hosted', organiser_id: ME, status: 'cancelled', starts_at: hours(3) }),
  makeEvent({ id: 'declined', title: 'Declined game', current_user_rsvp_status: 'withdrawn', starts_at: hours(4) }),
  makeEvent({ id: 'group-only', title: 'Group only', visibility: 'group', starts_at: hours(6) }),
];

/**
 * What GET /home/upcoming returns for the user (AD-20): the user's own games in
 * the window, earliest first. The server decides; the client renders `items`.
 */
const UPCOMING_ITEMS: Event[] = [FEED[0], FEED[1], FEED[2]];
const upcomingOf = (items: Event[], total: number = items.length) => ({
  items: items.map(event => ({ kind: 'game' as const, id: event.id, event })),
  total,
  window_days: 7,
});

const SPORTS = [
  { name: 'badminton', display_name: 'Badminton', slug: 'badminton' },
  { name: 'basketball', display_name: 'Basketball', slug: 'basketball' },
  { name: 'football', display_name: 'Football', slug: 'football' },
  { name: 'tennis', display_name: 'Tennis', slug: 'tennis' },
];

/** What GET /home/public returns (priority-changes-nov30 AD-6): open public games the user has no part in. */
const PUBLIC_GAMES: Event[] = ['g1', 'g2', 'g3'].map((id, index) =>
  makeEvent({ id: `pub-${id}`, title: `Open ${id}`, visibility: 'public', starts_at: hours(40 + index) }),
);
const publicOf = (items: Event[], total: number = items.length) => ({ items, total, window_days: 30 });

const eventsOf = (items: Event[]) => ({ items, total: items.length, page: 1, page_size: items.length });
const profileOf = (overrides: Partial<UserProfile> = {}): UserProfile => ({
  id: ME,
  email: 'sam@example.com',
  nickname: 'sam99',
  display_name: 'Sam Smith',
  avatar_url: null,
  skill_levels: [],
  ...overrides,
});

const METRICS = {
  frame: { x: 0, y: 0, width: 360, height: 640 },
  insets: { top: 24, left: 0, right: 0, bottom: 0 },
};
const navigate = jest.fn();
const addListener = jest.fn(() => jest.fn());

function element(): React.ReactElement {
  const props = {
    navigation: { navigate, addListener },
    route: { key: 'k', name: 'EventsList', params: undefined },
  } as unknown as React.ComponentProps<typeof HomeScreen>;
  return (
    <SafeAreaProvider initialMetrics={METRICS}>
      <HomeScreen {...props} />
    </SafeAreaProvider>
  );
}
const mount = (): Promise<Instance> => renderAsync(element());

const tap = (root: Instance, label: string) => act(async () => pressableLabelled(root, label).props.onPress());

/** The two folder tabs have role "tab" (not "button"), so they are located by testID. */
const tapTab = (root: Instance, testID: 'tab-tile-upcoming' | 'tab-tile-public') =>
  act(async () => {
    root
      .findAll(node => node.props.testID === testID && typeof node.props.onPress === 'function')[0]
      .props.onPress();
  });

const UPCOMING_PANEL = 'upcoming-games-tab-content';
const GROUPS_PANEL = 'public-games-tab-content';

/** testIDs of the Home blocks, in document order. */
const sectionOrder = (root: Instance): string[] =>
  root
    .findAll(node => typeof node.type === 'string' && typeof node.props.testID === 'string')
    .map(node => node.props.testID as string)
    .filter(id => /^home-app-icon$|^home-banner-|^profile-stats-strip$|^home-tab-tiles$|-tab-content$/.test(id));

const rowTitles = (root: Instance, testID: string): string[] => {
  const section = root.find(node => typeof node.type === 'string' && node.props.testID === testID);
  return texts(section);
};

/** Sport chips are the pressables that carry a selected state. */
const chipLabels = (root: Instance): string[] =>
  root
    .findAll(
      node =>
        node.props.accessibilityRole === 'button' &&
        typeof node.props.onPress === 'function' &&
        node.props.accessibilityState?.selected !== undefined,
    )
    .map(node => node.props.accessibilityLabel as string);

/** Opens a row/card (a button whose label starts with `prefix`) and presses it. */
const pressRowStartingWith = (root: Instance, prefix: string) =>
  act(async () => {
    root
      .findAll(
        node =>
          node.props.accessibilityRole === 'button' &&
          typeof node.props.onPress === 'function' &&
          String(node.props.accessibilityLabel).startsWith(prefix),
      )[0]
      .props.onPress();
  });

beforeEach(async () => {
  await AsyncStorage.clear();
  resetGreetingStoreForTests();
  mockGreetingConfig.enabled = false;
  mockGreetingConfig.fallback = null;
  (fetchHomeGreeting as jest.Mock).mockReset();
  mockUser.current = { id: ME, nickname: 'sam99', display_name: 'Sam Smith', email: 'sam@example.com' };
  mockUnread.count = 0;
  navigate.mockReset();
  addListener.mockClear();
  mockRefreshUnread.mockReset();
  mockUseScrollToTop.mockReset();
  mockGetEvents.mockReset().mockResolvedValue(eventsOf(FEED));
  mockGetUpcoming.mockReset().mockResolvedValue(upcomingOf(UPCOMING_ITEMS));
  mockGetPublicGames.mockReset().mockResolvedValue(publicOf(PUBLIC_GAMES));
  mockGetSports.mockReset().mockResolvedValue(SPORTS);
  mockGetProfile.mockReset().mockResolvedValue(profileOf());
});

describe('layout and order (AD-1)', () => {
  it('renders top bar, banner, folder tabs and the Upcoming games panel — in that order', async () => {
    const root = await mount();
    const order = sectionOrder(root);
    expect(order[0]).toBe('home-app-icon');
    expect(order.slice(-3)).toEqual(['home-banner-fallback', 'home-tab-tiles', UPCOMING_PANEL]);
  });

  it('shows the tab headings and no orphan or legacy headings (AD-11)', async () => {
    const root = await mount();
    const all = texts(root);
    expect(all).toContain('Upcoming games');
    expect(all).toContain('Open Games');
    await tapTab(root, 'tab-tile-public');
    // NV-02: the panel under a tab does not repeat the tab's name; View all stays.
    expect(rowTitles(root, GROUPS_PANEL)).not.toContain('Open Games');
    expect(rowTitles(root, GROUPS_PANEL)).toContain('View all');
    const afterSwitch = texts(root);
    for (const legacy of ['My Games & Groups', 'Recent Results', 'Your Upcoming Games', 'Recommended for You']) {
      expect(afterSwitch).not.toContain(legacy);
    }
    expect(afterSwitch.join(' ')).not.toMatch(/tournament/i);
  });

  it('every heading has content under it in every state (rows, empty text, skeleton or error)', async () => {
    mockGetUpcoming.mockResolvedValue(upcomingOf([]));
    mockGetPublicGames.mockResolvedValue(publicOf([]));
    const root = await mount();
    expect(rowTitles(root, UPCOMING_PANEL).length).toBeGreaterThanOrEqual(2); // heading + body text
    await tapTab(root, 'tab-tile-public');
    expect(rowTitles(root, GROUPS_PANEL).length).toBeGreaterThanOrEqual(2);
  });
});

describe('banner (AD-12, AD-13)', () => {
  it('greets with "Good to see you" and the display name with "!" below it, not the nickname (AD-10 v1.4)', async () => {
    const all = texts(await mount());
    expect(all).toContain('Good to see you');
    expect(all).toContain('Sam Smith!');
    // priority-changes-nov30 AD-10: "Ready to play" stays removed.
    expect(all.some(text => /ready to play/i.test(text))).toBe(false);
    expect(all.some(text => text.includes('sam99'))).toBe(false);
  });

  it('falls back to the nickname when the display name is blank (AD-10 v1.4)', async () => {
    mockUser.current = { ...mockUser.current, display_name: ' ' };
    const all = texts(await mount());
    expect(all).toContain('Good to see you');
    expect(all).toContain('sam99!');
    expect(all.some(text => /ready to play/i.test(text))).toBe(false);
  });

  it('shows the prefix alone when both names are blank (AD-10 v1.4)', async () => {
    mockUser.current = { ...mockUser.current, display_name: '', nickname: '  ' };
    const root = await mount();
    const all = texts(root);
    expect(all).toContain('Good to see you');
    expect(all.some(text => text.endsWith('!'))).toBe(false);
    expect(root.findAll(n => typeof n.type === 'string' && n.props.testID === 'home-greeting-name')).toHaveLength(0);
  });

  it('shows the uploaded photo when the profile has one', async () => {
    mockGetProfile.mockResolvedValue(profileOf({ avatar_url: 'https://cdn.example/me.jpg' }));
    const root = await mount();
    const photo = pressableLabelled(root, 'Profile').find(
      node => typeof node.type === 'string' && node.props.testID === 'user-avatar-image',
    );
    expect(photo.props.source).toEqual({ uri: 'https://cdn.example/me.jpg' });
  });

  it('shows the letter avatar when there is no photo, and when the profile call fails', async () => {
    const none = await mount();
    expect(
      pressableLabelled(none, 'Profile').findAll(node => node.props.testID === 'user-avatar-placeholder'),
    ).not.toHaveLength(0);
    mockGetProfile.mockRejectedValue(new Error('down'));
    const failed = await mount();
    expect(
      pressableLabelled(failed, 'Profile').findAll(node => node.props.testID === 'user-avatar-placeholder'),
    ).not.toHaveLength(0);
    expect(texts(failed)).toContain('Good to see you');
  });

  it('shows the unread count badge on the bell, opens notifications and Profile', async () => {
    mockUnread.count = 4;
    const root = await mount();
    expect(root.findAll(node => node.props.testID === 'notification-badge')).not.toHaveLength(0);
    expect(texts(root)).toContain('4');
    await tap(root, 'Notifications, 4 unread');
    expect(navigate).toHaveBeenCalledWith('NotificationHistory');
    await tap(root, 'Profile');
    expect(navigate).toHaveBeenCalledWith('Profile', { screen: 'ProfileHome' });
  });

  it('syncs the unread count on mount and when the screen regains focus', async () => {
    await mount();
    expect(mockRefreshUnread).toHaveBeenCalledTimes(1);
    const onFocus = (addListener.mock.calls as unknown as Array<[string, () => void]>).find(
      ([name]) => name === 'focus',
    )?.[1] as () => void;
    await act(async () => onFocus());
    expect(mockRefreshUnread).toHaveBeenCalledTimes(2);
  });
});

describe('list rules (AD-20)', () => {
  it('Upcoming games shows every row the server returns, earliest first, with going, waitlisted and hosted games eligible (app-update-prompt §9 AD-U1)', async () => {
    const section = rowTitles(await mount(), UPCOMING_PANEL);
    expect(section.filter(text => /^(Going|Waitlisted|Hosted) /.test(text))).toEqual([
      'Going badminton',
      'Waitlisted tennis',
      'Hosted football',
    ]);
  });

  it('U1: Games shown = 4 and six qualifying games: the server returns 4 rows, all shown; the count shows 6', async () => {
    mockGetUpcoming.mockResolvedValue({
      ...upcomingOf(
        [1, 2, 3, 4].map(n =>
          makeEvent({ id: `u${n}`, title: `Upcoming ${n}`, current_user_rsvp_status: 'going', starts_at: hours(n) }),
        ),
      ),
      total: 6,
    });
    const root = await mount();
    const section = rowTitles(root, UPCOMING_PANEL);
    expect(section.filter(text => /^Upcoming \d$/.test(text))).toEqual(['Upcoming 1', 'Upcoming 2', 'Upcoming 3', 'Upcoming 4']);
    expect(texts(root)).toContain('6');
  });

  it('fallback (GET /home/upcoming failed): the events-list rows are cut to the Games shown default of 4', async () => {
    mockGetUpcoming.mockRejectedValue(new Error('500'));
    mockGetEvents.mockResolvedValue(
      eventsOf(
        [1, 2, 3, 4, 5, 6].map(n =>
          makeEvent({ id: `f${n}`, title: `Fallback ${n}`, current_user_rsvp_status: 'going', starts_at: hours(n) }),
        ),
      ),
    );
    const section = rowTitles(await mount(), UPCOMING_PANEL);
    expect(section.filter(text => /^Fallback \d$/.test(text))).toEqual(['Fallback 1', 'Fallback 2', 'Fallback 3', 'Fallback 4']);
  });

  it('a hosted game appears in Upcoming games when the server returns it, and the app does not cut the list', async () => {
    mockGetUpcoming.mockResolvedValue(
      upcomingOf([
        makeEvent({ id: 'h', title: 'Hosted early', organiser_id: ME, starts_at: hours(2) }),
        makeEvent({ id: 'w', title: 'Wait later', current_user_rsvp_status: 'waitlisted', starts_at: hours(8) }),
        makeEvent({ id: 'g', title: 'Going latest', current_user_rsvp_status: 'going', starts_at: hours(9) }),
      ]),
    );
    const section = rowTitles(await mount(), UPCOMING_PANEL);
    expect(section).toContain('Hosted early');
    expect(section).toContain('Wait later');
    expect(section).toContain('Going latest');
  });

  it('never shows past or cancelled games anywhere', async () => {
    const all = texts(await mount());
    expect(all).not.toContain('Past going');
    expect(all).not.toContain('Cancelled hosted');
  });

  it('with a single registered game, Upcoming games shows it and the tile counts it', async () => {
    mockGetUpcoming.mockResolvedValue(
      upcomingOf([makeEvent({ id: 'only', title: 'Only game', current_user_rsvp_status: 'going', starts_at: hours(3) })]),
    );
    const root = await mount();
    expect(rowTitles(root, UPCOMING_PANEL)).toContain('Only game');
    expect(texts(root.find(node => node.props.testID === 'tab-tile-upcoming'))).toContain('1');
  });
});

describe('states: loading, empty, error — each section on its own (P7)', () => {
  it('shows skeletons while loading, never a blank page', async () => {
    let resolveUpcoming!: (value: ReturnType<typeof upcomingOf>) => void;
    mockGetUpcoming.mockReturnValue(new Promise(resolve => (resolveUpcoming = resolve)));
    mockGetPublicGames.mockReturnValue(new Promise(() => {}));
    const root = await mount();
    expect(
      root.find(node => node.props.testID === UPCOMING_PANEL).findAll(node => node.props.accessibilityRole === 'progressbar'),
    ).not.toHaveLength(0);
    expect(texts(root)).toContain('Good to see you');
    await act(async () => resolveUpcoming(upcomingOf(UPCOMING_ITEMS)));
    expect(rowTitles(root, UPCOMING_PANEL)).toContain('Going badminton');
    // Open Games still loading: its own skeleton, others unaffected.
    await tapTab(root, 'tab-tile-public');
    expect(
      root.find(node => node.props.testID === GROUPS_PANEL).findAll(node => node.props.accessibilityRole === 'progressbar'),
    ).not.toHaveLength(0);
  });

  it('shows the empty copy for each tab', async () => {
    mockGetUpcoming.mockResolvedValue(upcomingOf([]));
    mockGetPublicGames.mockResolvedValue(publicOf([]));
    const root = await mount();
    expect(texts(root).filter(t => t === 'No games in the next 7 days')).toHaveLength(1);
    await tapTab(root, 'tab-tile-public');
    expect(texts(root)).toContain('No open games in the next 30 days');
  });

  it('upcoming failing shows the games error (with Retry) and leaves Open Games, chips and top bar working', async () => {
    mockGetUpcoming.mockRejectedValue(new Error('500'));
    mockGetEvents.mockRejectedValue(new Error('500'));
    const root = await mount();
    const all = texts(root);
    expect(all.filter(t => t === "Couldn't load your games")).toHaveLength(1);
    expect(chipLabels(root)).toContain('Tennis');
    expect(all).toContain('Good to see you');
    // Tile: games count dropped (not a wrong 0); the Open Games count still shown.
    expect(texts(root.find(node => node.props.testID === 'tab-tile-upcoming'))).toContain('—');
    expect(texts(root.find(node => node.props.testID === 'tab-tile-public'))).toContain('3');
    await tapTab(root, 'tab-tile-public');
    expect(rowTitles(root, GROUPS_PANEL)).toContain('Open g1');
  });

  it('Open Games failing shows only its own error; the Upcoming tab is unaffected', async () => {
    mockGetPublicGames.mockRejectedValue(new Error('500'));
    const root = await mount();
    expect(rowTitles(root, UPCOMING_PANEL)).toContain('Going badminton');
    expect(texts(root.find(node => node.props.testID === 'tab-tile-upcoming'))).toContain('3');
    await tapTab(root, 'tab-tile-public');
    expect(rowTitles(root, GROUPS_PANEL)).toContain('Could not load open games.');
  });

  it('sports failing leaves only the All chip; every section still loads', async () => {
    mockGetSports.mockRejectedValue(new Error('500'));
    const root = await mount();
    expect(chipLabels(root)).toEqual(['All']);
    expect(rowTitles(root, UPCOMING_PANEL)).toContain('Going badminton');
  });

  it('Retry reloads only the failed section and recovers', async () => {
    mockGetUpcoming.mockRejectedValueOnce(new Error('500')).mockResolvedValue(upcomingOf(UPCOMING_ITEMS));
    mockGetEvents.mockRejectedValueOnce(new Error('500'));
    const root = await mount();
    const groupsCalls = mockGetPublicGames.mock.calls.length;
    const retries = root.findAll(
      node => node.props.accessibilityRole === 'button' && node.props.accessibilityLabel === 'Retry',
    );
    expect(retries.length).toBeGreaterThan(0);
    await act(async () => retries[0].props.onPress());
    expect(mockGetUpcoming).toHaveBeenCalledTimes(2);
    expect(mockGetPublicGames).toHaveBeenCalledTimes(groupsCalls);
    expect(rowTitles(root, UPCOMING_PANEL)).toContain('Going badminton');
  });
});

describe('sport chips (AD-9)', () => {
  const chipSelected = (root: Instance, label: string): boolean =>
    pressableLabelled(root, label).props.accessibilityState.selected === true;

  it('shows All first, then the admin sports, with All selected when the user has no skill sports', async () => {
    const root = await mount();
    expect(chipLabels(root)).toEqual(['All', 'Badminton', 'Basketball', 'Football', 'Tennis']);
    expect(chipSelected(root, 'All')).toBe(true);
    // Unfiltered: the user's games are visible.
    expect(rowTitles(root, UPCOMING_PANEL)).toContain('Going badminton');
  });

  it('defaults to the user\'s skill sports that are in the admin list', async () => {
    mockGetProfile.mockResolvedValue(
      profileOf({
        skill_levels: [
          { sport: 'tennis', skill_level: 'expert' },
          { sport: 'rugby', skill_level: 'expert' },
        ],
      }),
    );
    const root = await mount();
    expect(chipSelected(root, 'Tennis')).toBe(true);
    expect(chipSelected(root, 'All')).toBe(false);
    expect(chipSelected(root, 'Badminton')).toBe(false);
    // AD-20: the sport chips do not filter the Upcoming tab, so the list is unchanged.
    expect(rowTitles(root, UPCOMING_PANEL)).toContain('Going badminton');
    expect(rowTitles(root, UPCOMING_PANEL)).toContain('Waitlisted tennis');
  });

  it('multi-select: tapping toggles a chip; the Upcoming list and count never change with it (AD-20)', async () => {
    mockGetProfile.mockResolvedValue(profileOf({ skill_levels: [{ sport: 'tennis', skill_level: 'expert' }] }));
    const root = await mount();
    const upcomingBefore = rowTitles(root, UPCOMING_PANEL);
    const tileBefore = texts(root.find(node => node.props.testID === 'tab-tile-upcoming'));
    await tap(root, 'Badminton');
    expect(chipSelected(root, 'Tennis')).toBe(true);
    expect(chipSelected(root, 'Badminton')).toBe(true);
    await tap(root, 'Tennis');
    expect(chipSelected(root, 'Tennis')).toBe(false);
    expect(rowTitles(root, UPCOMING_PANEL)).toEqual(upcomingBefore);
    expect(texts(root.find(node => node.props.testID === 'tab-tile-upcoming'))).toEqual(tileBefore);
  });

  it('All is exclusive; clearing every sport selects All', async () => {
    const root = await mount();
    await tap(root, 'Tennis');
    await tap(root, 'Football');
    expect(chipSelected(root, 'All')).toBe(false);
    await tap(root, 'All');
    expect(chipSelected(root, 'All')).toBe(true);
    expect(chipSelected(root, 'Tennis')).toBe(false);
    expect(chipSelected(root, 'Football')).toBe(false);
    await tap(root, 'Tennis');
    await tap(root, 'Tennis');
    expect(chipSelected(root, 'All')).toBe(true);
  });

  it('clicking All then a sport selects that sport', async () => {
    mockGetProfile.mockResolvedValue(profileOf({ skill_levels: [{ sport: 'tennis', skill_level: 'expert' }] }));
    const root = await mount();
    await tap(root, 'All');
    await tap(root, 'Football');
    expect(chipSelected(root, 'Football')).toBe(true);
    expect(chipSelected(root, 'All')).toBe(false);
    expect(chipSelected(root, 'Tennis')).toBe(false);
  });

  it("keeps the user's selection across a re-render and a data reload (pull to refresh)", async () => {
    mockGetProfile.mockResolvedValue(profileOf({ skill_levels: [{ sport: 'tennis', skill_level: 'expert' }] }));
    const root = await mount();
    await tap(root, 'All');
    await tap(root, 'Football');
    // A reload now returns different skill levels; the choice must survive it.
    mockGetProfile.mockResolvedValue(profileOf({ skill_levels: [{ sport: 'badminton', skill_level: 'beginner' }] }));
    await act(async () => {
      await root.findByType(RefreshControl).props.onRefresh();
    });
    expect(mockGetUpcoming).toHaveBeenCalledTimes(2);
    expect(chipSelected(root, 'Football')).toBe(true);
    expect(chipSelected(root, 'Badminton')).toBe(false);
    expect(chipSelected(root, 'All')).toBe(false);
  });

  it('never filters Open Games or the tile counts', async () => {
    const root = await mount();
    const tileTexts = () => texts(root.find(node => node.props.testID === 'home-tab-tiles'));
    const unfilteredTiles = tileTexts();
    await tap(root, 'Basketball');
    expect(tileTexts()).toEqual(unfilteredTiles);
    expect(unfilteredTiles).toEqual(['3', 'Upcoming games', 'Next 7 days', '3', 'Open Games', 'Next 30 days']);
    await tapTab(root, 'tab-tile-public');
    expect(rowTitles(root, GROUPS_PANEL)).toEqual(expect.arrayContaining(['Open g1', 'Open g2']));
  });
});

describe('entry points and navigation', () => {
  it('Upcoming games View all opens the Upcoming list screen (AD-7)', async () => {
    const root = await mount();
    await tap(root, 'View all Upcoming games');
    expect(navigate).toHaveBeenCalledWith('HomeGamesList', { kind: 'upcoming' });
  });

  it('the Open Games tile switches to its panel and the Upcoming tile switches back', async () => {
    const root = await mount();
    expect(root.findAll(node => node.props.testID === GROUPS_PANEL)).toHaveLength(0);
    await tapTab(root, 'tab-tile-public');
    expect(root.findAll(node => node.props.testID === UPCOMING_PANEL)).toHaveLength(0);
    expect(rowTitles(root, GROUPS_PANEL)).toContain('Open g1');
    await tapTab(root, 'tab-tile-upcoming');
    expect(rowTitles(root, UPCOMING_PANEL)).toContain('Going badminton');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('opens game detail from an Upcoming row and from an Open Games row; Open Games rows have no Join', async () => {
    const root = await mount();
    await pressRowStartingWith(root, 'Going badminton');
    expect(navigate).toHaveBeenCalledWith('EventDetail', { eventId: 'going-b' });
    await tapTab(root, 'tab-tile-public');
    expect(
      root.find(node => node.props.testID === GROUPS_PANEL).findAll(node => node.props.testID === 'card-join-button'),
    ).toHaveLength(0);
    await pressRowStartingWith(root, 'Open g1');
    expect(navigate).toHaveBeenCalledWith('EventDetail', { eventId: 'pub-g1' });
  });

  it('Open Games View all opens the Open Games list screen (AD-7)', async () => {
    const root = await mount();
    await tapTab(root, 'tab-tile-public');
    await tap(root, 'View all Open Games');
    expect(navigate).toHaveBeenCalledWith('HomeGamesList', { kind: 'public' });
  });

  it('an unanswered invitation in Upcoming carries the Invited chip and no Join button (AD-1)', async () => {
    const invited = makeEvent({ id: 'inv', title: 'Invited doubles', visibility: 'group', starts_at: hours(8), is_invited: true });
    mockGetUpcoming.mockResolvedValue(upcomingOf([invited, FEED[0]]));
    const root = await mount();
    const panel = root.find(node => node.props.testID === UPCOMING_PANEL);
    expect(texts(panel)).toEqual(expect.arrayContaining(['Invited doubles', 'Invited']));
    expect(panel.findAll(node => node.props.testID === 'card-join-button')).toHaveLength(0);
  });

  it('v1.3 AD-16: Upcoming asks for tournaments too and shows them in the server order with Game / Tournament badges; no Join or Register', async () => {
    const cup = {
      kind: 'tournament' as const,
      id: 't-cup',
      isInvited: true,
      tournament: {
        id: 't-cup', name: 'Winter Cup', description: '', sport: 'tennis', organiser_id: 'o', organiser_nickname: '',
        format: 'knockout', status: 'upcoming' as const, registration_open: true, participant_count: 2, max_participants: 8,
        starts_at: hours(9), created_at: hours(-50), current_user_registration_status: 'none' as const, is_organiser: false,
        lifecycle_status: 'active' as const,
      },
    };
    const base = upcomingOf([FEED[0], FEED[1]], 9);
    mockGetUpcoming.mockResolvedValue({ ...base, items: [base.items[0], cup, base.items[1]] });
    const root = await mount();
    expect(mockGetUpcoming).toHaveBeenCalledWith(expect.objectContaining({ currentUserId: ME }));
    const panel = root.find(node => node.props.testID === UPCOMING_PANEL && typeof node.type === 'string');
    const order = texts(panel).filter(text => [FEED[0].title, 'Winter Cup', FEED[1].title].includes(text));
    expect(order).toEqual([FEED[0].title, 'Winter Cup', FEED[1].title]);
    expect(panel.findAll(node => node.props.testID === 'kind-badge-tournament' && typeof node.type === 'string')).toHaveLength(1);
    expect(panel.findAll(node => node.props.testID === 'kind-badge-game' && typeof node.type === 'string')).toHaveLength(2);
    expect(texts(panel)).toContain('Invited');
    expect(panel.findAll(node => node.props.testID === 'card-join-button')).toHaveLength(0);
    // The tile count is the server's total over both kinds.
    const tile = root.find(node => node.props.testID === 'tab-tile-upcoming' && typeof node.type === 'string');
    expect(texts(tile)).toContain('9');
    await pressRowStartingWith(root, 'Winter Cup');
    expect(navigate).toHaveBeenCalledWith('Tournaments', {
      screen: 'TournamentDetail',
      params: { tournamentId: 't-cup' },
      initial: false,
    });
  });

  it('the Book a court block is no longer on Home (AD-2)', async () => {
    const root = await mount();
    expect(root.findAll(node => node.props.testID === 'court-booking-block')).toHaveLength(0);
  });
});

describe('greeting line (DES-MEETUP-ADDENDUM-greeting AD-14, AD-15, AD-17)', () => {
  const greetingLine = (root: Instance) =>
    root.findAll(node => typeof node.type === 'string' && node.props.testID === 'home-greeting-line');
  const settle = () =>
    act(async () => {
      for (let i = 0; i < 10; i += 1) {
        await Promise.resolve();
      }
    });

  it('switch off: today\'s welcome, no greeting call', async () => {
    const root = await mount();
    await settle();
    expect(texts(root)).toEqual(expect.arrayContaining(['Good to see you', 'Sam Smith!']));
    expect(greetingLine(root)).toHaveLength(0);
    expect(fetchHomeGreeting).not.toHaveBeenCalled();
  });

  // Greeting v1.8 AD-16, AD-23: the local fallback names the person from display_name.
  const allDayFallback: GreetingFallbackConfig = {
    fallback_contract_version: 1,
    max_chars: 60,
    client_timeout_ms: 1000,
    slots: [{ key: 'day', start: '00:00', end: '00:00', unnamed: 'Hello', named: 'Hello, $first_name' }],
  };
  const showFallback = async (displayName: string) => {
    mockGreetingConfig.enabled = true;
    mockGreetingConfig.fallback = allDayFallback;
    storeClientConfig(true, allDayFallback);
    mockUser.current = { ...mockUser.current, display_name: displayName };
    (fetchHomeGreeting as jest.Mock).mockReturnValue(new Promise(() => {}));
    const root = await mount();
    await settle();
    // v1.9: the fallback is drawn only after the 400 ms hold with no answer.
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(resolve, FALLBACK_HOLD_MS + 50));
    });
    await settle();
    return root;
  };

  it('switch on: the local fallback names the person from a short display name', async () => {
    const root = await showFallback('Sam Smith');
    expect(texts(root)).toContain('Hello, Sam Smith');
  });

  it('switch on: the local fallback uses the first word of a display name over 20', async () => {
    const root = await showFallback('Christopher Alexander Montgomery');
    expect(texts(root)).toContain('Hello, Christopher');
  });

  it('switch on: a blank display name gives the no-name fallback line', async () => {
    const root = await showFallback('   ');
    expect(texts(root)).toContain('Hello');
    expect(texts(root).some(t => t.startsWith('Hello,'))).toBe(false);
  });

  it('switch on: the server line replaces the welcome; a tap opens the game', async () => {
    mockGreetingConfig.enabled = true;
    (fetchHomeGreeting as jest.Mock).mockResolvedValue({
      kind: 'greeting',
      greeting: {
        greeting_id: 'g-1',
        locale: 'en',
        slot: 'evening',
        catalogue_version: 1,
        priority_version: '1',
        fallback_reason: null,
        item: {
          rank: 1,
          situation_key: 'app.today',
          text: 'Sam, Badminton at 7:30 PM today',
          action: { type: 'open_item', target_type: 'game', target_id: 'going-b' },
          variant_id: 'v-1',
        },
      },
    });
    const root = await mount();
    await settle();
    expect(texts(root)).not.toContain('Good to see you');
    await tap(root, 'Sam, Badminton at 7:30 PM today');
    expect(navigate).toHaveBeenCalledWith('EventDetail', { eventId: 'going-b' });
  });

  it('switch on: a tournament line opens the tournament on the Games tab; no game opens Create Game', async () => {
    mockGreetingConfig.enabled = true;
    const answer = (action: Record<string, string>, text: string) => ({
      kind: 'greeting',
      greeting: {
        greeting_id: 'g-2',
        locale: 'en',
        slot: 'day',
        catalogue_version: 1,
        priority_version: '1',
        fallback_reason: null,
        item: { rank: 1, situation_key: 'x', text, action, variant_id: 'v' },
      },
    });
    (fetchHomeGreeting as jest.Mock)
      .mockResolvedValueOnce(answer({ type: 'open_item', target_type: 'tournament', target_id: 't-9' }, 'Tournament today'))
      .mockResolvedValue(answer({ type: 'open_destination', destination: 'create_game' }, 'Free this week? Create a game'));
    const root = await mount();
    await settle();
    await tap(root, 'Tournament today');
    expect(navigate).toHaveBeenCalledWith('Tournaments', {
      screen: 'TournamentDetail',
      params: { tournamentId: 't-9' },
      initial: false,
    });
    await act(async () => {
      root.findByType(RefreshControl).props.onRefresh();
    });
    await settle();
    await tap(root, 'Free this week? Create a game');
    expect(navigate).toHaveBeenCalledWith('CreateGame');
  });
});
