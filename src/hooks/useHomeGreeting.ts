/**
 * Home greeting line (DES-MEETUP-ADDENDUM-greeting AD-14 to AD-17, AD-21; boards
 * docs/design/home-greeting/ M1 to M12 in pratheeshku/meetup).
 *
 * - Switch off, missing or unknown (nothing stored): `static`, today's welcome; no greeting call,
 *   no events (AD-14, M1).
 * - Switch on: GET /home/greeting at once, then wait up to CLIENT_WAIT_MS (2,500 ms, v1.12 AD-15,
 *   section 4.1, D-9) with nothing new drawn: the block keeps its height (`holding`, or the line
 *   already on screen on a refresh), so nothing jumps. A server response within the wait is drawn
 *   when it arrives. With no answer by CLIENT_WAIT_MS the local fallback is drawn; a failed request
 *   draws it at once. A later response is discarded (AD-15), except enabled:false, which always
 *   returns to the static welcome and stores the switch off (M12). The library `client_timeout_ms`
 *   is not used (D-9).
 * - `refresh()` runs on every Home open, focus, app foreground and pull to refresh. A newer
 *   refresh supersedes an older one: its answer is discarded.
 * - Events (AD-21): one `greeting.shown` per greeting displayed (server, or the local fallback when
 *   it was drawn), one `greeting.tapped` per tap. Fire-and-forget, one retry, then dropped; never sent
 *   while the switch is off, and a pending fallback `shown` is dropped when it goes off.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { getClientConfig } from '../api/config';
import {
  deviceTimeZone,
  fetchHomeGreeting,
  GREETING_APP_ID,
  GREETING_LOCALE,
  postGreetingEvents,
  toEnvelope,
  type GreetingAction,
  type GreetingEvent,
  type ServerGreeting,
} from '../api/greeting';
import { deviceMinuteOfDay, localFallback } from '../greeting/fallback';
import {
  loadGreetingStore,
  peekGreetingStore,
  rememberGreetingDisabled,
  subscribeGreetingStore,
  type GreetingStoreState,
} from '../greeting/store';

/**
 * v1.12 AD-15, D-9: how long the client waits for the server line before drawing the local fallback
 * (a client constant, not a setting; replaces the v1.9 400 ms hold and the library `client_timeout_ms`).
 */
export const CLIENT_WAIT_MS = 2_500;
/** Wait before the single event retry (section 4.10: "dropped after one retry"). */
export const EVENT_RETRY_DELAY_MS = 2_000;
/** fallback_reason of a client_fallback `shown` (library §4.5 names `timeout`; G-3 for the rest). */
export const CLIENT_FALLBACK_REASON_TIMEOUT = 'timeout';
export const CLIENT_FALLBACK_REASON_FAILED = 'request_failed';

/** Where a tap goes (AD-17). Only a server line with a known action has one. */
export type GreetingTap =
  | { kind: 'game'; id: string }
  | { kind: 'tournament'; id: string }
  | { kind: 'create_game' };

/**
 * `static`: today's welcome (switch off). `holding`: switch on, waiting up to CLIENT_WAIT_MS for the
 * server line; the block keeps the line's height and shows nothing. `line`: one greeting line;
 * `source` says whether it is the server line (styled per AD-25, v1.13) or the local fallback
 * (AD-16, never styled).
 */
export type GreetingView =
  | { mode: 'static' }
  | { mode: 'holding' }
  | { mode: 'line'; text: string; tap: GreetingTap | null; source: 'server' | 'fallback' };

/** AD-17 tap mapping; anything else (none, unknown type, unknown target or destination) is not tappable. */
export function tapFor(action: GreetingAction): GreetingTap | null {
  if (action.type === 'open_item' && action.target_id) {
    if (action.target_type === 'game') {
      return { kind: 'game', id: action.target_id };
    }
    if (action.target_type === 'tournament') {
      return { kind: 'tournament', id: action.target_id };
    }
    return null;
  }
  if (action.type === 'open_destination' && action.destination === 'create_game') {
    return { kind: 'create_game' };
  }
  return null;
}

const isOn = (state: GreetingStoreState | null): boolean => state?.enabled === true;

function sendEvent(event: GreetingEvent): void {
  if (!isOn(peekGreetingStore())) {
    return;
  }
  const envelope = toEnvelope(event);
  postGreetingEvents([envelope]).catch(() => {
    setTimeout(() => {
      if (!isOn(peekGreetingStore())) {
        return;
      }
      // Same id: the server ignores a repeat (AD-21). No further retry.
      postGreetingEvents([envelope]).catch(() => undefined);
    }, EVENT_RETRY_DELAY_MS);
  });
}

interface Options {
  /** Signed-in person's name from display_name by the AD-23 rule (v1.8 AD-16); null and '' mean no name. */
  firstName: string | null;
  /** Opens the screen a tapped line names (AD-17). */
  onOpen: (tap: GreetingTap) => void;
}

