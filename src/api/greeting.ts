/**
 * Greeting API: the ONE module that knows the server's greeting wire shapes
 * (DES-MEETUP-ADDENDUM-greeting AD-12, AD-13, AD-16, AD-21, AD-23; library response contract v1,
 * client fallback contract v1, event schema v1). Any difference with the final backend shape is
 * fixed here only.
 *
 *   GET  /home/greeting?tz=<IANA zone>   -> {"enabled": false} | {"enabled": true, ...GreetingResponse v1}
 *   POST /home/greeting/events           <- {"events": [GreetingEventEnvelope, ...]} (at most 10)
 *   GET  /config/client                  -> adds greeting_enabled, greeting_fallback (read here)
 *   GET  /users/me                       -> adds first_name (null = never set, '' = cleared)
 *   PATCH /users/me                      <- {"first_name": "<text>" | ""}
 *
 * Nothing here logs a name, a greeting text or a target id.
 */
import { Platform } from 'react-native';

import { apiClient } from './client';
import { generateCorrelationId } from './correlationId';
import { parseFallbackConfig, type GreetingFallbackConfig } from '../greeting/fallback';

/** Library `app_id` for GameOn SG events. Not sent by the server to clients; fixed here (report: gap G-2). */
export const GREETING_APP_ID = 'gameon-sg';
export const GREETING_LOCALE = 'en';
/** AD-21: at most 10 events per call. */
export const MAX_EVENTS_PER_CALL = 10;
/** Upper bound on the HTTP request itself; the visible decision uses `client_timeout_ms` (AD-15). */
const GREETING_HTTP_TIMEOUT_MS = 10_000;
const EVENTS_HTTP_TIMEOUT_MS = 10_000;

export type GreetingClient = 'android' | 'ios';

export function greetingClient(): GreetingClient {
  return Platform.OS === 'ios' ? 'ios' : 'android';
}

/** Library §4.3 `action`; unknown types are treated as `none` by the caller. */
export interface GreetingAction {
  type: string;
  target_type?: string;
  target_id?: string;
  destination?: string;
}

export interface GreetingItem {
  rank: number;
  situation_key: string;
  text: string;
  action: GreetingAction;
  variant_id: string | null;
}

/** Response contract v1 fields the app uses (unknown fields ignored, P14). */
export interface ServerGreeting {
  greeting_id: string;
  locale: string;
  slot: string | null;
  catalogue_version: number | null;
  priority_version: string | null;
  fallback_reason: string | null;
  /** items[0]: the only item shown (GG-03). */
  item: GreetingItem;
}

export type GreetingFetchResult = { kind: 'disabled' } | { kind: 'greeting'; greeting: ServerGreeting };

/** Thrown for a response that is neither `enabled:false` nor a valid contract v1 greeting. */
export class MalformedGreetingError extends Error {
  constructor() {
    super('Malformed greeting response');
    this.name = 'MalformedGreetingError';
  }
}

const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const nullableStr = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const nullableInt = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) ? v : null);

function parseItem(raw: unknown): GreetingItem | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const r = raw as Record<string, unknown>;
  if (typeof r.text !== 'string' || r.text.length === 0) {
    return null;
  }
  const a = r.action && typeof r.action === 'object' ? (r.action as Record<string, unknown>) : {};
  return {
    rank: typeof r.rank === 'number' && Number.isInteger(r.rank) && r.rank >= 1 ? r.rank : 1,
    situation_key: str(r.situation_key) ?? '',
    text: r.text,
    action: {
      type: str(a.type) ?? 'none',
      ...(str(a.target_type) !== undefined ? { target_type: str(a.target_type) } : {}),
      ...(str(a.target_id) !== undefined ? { target_id: str(a.target_id) } : {}),
      ...(str(a.destination) !== undefined ? { destination: str(a.destination) } : {}),
    },
    variant_id: nullableStr(r.variant_id),
  };
}

/** Parses a GET /home/greeting body. Exported for tests. */
export function parseGreetingResponse(data: unknown): GreetingFetchResult {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new MalformedGreetingError();
  }
  const d = data as Record<string, unknown>;
  // AD-12 / AD-14: only an explicit enabled:false turns the line off.
  if (d.enabled === false) {
    return { kind: 'disabled' };
  }
  if (d.response_contract_version !== 1 || !Array.isArray(d.items) || d.items.length === 0) {
    throw new MalformedGreetingError();
  }
  const item = parseItem(d.items[0]);
  if (!item || typeof d.greeting_id !== 'string' || d.greeting_id.length === 0) {
    throw new MalformedGreetingError();
  }
  return {
    kind: 'greeting',
    greeting: {
      greeting_id: d.greeting_id,
      locale: str(d.locale) ?? GREETING_LOCALE,
      slot: nullableStr(d.slot),
      catalogue_version: nullableInt(d.catalogue_version),
      priority_version: nullableStr(d.priority_version),
      fallback_reason: nullableStr(d.fallback_reason),
      item,
    },
  };
}

