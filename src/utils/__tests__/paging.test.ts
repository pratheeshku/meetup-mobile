/** Page sizes and look-ahead (DES-MEETUP-ADDENDUM-priority-changes-nov30 v1.3 AD-8, D-2). */
import { FIRST_PAGE_SIZE, LOOK_AHEAD_ROWS, NEXT_PAGE_SIZE, pageLimit, shouldLookAhead } from '../paging';

it('first page 8, later pages 6, within the server bound of 1-50', () => {
  expect(FIRST_PAGE_SIZE).toBe(8);
  expect(NEXT_PAGE_SIZE).toBe(6);
  expect(pageLimit(null)).toBe(8);
  expect(pageLimit('opaque')).toBe(6);
});

it('asks ahead once 3 or fewer loaded rows remain below the last visible row', () => {
  expect(LOOK_AHEAD_ROWS).toBe(3);
  expect(shouldLookAhead(8, 3)).toBe(false); // 4 below
  expect(shouldLookAhead(8, 4)).toBe(true); // 3 below
  expect(shouldLookAhead(8, 7)).toBe(true); // the end
  expect(shouldLookAhead(2, 1)).toBe(true); // rows do not fill the screen
});

it('does not ask while nothing is known to be visible or nothing is loaded', () => {
  expect(shouldLookAhead(8, -1)).toBe(false);
  expect(shouldLookAhead(0, 0)).toBe(false);
});
