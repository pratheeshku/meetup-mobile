/**
 * DES-MEETUP-ADDENDUM-priority-changes-nov30 contracts on the app side:
 * - AD-8 `GET /events/paged` (scope, view, sports, limit, cursor -> {items, next_cursor});
 * - AD-6 / AD-8 `GET /home/public` and paged `GET /home/upcoming` (q, limit, cursor -> next_cursor);
 * - AD-1 `is_invited` on Upcoming rows; AD-5 `logo_display` on court booking providers.
 * - v1.3 AD-13 / AD-17 `GET /home/browse` (type, scope, view, sports, q, limit, cursor -> {items with kind,
 *   next_cursor, sports_available}); AD-16 `include=tournaments` on Upcoming, games only on Open Games.
 * The cursor is passed back exactly as the server sent it.
 */
import { apiClient } from '../client';
import { getEventsPaged, mapEventApiItem } from '../events';
import type { EventApiItem } from '../events';
import { getBrowsePage, getCourtBooking, getHomeGamesPage, getPublicGames, getUpcoming, type ListItem } from '../home';
import type { TournamentApiItem } from '../tournaments';

jest.mock('../client', () => ({ apiClient: { get: jest.fn() } }));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn() }));

const mockedGet = apiClient.get as jest.Mock;

const raw = (overrides: Partial<EventApiItem> = {}): EventApiItem => ({
  id: 'e1', organizer_id: 'o', sport: 'tennis', title: 'Doubles', description: null, visibility: 'public', capacity: 4,
  starts_at: '2999-01-01T10:00:00Z', ends_at: null, estimated_cost_cents: null, recurrence_rule_id: null,
  status: 'upcoming', venue_name: null, venue_address: null, organizer_nickname: null, organizer_display_name: null,
  going_count: 1, user_rsvp_status: null,
  ...overrides,
});

const rawTournament = (overrides: Partial<TournamentApiItem> = {}): TournamentApiItem & { kind: string } => ({
  kind: 'tournament', id: 't1', organizer_id: 'me', sport: 'tennis', title: 'Summer Smash', name: null, description: null,
  format: 'knockout', capacity: 8, registration_closes_at: null, starts_at: '2999-01-02T10:00:00Z', status: 'upcoming',
  created_at: '2026-01-01T00:00:00Z', registered_count: 3, my_registration_status: 'registered',
  ...overrides,
});

const kinds = (items: ListItem[]): string[] => items.map(item => `${item.kind}:${item.id}`);

beforeEach(() => {
  mockedGet.mockReset();
});

describe('getEventsPaged', () => {
  it('sends scope, view, comma-separated sports, limit and the cursor, and maps the page', async () => {
    mockedGet.mockResolvedValue({ data: { items: [raw()], next_cursor: 'opaque==' } });
    const page = await getEventsPaged(
      { scope: 'public', view: 'all', sports: ['tennis', 'badminton'], limit: 20, cursor: 'prev' },
      { correlationId: 'cid' },
    );
    expect(mockedGet).toHaveBeenCalledWith('/events/paged', {
      params: { scope: 'public', view: 'all', sports: 'tennis,badminton', limit: 20, cursor: 'prev' },
      correlationId: 'cid',
    });
    expect(page.items.map(item => item.id)).toEqual(['e1']);
    expect(page.next_cursor).toBe('opaque==');
  });

  it('leaves out empty sports and a null cursor; a missing or empty next_cursor is the end (null)', async () => {
    mockedGet.mockResolvedValue({ data: { items: [], next_cursor: '' } });
    const page = await getEventsPaged({ scope: 'mine', view: 'active', sports: [], cursor: null });
    expect(mockedGet.mock.calls[0][1].params).toEqual({ scope: 'mine', view: 'active' });
    expect(page.next_cursor).toBeNull();
  });
});

