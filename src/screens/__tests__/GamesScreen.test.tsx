/**
 * Games tab screen: one Games list over games and tournaments (DES-MEETUP-ADDENDUM-priority-changes-nov30 v1.3
 * AD-13, AD-14, AD-17, AD-8). The REAL screen, hooks and child components are rendered and driven; only the API and
 * auth boundaries are mocked.
 *
 * `GET /home/browse` decides the rows, their order and `sports_available`; the mock below returns what a test
 * gives it, and the tests check the parameters the app sends and what it shows. The app never filters, merges or
 * reorders the rows itself.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getBrowsePage } from '../../api/home';
import type { BrowsePage, BrowseParams, ListItem } from '../../api/home';
import { getSports } from '../../api/sports';
import { makeEvent } from '../../test-utils/makeEvent';
import { act, pressableLabelled, renderAsync, texts } from '../../test-utils/render';
import type { Instance } from '../../test-utils/render';
import type { Event } from '../../types/event';
import type { Tournament } from '../../types/tournament';
import { __resetSportDisplayNamesCacheForTests } from '../../utils/labels';
import GamesScreen from '../GamesScreen';

jest.mock('../../api/home', () => ({
  getBrowsePage: jest.fn(),
  listItemKey: (item: { kind: string; id: string }) => `${item.kind}-${item.id}`,
}));
jest.mock('../../api/sports', () => ({ getSports: jest.fn() }));
const mockUser: { current: Record<string, unknown> } = { current: {} };
jest.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ user: mockUser.current }) }));

const mockBrowse = getBrowsePage as jest.MockedFunction<typeof getBrowsePage>;
const lastParams = (): BrowseParams => mockBrowse.mock.calls[mockBrowse.mock.calls.length - 1][0];

const ME = 'user-me';
const hours = (h: number): string => new Date(Date.now() + h * 3_600_000).toISOString();

const gameRow = (event: Event): ListItem => ({ kind: 'game', id: event.id, event });
const tournamentRow = (overrides: Partial<Tournament> = {}, isInvited = false): ListItem => {
  const tournament: Tournament = {
    id: 't-1',
    name: 'Summer Smash',
    description: '',
    sport: 'tennis',
    organiser_id: 'o',
    organiser_nickname: 'org',
    format: 'knockout',
    status: 'upcoming',
    registration_open: true,
    participant_count: 4,
    max_participants: 8,
    starts_at: hours(12),
    created_at: hours(-100),
    current_user_registration_status: 'registered',
    is_organiser: false,
    lifecycle_status: 'active',
    ...overrides,
  };
  return { kind: 'tournament', id: tournament.id, tournament, isInvited };
};

const HOSTED = makeEvent({ id: 'host', title: 'Hosted football', sport: 'football', organiser_id: ME, starts_at: hours(30) });
const OPEN = makeEvent({ id: 'open1', title: 'Open tennis', sport: 'tennis', starts_at: hours(5) });
const ROWS: ListItem[] = [gameRow(OPEN), tournamentRow(), gameRow(HOSTED)];

/** The admin sports order as the API returns it: deliberately not alphabetical. */
const SPORTS = [
  { name: 'tennis', display_name: 'Tennis', slug: 'tennis' },
  { name: 'badminton', display_name: 'Badminton', slug: 'badminton' },
  { name: 'pickleball', display_name: 'Pickleball', slug: 'pickleball' },
  { name: 'football', display_name: 'Football', slug: 'football' },
];

const pageOf = (
  items: ListItem[],
  next: string | null = null,
  sportsAvailable: string[] | null = ['football', 'tennis'],
): BrowsePage => ({ items, next_cursor: next, sports_available: sportsAvailable });

