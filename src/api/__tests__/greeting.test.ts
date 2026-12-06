/** Greeting API module (DES-MEETUP-ADDENDUM-greeting AD-12, AD-16, AD-21, AD-23; library contracts v1). */
import { apiClient } from '../client';
import {
  deviceTimeZone,
  fetchHomeGreeting,
  firstNameOf,
  MalformedGreetingError,
  parseGreetingResponse,
  postGreetingEvents,
  readGreetingClientConfig,
  saveFirstName,
  toEnvelope,
} from '../greeting';

jest.mock('../client', () => ({
  apiClient: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
}));

const mockedGet = apiClient.get as jest.Mock;
const mockedPost = apiClient.post as jest.Mock;
const mockedPatch = apiClient.patch as jest.Mock;

const GREETING = {
  enabled: true,
  response_contract_version: 1,
  greeting_id: 'g-1',
  locale: 'en',
  time_zone_used: 'Asia/Singapore',
  time_zone_defaulted: false,
  slot: 'evening',
  catalogue_version: 7,
  priority_version: '3',
  items: [
    {
      rank: 1,
      situation_key: 'app.today',
      text: 'Arun, Badminton at 7:30 PM today',
      action: { type: 'open_item', target_type: 'game', target_id: 'e-1' },
      variant_id: 'v-1',
      future_field: 'ignored',
    },
    { rank: 2, situation_key: 'fallback', text: 'Good evening', action: { type: 'none' }, variant_id: 'v-9' },
  ],
  fallback_only: false,
  fallback_reason: null,
};

beforeEach(() => jest.clearAllMocks());

describe('parseGreetingResponse', () => {
  it('enabled:false means off (AD-12)', () => {
    expect(parseGreetingResponse({ enabled: false })).toEqual({ kind: 'disabled' });
  });

  it('keeps items[0] only and the fields the events need', () => {
    const result = parseGreetingResponse(GREETING);
    expect(result).toEqual({
      kind: 'greeting',
      greeting: {
        greeting_id: 'g-1',
        locale: 'en',
        slot: 'evening',
        catalogue_version: 7,
        priority_version: '3',
        fallback_reason: null,
        item: {
          rank: 1,
          situation_key: 'app.today',
          text: 'Arun, Badminton at 7:30 PM today',
          action: { type: 'open_item', target_type: 'game', target_id: 'e-1' },
          variant_id: 'v-1',
        },
      },
    });
  });

  it('a missing action is "none"', () => {
    const raw = { ...GREETING, items: [{ rank: 1, situation_key: 'fallback', text: 'Hello', variant_id: null }] };
    const result = parseGreetingResponse(raw);
    expect(result.kind === 'greeting' && result.greeting.item.action).toEqual({ type: 'none' });
  });

  it.each([
    ['not an object', 'x'],
    ['wrong contract version', { ...GREETING, response_contract_version: 2 }],
    ['no items', { ...GREETING, items: [] }],
    ['empty text', { ...GREETING, items: [{ ...GREETING.items[0], text: '' }] }],
    ['no greeting id', { ...GREETING, greeting_id: '' }],
  ])('refuses a malformed body: %s', (_label, body) => {
    expect(() => parseGreetingResponse(body)).toThrow(MalformedGreetingError);
  });
});

describe('fetchHomeGreeting', () => {
  it('calls GET /home/greeting with tz and the correlation id', async () => {
    mockedGet.mockResolvedValueOnce({ data: { enabled: false } });
    await expect(fetchHomeGreeting({ timeZone: 'Asia/Singapore', correlationId: 'c-1' })).resolves.toEqual({
      kind: 'disabled',
    });
    expect(mockedGet).toHaveBeenCalledWith('/home/greeting', {
      params: { tz: 'Asia/Singapore' },
      timeout: 10000,
      correlationId: 'c-1',
    });
  });

  it('omits tz when the zone is unknown (server default, AD-10)', async () => {
    mockedGet.mockResolvedValueOnce({ data: GREETING });
    await fetchHomeGreeting({});
    expect(mockedGet.mock.calls[0][1].params).toBeUndefined();
  });

  it('rejects on transport failure', async () => {
    mockedGet.mockRejectedValueOnce(new Error('offline'));
    await expect(fetchHomeGreeting({})).rejects.toThrow('offline');
  });
});

