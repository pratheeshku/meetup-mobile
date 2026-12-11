/**
 * capture-core in the app (DES-MEETUP-ADDENDUM-capture-onboarding v1.0).
 *
 * The one place the app talks to `@pratheeshku/capture-core-rn` 1.1.1 (CO-08):
 * - `startCapture` reads the `capture` values of `GET /public/capture-config` (CO-09 v1.1). An empty or
 *   missing write key (or collector address) leaves the SDK unstarted and every call below
 *   becomes a no-op for the rest of the run (AD-4: capture never stops the app).
 * - `identifyAccount` / `resetAccount` (CO-02): the account ID is `users.id` as a string,
 *   nothing else about the person.
 * - `trackKeyAction` (CO-03): the nine key actions, called by the API layer only after the
 *   server's 2xx. Attribute values are opaque IDs and fixed words (CO-13); anything else is
 *   dropped here, so no free text can reach a track call.
 * - `trackNotification` (CO-04): `notification_type` only; never title, body or sender.
 * - `setAnalyticsOptOut` / `isAnalyticsOptedOut` (CO-11, AD-6): the SDK's consent call. The
 *   app keeps no consent state of its own; the switch reads the decision the SDK stored on
 *   the device (the web reads the SDK's own localStorage key the same way).
 *
 * Calls made before `startCapture` has decided are passed to the SDK, which holds up to
 * 100 of them and replays them at `init` (SDK README, "Install and wire up").
 */
import { useSyncExternalStore } from 'react';
import { TurboModuleRegistry } from 'react-native';
import {
  consent,
  identify,
  init,
  navigationStateChanged,
  reset,
  track,
} from '@pratheeshku/capture-core-rn';

/** The `capture` object of `GET /public/capture-config` (backend task 1.2). Empty strings when unset. */
export interface CaptureSettings {
  app_site_id: string;
  write_key: string;
  collector_url: string;
}

export type SignInMethod = 'email' | 'google' | 'apple' | 'facebook';

/** CO-03: key action name -> its attributes. */
export interface KeyActions {
  'account.signed_up': { method: SignInMethod };
  'account.signed_in': { method: SignInMethod };
  'game.created': { game_id: string };
  'game.joined': { game_id: string; status: 'going' | 'waitlisted' };
  'game.left': { game_id: string };
  'game.declined': { game_id: string };
  'tournament.registered': { tournament_id: string };
  'tournament.withdrawn': { tournament_id: string };
  'group.joined': { group_id: string; via: 'invite' | 'request' };
}

type State = 'pending' | 'on' | 'off';

let state: State = 'pending';
let writeKey = '';
let identifiedId: string | null = null;
const listeners = new Set<() => void>();

/** Opaque record IDs (UUIDs today): letters, digits and hyphens only, so no free text passes (CO-13). */
const OPAQUE_ID = /^[A-Za-z0-9-]{1,64}$/;
/** A push payload's `notification_type`: a fixed backend word (lower case, digits, underscores). */
const NOTIFICATION_TYPE = /^[a-z0-9_]{1,64}$/;
const FIXED_WORDS: Record<string, readonly string[]> = {
  method: ['email', 'google', 'apple', 'facebook'],
  status: ['going', 'waitlisted'],
  via: ['invite', 'request'],
};
const ID_KEYS = new Set(['game_id', 'tournament_id', 'group_id']);

/** AD-4: capture never stops the app, so an SDK failure is swallowed here. */
function safely(call: () => void): void {
  try {
    call();
  } catch {
    // nothing to do: the action itself already succeeded
  }
}

