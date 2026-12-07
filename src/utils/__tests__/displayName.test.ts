import {
  DISPLAY_NAME_MAX,
  displayNameMaxLength,
  getDisplayName,
  greetingNameFromDisplayName,
} from '../displayName';

describe('displayNameMaxLength (greeting v1.7 AD-23)', () => {
  it('is 20 for a name of up to 20 characters', () => {
    expect(DISPLAY_NAME_MAX).toBe(20);
    expect(displayNameMaxLength('')).toBe(20);
    expect(displayNameMaxLength('a'.repeat(20))).toBe(20);
  });

  it('is the length of a longer stored name, so it is shown whole and can only shrink', () => {
    expect(displayNameMaxLength('a'.repeat(32))).toBe(32);
  });
});

describe('getDisplayName', () => {
  it('prefers display_name over nickname', () => {
    expect(getDisplayName({ display_name: 'Sam Smith', nickname: 'sam99' })).toBe('Sam Smith');
  });

  it('trims the name', () => {
    expect(getDisplayName({ display_name: '  Sam  ', nickname: 'sam99' })).toBe('Sam');
  });

  it.each([undefined, null, '', '   '])('falls back to nickname when display_name is %p', blank => {
    expect(getDisplayName({ display_name: blank, nickname: 'sam99' })).toBe('sam99');
  });

  it('is empty when there is no user or no names at all', () => {
    expect(getDisplayName(null)).toBe('');
    expect(getDisplayName(undefined)).toBe('');
    expect(getDisplayName({})).toBe('');
  });
});

describe('greetingNameFromDisplayName (greeting v1.8 AD-16, AD-23)', () => {
  it('keeps a short name whole, trimmed', () => {
    expect(greetingNameFromDisplayName('  Sam Smith ')).toBe('Sam Smith');
  });

  it('keeps a name of exactly 20 code points whole', () => {
    const name = 'Alexandra Montgomery';
    expect(Array.from(name)).toHaveLength(20);
    expect(greetingNameFromDisplayName(name)).toBe(name);
  });

  it('gives the first word of a longer multi-word name', () => {
    const name = 'Christopher Alexander Montgomery';
    expect(Array.from(name)).toHaveLength(32);
    expect(greetingNameFromDisplayName(name)).toBe('Christopher');
  });

  it('cuts a single word longer than 20 to 20 code points', () => {
    expect(greetingNameFromDisplayName('a'.repeat(30))).toBe('a'.repeat(20));
  });

  it('never cuts inside a combining sequence', () => {
    // 19 letters, then "e" + U+0301 + U+0302 (one combining sequence; NFC gives "é" + U+0302), then more letters.
    const word = `${'b'.repeat(19)}e\u0301\u0302${'c'.repeat(8)}`;
    expect(greetingNameFromDisplayName(word)).toBe('b'.repeat(19));
  });

  it('counts code points, not UTF-16 units', () => {
    const name = '😀'.repeat(20);
    expect(greetingNameFromDisplayName(name)).toBe(name);
  });

  it.each([undefined, null, '', '   '])('is empty for %p', blank => {
    expect(greetingNameFromDisplayName(blank)).toBe('');
  });
});
