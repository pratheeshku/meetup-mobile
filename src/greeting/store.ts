/**
 * Device copy of the greeting switch and client fallback config (DES-MEETUP-ADDENDUM-greeting AD-14,
 * AD-16, section 4.10). Kept in AsyncStorage next to the label cache; no personal data.
 *
 * - `enabled` is set from every GET /config/client response, and set to false by any greeting
 *   response with enabled:false. A greeting response never sets it to true.
 * - `fallback` keeps the last VALID ClientFallbackConfig received.
 * - Nothing stored (first run, or storage unreadable): `enabled` is null, which counts as off.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseFallbackConfig, type GreetingFallbackConfig } from './fallback';

export const GREETING_STORE_KEY = '@meetup/greeting-client-config';

export interface GreetingStoreState {
  enabled: boolean | null;
  fallback: GreetingFallbackConfig | null;
}

const EMPTY: GreetingStoreState = { enabled: null, fallback: null };

let memory: GreetingStoreState | null = null;
let loading: Promise<GreetingStoreState> | null = null;
const listeners = new Set<(state: GreetingStoreState) => void>();

function parseStored(raw: string | null): GreetingStoreState {
  if (!raw) {
    return EMPTY;
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : null,
      fallback: parseFallbackConfig(parsed.fallback),
    };
  } catch {
    return EMPTY;
  }
}

/** The state in memory, or null until the first load has finished. */
export function peekGreetingStore(): GreetingStoreState | null {
  return memory;
}

/** Loads once from the device; later calls return the memory copy. */
export function loadGreetingStore(): Promise<GreetingStoreState> {
  if (memory) {
    return Promise.resolve(memory);
  }
  if (!loading) {
    loading = AsyncStorage.getItem(GREETING_STORE_KEY)
      .then(parseStored, () => EMPTY)
      .then(state => {
        // A write that happened while the read was in flight wins.
        memory = memory ?? state;
        return memory;
      });
  }
  return loading;
}

function commit(next: GreetingStoreState): void {
  memory = next;
  AsyncStorage.setItem(GREETING_STORE_KEY, JSON.stringify(next)).catch(() => undefined);
  listeners.forEach(listener => listener(next));
}

/** From a GET /config/client response (AD-16). */
export function rememberClientConfig(enabled: boolean, fallback: GreetingFallbackConfig | null): void {
  const current = memory ?? EMPTY;
  commit({ enabled, fallback: fallback ?? current.fallback });
}

/** From a greeting response with enabled:false (AD-14). Never sets true. */
export function rememberGreetingDisabled(): void {
  const current = memory ?? EMPTY;
  if (current.enabled === false) {
    return;
  }
  commit({ ...current, enabled: false });
}

export function subscribeGreetingStore(listener: (state: GreetingStoreState) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Tests only. */
export function resetGreetingStoreForTests(): void {
  memory = null;
  loading = null;
  listeners.clear();
}
