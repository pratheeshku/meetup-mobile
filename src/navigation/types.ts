import type { NavigatorScreenParams } from '@react-navigation/native';

import type { OwnedGroupInfo } from '../api/profile';
import type { GamesScope } from '../utils/gameLists';
import type { WizardTemplatesResponse } from '../types/tournamentWizard';

export type { GamesScope };

/** Auth Stack route params (§4.2 — Sign In, Register, Verify, Forgot Password). */
export type AuthStackParamList = {
  Login: { successMessage?: string; email?: string } | undefined;
  Register: undefined;
  /** NE-01: a new social sign-in gives its mobile number here. The ticket stays in AuthContext memory, never in params. */
  CompleteAccount: undefined;
  Verify: { email: string; explanation?: string };
  ForgotPassword: { email?: string } | undefined;
  /** Post-submit summary. Also the signed-out host for account deletion. */
  Completion: undefined;
  /** Deep-links AD-7. What the link carried is held in memory (`links/linkStore`), never in params. */
  ResetPassword: undefined;
  /** Deep-links AD-8: public game preview for a signed-out person; the target is held in memory. */
  GamePreview: undefined;
  /** Deep-links AD-10: group invitation landing for a signed-out person; the invitation is held in memory. */
  GroupInvite: undefined;
};

/**
 * Home tab's nested stack route params (§4.3 — Events feed, Event Detail,
 * Create Game, Notification History — the bell's destination).
 *
 * `CreateGame` (Create Flow Amendment, §4.3, architect-approved
 * 2026-09-22): a single merged screen with a Casual Game/Tournament
 * toggle — replaces the former placeholder and, for the Tournament side,
 * `CreateTournamentScreen`/`TournamentsStackParamList.CreateTournament`
 * (retired). `EventsList`'s `refreshKey` works as on Groups/Tournaments:
 * set by a successful Casual Game create (via `popTo`) so the list
 * re-fetches.
 *
 * (The former `EventsList.filter: 'mine'` view was replaced by the Games
 * screen's "Mine" scope — DES-MEETUP-ADDENDUM-dashboard.md AD-15.)
 */
export type HomeStackParamList = {
  EventsList: { refreshKey?: number; successMessage?: string } | undefined;
  EventDetail: { eventId: string };
  /** Deep-links AD-8: a game link for a signed-in person. Opens the game, or the public preview with the access notice. */
  GameLink: { eventId: string; ref?: string };
  CreateGame: undefined;
  /**
   * Tournament creation wizard (AD-20). Opened by the Create tournament entry when
   * `GET /tournaments/v2/templates` lists a format; `templates` is that response.
   */
  TournamentWizard: { templates: WizardTemplatesResponse };
  NotificationHistory: undefined;
  /** priority1-nov23 P1-03: the games and tournaments behind a Home stats count. */
  StatGames: { stat: 'played' | 'hosted' | 'won' };
  /** priority-changes-nov30 AD-7: View all of the Home Upcoming games (`upcoming`) or Open Games (`public`) panel. */
  HomeGamesList: { kind: 'upcoming' | 'public' };
};

/** priority-changes-nov30 AD-5: the Book court tab (the court booking cards, full page). */
export type BookCourtStackParamList = {
  BookCourtHome: undefined;
};

/**
 * Groups tab's nested stack route params (§4.4 — Groups list, Group Detail,
 * Create Group). `refreshKey` is set by Create Group on success (via
 * `popTo`) so the list re-fetches; any new value triggers one refresh.
 */
export type GroupsStackParamList = {
  /** `section: 'teams'`: opens with the Tournament teams list selected (teams-payments AD-4, AD-15). */
  GroupsList: { refreshKey?: number; section?: 'groups' | 'teams' } | undefined;
  GroupDetail: { groupId: string };
  /** Signed-in confirm for a group invitation link. The token is held in memory (`links/linkStore`), never in params. */
  GroupInviteJoin: undefined;
  EditGroup: { groupId: string };
  /** `kind: 'team'` opens the form on Tournament team (the register flow's "Create a tournament team first" and the Tournament teams list). */
  CreateGroup: { kind?: 'group' | 'team' } | undefined;
  /** Group creation step 2 (DES-MEETUP-FEEDBACK-001 C4). */
  InviteMembers: { groupId: string };
  TournamentTeams: undefined;
  /** Tournament team detail (team-screens-remarks AD-1). Opened by a team card and by the team_invite / team_join_request pushes (AD-5). */
  TeamDetail: { teamId: string };
};