function setState(next: State): void {
  state = next;
  listeners.forEach(listener => listener());
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Start the SDK once, from the `capture` values of `GET /public/capture-config` (CO-09 v1.1). Returns
 * true when capture runs. A later call changes nothing (the SDK ignores a second init).
 */
export function startCapture(settings: Partial<CaptureSettings> | null | undefined): boolean {
  if (state !== 'pending') {
    return state === 'on';
  }
  const key = text(settings?.write_key);
  const collectorUrl = text(settings?.collector_url);
  if (!key || !collectorUrl) {
    setState('off');
    return false;
  }
  const siteId = text(settings?.app_site_id);
  writeKey = key;
  try {
    init({
      writeKey: key,
      collectorUrl,
      ...(siteId ? { siteId } : {}),
      // CO-08: taps, errors and crashes, failed calls, start-up time.
      autoCapture: { taps: true, errors: true, network: true, performance: true },
    }).catch(() => {
      // Settings load failures are the SDK's own business (it falls back and retries).
    });
  } catch {
    setState('off');
    return false;
  }
  setState('on');
  return true;
}

export function isCaptureOn(): boolean {
  return state === 'on';
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True once capture runs (the Settings switch and privacy line are shown only then). */
export function useCaptureOn(): boolean {
  return useSyncExternalStore(subscribe, isCaptureOn, isCaptureOn);
}

/** CO-02: a session exists for this account (`users.id`). Repeats for the same ID are skipped. */
export function identifyAccount(userId: unknown): void {
  if (state === 'off') {
    return;
  }
  const id = typeof userId === 'number' ? String(userId) : text(userId);
  if (!OPAQUE_ID.test(id) || id === identifiedId) {
    return;
  }
  identifiedId = id;
  safely(() => identify(id));
}

/** CO-02: sign-out, account deletion or an ended session: new anonymous ID, no user ID. */
export function resetAccount(): void {
  identifiedId = null;
  if (state === 'off') {
    return;
  }
  safely(() => reset());
}

function cleanAttributes(attributes: Record<string, string>): Record<string, string> | null {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(attributes)) {
    if (typeof value !== 'string') {
      return null;
    }
    if (ID_KEYS.has(name)) {
      if (!OPAQUE_ID.test(value)) {
        return null;
      }
    } else if (!FIXED_WORDS[name] || !FIXED_WORDS[name].includes(value)) {
      return null;
    }
    out[name] = value;
  }
  return out;
}

/** CO-03: record a key action. Call only after the server's 2xx, never on attempt. */
export function trackKeyAction<K extends keyof KeyActions>(name: K, attributes: KeyActions[K]): void {
  if (state === 'off') {
    return;
  }
  const clean = cleanAttributes(attributes as unknown as Record<string, string>);
  if (clean) {
    safely(() => track(name, clean));
  }
}

/** CO-03: the server joined the person to a group through an invitation (`group.joined` {via: invite}). */
export function trackGroupJoinedByInvite(groupId: unknown): void {
  if (typeof groupId === 'string' && groupId) {
    trackKeyAction('group.joined', { group_id: groupId, via: 'invite' });
  }
}

/** CO-04: a push arrived (`notification.received`) or the person tapped it (`notification.opened`). */
export function trackNotification(
  name: 'notification.received' | 'notification.opened',
  notificationType: unknown,
): void {
  if (state === 'off' || typeof notificationType !== 'string' || !NOTIFICATION_TYPE.test(notificationType)) {
    return;
  }
  safely(() => track(name, { notification_type: notificationType }));
}

/** CO-08: screens from the root `NavigationContainer` state (route names only). */
export function captureNavigationState(navigationState: unknown): void {
  if (state === 'off' || !navigationState) {
    return;
  }
  safely(() => navigationStateChanged(navigationState));
}

interface CaptureStoreModule {
  getItem(key: string): string | null;
}

/** The decision the SDK stored on this device (AD-6): true when the person turned capture off. */
export function isAnalyticsOptedOut(): boolean {
  if (state !== 'on') {
    return false;
  }
  try {
    const store = TurboModuleRegistry.get('CaptureCore') as unknown as CaptureStoreModule | null;
    return store?.getItem(`cc:${writeKey}:consent`) === 'denied';
  } catch {
    return false;
  }
}

/**
 * CO-11, AD-6: the "Do not collect usage analytics" switch. On: consent denied (the SDK
 * stops and clears its queue and IDs). Off: consent granted, and the signed-in account is
 * identified again (denial cleared it).
 */
export function setAnalyticsOptOut(optOut: boolean): void {
  if (state !== 'on') {
    return;
  }
  if (optOut) {
    safely(() => consent('denied'));
    return;
  }
  const id = identifiedId;
  safely(() => {
    consent('granted');
    if (id) {
      identify(id);
    }
  });
}

/** Tests only: back to the state of a fresh app start. */
export function _resetCaptureForTests(): void {
  state = 'pending';
  writeKey = '';
  identifiedId = null;
  listeners.clear();
}
