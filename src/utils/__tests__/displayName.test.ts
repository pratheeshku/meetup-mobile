import { DISPLAY_NAME_MAX, displayNameMaxLength, getDisplayName } from '../displayName';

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