const METRICS = { frame: { x: 0, y: 0, width: 360, height: 640 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const navigate = jest.fn();
const parentNavigate = jest.fn();

type Params =
  | {
      refreshKey?: number;
      scope?: 'all' | 'mine' | 'open';
      entryKey?: number;
      segment?: 'games' | 'tournaments';
      type?: 'all' | 'games' | 'tournaments';
    }
  | undefined;
function element(params?: Params): React.ReactElement {
  const props = {
    navigation: { navigate, getParent: () => ({ navigate: parentNavigate }) },
    route: { key: 'k', name: 'TournamentsList', params },
  } as unknown as React.ComponentProps<typeof GamesScreen>;
  return (
    <SafeAreaProvider initialMetrics={METRICS}>
      <GamesScreen {...props} />
    </SafeAreaProvider>
  );
}
const mount = (params?: Params): Promise<Instance> => renderAsync(element(params));
const tap = (root: Instance, label: string) => act(async () => pressableLabelled(root, label).props.onPress());
/** The segmented switches' buttons carry the `tab` role. */
const tab = (root: Instance, label: string): Instance => {
  const matches = root.findAll(
    node =>
      node.props.accessibilityRole === 'tab' &&
      node.props.accessibilityLabel === label &&
      typeof node.props.onPress === 'function',
  );
  if (matches.length !== 1) {
    throw new Error(`Expected one tab "${label}", found ${matches.length}`);
  }
  return matches[0];
};
const tapTab = (root: Instance, label: string) => act(async () => tab(root, label).props.onPress());
const tabSelected = (root: Instance, label: string): boolean => tab(root, label).props.accessibilityState.selected === true;
const selected = (root: Instance, label: string): boolean =>
  pressableLabelled(root, label).props.accessibilityState.selected === true;
const listOf = (root: Instance): Instance =>
  root.find(node => node.props.testID === 'games-list' && typeof node.type !== 'string');
const rowTitles = (root: Instance): string[] =>
  texts(listOf(root)).filter(text => ['Hosted football', 'Open tennis', 'Summer Smash'].includes(text) || text.startsWith('Game '));
const sportChipLabels = (root: Instance): string[] => {
  const row = root.findAll(node => node.props.testID === 'games-sport-chips' && typeof node.type === 'string');
  if (row.length === 0) {
    return [];
  }
  return row[0]
    .findAll(node => node.props.accessibilityRole === 'button' && typeof node.props.onPress === 'function')
    .map(node => node.props.accessibilityLabel);
};
const searchBox = (root: Instance): Instance =>
  root.find(node => node.props.testID === 'games-search' && typeof node.props.onChangeText === 'function');

beforeEach(() => {
  jest.useRealTimers();
  mockUser.current = { id: ME };
  navigate.mockReset();
  parentNavigate.mockReset();
  mockBrowse.mockReset().mockResolvedValue(pageOf(ROWS));
  (getSports as jest.Mock).mockReset().mockResolvedValue(SPORTS);
  __resetSportDisplayNamesCacheForTests();
});

describe('layout and defaults (AD-13, AD-14)', () => {
  it('shows the type switch All | Games | Tournaments, and opens on type All, scope Open, view Active, no sport, no search', async () => {
    const root = await mount();
    const typeOrder = root
      .findAll(
        node =>
          node.props.accessibilityRole === 'tab' &&
          ['All', 'Games', 'Tournaments'].includes(node.props.accessibilityLabel) &&
          typeof node.props.onPress === 'function',
      )
      .map(node => node.props.accessibilityLabel);
    expect(typeOrder).toEqual(['All', 'Games', 'Tournaments']);
    expect(tabSelected(root, 'All')).toBe(true);
    expect(selected(root, 'Open games')).toBe(true);
    expect(selected(root, 'Mine games')).toBe(false);
    expect(tabSelected(root, 'Active games')).toBe(true);
    expect(mockBrowse).toHaveBeenCalledTimes(1);
    expect(lastParams()).toEqual({
      type: 'all',
      scope: 'public',
      view: 'active',
      sports: [],
      q: '',
      limit: 8,
      cursor: null,
    });
    expect(mockBrowse.mock.calls[0][1]).toEqual(expect.objectContaining({ currentUserId: ME }));
  });

  it('shows the rows in the server order with a Game or Tournament badge on each', async () => {
    const root = await mount();
    expect(rowTitles(root)).toEqual(['Open tennis', 'Summer Smash', 'Hosted football']);
    expect(root.findAll(node => node.props.testID === 'kind-badge-game' && typeof node.type === 'string')).toHaveLength(2);
    expect(root.findAll(node => node.props.testID === 'kind-badge-tournament' && typeof node.type === 'string')).toHaveLength(1);
    const card = (title: string): string[] =>
      texts(root.findAll(node => node.props.accessibilityRole === 'button' && texts(node).includes(title))[0]);
    expect(card('Hosted football')).toEqual(expect.arrayContaining(['Game', 'Hosting']));
    // The tournament row is today's tournament card: registration badge and registered count stay.
    expect(card('Summer Smash')).toEqual(expect.arrayContaining(['Tournament', 'Registered', '4 registered']));
    expect(root.findAll(node => node.props.testID === 'card-join-button')).toHaveLength(0);
  });

  it('a game row opens the game page; a tournament row opens the tournament page', async () => {
    const root = await mount();
    const card = (title: string): Instance =>
      root.findAll(node => node.props.accessibilityRole === 'button' && texts(node).includes(title))[0];
    await act(async () => card('Open tennis').props.onPress());
    expect(parentNavigate).toHaveBeenCalledWith('Home', { screen: 'EventDetail', params: { eventId: 'open1' }, initial: false });
    await act(async () => card('Summer Smash').props.onPress());
    expect(navigate).toHaveBeenCalledWith('TournamentDetail', { tournamentId: 't-1' });
  });

  it('a type, scope or view change starts again from the first page with that filter', async () => {
    const root = await mount();
    await tapTab(root, 'Tournaments');
    expect(lastParams()).toEqual(expect.objectContaining({ type: 'tournaments', scope: 'public', cursor: null, limit: 8 }));
    expect(root.findAll(node => node.props.testID === 'wip-strip' && typeof node.type === 'string')).toHaveLength(1);
    await tapTab(root, 'Games');
    expect(lastParams()).toEqual(expect.objectContaining({ type: 'games' }));
    expect(root.findAll(node => node.props.testID === 'wip-strip' && typeof node.type === 'string')).toHaveLength(0);
    await tap(root, 'Mine games');
    expect(lastParams()).toEqual(expect.objectContaining({ type: 'games', scope: 'mine' }));
    await tap(root, 'All games');
    expect(lastParams()).toEqual(expect.objectContaining({ scope: 'all' }));
    await tapTab(root, 'All games');
    expect(lastParams()).toEqual(expect.objectContaining({ view: 'all', cursor: null }));
    expect(mockBrowse).toHaveBeenCalledTimes(6);
  });

  it('shows the empty text of the selected type', async () => {
    mockBrowse.mockResolvedValue(pageOf([], null, []));
    const root = await mount();
    expect(texts(root)).toContain('No games or tournaments here right now.');
    await tapTab(root, 'Games');
    expect(texts(root)).toContain('No games here right now.');
    await tapTab(root, 'Tournaments');
    expect(texts(root)).toContain('No tournaments here right now.');
  });

  it('shows a skeleton while loading and the error with a working Retry', async () => {
    let resolve!: (page: BrowsePage) => void;
    mockBrowse.mockReturnValueOnce(new Promise(r => (resolve = r)));
    const root = await mount();
    expect(root.findAll(node => node.props.testID === 'games-skeleton')).not.toHaveLength(0);
    await act(async () => resolve(pageOf(ROWS)));
    expect(rowTitles(root)).toHaveLength(3);

    mockBrowse.mockReset().mockRejectedValueOnce(new Error('500')).mockResolvedValue(pageOf(ROWS));
    const failed = await mount();
    expect(texts(failed)).toContain("Couldn't load your games");
    await act(async () =>
      failed.findAll(n => typeof n.props.onPress === 'function' && texts(n).includes('Retry'))[0].props.onPress(),
    );
    expect(rowTitles(failed)).toHaveLength(3);
  });
});

describe('sport chips (AD-17)', () => {
  it('shows only the sports in sports_available, in the admin order, and sends a chosen sport to the server', async () => {
    mockBrowse.mockResolvedValue(pageOf(ROWS, null, ['football', 'tennis']));
    const root = await mount();
    expect(sportChipLabels(root)).toEqual(['All', 'Tennis', 'Football']);
    await tap(root, 'Tennis');
    expect(lastParams()).toEqual(expect.objectContaining({ sports: ['tennis'], cursor: null }));
    // The chosen sport does not hide the others.
    expect(sportChipLabels(root)).toEqual(['All', 'Tennis', 'Football']);
  });

  it('a change that leaves the chosen sport without rows clears it and asks for the first page again', async () => {
    const root = await mount();
    await tap(root, 'Football');
    expect(lastParams()).toEqual(expect.objectContaining({ sports: ['football'] }));
    const before = mockBrowse.mock.calls.length;
    mockBrowse.mockResolvedValue(pageOf([tournamentRow()], null, ['tennis']));
    await tapTab(root, 'Tournaments');
    // First the type change (still with football), then once more for all sports.
    expect(mockBrowse.mock.calls.length).toBe(before + 2);
    expect(mockBrowse.mock.calls[before][0]).toEqual(expect.objectContaining({ type: 'tournaments', sports: ['football'] }));
    expect(lastParams()).toEqual(expect.objectContaining({ type: 'tournaments', sports: [] }));
    expect(sportChipLabels(root)).toEqual(['All', 'Tennis']);
    expect(selected(root, 'All')).toBe(true);
  });

  it('a chosen sport that is still available is kept, with no second request', async () => {
    const root = await mount();
    await tap(root, 'Tennis');
    const before = mockBrowse.mock.calls.length;
    await tap(root, 'Mine games');
    expect(mockBrowse.mock.calls.length).toBe(before + 1);
    expect(lastParams()).toEqual(expect.objectContaining({ scope: 'mine', sports: ['tennis'] }));
  });

  it('no sport with rows hides the chip row; a server without the field shows every sport', async () => {
    mockBrowse.mockResolvedValue(pageOf([], null, []));
    const empty = await mount();
    expect(sportChipLabels(empty)).toEqual([]);
    mockBrowse.mockResolvedValue(pageOf(ROWS, null, null));
    const legacy = await mount();
    expect(sportChipLabels(legacy)).toEqual(['All', 'Tennis', 'Badminton', 'Pickleball', 'Football']);
  });

  it('later pages (without sports_available) leave the chips as they are', async () => {
    mockBrowse
      .mockReset()
      .mockResolvedValueOnce(pageOf(ROWS, 'c1', ['tennis']))
      .mockResolvedValueOnce(pageOf([gameRow(makeEvent({ id: 'x', title: 'Game x', starts_at: hours(40) }))], null, null));
    const root = await mount();
    await act(async () => listOf(root).props.onEndReached());
    expect(sportChipLabels(root)).toEqual(['All', 'Tennis']);
  });
});

describe('search', () => {
  it('searches titles on the server after a 300 ms pause, from the first page, at most 100 characters', async () => {
    const root = await mount();
    jest.useFakeTimers();
    await act(async () => searchBox(root).props.onChangeText('  smash '));
    expect(mockBrowse).toHaveBeenCalledTimes(1);
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    jest.useRealTimers();
    await act(async () => {});
    expect(lastParams()).toEqual(expect.objectContaining({ q: 'smash', cursor: null, limit: 8 }));
    expect(searchBox(root).props.maxLength).toBe(100);
  });
});

describe('entry points (AD-14)', () => {
  it('a named scope and type are kept (Profile and tournament pages open Mine; Tournaments opens that type)', async () => {
    const root = await mount({ scope: 'mine', segment: 'tournaments', entryKey: 1 });
    expect(selected(root, 'Mine games')).toBe(true);
    expect(tabSelected(root, 'Tournaments')).toBe(true);
    expect(lastParams()).toEqual(expect.objectContaining({ type: 'tournaments', scope: 'mine' }));
  });

  it('a later entry applies its scope and type; what it does not name falls back to All / Open', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(element({ scope: 'all', segment: 'games', entryKey: 1 }));
    });
    const root = renderer.root;
    expect(tabSelected(root, 'Games')).toBe(true);
    expect(selected(root, 'All games')).toBe(true);
    await ReactTestRenderer.act(async () => {
      renderer.update(element({ segment: 'tournaments', entryKey: 2 }));
    });
    expect(tabSelected(root, 'Tournaments')).toBe(true);
    expect(selected(root, 'Open games')).toBe(true);
    await ReactTestRenderer.act(async () => {
      renderer.update(element({ entryKey: 3 }));
    });
    expect(tabSelected(root, 'All')).toBe(true);
    expect(selected(root, 'Open games')).toBe(true);
  });

  it('a new refreshKey (tournament created) selects Tournaments and loads it again', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(element({ type: 'tournaments' }));
    });
    expect(mockBrowse).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => {
      renderer.update(element({ type: 'tournaments', refreshKey: 7 }));
    });
    expect(tabSelected(renderer.root, 'Tournaments')).toBe(true);
    expect(mockBrowse).toHaveBeenCalledTimes(2);
    expect(lastParams()).toEqual(expect.objectContaining({ type: 'tournaments', cursor: null }));
  });

  it('opened with a refreshKey and nothing else, it shows Tournaments', async () => {
    const root = await mount({ refreshKey: 5 });
    expect(tabSelected(root, 'Tournaments')).toBe(true);
  });
});

