/**
 * Home greeting line behaviour (DES-MEETUP-ADDENDUM-greeting AD-14 to AD-17, AD-21, section 4.10;
 * boards M1, M8, M9, M12; v1.12 AD-15, section 4.1 and D-9: the 2,500 ms client wait).
 */
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { act, render } from '../../test-utils/render';
import { fetchHomeGreeting, postGreetingEvents, type GreetingEventEnvelope } from '../../api/greeting';
import { getClientConfig } from '../../api/config';
import {
  peekGreetingStore,
  rememberClientConfig,
  resetGreetingStoreForTests,
} from '../../greeting/store';
import { parseFallbackConfig } from '../../greeting/fallback';
import {
  CLIENT_WAIT_MS,
  tapFor,
  useHomeGreeting,
  type GreetingTap,
  type GreetingView,
} from '../useHomeGreeting';

jest.mock('../../api/greeting', () => ({
  ...jest.requireActual('../../api/greeting'),
  fetchHomeGreeting: jest.fn(),
  postGreetingEvents: jest.fn(),
}));
jest.mock('../../api/config', () => ({ getClientConfig: jest.fn() }));

const mockedFetch = fetchHomeGreeting as jest.Mock;
const mockedPost = postGreetingEvents as jest.Mock;
const mockedConfig = getClientConfig as jest.Mock;

const FALLBACK = parseFallbackConfig({
  fallback_contract_version: 1,
  max_chars: 60,
  client_timeout_ms: 1000,
  slots: [
    { key: 'morning', start: '05:00', end: '12:00', unnamed: 'Good morning', named: 'Good morning, $first_name' },
    { key: 'afternoon', start: '12:00', end: '17:00', unnamed: 'Good afternoon', named: 'Good afternoon, $first_name' },
    { key: 'evening', start: '17:00', end: '21:00', unnamed: 'Good evening', named: 'Good evening, $first_name' },
    { key: 'night', start: '21:00', end: '05:00', unnamed: 'Hello', named: 'Hi $first_name' },
  ],
})!;

const serverGreeting = (action: Record<string, string>, text = 'Arun, Badminton at 7:30 PM today') => ({
  kind: 'greeting',
  greeting: {
    greeting_id: 'g-1',
    locale: 'en',
    slot: 'evening',
    catalogue_version: 4,
    priority_version: '2',
    fallback_reason: null,
    item: { rank: 1, situation_key: 'app.today', text, action, variant_id: 'v-1' },
  },
});

/** Config read result for the next refresh: what the server says about the switch. */
let serverConfig: { enabled: boolean } = { enabled: true };

interface Handle {
  view: GreetingView;
  refresh: (c?: string) => void;
  press: () => void;
}
const handle: { current: Handle | null } = { current: null };
const onOpen = jest.fn<void, [GreetingTap]>();

function Probe({ firstName }: { firstName: string | null }): null {
  handle.current = useHomeGreeting({ firstName, onOpen });
  return null;
}

const flush = async (ms = 0): Promise<void> => {
  await act(async () => {
    for (let i = 0; i < 6; i += 1) {
      await Promise.resolve();
    }
    if (ms > 0) {
      jest.advanceTimersByTime(ms);
    }
    for (let i = 0; i < 6; i += 1) {
      await Promise.resolve();
    }
  });
};

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const sent = (): GreetingEventEnvelope[] => mockedPost.mock.calls.flatMap(call => call[0] as GreetingEventEnvelope[]);

