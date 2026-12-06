/**
 * Canonical User/profile domain types (DES-MEETUP-MOBILE.md §3.10,
 * §4.13, §7.2; R-124).
 *
 * `UserProfile` is the single canonical type for the `GET /users/me`
 * response, consolidated from two divergent definitions that
 * independently grew up around the same endpoint in separate tasks:
 * the auth module's (`id`, `email`, `nickname`, `role`) and the profile
 * module's (`id`, `nickname`, `email`, `avatar_url`, `is_admin`,
 * `created_at`, `skill_levels`). See
 * `docs/reports/IMPL-DES-MEETUP-MOBILE-types-consolidation.md` for the
 * full merge record.
 *
 * Per that consolidation's explicit instruction: fields present in
 * *both* original shapes (`id`, `email`, `nickname`) stay required;
 * every field that was present in only one of the two stays optional
 * here, since neither original call site's actual backend response has
 * been verified to always include the other shape's fields. Correct
 * against the actual backend contract on conformance review.
 */
export type SkillLevelValue = 'beginner' | 'intermediate' | 'expert';

/**
 * `updated_at` (ADDENDUM-MOBILE-SPORTS-FILTER-PRESELECT-001 §3): the
 * addendum asserts this is an existing column on `GET
 * /users/me/skill-levels`' response, used only as a tiebreak when the
 * caller has multiple sports tied at the top skill tier. Optional here,
 * same as `sport`/`skill_level` already are on this endpoint (see
 * `getSkillLevels()` in `src/api/profile.ts` — the endpoint's whole
 * response shape is an unverified Proposed Assumption, not confirmed
 * end-to-end against a live authenticated call). Consumers must treat a
 * missing/unparseable value defensively, not assume it is always present.
 */
export interface SkillLevel {
  sport: string;
  skill_level: SkillLevelValue;
  updated_at?: string;
}

/**
 * Full-contract-audit findings (2026-09-18, see
 * docs/reports/AUDIT-API-CONTRACTS-2026-09-18.md), confirmed against the
 * live backend's `PrivateUserProfile` schema (`GET /users/me`):
 * - `role`: BLOCKED, not fixable here — `PrivateUserProfile` has no
 *   `role` field at all, only `is_admin: boolean`. There is no source
 *   for a three-way 'participant'/'organiser'/'admin' distinction on
 *   this endpoint. `useRole()` (an auth-module file, off-limits to this
 *   audit) always sees `undefined` here against the real backend —
 *   flagged for an architect decision, not guessed.
 * - `avatar_url`: BLOCKED, not fixable here — the real field is
 *   `avatar_storage_key` (a storage key, not a URL). No documented
 *   scheme exists anywhere in the design for turning a storage key into
 *   a displayable URL (no CDN base path, no signed-URL endpoint).
 *   Left unpopulated by `getProfile()` — `ProfileScreen` already
 *   guards this as optional/nullable and shows a placeholder avatar, so
 *   this degrades safely rather than guessing a URL scheme.
 * - `is_admin`, `created_at`, `email`, `nickname`, `id`: confirmed always
 *   present on the real response — no longer need the "only in one of
 *   the two original shapes" optionality for these.
 * - `display_name`: real, required field this type never had at all.
 *   Added (optional here, since existing UI doesn't render it yet).
 * - `skill_levels`: BLOCKED as originally assumed ("embedded in `GET
 *   /users/me`") — confirmed there is no such field on
 *   `PrivateUserProfile`. There IS a real `GET /users/me/skill-levels`
 *   endpoint (confirmed to exist; the prior assumption that no skill-level
 *   read endpoint existed was wrong), but its response schema is
 *   undeclared in the live OpenAPI doc (`{}` — FastAPI's default when no
 *   `response_model` is set), so its exact field names cannot be verified
 *   without a live authenticated call, which this audit had no
 *   credentials to make. `getProfile()` now calls it and assumes the
 *   same `{ sport, skill_level }` shape as `UserSkillLevelUpdate` (the
 *   confirmed write-side shape) — a Proposed Assumption, not a
 *   guess made from nothing, but still flagged for confirmation once
 *   real credentials/a live call are available.
 */
export interface UserProfile {
  id: string;
  email: string;
  nickname: string;
  display_name?: string;
  /** Only in the auth module's original shape (§3.10 — backs `useRole()`).
   * Confirmed BLOCKED (see the interface-level comment above) — always
   * `undefined` against the real backend; left as-is, not this audit's
   * to fix (auth-module file). */
  role?: 'participant' | 'organiser' | 'admin';
  /** Confirmed BLOCKED (see the interface-level comment above) — always
   * `undefined`/`null` against the real backend today. */
  avatar_url?: string | null;
  is_admin?: boolean;
  created_at?: string;
  skill_levels?: SkillLevel[];
  /**
   * Owner-only E.164 number from `GET /users/me`
   * (DES-MEETUP-ADDENDUM-profile-onboarding.md AD-1). PII: never log it or
   * pass it through navigation params or analytics.
   */
  mobile_number?: string | null;
  /**
   * User profile cover photo URL (DES-MEETUP-FEEDBACK-001 / Phase 2 profile revamp).
   * Null when the user has not uploaded a custom cover.
   */
  cover_url?: string | null;
  /**
   * DES-MEETUP-ADDENDUM-greeting AD-23: optional first name. null = never set (sign-in may fill),
   * '' = cleared by the person (never refilled). Both mean "no name". Absent on older servers.
   */
  first_name?: string | null;
}

/**
 * Body of `PATCH /users/me` (live `UserUpdate` schema: `{ display_name?,
 * theme_preference? }`). `display_name` is the editable name used to address
 * the user; `nickname` is a separate, unique, read-only field the backend
 * does not accept here, so it is deliberately not part of this payload.
 * (`avatar_url` was removed: the backend has no such field either — see the
 * `UserProfile.avatar_url` note above.)
 */
export interface UpdateProfilePayload {
  display_name?: string;
}

/**
 * `GET /users/search` response item (`UserSearchResult(UserProfile)`,
 * `users/schemas.py`) — verified directly against the live backend
 * (`users/router.py`, BUG-M01), the same endpoint-not-in-the-local-design
 * -excerpt-but-confirmed-live pattern already established for
 * `GET /admin/sports/public` (this doc's own §7 provenance note).
 * `pending`: true when an outstanding invite already exists for this user
 * in the searching context (currently only meaningful for
 * `exclude_team_id`; always `false` for group/event searches).
 */
export interface UserSearchResult {
  id: string;
  display_name: string;
  nickname: string;
  pending: boolean;
  /** Optional: search endpoints may omit it; callers show the placeholder avatar. */
  image_url?: string | null;
  /** Shares at least one group with the caller; `false` when the backend omits it. */
  in_my_groups?: boolean;
  /** Name of one shared group (user-generated content); `null` when none. */
  shared_group?: string | null;
  shared_group_count?: number;
  /** The response carried `in_my_groups` (false for an older backend: plain list). */
  has_group_info?: boolean;
}