describe('events (AD-21)', () => {
  it('wraps the library event with a client UUID and the client name', () => {
    const envelope = toEnvelope(
      {
        event: 'greeting.tapped',
        fields: {
          greeting_id: 'g-1',
          app_id: 'gameon-sg',
          situation_key: 'app.no_game',
          rank: 1,
          variant_id: 'v-2',
          action_type: 'open_destination',
          target_type: null,
          destination: 'create_game',
        },
      },
      'id-1',
    );
    expect(envelope).toEqual({
      id: 'id-1',
      client: 'ios',
      event: 'greeting.tapped',
      event_schema_version: 1,
      fields: {
        greeting_id: 'g-1',
        app_id: 'gameon-sg',
        situation_key: 'app.no_game',
        rank: 1,
        variant_id: 'v-2',
        action_type: 'open_destination',
        target_type: null,
        destination: 'create_game',
      },
    });
    // No text, name or target id on the wire (library §4.7).
    expect(JSON.stringify(envelope)).not.toMatch(/target_id|text|first_name/);
  });

  it('POSTs at most 10 events in one call and nothing for an empty list', async () => {
    mockedPost.mockResolvedValue({});
    await postGreetingEvents([]);
    expect(mockedPost).not.toHaveBeenCalled();
    const many = Array.from({ length: 12 }, (_, i) => ({ id: `id-${i}` }) as never);
    await postGreetingEvents(many);
    expect(mockedPost).toHaveBeenCalledTimes(1);
    expect(mockedPost.mock.calls[0][0]).toBe('/home/greeting/events');
    expect(mockedPost.mock.calls[0][1].events).toHaveLength(10);
  });
});

describe('client config (AD-13, AD-16)', () => {
  const fallback = {
    fallback_contract_version: 1,
    max_chars: 60,
    client_timeout_ms: 1000,
    slots: [{ key: 'all', start: '00:00', end: '00:00', unnamed: 'Hello' }],
  };

  it('reads greeting_enabled and a valid greeting_fallback', () => {
    expect(readGreetingClientConfig({ greeting_enabled: true, greeting_fallback: fallback })).toEqual({
      enabled: true,
      fallback,
    });
  });

  it('missing fields (older server) are off with no fallback', () => {
    expect(readGreetingClientConfig({})).toEqual({ enabled: false, fallback: null });
    expect(readGreetingClientConfig({ greeting_enabled: 'true', greeting_fallback: { bad: 1 } })).toEqual({
      enabled: false,
      fallback: null,
    });
  });
});

describe('first name (AD-23)', () => {
  it('reads first_name: text, empty or null', () => {
    expect(firstNameOf({ first_name: 'Ann' })).toBe('Ann');
    expect(firstNameOf({ first_name: '' })).toBe('');
    expect(firstNameOf({ first_name: null })).toBeNull();
    expect(firstNameOf({})).toBeNull();
    expect(firstNameOf(null)).toBeNull();
  });

  it('PATCHes only first_name, trimmed; whitespace saves "" never null', async () => {
    mockedPatch.mockResolvedValue({});
    await expect(saveFirstName('  Ann ')).resolves.toBe('Ann');
    expect(mockedPatch).toHaveBeenLastCalledWith('/users/me', { first_name: 'Ann' }, { correlationId: undefined });
    await expect(saveFirstName('   ')).resolves.toBe('');
    expect(mockedPatch).toHaveBeenLastCalledWith('/users/me', { first_name: '' }, { correlationId: undefined });
  });
});

describe('deviceTimeZone (AD-10)', () => {
  it('returns the built-in Intl zone', () => {
    const zone = deviceTimeZone();
    expect(zone === undefined || zone.length > 0).toBe(true);
  });

  it('returns undefined when Intl throws', () => {
    const spy = jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('no Intl');
    });
    expect(deviceTimeZone()).toBeUndefined();
    spy.mockRestore();
  });
});
