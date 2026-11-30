/**
 * DES-MEETUP-ADDENDUM-priority-changes-nov30 contracts on the app side:
 * - AD-8 `GET /events/paged` (scope, view, sports, limit, cursor -> {items, next_cursor});
 * - AD-6 / AD-8 `GET /home/public` and paged `GET /home/upcoming` (q, limit, cursor -> next_cursor);
 * - AD-1 `is_invited` on Upcoming rows; AD-5 `logo_display` on court booking providers.
 * The cursor is passed back exactly as the server sent it.
 */
import { apiClient } from '../client';
import { getEventsPaged, mapEventApiItem } from '../events';
import type { EventApiItem } from '../events';
import { getCourtBooking, getHomeGamesPage, getPublicGames, getUpcoming } from '../home';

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

  it('getHomeGamesPage always sends limit, sends a trimmed q only when not blank, and returns next_cursor', async () => {
    mockedGet.mockResolvedValue({ data: { total: 3, window_days: 30, items: [raw()], next_cursor: 'c2' } });
    const page = await getHomeGamesPage('upcoming', { q: '  smash ', limit: 20, cursor: 'c1' });
    expect(mockedGet).toHaveBeenCalledWith('/home/upcoming', {
      params: { limit: 20, q: 'smash', cursor: 'c1' },
      correlationId: undefined,
    });
    expect(page.next_cursor).toBe('c2');
    await getHomeGamesPage('public', { q: '   ' });
    expect(mockedGet).toHaveBeenLastCalledWith('/home/public', { params: { limit: 20 }, correlationId: undefined });
  });

  it('carries is_invited from an Upcoming row, and only when the server says true', async () => {
    mockedGet.mockResolvedValue({
      data: { total: 2, window_days: 30, items: [raw({ id: 'inv', is_invited: true }), raw({ id: 'mine' })] },
    });
    const res = await getUpcoming();
    expect(res.items.map(item => item.is_invited)).toEqual([true, undefined]);
    expect(mapEventApiItem(raw({ is_invited: false })).is_invited).toBeUndefined();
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