async function mount(firstName: string | null = 'Arun'): Promise<void> {
  render(<Probe firstName={firstName} />);
  await act(async () => {
    handle.current!.refresh('corr-1');
  });
  await flush();
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.useFakeTimers({ now: new Date(2026, 11, 6, 18, 30) });
  jest.clearAllMocks();
  resetGreetingStoreForTests();
  serverConfig = { enabled: true };
  mockedConfig.mockImplementation(async () => {
    rememberClientConfig(serverConfig.enabled, FALLBACK);
    return {};
  });
  mockedPost.mockResolvedValue(undefined);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('switch off (AD-14, M1)', () => {
  it('nothing stored and the config says off: static welcome, no greeting call, no events', async () => {
    serverConfig = { enabled: false };
    await mount();
    expect(handle.current!.view).toEqual({ mode: 'static' });
    expect(mockedFetch).not.toHaveBeenCalled();
    await flush(5000);
    expect(mockedPost).not.toHaveBeenCalled();
  });

  it('config read failing with nothing stored counts as off', async () => {
    mockedConfig.mockImplementation(async () => ({}));
    await mount();
    expect(handle.current!.view).toEqual({ mode: 'static' });
    expect(mockedFetch).not.toHaveBeenCalled();
  });
});

describe('switch on (AD-15, M8)', () => {
  beforeEach(() => rememberClientConfig(true, FALLBACK));

  it('the wait is 2,500 ms, a constant', () => {
    expect(CLIENT_WAIT_MS).toBe(2500);
  });

  it('a server line within the wait is drawn when it arrives: the fallback never drawn, one server shown only', async () => {
    const answer = deferred<unknown>();
    mockedFetch.mockReturnValue(answer.promise);
    await mount('Arun');
    expect(handle.current!.view).toEqual({ mode: 'holding' });
    expect(mockedFetch).toHaveBeenCalledWith({ timeZone: expect.any(String), correlationId: 'corr-1' });
    await flush(CLIENT_WAIT_MS - 1);
    expect(handle.current!.view).toEqual({ mode: 'holding' });
    expect(sent()).toHaveLength(0);

    const views: GreetingView[] = [];
    const record = () => views.push(handle.current!.view);
    await act(async () => answer.resolve(serverGreeting({ type: 'open_item', target_type: 'game', target_id: 'e-1' })));
    await flush();
    record();
    expect(handle.current!.view).toEqual({
      mode: 'line',
      text: 'Arun, Badminton at 7:30 PM today',
      tap: { kind: 'game', id: 'e-1' },
      source: 'server',
    });
    await flush(CLIENT_WAIT_MS);
    record();
    expect(views.some(v => v.mode === 'line' && v.text === 'Good evening, Arun')).toBe(false);
    const events = sent();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      event: 'greeting.shown',
      event_schema_version: 1,
      fields: {
        greeting_id: 'g-1',
        source: 'server',
        situation_key: 'app.today',
        variant_id: 'v-1',
        catalogue_version: 4,
        priority_version: '2',
        action_type: 'open_item',
        target_type: 'game',
        slot: 'evening',
        fallback_reason: null,
      },
    });
    await flush(5000);
    expect(sent()).toHaveLength(1);
    expect(sent().some(e => 'source' in e.fields && e.fields.source === 'client_fallback')).toBe(false);
  });

  it('no answer: nothing drawn at 400 ms or 1,000 ms; the fallback is drawn at 2,500 ms with one client_fallback shown', async () => {
    mockedFetch.mockReturnValue(new Promise(() => undefined));
    await mount('Arun');
    expect(handle.current!.view).toEqual({ mode: 'holding' });
    await flush(400);
    expect(handle.current!.view).toEqual({ mode: 'holding' });
    await flush(600);
    expect(handle.current!.view).toEqual({ mode: 'holding' });
    await flush(CLIENT_WAIT_MS - 1000 - 1);
    expect(handle.current!.view).toEqual({ mode: 'holding' });
    expect(sent()).toHaveLength(0);
    await flush(1);
    expect(handle.current!.view).toEqual({ mode: 'line', text: 'Good evening, Arun', tap: null, source: 'fallback' });
    expect(sent()).toHaveLength(1);
    expect(sent()[0].fields).toMatchObject({ source: 'client_fallback', fallback_reason: 'timeout' });
  });

  it('the stored client_timeout_ms is not used: a 1,000 ms value still waits 2,500 ms (D-9)', async () => {
    expect(FALLBACK.client_timeout_ms).toBe(1000);
    const answer = deferred<unknown>();
    mockedFetch.mockReturnValue(answer.promise);
    await mount('Arun');
    await flush(1500);
    expect(handle.current!.view).toEqual({ mode: 'holding' });
    await act(async () => answer.resolve(serverGreeting({ type: 'none' }, 'Server line')));
    await flush();
    expect(handle.current!.view).toEqual({ mode: 'line', text: 'Server line', tap: null, source: 'server' });
    await flush(5000);
    expect(sent()).toHaveLength(1);
    expect(sent()[0].fields).toMatchObject({ source: 'server' });
  });

  it('a refresh keeps the line on screen during the wait, then draws the fallback at 2,500 ms if no answer', async () => {
    mockedFetch.mockResolvedValueOnce(serverGreeting({ type: 'none' }, 'Earlier line'));
    mockedFetch.mockReturnValue(new Promise(() => undefined));
    await mount('Arun');
    expect(handle.current!.view).toEqual({ mode: 'line', text: 'Earlier line', tap: null, source: 'server' });
    await act(async () => handle.current!.refresh('corr-2'));
    await flush(CLIENT_WAIT_MS - 1);
    expect(handle.current!.view).toEqual({ mode: 'line', text: 'Earlier line', tap: null, source: 'server' });
    await flush(1);
    expect(handle.current!.view).toEqual({ mode: 'line', text: 'Good evening, Arun', tap: null, source: 'fallback' });
  });

  it('timeout: the fallback stays, one client_fallback shown with reason timeout, the late answer is discarded', async () => {
    const answer = deferred<unknown>();
    mockedFetch.mockReturnValue(answer.promise);
    await mount(null);
    expect(handle.current!.view).toEqual({ mode: 'holding' });
    await flush(CLIENT_WAIT_MS);
    expect(handle.current!.view).toEqual({ mode: 'line', text: 'Good evening', tap: null, source: 'fallback' });
    expect(sent()).toHaveLength(1);
    expect(sent()[0].fields).toMatchObject({
      greeting_id: null,
      source: 'client_fallback',
      situation_key: 'fallback',
      variant_id: null,
      action_type: 'none',
      slot: 'evening',
      fallback_reason: 'timeout',
    });
    await act(async () => answer.resolve(serverGreeting({ type: 'none' })));
    await flush();
    expect(handle.current!.view).toEqual({ mode: 'line', text: 'Good evening', tap: null, source: 'fallback' });
    expect(sent()).toHaveLength(1);
  });

  it('failure: the fallback is drawn at once and stays, no error text, shown with reason request_failed (M9)', async () => {
    mockedFetch.mockRejectedValue(new Error('offline'));
    await mount('Arun');
    expect(handle.current!.view).toEqual({ mode: 'line', text: 'Good evening, Arun', tap: null, source: 'fallback' });
    expect(sent()).toHaveLength(1);
    expect(sent()[0].fields).toMatchObject({ source: 'client_fallback', fallback_reason: 'request_failed' });
    await flush(5000);
    expect(sent()).toHaveLength(1);
  });

  it('no stored fallback config: the built-in "Hello", drawn at 2,500 ms', async () => {
    resetGreetingStoreForTests();
    rememberClientConfig(true, null);
    mockedConfig.mockImplementation(async () => ({}));
    mockedFetch.mockReturnValue(new Promise(() => undefined));
    await mount('Arun');
    expect(handle.current!.view).toEqual({ mode: 'holding' });
    await flush(CLIENT_WAIT_MS - 1);
    expect(handle.current!.view).toEqual({ mode: 'holding' });
    expect(sent()).toHaveLength(0);
    await flush(1);
    expect(handle.current!.view).toEqual({ mode: 'line', text: 'Hello', tap: null, source: 'fallback' });
    expect(sent()).toHaveLength(1);
    expect(sent()[0].fields).toMatchObject({ slot: null, fallback_reason: 'timeout' });
  });

  it('enabled:false, even after the timeout: static at once, switch stored off, no further events (M12)', async () => {
    const answer = deferred<unknown>();
    mockedFetch.mockReturnValue(answer.promise);
    await mount('Arun');
    await flush(CLIENT_WAIT_MS);
    expect(sent()).toHaveLength(1);
    await act(async () => answer.resolve({ kind: 'disabled' }));
    await flush();
    expect(handle.current!.view).toEqual({ mode: 'static' });
    expect(peekGreetingStore()?.enabled).toBe(false);
  });

  it('enabled:false in time drops the pending fallback shown', async () => {
    mockedFetch.mockResolvedValue({ kind: 'disabled' });
    await mount('Arun');
    expect(handle.current!.view).toEqual({ mode: 'static' });
    await flush(5000);
    expect(handle.current!.view).toEqual({ mode: 'static' });
    expect(mockedPost).not.toHaveBeenCalled();
  });

  it('enabled:false during the wait: the fallback is never drawn', async () => {
    const answer = deferred<unknown>();
    mockedFetch.mockReturnValue(answer.promise);
    await mount('Arun');
    await flush(CLIENT_WAIT_MS - 100);
    await act(async () => answer.resolve({ kind: 'disabled' }));
    await flush();
    expect(handle.current!.view).toEqual({ mode: 'static' });
    await flush(5000);
    expect(handle.current!.view).toEqual({ mode: 'static' });
    expect(mockedPost).not.toHaveBeenCalled();
  });

  it('a newer refresh discards the older answer', async () => {
    const first = deferred<unknown>();
    const second = deferred<unknown>();
    mockedFetch.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await mount('Arun');
    await act(async () => handle.current!.refresh('corr-2'));
    await flush();
    await act(async () => first.resolve(serverGreeting({ type: 'none' }, 'Old line')));
    await flush();
    expect(handle.current!.view).toEqual({ mode: 'holding' });
    await act(async () => second.resolve(serverGreeting({ type: 'none' }, 'New line')));
    await flush();
    expect(handle.current!.view).toEqual({ mode: 'line', text: 'New line', tap: null, source: 'server' });
  });

  it('a config read that turns the switch off returns to the static welcome', async () => {
    mockedFetch.mockReturnValue(new Promise(() => undefined));
    serverConfig = { enabled: false };
    await mount('Arun');
    expect(handle.current!.view).toEqual({ mode: 'static' });
    await flush(5000);
    expect(mockedPost).not.toHaveBeenCalled();
  });
});

