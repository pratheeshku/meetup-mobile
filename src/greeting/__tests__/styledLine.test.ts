/** AD-25 styled wording parser (DES-MEETUP-ADDENDUM-greeting v1.13); vectors = the AD-25 worked-examples table. */
import { accessibleText, parseStyledLine, type Segment } from '../styledLine';

const p = (text: string): Segment => ({ kind: 'plain', text });
const b = (text: string): Segment => ({ kind: 'bold', text });
const a = (text: string): Segment => ({ kind: 'accent', text });

// Every row of the AD-25 worked-examples table, in table order (shared with the web).
const AD25_VECTORS: ReadonlyArray<[string, Segment[], string]> = [
  ['Hello, **Badminton** at ==7:30 PM== today', [p('Hello, '), b('Badminton'), p(' at '), a('7:30 PM'), p(' today')], 'well formed'],
  ['Hi ⚽ **Wed** game', [p('Hi ⚽ '), b('Wed'), p(' game')], 'emoji are plain characters'],
  ['5*3=15 today', [p('5*3=15 today')], 'single * and = are text'],
  ['**a ==b== c**', [p('a b c')], 'nested: malformed, unstyled'],
  ['**open', [p('open')], 'unclosed: malformed, unstyled'],
  ['****', [p('')], 'empty span: malformed, unstyled'],
  ['a ***b*** c', [p('a b c')], 'run of three: malformed, unstyled'],
  ['==x== and **y** and ==z==', [a('x'), p(' and '), b('y'), p(' and '), a('z')], 'several spans'],
];

describe('parseStyledLine: AD-25 worked examples', () => {
  it.each(AD25_VECTORS)('%s', (text, expected) => {
    expect(parseStyledLine(text)).toEqual(expected);
  });

  it('covers all 8 rows of the table', () => {
    expect(AD25_VECTORS).toHaveLength(8);
  });

  it.each(AD25_VECTORS)('accessible name of %s is the segments joined', (text, expected) => {
    expect(accessibleText(parseStyledLine(text))).toBe(expected.map(s => s.text).join(''));
  });
});

describe('parseStyledLine: other cases', () => {
  it.each([
    ['plain line', 'Good evening, Arun', [p('Good evening, Arun')]],
    ['empty text', '', [p('')]],
    ['span at the start and end', '**Hi** there ==now==', [b('Hi'), p(' there '), a('now')]],
    ['unclosed accent', 'Hi ==there', [p('Hi there')]],
    ['other kind inside a span', '==a **b==', [p('a b')]],
    ['empty accent span', 'Hi ==== there', [p('Hi  there')]],
    ['run of four inside text', 'a ****b', [p('a b')]],
    ['run of three equals', 'x === y', [p('x  y')]],
    ['single markers inside a span stay text', '**5*3=15**', [b('5*3=15')]],
    ['markup characters are text', '<b>Hi</b> https://x.y', [p('<b>Hi</b> https://x.y')]],
  ])('%s', (_name, text, expected) => {
    expect(parseStyledLine(text)).toEqual(expected);
  });

  it('a malformed line keeps emoji and single markers', () => {
    expect(parseStyledLine('🏸 **5*3 ==x')).toEqual([p('🏸 5*3 x')]);
  });
});
