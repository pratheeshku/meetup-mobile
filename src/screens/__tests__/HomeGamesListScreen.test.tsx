/**
 * View all of the Home Upcoming games and Open Games panels (DES-MEETUP-ADDENDUM-priority-changes-nov30 AD-6, AD-7,
 * AD-8, AD-12): the Games list card, a server search (300 ms pause), paging with a footer, and empty and error states.
 * The REAL screen, hook and cards are rendered; only the API and auth boundaries are mocked.
 */
import React from 'react';

import { getHomeGamesPage } from '../../api/home';
import { makeEvent } from '../../test-utils/makeEvent';
import { act, renderAsync, texts } from '../../test-utils/render';
import type { Instance } from '../../test-utils/render';
import HomeGamesListScreen from '../HomeGamesListScreen';

jest.mock('../../api/home', () => ({
  getHomeGamesPage: jest.fn(),
  gameItem: (event: { id: string }) => ({ kind: 'game', id: event.id, event }),
  listItemKey: (item: { kind: string; id: string }) => `${item.kind}-${item.id}`,
}));
jest.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
const mockNavigateRef = jest.fn();
jest.mock('../../notifications/notificationRouting', () => ({
  navigationRef: { isReady: () => true, navigate: (...args: unknown[]) => mockNavigateRef(...args) },
}));

const mockPage = getHomeGamesPage as jest.Mock;
const navigate = jest.fn();
const setOptions = jest.fn();
const soon = (hours: number): string => new Date(Date.now() + hours * 3_600_000).toISOString();
const game = (id: string, extra: Record<string, unknown> = {}) =>
  makeEvent({ id, title: `Game ${id}`, visibility: 'public', starts_at: soon(5), ...extra });
const gameRow = (event: ReturnType<typeof makeEvent>) => ({ kind: 'game' as const, id: event.id, event });
const tournamentRow = (id: string, isInvited = false) => ({
  kind: 'tournament' as const,
  id,
  isInvited,
  tournament: {
    id,
    name: `Cup ${id}`,
    description: '',
    sport: 'tennis',
    organiser_id: 'o',
    organiser_nickname: '',
    format: 'knockout',
    status: 'upcoming' as const,
    registration_open: true,
    participant_count: 4,
    max_participants: 8,
    starts_at: soon(6),
    created_at: soon(-100),
    current_user_registration_status: 'registered' as const,
    is_organiser: false,
    lifecycle_status: 'active' as const,
  },
});
const pageOf = (ids: string[], next: string | null = null, total = ids.length) => ({
  items: ids.map(id => gameRow(game(id))),
  total,
  window_days: 30,
  next_cursor: next,
});

function mount(kind: 'upcoming' | 'public'): Promise<Instance> {
  const props = {
    navigation: { navigate, setOptions },
    route: { key: 'k', name: 'HomeGamesList', params: { kind } },
  } as unknown as React.ComponentProps<typeof HomeGamesListScreen>;
  return renderAsync(<HomeGamesListScreen {...props} />);
}
const list = (root: Instance): Instance =>
  root.find(node => node.props.testID === 'home-games-list' && typeof node.type !== 'string');
const titles = (root: Instance): string[] => texts(list(root)).filter(text => text.startsWith('Game '));
const searchBox = (root: Instance): Instance =>
  root.find(node => node.props.testID === 'home-games-search' && typeof node.props.onChangeText === 'function');

beforeEach(() => {
  jest.useRealTimers();
  navigate.mockReset();
  setOptions.mockReset();
  mockNavigateRef.mockReset();
  mockPage.mockReset().mockResolvedValue(pageOf(['a', 'b']));
});

it('titles the Open Games list "Open Games" and reads its first page from GET /home/public', async () => {
  const root = await mount('public');
  expect(setOptions).toHaveBeenCalledWith({ title: 'Open Games' });
  expect(mockPage).toHaveBeenCalledWith('public', { q: '', limit: 8, cursor: null }, expect.anything());
  expect(titles(root)).toEqual(['Game a', 'Game b']);
  // Open Games holds games only: no Game / Tournament badge.
  expect(root.findAll(node => node.props.testID === 'kind-badge-game')).toHaveLength(0);
});

it('titles the Upcoming list and shows an unanswered invitation with the Invited chip and no Join', async () => {
  mockPage.mockResolvedValue({ ...pageOf([]), items: [gameRow(game('inv', { is_invited: true }))] });
  const root = await mount('upcoming');
  expect(setOptions).toHaveBeenCalledWith({ title: 'Upcoming games' });
  expect(texts(list(root))).toEqual(expect.arrayContaining(['Game inv', 'Invited']));
  expect(root.findAll(node => node.props.testID === 'card-join-button')).toHaveLength(0);
});

it('a row opens the game page', async () => {
  const root = await mount('public');
  const row = root.findAll(
    node => node.props.accessibilityRole === 'button' && String(node.props.accessibilityLabel).startsWith('Game a'),
  )[0];
  await act(async () => row.props.onPress());
  expect(navigate).toHaveBeenCalledWith('EventDetail', { eventId: 'a' });
});

it('loads the next page with the cursor near the end and appends it; no request after the last page', async () => {
  mockPage.mockReset().mockResolvedValueOnce(pageOf(['a', 'b'], 'c1', 3)).mockResolvedValueOnce(pageOf(['c']));
  const root = await mount('upcoming');
  await act(async () => list(root).props.onEndReached());
  expect(mockPage).toHaveBeenLastCalledWith('upcoming', { q: '', limit: 6, cursor: 'c1' }, expect.anything());
  expect(titles(root)).toEqual(['Game a', 'Game b', 'Game c']);
  await act(async () => list(root).props.onEndReached());
  expect(mockPage).toHaveBeenCalledTimes(2);
});