describe('events: one retry, then dropped (section 4.10)', () => {
  beforeEach(() => rememberClientConfig(true, FALLBACK));

  it('retries once with the same id, never again', async () => {
    mockedPost.mockRejectedValue(new Error('500'));
    mockedFetch.mockResolvedValue(serverGreeting({ type: 'none' }));
    await mount('Arun');
    expect(mockedPost).toHaveBeenCalledTimes(1);
    await flush(2000);
    expect(mockedPost).toHaveBeenCalledTimes(2);
    expect(mockedPost.mock.calls[1][0][0].id).toBe(mockedPost.mock.calls[0][0][0].id);
    await flush(60000);
    expect(mockedPost).toHaveBeenCalledTimes(2);
  });
});

describe('tap (AD-17)', () => {
  beforeEach(() => rememberClientConfig(true, FALLBACK));

  it('sends tapped and opens the named screen', async () => {
    mockedFetch.mockResolvedValue(serverGreeting({ type: 'open_destination', destination: 'create_game' }));
    await mount('Arun');
    await act(async () => handle.current!.press());
    expect(onOpen).toHaveBeenCalledWith({ kind: 'create_game' });
    const tapped = sent().find(e => e.event === 'greeting.tapped');
    expect(tapped?.fields).toEqual({
      greeting_id: 'g-1',
      app_id: 'gameon-sg',
      situation_key: 'app.today',
      rank: 1,
      variant_id: 'v-1',
      action_type: 'open_destination',
      target_type: null,
      destination: 'create_game',
    });
  });

  it('a text-only line does nothing on press', async () => {
    mockedFetch.mockResolvedValue(serverGreeting({ type: 'none' }));
    await mount('Arun');
    await act(async () => handle.current!.press());
    expect(onOpen).not.toHaveBeenCalled();
    expect(sent().some(e => e.event === 'greeting.tapped')).toBe(false);
  });

  it.each([
    [{ type: 'open_item', target_type: 'game', target_id: 'e-1' }, { kind: 'game', id: 'e-1' }],
    [{ type: 'open_item', target_type: 'tournament', target_id: 't-1' }, { kind: 'tournament', id: 't-1' }],
    [{ type: 'open_destination', destination: 'create_game' }, { kind: 'create_game' }],
    [{ type: 'open_item', target_type: 'group', target_id: 'x' }, null],
    [{ type: 'open_item', target_type: 'game' }, null],
    [{ type: 'open_destination', destination: 'somewhere' }, null],
    [{ type: 'none' }, null],
    [{ type: 'future_type' }, null],
  ])('maps %j to %j', (action, expected) => {
    expect(tapFor(action)).toEqual(expected);
  });
});