describe('Home lists', () => {
  it('getPublicGames reads GET /home/public with no paging parameters (the Home panel answer)', async () => {
    mockedGet.mockResolvedValue({ data: { total: 7, window_days: 30, items: [raw()] } });
    const res = await getPublicGames();
    expect(mockedGet).toHaveBeenCalledWith('/home/public', { correlationId: undefined });
    expect(res).toEqual(expect.objectContaining({ total: 7, window_days: 30 }));
  });

  it('getHomeGamesPage always sends limit (first page 8 by default), sends a trimmed q only when not blank, and returns next_cursor', async () => {
    mockedGet.mockResolvedValue({ data: { total: 3, window_days: 30, items: [raw()], next_cursor: 'c2' } });
    const page = await getHomeGamesPage('upcoming', { q: '  smash ', limit: 6, cursor: 'c1' });
    expect(mockedGet).toHaveBeenCalledWith('/home/upcoming', {
      params: { limit: 6, include: 'tournaments', q: 'smash', cursor: 'c1' },
      correlationId: undefined,
    });
    expect(page.next_cursor).toBe('c2');
    await getHomeGamesPage('public', { q: '   ' });
    expect(mockedGet).toHaveBeenLastCalledWith('/home/public', { params: { limit: 8 }, correlationId: undefined });
  });

  it('carries is_invited from an Upcoming row, and only when the server says true', async () => {
    mockedGet.mockResolvedValue({
      data: { total: 2, window_days: 30, items: [raw({ id: 'inv', is_invited: true }), raw({ id: 'mine' })] },
    });
    const res = await getUpcoming();
    expect(res.items.map(item => (item.kind === 'game' ? item.event.is_invited : null))).toEqual([true, undefined]);
    expect(mapEventApiItem(raw({ is_invited: false })).is_invited).toBeUndefined();
  });

  it('v1.3 AD-16: Upcoming asks for tournaments too and keeps the server order; rows without kind are games', async () => {
    mockedGet.mockResolvedValue({
      data: {
        total: 3,
        window_days: 30,
        items: [
          { ...raw({ id: 'g1' }), kind: 'game' },
          rawTournament({ id: 't1', is_invited: true } as Partial<TournamentApiItem>),
          raw({ id: 'g2' }),
        ],
      },
    });
    const res = await getUpcoming({ correlationId: 'cid', currentUserId: 'me' });
    expect(mockedGet).toHaveBeenCalledWith('/home/upcoming', { params: { include: 'tournaments' }, correlationId: 'cid' });
    expect(res.total).toBe(3);
    expect(kinds(res.items)).toEqual(['game:g1', 'tournament:t1', 'game:g2']);
    const tournament = res.items[1];
    expect(tournament.kind === 'tournament' && tournament.isInvited).toBe(true);
    expect(tournament.kind === 'tournament' && tournament.tournament.name).toBe('Summer Smash');
    expect(tournament.kind === 'tournament' && tournament.tournament.is_organiser).toBe(true);
    expect(tournament.kind === 'tournament' && tournament.tournament.participant_count).toBe(3);
  });

  it('v1.3 AD-16: Open Games stays games only (no include)', async () => {
    mockedGet.mockResolvedValue({ data: { total: 0, window_days: 30, items: [], next_cursor: null } });
    await getHomeGamesPage('public', { limit: 8 });
    expect(mockedGet.mock.calls[0][1].params).toEqual({ limit: 8 });
  });
});

describe('getBrowsePage (v1.3 AD-13, AD-17)', () => {
  it('sends type, scope, view, comma-separated sports, trimmed q, limit and cursor, and maps both kinds in order', async () => {
    mockedGet.mockResolvedValue({
      data: {
        items: [{ ...raw({ id: 'g1' }), kind: 'game' }, rawTournament({ id: 't1' })],
        next_cursor: 'n1',
        sports_available: ['badminton', 'tennis'],
      },
    });
    const page = await getBrowsePage(
      { type: 'all', scope: 'public', view: 'active', sports: ['tennis', 'badminton'], q: ' cup ', limit: 8, cursor: null },
      { correlationId: 'cid' },
    );
    expect(mockedGet).toHaveBeenCalledWith('/home/browse', {
      params: { type: 'all', scope: 'public', view: 'active', sports: 'tennis,badminton', q: 'cup', limit: 8 },
      correlationId: 'cid',
    });
    expect(kinds(page.items)).toEqual(['game:g1', 'tournament:t1']);
    expect(page.next_cursor).toBe('n1');
    expect(page.sports_available).toEqual(['badminton', 'tennis']);
  });

  it('a later page: sends the cursor, leaves out empty sports and blank q; no sports_available is null; empty cursor is the end', async () => {
    mockedGet.mockResolvedValue({ data: { items: [], next_cursor: '' } });
    const page = await getBrowsePage({ type: 'tournaments', scope: 'mine', view: 'all', sports: [], q: '  ', limit: 6, cursor: 'c9' });
    expect(mockedGet.mock.calls[0][1].params).toEqual({ type: 'tournaments', scope: 'mine', view: 'all', limit: 6, cursor: 'c9' });
    expect(page.next_cursor).toBeNull();
    expect(page.sports_available).toBeNull();
  });
});

describe('getCourtBooking logo_display', () => {
  it('keeps full, and reads anything else (missing, unknown) as cropped', async () => {
    const provider = { name: 'P', description: null, booking_url: 'https://p.example', logo_url: null };
    mockedGet.mockResolvedValue({
      data: {
        items: [
          { ...provider, id: 'a', logo_display: 'full' },
          { ...provider, id: 'b' },
          { ...provider, id: 'c', logo_display: 'stretched' },
        ],
      },
    });
    const items = await getCourtBooking();
    expect(items.map(item => item.logo_display)).toEqual(['full', 'cropped', 'cropped']);
  });
});