it('searches on the server after a pause and starts again from the first page; no match has its own empty text', async () => {
  jest.useFakeTimers();
  const root = await mount('public');
  mockPage.mockResolvedValue(pageOf([]));
  await act(async () => searchBox(root).props.onChangeText('zzz'));
  expect(mockPage).toHaveBeenCalledTimes(1); // nothing until the pause
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  jest.useRealTimers();
  await act(async () => {});
  expect(mockPage).toHaveBeenLastCalledWith('public', { q: 'zzz', limit: 8, cursor: null }, expect.anything());
  expect(texts(root)).toContain('No games match "zzz"');
  expect(searchBox(root).props.maxLength).toBe(100);
});

it('shows the window empty text, and the error with Retry when the first page fails', async () => {
  mockPage.mockResolvedValue(pageOf([]));
  expect(texts(await mount('public'))).toContain('No open games in the next 30 days');
  mockPage.mockReset().mockRejectedValueOnce(new Error('500')).mockResolvedValue(pageOf(['a']));
  const failed = await mount('upcoming');
  expect(texts(failed)).toContain('Could not load games.');
  const retry = failed.findAll(n => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === 'Retry')[0]
    ?? failed.findAll(n => typeof n.props.onPress === 'function' && texts(n).includes('Retry'))[0];
  await act(async () => retry.props.onPress());
  expect(titles(failed)).toEqual(['Game a']);
});

it('v1.3 AD-16: Upcoming shows games and tournaments in the server order, each with its badge; an invited tournament carries Invited; no Join or Register', async () => {
  mockPage.mockResolvedValue({ ...pageOf([]), items: [gameRow(game('a')), tournamentRow('t1', true), gameRow(game('b'))] });
  const root = await mount('upcoming');
  const rowTexts = texts(list(root)).filter(text => text.startsWith('Game ') || text.startsWith('Cup '));
  expect(rowTexts).toEqual(['Game a', 'Cup t1', 'Game b']);
  expect(root.findAll(node => node.props.testID === 'kind-badge-game' && typeof node.type === 'string')).toHaveLength(2);
  expect(root.findAll(node => node.props.testID === 'kind-badge-tournament' && typeof node.type === 'string')).toHaveLength(1);
  expect(texts(list(root))).toEqual(expect.arrayContaining(['Tournament', 'Game', 'Invited']));
  expect(root.findAll(node => node.props.testID === 'card-join-button')).toHaveLength(0);
});

it('v1.3 AD-16: a tournament row opens the tournament page', async () => {
  mockPage.mockResolvedValue({ ...pageOf([]), items: [tournamentRow('t1')] });
  const root = await mount('upcoming');
  const card = root.findAll(
    node => node.props.accessibilityRole === 'button' && String(node.props.accessibilityLabel).startsWith('Cup t1'),
  )[0];
  await act(async () => card.props.onPress());
  expect(mockNavigateRef).toHaveBeenCalledWith('Tournaments', {
    screen: 'TournamentDetail',
    params: { tournamentId: 't1' },
    initial: false,
  });
  expect(navigate).not.toHaveBeenCalled();
});

it('v1.3 AD-8: asks for the next page once 3 or fewer loaded rows remain below the visible part, not before', async () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  mockPage.mockReset().mockResolvedValueOnce(pageOf(ids, 'c1', 14)).mockResolvedValueOnce(pageOf(['i'], null, 14));
  const root = await mount('upcoming');
  const viewable = (last: number) =>
    act(async () =>
      list(root).props.onViewableItemsChanged({
        viewableItems: Array.from({ length: last + 1 }, (_, index) => ({ index, isViewable: true })),
        changed: [],
      }),
    );
  await viewable(3); // rows 0-3 on screen, 4 below: not yet
  expect(mockPage).toHaveBeenCalledTimes(1);
  await viewable(4); // 3 below: ask now
  expect(mockPage).toHaveBeenCalledTimes(2);
  expect(mockPage).toHaveBeenLastCalledWith('upcoming', { q: '', limit: 6, cursor: 'c1' }, expect.anything());
  await viewable(8); // the last page has arrived: nothing more to ask for
  expect(mockPage).toHaveBeenCalledTimes(2);
});

it('v1.3 AD-8: a failed look-ahead page is not retried on its own; Retry asks again', async () => {
  mockPage.mockReset().mockResolvedValueOnce(pageOf(['a', 'b'], 'c1')).mockRejectedValueOnce(new Error('500')).mockResolvedValueOnce(pageOf(['c']));
  const root = await mount('upcoming');
  const allVisible = () =>
    act(async () =>
      list(root).props.onViewableItemsChanged({
        viewableItems: [{ index: 0, isViewable: true }, { index: 1, isViewable: true }],
        changed: [],
      }),
    );
  await allVisible();
  expect(mockPage).toHaveBeenCalledTimes(2);
  await allVisible();
  expect(mockPage).toHaveBeenCalledTimes(2);
  const retry = root.find(node => node.props.testID === 'paged-footer-error' && typeof node.type === 'string');
  expect(texts(retry)).toContain('Could not load more.');
  await act(async () =>
    root
      .findAll(n => typeof n.props.onPress === 'function' && texts(n).includes('Retry'))[0]
      .props.onPress(),
  );
  expect(titles(root)).toEqual(['Game a', 'Game b', 'Game c']);
});
