/**
 * Client fallback rule for the Home greeting line (DES-MEETUP-ADDENDUM-greeting AD-16;
 * DES-GREETING-CORE-001 AD-13, AD-15, AD-17, client fallback contract v1).
 *
 * Copied contract files (greeting-core tag `greeting-core-v1.0.0`, sadhana commit a2e12e0,
 * `libs/greeting-core/contract/`, byte-for-byte):
 *   - contract/unicode-table-v1.json  sha256 4d96d9d018e94541896806330d09b9eff8d3eb7bd3834b0806e225bff8771308
 *   - contract/client-fallback-examples-v1.json  sha256 88c33cc7c57ad9dd014c07ade8aa290cf2b153f96ea6e0b4d51d60e8e33e4629
 *
 * Lengths are Unicode code points after NFC (never UTF-16 units, never graphemes). Classification
 * uses only the pinned table, never the runtime's own category data. Built-ins only
 * (`String.prototype.normalize`, `Array.from` code point iteration); no third-party library.
 */
import unicodeTable from './contract/unicode-table-v1.json';

/** ClientFallbackConfig, fallback contract v1 (library AD-17). */
export interface GreetingFallbackSlot {
  key: string;
  /** Local time `HH:MM`, inclusive. */
  start: string;
  /** Local time `HH:MM`, exclusive; wraps at midnight. */
  end: string;
  unnamed: string;
  named?: string;
}

export interface GreetingFallbackConfig {
  fallback_contract_version: 1;
  slots: GreetingFallbackSlot[];
  max_chars: number;
  client_timeout_ms: number;
}

/** Built-in literal when no valid configuration was ever received (library D-4, board M9). */
export const BUILT_IN_FALLBACK_TEXT = 'Hello';
/** First-name cap of the client rule (library AD-17 step 2). */
export const FIRST_NAME_MAX = 20;
const ELLIPSIS = '…';

type Range = readonly [number, number];

class CodePointSet {
  private readonly ranges: readonly Range[];
  constructor(ranges: readonly (readonly number[])[]) {
    this.ranges = ranges.map(r => [r[0], r[1]] as const).sort((a, b) => a[0] - b[0]);
  }
  has(cp: number): boolean {
    let lo = 0;
    let hi = this.ranges.length - 1;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const [first, last] = this.ranges[mid];
      if (cp < first) {
        hi = mid - 1;
      } else if (cp > last) {
        lo = mid + 1;
      } else {
        return true;
      }
    }
    return false;
  }
}

const classes = unicodeTable.classes as Record<string, number[][]>;
const REMOVE = new CodePointSet(classes.remove);
const WHITESPACE = new CodePointSet(classes.whitespace);
const NO_CUT_BEFORE = new CodePointSet(classes.no_cut_before);
const NO_CUT_AFTER = new CodePointSet(classes.no_cut_after);
const REGIONAL_INDICATOR = new CodePointSet(classes.regional_indicator);
const LEADING_STRIP = new CodePointSet(classes.leading_strip);

const cpOf = (ch: string): number => ch.codePointAt(0) ?? 0;
const nfc = (text: string): string => text.normalize('NFC');

/** Whether a cut between `chars[index - 1]` and `chars[index]` is safe (library AD-13). */
export function isSafeCut(chars: readonly string[], index: number): boolean {
  if (index <= 0 || index >= chars.length) {
    return true;
  }
  const prev = cpOf(chars[index - 1]);
  const next = cpOf(chars[index]);
  if (NO_CUT_BEFORE.has(next) || NO_CUT_AFTER.has(prev)) {
    return false;
  }
  if (REGIONAL_INDICATOR.has(prev) && REGIONAL_INDICATOR.has(next)) {
    let run = 0;
    for (let i = index - 1; i >= 0 && REGIONAL_INDICATOR.has(cpOf(chars[i])); i -= 1) {
      run += 1;
    }
    if (run % 2 === 1) {
      return false;
    }
  }
  return true;
}

/** Safe truncation (library AD-13): at most `limit` code points, ellipsis included. */
export function safeTruncate(text: string, limit: number): string {
  const chars = Array.from(nfc(text));
  if (chars.length <= limit) {
    return chars.join('');
  }
  let index = limit - 1;
  while (!isSafeCut(chars, index)) {
    index -= 1;
  }
  return chars.slice(0, index).join('') + ELLIPSIS;
}

/** Cleaning (library AD-15), in the contract's order; '' when nothing remains. */
export function cleanName(raw: string, limit: number = FIRST_NAME_MAX): string {
  const kept = Array.from(raw)
    .filter(ch => !REMOVE.has(cpOf(ch)))
    .join('');
  const parts: string[] = [];
  let pendingSpace = false;
  for (const ch of Array.from(nfc(kept))) {
    if (WHITESPACE.has(cpOf(ch))) {
      pendingSpace = true;
      continue;
    }
    if (pendingSpace && parts.length > 0) {
      parts.push(' ');
    }
    pendingSpace = false;
    parts.push(ch);
  }
  let start = 0;
  while (start < parts.length && (LEADING_STRIP.has(cpOf(parts[start])) || parts[start] === ' ')) {
    start += 1;
  }
  let end = parts.length;
  while (end > start && parts[end - 1] === ' ') {
    end -= 1;
  }
  const value = nfc(parts.slice(start, end).join(''));
  return value ? safeTruncate(value, limit) : '';
}

