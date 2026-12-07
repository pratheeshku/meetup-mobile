/**
 * Display name cap (DES-MEETUP-ADDENDUM-greeting v1.7 AD-23): at most 20 characters on every
 * create or change path. A longer stored name is shown as it is; the server checks the cap only
 * when the value changes.
 */
export const DISPLAY_NAME_MAX = 20;

/**
 * Input limit for a display-name field: 20, or the stored value's length when that is longer,
 * so a longer stored name is shown whole (Android applies maxLength to set text too) and can only
 * be shortened.
 */
export function displayNameMaxLength(value: string): number {
  return Math.max(DISPLAY_NAME_MAX, value.length);
}

/**
 * The name used to address the signed-in user (the Home greeting name line,
 * the Profile title). `display_name` is the user-editable name; `nickname`
 * is the unique, read-only handle and is only a fallback for when
 * `display_name` is absent or blank (e.g. an auth response that predates it).
 *
 * Only for addressing the *current* user. Other people's names in lists
 * (organiser, owner, members) are identity display and keep using nickname.
 */
export function getDisplayName(
  user: { display_name?: string | null; nickname?: string | null } | null | undefined,
): string {
  return user?.display_name?.trim() || user?.nickname?.trim() || '';
}