/**
 * Games tab's nested stack route params (§4.5 — Tournaments list,
 * Tournament Detail; DES-MEETUP-ADDENDUM-dashboard.md AD-15). The tab's
 * route name stays `Tournaments` (notification deep links and the create
 * flow navigate to it) but it is labelled "Games" and its first screen,
 * `TournamentsList`, is the Games screen: one list over games and tournaments
 * with an "All | Games | Tournaments" type switch (priority-changes-nov30 v1.3 AD-13).
 *
 * `scope` + `type` / `segment` + `entryKey`: entry points open the list on that
 * scope and type (unnamed ones fall back to type All, scope Open, AD-14);
 * `entryKey` makes a repeat entry still register as a new navigation.
 * `refreshKey` selects type Tournaments and refetches it.
 *
 * `CreateTournament` removed (Create Flow Amendment, §4.3/§4.5,
 * architect-approved 2026-09-22): tournament creation moved into the
 * Home tab's merged `CreateGame` screen (Tournament toggle). A
 * successful Tournament create still lands here via `refreshKey`
 * (navigated cross-tab, since creation no longer happens inside this
 * stack).
 */
export type TournamentsStackParamList = {
  TournamentsList:
    | {
        refreshKey?: number;
        scope?: GamesScope;
        entryKey?: number;
        /** Names the Games or Tournaments type (kept for existing entry points). */
        segment?: 'games' | 'tournaments';
        /** priority-changes-nov30 v1.3 AD-13: the type switch value to open on. */
        type?: 'all' | 'games' | 'tournaments';
      }
    | undefined;
  /** `openRegistration`: opened from a tournament invitation push whose Register button needs the app (fee or team mode). */
  TournamentDetail: { tournamentId: string; openRegistration?: boolean };
  /** Edit tournament (AD-3): the organizer of a version 2 tournament, until it starts. */
  TournamentEdit: { tournamentId: string };
  /** Standings, results and bracket (match-scoring v1.2 read views). */
  TournamentScoring: { tournamentId: string };
};

/**
 * Profile tab's nested stack route params (§4.8 — Profile,
 * Notification Preferences, Account Deletion).
 */
export type ProfileStackParamList = {
  ProfileHome: undefined;
  EditProfile: undefined;
  EditSkillLevels: undefined;
  Settings: undefined;
  NotificationPreferences: undefined;
  AccountDeletionBlocked: {
    groups?: OwnedGroupInfo[];
    notice?: string;
  };
  TransferGroupOwnership: {
    groupId: string;
    groupName: string;
  };
  AccountDeletionCode: undefined;
};

/**
 * Top-level authenticated tab param list (§3.1, §4.8). Each tab wraps a
 * nested stack, so its own param list is threaded through via
 * `NavigatorScreenParams` — this is what makes it possible to
 * type-safely navigate to a screen nested two levels deep (tab -> stack
 * -> screen) from a single root ref, which is exactly what routing a
 * notification tap to e.g. Tournaments -> TournamentDetail requires
 * (§3.6, §4.8, R-073).
 *
 * `Create` is not a destination: it is the raised center action button
 * (`CreateTabButton`). Pressing it opens the Create menu (Game / Group /
 * Tournament) and never selects this route, so it never becomes the
 * focused tab.
 */
export type AppTabParamList = {
  Home: NavigatorScreenParams<HomeStackParamList>;
  /** priority-changes-nov30 AD-5: the second bottom-bar item. */
  BookCourt: NavigatorScreenParams<BookCourtStackParamList>;
  /**
   * Groups keeps its route and screens but has no bottom-bar button since priority-changes-nov30 AD-5; it is reached
   * from the Home stats strip, the menu, notifications and group links.
   */
  Groups: NavigatorScreenParams<GroupsStackParamList>;
  Create: undefined;
  Tournaments: NavigatorScreenParams<TournamentsStackParamList>;
  Profile: NavigatorScreenParams<ProfileStackParamList>;
};