export function useHomeGreeting({ firstName, onOpen }: Options): {
  view: GreetingView;
  refresh: (correlationId?: string) => void;
  press: () => void;
} {
  const firstNameRef = useRef(firstName);
  firstNameRef.current = firstName;
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  const [view, setView] = useState<GreetingView>(() => {
    const state = peekGreetingStore();
    return isOn(state) ? { mode: 'holding' } : { mode: 'static' };
  });

  const seqRef = useRef(0);
  const mountedRef = useRef(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownGreetingRef = useRef<ServerGreeting | null>(null);

  const clearTimer = (): void => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  // Switch turned off from anywhere (a config read or a greeting response): static at once,
  // pending work dropped (AD-14, M12). Turning on waits for the next refresh.
  useEffect(() => {
    mountedRef.current = true;
    const unsubscribe = subscribeGreetingStore(state => {
      if (!isOn(state)) {
        seqRef.current += 1;
        clearTimer();
        shownGreetingRef.current = null;
        if (mountedRef.current) {
          setView({ mode: 'static' });
        }
      }
    });
    return () => {
      mountedRef.current = false;
      seqRef.current += 1;
      clearTimer();
      unsubscribe();
    };
  }, []);

  const begin = useCallback((seq: number, state: GreetingStoreState, correlationId?: string) => {
    // v1.12 wait: nothing new is drawn yet. A line already on screen (a refresh) stays until the
    // answer or the fallback replaces it; otherwise the block holds its height empty.
    setView(prev => (prev.mode === 'line' ? prev : { mode: 'holding' }));

    let settled = false;
    const drawFallback = (reason: string): void => {
      if (settled || seq !== seqRef.current || !mountedRef.current) {
        return;
      }
      settled = true;
      clearTimer();
      const drawn = localFallback(state.fallback, deviceMinuteOfDay(), firstNameRef.current);
      shownGreetingRef.current = null;
      setView({ mode: 'line', text: drawn.text, tap: null, source: 'fallback' });
      // The shown event follows the drawing: a client_fallback shown only for a fallback on screen.
      sendEvent({
        event: 'greeting.shown',
        fields: {
          greeting_id: null,
          app_id: GREETING_APP_ID,
          source: 'client_fallback',
          situation_key: 'fallback',
          rank: 1,
          variant_id: null,
          catalogue_version: null,
          priority_version: null,
          action_type: 'none',
          target_type: null,
          slot: drawn.slot,
          locale: GREETING_LOCALE,
          fallback_reason: reason,
        },
      });
    };

    clearTimer();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      drawFallback(CLIENT_FALLBACK_REASON_TIMEOUT);
    }, CLIENT_WAIT_MS);

    fetchHomeGreeting({ timeZone: deviceTimeZone(), correlationId }).then(
      result => {
        if (result.kind === 'disabled') {
          // Honoured even when late or superseded (AD-14); the store listener shows the static welcome.
          settled = true;
          rememberGreetingDisabled();
          return;
        }
        if (settled || seq !== seqRef.current || !mountedRef.current) {
          return;
        }
        settled = true;
        clearTimer();
        const { greeting } = result;
        shownGreetingRef.current = greeting;
        setView({ mode: 'line', text: greeting.item.text, tap: tapFor(greeting.item.action), source: 'server' });
        sendEvent({
          event: 'greeting.shown',
          fields: {
            greeting_id: greeting.greeting_id,
            app_id: GREETING_APP_ID,
            source: 'server',
            situation_key: greeting.item.situation_key,
            rank: greeting.item.rank,
            variant_id: greeting.item.variant_id,
            catalogue_version: greeting.catalogue_version,
            priority_version: greeting.priority_version,
            action_type: greeting.item.action.type,
            target_type: greeting.item.action.target_type ?? null,
            slot: greeting.slot,
            locale: greeting.locale,
            fallback_reason: greeting.fallback_reason,
          },
        });
      },
      () => drawFallback(CLIENT_FALLBACK_REASON_FAILED),
    );
  }, []);

  const refresh = useCallback(
    (correlationId?: string) => {
      const seq = ++seqRef.current;
      let started = false;
      loadGreetingStore().then(state => {
        if (seq !== seqRef.current || !mountedRef.current) {
          return;
        }
        if (isOn(state)) {
          started = true;
          begin(seq, state, correlationId);
        } else {
          setView({ mode: 'static' });
        }
        // Every config read updates the stored switch (AD-16): off goes static through the
        // listener; on (first time this open) starts the line.
        getClientConfig().then(() => {
          const latest = peekGreetingStore();
          if (!started && seq === seqRef.current && mountedRef.current && latest && isOn(latest)) {
            started = true;
            begin(seq, latest, correlationId);
          }
        });
      });
    },
    [begin],
  );

  const press = useCallback(() => {
    if (view.mode !== 'line' || !view.tap) {
      return;
    }
    const greeting = shownGreetingRef.current;
    if (greeting) {
      sendEvent({
        event: 'greeting.tapped',
        fields: {
          greeting_id: greeting.greeting_id,
          app_id: GREETING_APP_ID,
          situation_key: greeting.item.situation_key,
          rank: greeting.item.rank,
          variant_id: greeting.item.variant_id,
          action_type: greeting.item.action.type,
          target_type: greeting.item.action.target_type ?? null,
          destination: greeting.item.action.destination ?? null,
        },
      });
    }
    onOpenRef.current(view.tap);
  }, [view]);

  return { view, refresh, press };
}
