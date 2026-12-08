/**
 * Styled greeting wording (DES-MEETUP-ADDENDUM-greeting v1.13 AD-25).
 *
 * `**text**` is bold, `==text==` is accent; everything else is plain text. A marker is exactly two
 * `*` or two `=`; a single `*` or `=` is ordinary text. A line with a run of three or more, an
 * unclosed marker, an empty span or a span inside another span is malformed: it becomes one plain
 * segment with every run of two or more `*` and `=` removed, never with stray markers.
 *
 * Parse a SERVER line only; the local fallback (AD-16) is never passed here. No HTML, no Markdown,
 * no links: the only output is text segments.
 */

export type SegmentKind = 'plain' | 'bold' | 'accent';

export interface Segment {
  kind: SegmentKind;
  text: string;
}

const MARKER_RUNS = /\*{2,}|={2,}/g;
const ANY_RUN = /\*+|=+/g;

function unstyled(text: string): Segment[] {
  return [{ kind: 'plain', text: text.replace(MARKER_RUNS, '') }];
}

/** Split a server line into AD-25 segments; a malformed line returns one unstyled plain segment. */
export function parseStyledLine(text: string): Segment[] {
  const segments: Segment[] = [];
  let open: 'bold' | 'accent' | null = null;
  let buffer = '';
  let last = 0;

  const flush = (kind: SegmentKind): void => {
    if (buffer) {
      segments.push({ kind, text: buffer });
    }
    buffer = '';
  };

  for (const match of text.matchAll(ANY_RUN)) {
    const run = match[0];
    const index = match.index ?? 0;
    buffer += text.slice(last, index);
    last = index + run.length;
    if (run.length === 1) {
      buffer += run;
      continue;
    }
    if (run.length > 2) {
      return unstyled(text);
    }
    const kind = run[0] === '*' ? 'bold' : 'accent';
    if (open === null) {
      flush('plain');
      open = kind;
    } else if (open === kind) {
      if (!buffer) {
        return unstyled(text);
      }
      flush(kind);
      open = null;
    } else {
      // A marker of the other kind inside an open span: nesting is malformed.
      return unstyled(text);
    }
  }
  if (open !== null) {
    return unstyled(text);
  }
  buffer += text.slice(last);
  flush('plain');
  return segments.length ? segments : [{ kind: 'plain', text: '' }];
}

/** AD-25 accessibility: the accessible name is the segments' text joined (markers removed, emoji kept). */
export function accessibleText(segments: readonly Segment[]): string {
  return segments.map(s => s.text).join('');
}