const TOKEN = /\$(?:(\$)|([a-z][a-z0-9_]*)|\{([a-z][a-z0-9_]*)\})/y;

/**
 * Placeholder syntax (library AD-11): `$name`, `${name}`, `$$`. Returns null when the template has a
 * stray `$` or a placeholder with no value, so the caller falls back to `unnamed`.
 */
export function renderTemplate(template: string, values: Readonly<Record<string, string>>): string | null {
  let out = '';
  let pos = 0;
  while (pos < template.length) {
    const dollar = template.indexOf('$', pos);
    if (dollar < 0) {
      out += template.slice(pos);
      break;
    }
    out += template.slice(pos, dollar);
    TOKEN.lastIndex = dollar;
    const match = TOKEN.exec(template);
    if (!match) {
      return null;
    }
    if (match[1]) {
      out += '$';
    } else {
      const name = match[2] ?? match[3];
      const value = values[name];
      if (value === undefined) {
        return null;
      }
      out += value;
    }
    pos = TOKEN.lastIndex;
  }
  return out;
}

const HHMM = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;

function minutesOf(hhmm: string): number | null {
  const m = HHMM.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** The slot whose [start, end) range holds `minuteOfDay`; ranges wrap at midnight. */
export function findSlot(config: GreetingFallbackConfig, minuteOfDay: number): GreetingFallbackSlot | null {
  for (const slot of config.slots) {
    const start = minutesOf(slot.start);
    const end = minutesOf(slot.end);
    if (start === null || end === null) {
      continue;
    }
    const inside =
      start === end
        ? true
        : start < end
          ? minuteOfDay >= start && minuteOfDay < end
          : minuteOfDay >= start || minuteOfDay < end;
    if (inside) {
      return slot;
    }
  }
  return null;
}

const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

/** Validates a `greeting_fallback` value against contract v1; null when it is not a valid config. */
export function parseFallbackConfig(raw: unknown): GreetingFallbackConfig | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const value = raw as Record<string, unknown>;
  if (value.fallback_contract_version !== 1) {
    return null;
  }
  const maxChars = value.max_chars;
  const timeout = value.client_timeout_ms;
  if (typeof maxChars !== 'number' || !Number.isInteger(maxChars) || maxChars < 1 || maxChars > 70) {
    return null;
  }
  if (typeof timeout !== 'number' || !Number.isInteger(timeout) || timeout < 1) {
    return null;
  }
  if (!Array.isArray(value.slots) || value.slots.length === 0) {
    return null;
  }
  const slots: GreetingFallbackSlot[] = [];
  for (const entry of value.slots as unknown[]) {
    if (!entry || typeof entry !== 'object') {
      return null;
    }
    const s = entry as Record<string, unknown>;
    if (
      typeof s.key !== 'string' ||
      typeof s.start !== 'string' ||
      typeof s.end !== 'string' ||
      !HHMM.test(s.start) ||
      !HHMM.test(s.end) ||
      !isNonEmptyString(s.unnamed) ||
      (s.named !== undefined && !isNonEmptyString(s.named))
    ) {
      return null;
    }
    slots.push({
      key: s.key,
      start: s.start,
      end: s.end,
      unnamed: s.unnamed,
      ...(typeof s.named === 'string' ? { named: s.named } : {}),
    });
  }
  return { fallback_contract_version: 1, slots, max_chars: maxChars, client_timeout_ms: timeout };
}

export interface LocalFallback {
  text: string;
  /** Slot key applied; null for the built-in literal. */
  slot: string | null;
}

/**
 * The client rule (library AD-17 step 2): slot from the device's local time, cleaned first name,
 * `named` when a name remains and the slot has one, else `unnamed`. No valid config or no slot:
 * the built-in "Hello" (step 4).
 */
export function localFallback(
  config: GreetingFallbackConfig | null,
  minuteOfDay: number,
  firstName: string | null | undefined,
): LocalFallback {
  if (!config) {
    return { text: BUILT_IN_FALLBACK_TEXT, slot: null };
  }
  const slot = findSlot(config, minuteOfDay);
  if (!slot) {
    return { text: BUILT_IN_FALLBACK_TEXT, slot: null };
  }
  const name = firstName ? cleanName(firstName) : '';
  if (name && slot.named) {
    const named = renderTemplate(slot.named, { first_name: name });
    if (named) {
      return { text: named, slot: slot.key };
    }
  }
  const unnamed = renderTemplate(slot.unnamed, {});
  return unnamed ? { text: unnamed, slot: slot.key } : { text: BUILT_IN_FALLBACK_TEXT, slot: null };
}

/** Minute of the day on the device clock (the client rule uses the device's local time). */
export function deviceMinuteOfDay(now: Date = new Date()): number {
  return now.getHours() * 60 + now.getMinutes();
}
