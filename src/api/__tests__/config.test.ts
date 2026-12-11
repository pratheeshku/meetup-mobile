import { apiClient } from '../client';
import { getClientConfig, getGameLimits } from '../config';
import { peekGreetingStore, resetGreetingStoreForTests } from '../../greeting/store';

jest.mock('../client', () => ({
  apiClient: {
    get: jest.fn(),
  },
}));

const mockedGet = apiClient.get as jest.Mock;

describe('getClientConfig & getGameLimits', () => {
  beforeEach(() => {
    mockedGet.mockReset();
  });

  it('parses venue_catalogue_enabled: true when returned by server', async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        google_maps_api_key: 'AIzaSy12345',
        venue_catalogue_enabled: true,
      },
    });

    const config = await getClientConfig();
    expect(mockedGet).toHaveBeenCalledWith('/config/client');
    expect(config.venue_catalogue_enabled).toBe(true);
    expect(config.google_maps_api_key).toBe('AIzaSy12345');
  });

  it('parses the tournament capacity and team size defaults (team-size-capacity AD-3); absent or invalid = null', async () => {
    mockedGet.mockResolvedValueOnce({ data: { tournament_default_entrants_max: 16, tournament_default_team_size: 2 } });
    const config = await getClientConfig();
    expect([config.tournament_default_entrants_max, config.tournament_default_team_size]).toEqual([16, 2]);
    mockedGet.mockResolvedValueOnce({ data: { tournament_default_entrants_max: '16', tournament_default_team_size: 0 } });
    const invalid = await getClientConfig();
    expect([invalid.tournament_default_entrants_max, invalid.tournament_default_team_size]).toEqual([null, null]);
  });

  it('defaults venue_catalogue_enabled to false when field is absent from server response', async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        google_maps_api_key: 'AIzaSy12345',
      },
    });

    const config = await getClientConfig();
    expect(config.venue_catalogue_enabled).toBe(false);
  });

  it('defaults venue_catalogue_enabled to false when field is explicitly false', async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        google_maps_api_key: null,
        venue_catalogue_enabled: false,
      },
    });

    const config = await getClientConfig();
    expect(config.venue_catalogue_enabled).toBe(false);
  });

  it('returns safe fallback defaults on API error', async () => {
    mockedGet.mockRejectedValueOnce(new Error('Network error'));

    const config = await getClientConfig();
    expect(config).toEqual({
      google_maps_api_key: null,
      venue_catalogue_enabled: false,
      tournament_fee_enabled: false,
      tournament_fee_currency: null,
      tournament_fee_max_cents: null,
      game_fee_enabled: false,
      game_fee_currency: null,
      game_fee_max_cents: null,
      tournament_default_entrants_max: null,
      tournament_default_team_size: null,
      android_store_url: '',
      ios_store_url: '',
      // capture-onboarding CO-09: capture stays off when the config cannot be read.
      capture: { app_site_id: '', write_key: '', collector_url: '' },
    });
  });

  it('reads the admin store URLs (TASK 3.1); empty when absent', async () => {
    mockedGet.mockResolvedValueOnce({
      data: { android_store_url: 'https://play.example/app', ios_store_url: '' },
    });
    const withUrls = await getClientConfig();
    expect(withUrls.android_store_url).toBe('https://play.example/app');
    expect(withUrls.ios_store_url).toBe('');

    mockedGet.mockResolvedValueOnce({ data: {} });
    const without = await getClientConfig();
    expect(without.android_store_url).toBe('');
    expect(without.ios_store_url).toBe('');
  });

  it('returns default game limits on API error', async () => {
    mockedGet.mockRejectedValueOnce(new Error('Failed to fetch'));

    const limits = await getGameLimits();
    expect(limits).toEqual({ players_min: 2, players_max: 100 });
  });

  it('returns server game limits when successful', async () => {
    mockedGet.mockResolvedValueOnce({ data: { players_min: 4, players_max: 50 } });

    const limits = await getGameLimits();
    expect(limits).toEqual({ players_min: 4, players_max: 50 });
  });

  it('reads the game fee switch, currency and cap (teams-payments AD-8); off and null when absent', async () => {
    mockedGet.mockResolvedValueOnce({ data: { game_fee_enabled: true, game_fee_currency: 'SGD', game_fee_max_cents: 100000 } });
    expect(await getClientConfig()).toMatchObject({ game_fee_enabled: true, game_fee_currency: 'SGD', game_fee_max_cents: 100000 });
    mockedGet.mockResolvedValueOnce({ data: {} });
    expect(await getClientConfig()).toMatchObject({ game_fee_enabled: false, game_fee_currency: null, game_fee_max_cents: null });
    mockedGet.mockResolvedValueOnce({ data: { game_fee_enabled: 'true' } });
    expect((await getClientConfig()).game_fee_enabled).toBe(false);
  });

  it('every config response updates the stored greeting switch and keeps the last valid fallback (greeting AD-16)', async () => {
    resetGreetingStoreForTests();
    const fallback = {
      fallback_contract_version: 1,
      max_chars: 60,
      client_timeout_ms: 800,
      slots: [{ key: 'all', start: '00:00', end: '00:00', unnamed: 'Hello' }],
    };
    mockedGet.mockResolvedValueOnce({ data: { greeting_enabled: true, greeting_fallback: fallback } });
    await getClientConfig();
    expect(peekGreetingStore()).toEqual({ enabled: true, fallback });
    mockedGet.mockResolvedValueOnce({ data: { greeting_enabled: false, greeting_fallback: null } });
    await getClientConfig();
    expect(peekGreetingStore()).toEqual({ enabled: false, fallback });
    mockedGet.mockRejectedValueOnce(new Error('offline'));
    await getClientConfig();
    expect(peekGreetingStore()).toEqual({ enabled: false, fallback });
  });

  it('capture-onboarding CO-09: reads capture.app_site_id, write_key and collector_url (fake values)', async () => {
    mockedGet.mockResolvedValueOnce({
      data: { capture: { app_site_id: ' site-not-real ', write_key: 'test-write-key-not-real', collector_url: 'https://collector.invalid' } },
    });
    const config = await getClientConfig();
    expect(config.capture).toEqual({
      app_site_id: 'site-not-real',
      write_key: 'test-write-key-not-real',
      collector_url: 'https://collector.invalid',
    });
  });

  it('capture-onboarding CO-09: a missing or malformed capture object reads as empty strings (capture off)', async () => {
    const empty = { app_site_id: '', write_key: '', collector_url: '' };
    mockedGet.mockResolvedValueOnce({ data: {} });
    expect((await getClientConfig()).capture).toEqual(empty);
    mockedGet.mockResolvedValueOnce({ data: { capture: { write_key: 42 } } });
    expect((await getClientConfig()).capture).toEqual(empty);
    mockedGet.mockRejectedValueOnce(new Error('offline'));
    expect((await getClientConfig()).capture).toEqual(empty);
  });
});