describe('paging (AD-8)', () => {
  const page = (ids: string[]): ListItem[] =>
    ids.map(id => gameRow(makeEvent({ id, title: `Game ${id}`, organiser_id: ME, starts_at: hours(5) })));

  it('first page 8, later pages 6 with the cursor; appends; nothing more after the last page', async () => {
    mockBrowse.mockReset();
    mockBrowse.mockResolvedValueOnce(pageOf(page(['a', 'b']), 'c1'));
    mockBrowse.mockResolvedValueOnce(pageOf(page(['c']), null, null));
    const root = await mount();
    expect(lastParams()).toEqual(expect.objectContaining({ cursor: null, limit: 8 }));
    await act(async () => listOf(root).props.onEndReached());
    expect(lastParams()).toEqual(expect.objectContaining({ cursor: 'c1', limit: 6, type: 'all', scope: 'public' }));
    expect(texts(listOf(root)).filter(text => text.startsWith('Game '))).toEqual(['Game a', 'Game b', 'Game c']);
    await act(async () => listOf(root).props.onEndReached());
    expect(mockBrowse).toHaveBeenCalledTimes(2);
  });

  it('asks ahead once 3 or fewer loaded rows remain below the visible part', async () => {
    mockBrowse.mockReset();
    mockBrowse.mockResolvedValueOnce(pageOf(page(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']), 'c1'));
    mockBrowse.mockResolvedValueOnce(pageOf(page(['i']), null, null));
    const root = await mount();
    const visibleTo = (last: number) =>
      act(async () =>
        listOf(root).props.onViewableItemsChanged({
          viewableItems: Array.from({ length: last + 1 }, (_, index) => ({ index, isViewable: true })),
          changed: [],
        }),
      );
    await visibleTo(3);
    expect(mockBrowse).toHaveBeenCalledTimes(1);
    await visibleTo(4);
    expect(mockBrowse).toHaveBeenCalledTimes(2);
    expect(lastParams()).toEqual(expect.objectContaining({ cursor: 'c1', limit: 6 }));
  });

  it('a failed next page keeps the rows and offers Retry in the footer', async () => {
    mockBrowse.mockReset();
    mockBrowse.mockResolvedValueOnce(pageOf(page(['a']), 'c1'));
    mockBrowse.mockRejectedValueOnce(new Error('500'));
    mockBrowse.mockResolvedValueOnce(pageOf(page(['b']), null, null));
    const root = await mount();
    await act(async () => listOf(root).props.onEndReached());
    const footer = root.findAll(node => node.props.testID === 'paged-footer-error' && typeof node.type === 'string');
    expect(footer).toHaveLength(1);
    expect(texts(footer[0])).toContain('Could not load more.');
    expect(texts(listOf(root))).toContain('Game a');
    await tap(root, 'Retry');
    expect(lastParams()).toEqual(expect.objectContaining({ cursor: 'c1' }));
    expect(texts(listOf(root)).filter(text => text.startsWith('Game '))).toEqual(['Game a', 'Game b']);
  });
});
