/**
 * Page sizes and look-ahead for every paged list (DES-MEETUP-ADDENDUM-priority-changes-nov30 v1.3 AD-8, D-2).
 * Client constants by design (D-2): the server keeps its own 1-50 bound.
 */

/** Rows asked for on the first page of a paged list. */
export const FIRST_PAGE_SIZE = 8;

/** Rows asked for on each later page. */
export const NEXT_PAGE_SIZE = 6;

/** The next page is requested once this many loaded rows, or fewer, remain below the visible part of the list. */
export const LOOK_AHEAD_ROWS = 3;

/** The `limit` for a page: the first page (no cursor) is larger than the pages after it. */
export function pageLimit(cursor: string | null): number {
  return cursor ? NEXT_PAGE_SIZE : FIRST_PAGE_SIZE;
}

/** True when the next page should be requested now: `lastVisibleIndex` is the last row on screen (-1 when unknown). */
export function shouldLookAhead(loadedRows: number, lastVisibleIndex: number): boolean {
  if (loadedRows === 0 || lastVisibleIndex < 0) {
    return false;
  }
  return loadedRows - 1 - lastVisibleIndex <= LOOK_AHEAD_ROWS;
}