/**
 * The device's IANA zone through the built-in Intl (AD-10, OI-8). Undefined when the runtime does
 * not give one; the server then uses Asia/Singapore and reports time_zone_defaulted.
 */
export function deviceTimeZone(): string | undefined {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof zone === 'string' && zone.length > 0 && zone.length <= 64 ? zone : undefined;
  } catch {
    return undefined;
  }
}

/** GET /home/greeting. Rejects on any transport or shape failure; never retried. */
export async function fetchHomeGreeting(options?: {
  timeZone?: string;
  correlationId?: string;
}): Promise<GreetingFetchResult> {
  const { data } = await apiClient.get<unknown>('/home/greeting', {
    params: options?.timeZone ? { tz: options.timeZone } : undefined,
    timeout: GREETING_HTTP_TIMEOUT_MS,
    correlationId: options?.correlationId,
  });
  return parseGreetingResponse(data);
}

/** Library event schema v1 `fields` of greeting.shown. */
export interface ShownFields {
  greeting_id: string | null;
  app_id: string;
  source: 'server' | 'client_fallback';
  situation_key: string;
  rank: number;
  variant_id: string | null;
  catalogue_version: number | null;
  priority_version: string | null;
  action_type: string;
  target_type: string | null;
  slot: string | null;
  locale: string;
  fallback_reason: string | null;
}

/** Library event schema v1 `fields` of greeting.tapped. */
export interface TappedFields {
  greeting_id: string | null;
  app_id: string;
  situation_key: string;
  rank: number;
  variant_id: string | null;
  action_type: string;
  target_type: string | null;
  destination: string | null;
}

export type GreetingEvent =
  | { event: 'greeting.shown'; fields: ShownFields }
  | { event: 'greeting.tapped'; fields: TappedFields };

/**
 * One event on the wire: the library event (event, event_schema_version, fields) plus the two
 * GameOn SG additions of AD-21: `id` (client UUID, a repeat is ignored) and `client`.
 */
export interface GreetingEventEnvelope {
  id: string;
  client: GreetingClient;
  event: GreetingEvent['event'];
  event_schema_version: 1;
  fields: ShownFields | TappedFields;
}

export function toEnvelope(event: GreetingEvent, id: string = generateCorrelationId()): GreetingEventEnvelope {
  return {
    id,
    client: greetingClient(),
    event: event.event,
    event_schema_version: 1,
    fields: event.fields,
  };
}

/** POST /home/greeting/events. The caller decides about the single retry (AD-21, section 4.10). */
export async function postGreetingEvents(
  envelopes: readonly GreetingEventEnvelope[],
  options?: { correlationId?: string },
): Promise<void> {
  if (envelopes.length === 0) {
    return;
  }
  await apiClient.post(
    '/home/greeting/events',
    { events: envelopes.slice(0, MAX_EVENTS_PER_CALL) },
    { timeout: EVENTS_HTTP_TIMEOUT_MS, correlationId: options?.correlationId },
  );
}

/** The greeting part of a GET /config/client body (AD-13, AD-16, section 4.4). */
export interface GreetingClientConfig {
  /** Missing field (older server) counts as off (AD-14). */
  enabled: boolean;
  /** Null when absent, null or not a valid contract v1 config. */
  fallback: GreetingFallbackConfig | null;
}

export function readGreetingClientConfig(data: unknown): GreetingClientConfig {
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  return {
    enabled: d.greeting_enabled === true,
    fallback: parseFallbackConfig(d.greeting_fallback),
  };
}

/** `first_name` of the signed-in person's own profile (AD-23): null or '' both mean no name. */
export function firstNameOf(profile: unknown): string | null {
  if (!profile || typeof profile !== 'object') {
    return null;
  }
  const value = (profile as Record<string, unknown>).first_name;
  return typeof value === 'string' ? value : null;
}

/**
 * PATCH /users/me with `first_name` only (AD-23): trimmed text, or '' to clear. Never null, so a
 * cleared value can never become fillable again. Returns the value stored.
 */
export async function saveFirstName(value: string, options?: { correlationId?: string }): Promise<string> {
  const trimmed = value.trim();
  await apiClient.patch('/users/me', { first_name: trimmed }, { correlationId: options?.correlationId });
  return trimmed;
}
