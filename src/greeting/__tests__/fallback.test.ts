/**
 * Client fallback rule against the library's worked examples (DES-GREETING-CORE-001 AD-17 step 5;
 * DES-MEETUP-ADDENDUM-greeting AD-16). The examples file is the byte-for-byte copy of
 * greeting-core-v1.0.0 `contract/client-fallback-examples-v1.json`.
 */
import examples from '../contract/client-fallback-examples-v1.json';
import {
  BUILT_IN_FALLBACK_TEXT,
  cleanName,
  findSlot,
  localFallback,
  parseFallbackConfig,
  renderTemplate,
  safeTruncate,
} from '../fallback';

const minutes = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const configs = examples.configs as Record<string, unknown>;

describe('contract worked examples (client-fallback-examples-v1.json)', () => {
  it('has the expected file and versions', () => {
    expect(examples.fallback_contract_version).toBe(1);
    expect(examples.cases.length).toBe(19);
  });

  it.each(examples.cases.map(c => [c.note, c] as const))('%s', (_note, c) => {
    const config = parseFallbackConfig(configs[c.config]);
    expect(config).not.toBeNull();
    expect(localFallback(config, minutes(c.local_time), c.first_name).text).toBe(c.text);
  });
});

describe('fallback rule details', () => {
  const A = parseFallbackConfig(configs.A)!;

  it('no valid config gives the built-in "Hello" with no slot (library D-4, board M9)', () => {
    expect(localFallback(null, 600, 'Ann')).toEqual({ text: BUILT_IN_FALLBACK_TEXT, slot: null });
  });

  it('reports the slot key applied', () => {
    expect(localFallback(A, minutes('18:30'), '')).toEqual({ text: 'Good evening', slot: 'evening' });
  });

  it('treats null and empty first names as no name', () => {
    expect(localFallback(A, minutes('09:00'), null).text).toBe('Good morning');
    expect(localFallback(A, minutes('09:00'), '').text).toBe('Good morning');
    expect(localFallback(A, minutes('09:00'), '   ').text).toBe('Good morning');
  });

  it('a time in no slot gives the built-in literal', () => {
    const partial = parseFallbackConfig({
      fallback_contract_version: 1,
      max_chars: 60,
      client_timeout_ms: 1000,
      slots: [{ key: 'day', start: '06:00', end: '18:00', unnamed: 'Have a good day' }],
    });
    expect(findSlot(partial!, minutes('20:00'))).toBeNull();
    expect(localFallback(partial, minutes('20:00'), 'Ann').text).toBe(BUILT_IN_FALLBACK_TEXT);
  });

  it('refuses configs that break contract v1', () => {
    const base = configs.A as Record<string, unknown>;
    expect(parseFallbackConfig(null)).toBeNull();
    expect(parseFallbackConfig({ ...base, fallback_contract_version: 2 })).toBeNull();
    expect(parseFallbackConfig({ ...base, slots: [] })).toBeNull();
    expect(parseFallbackConfig({ ...base, max_chars: 71 })).toBeNull();
    expect(parseFallbackConfig({ ...base, client_timeout_ms: 0 })).toBeNull();
    expect(parseFallbackConfig({ ...base, slots: [{ key: 'x', start: '24:00', end: '05:00', unnamed: 'Hi' }] })).toBeNull();
    expect(parseFallbackConfig({ ...base, slots: [{ key: 'x', start: '05:00', end: '06:00', unnamed: '' }] })).toBeNull();
  });

  it('renders $name, ${name} and $$; a stray $ or a missing value gives null', () => {
    expect(renderTemplate('Hi $first_name, ${first_name} $$5', { first_name: 'Ann' })).toBe('Hi Ann, Ann $5');
    expect(renderTemplate('Hi $', {})).toBeNull();
    expect(renderTemplate('Hi $first_name', {})).toBeNull();
  });

  it('a named template that cannot render falls back to unnamed', () => {
    const broken = parseFallbackConfig({
      fallback_contract_version: 1,
      max_chars: 60,
      client_timeout_ms: 1000,
      slots: [{ key: 'all', start: '00:00', end: '00:00', unnamed: 'Hello', named: 'Hi $other' }],
    });
    expect(localFallback(broken, 0, 'Ann')).toEqual({ text: 'Hello', slot: 'all' });
  });

  it('counts code points, not UTF-16 units', () => {
    const emoji = '\u{1F600}'.repeat(20);
    expect(cleanName(emoji)).toBe(emoji);
    expect(Array.from(safeTruncate('\u{1F600}'.repeat(21), 20))).toHaveLength(20);
  });
});
