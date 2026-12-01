/**
 * Unified Card Component (Shuttlr Home v2).
 *
 * Requirements:
 * - Game cards and group cards share one layout:
 *   - Left tile (date block, or group logo)
 *   - Title
 *   - Details (Game: date/time, venue, sport; Group: "Owner: <display_name>", Description max 2 lines)
 *   - Avatars with +N (show member and player photos when photo_url exists, otherwise initials)
 *   - Group with no logo shows default group icon
 *   - Count on the right (Game: x/y going; Group: x members)
 *   - View game / View group button
 */
import React, { useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import { GroupsIcon } from '../icons/DashboardIcons';
import { ShieldIcon } from '../icons/SharedIcons';
import { OwnerCrownIcon, PeopleGreenIcon } from '../icons/HomeV2Icons';
import { ClockLineIcon, PeopleLineIcon, PinLineIcon } from '../icons/ListCardIcons';
import { getRolePillColor, ROLE_BADGE_LABEL_KEY } from '../GroupCard';
import Badge from '../Badge';
import LifecycleStatusChip, { getLifecycleStatusText } from '../LifecycleStatusChip';
import UserAvatar from '../UserAvatar';
import { ListInviteTypeRow } from '../invite/InviteTypeRow';
import VenueRow from '../venue/VenueRow';
import { useT } from '../../labels/LabelsContext';
import { dash, dashRadius } from '../../theme/dashboardTheme';
import { colors, radius, spacing, typography } from '../../theme/tokens';
import type { Event, LifecycleStatus } from '../../types/event';
import type { Group, GroupRole } from '../../types/group';
import type { Team } from '../../types/team';
import type { Tournament, TournamentRegistrationStatus } from '../../types/tournament';
import { perfImageError, perfImageLoad, perfImageLoadStart } from '../../diagnostics/perfLog';
import { formatRowDate } from '../../utils/formatGameTime';
import type { GameBadge } from '../../utils/gameLists';
import { useSportDisplayName } from '../../utils/labels';
import type { LabelKey } from '../../labels/fallbackLabels';
import { useUserMenu } from '../../hooks/useUserMenu';
import type { UserMenuApi } from '../../hooks/useUserMenu';
import UserMenuSheet from '../user/UserMenuSheet';
import UserPressable from '../user/UserPressable';

interface AvatarItem {
  display_name: string;
  photo_url: string | null;
  /** Added by ud-backend on `players_preview` and `members_preview`; identifies the person. */
  user_id?: string;
}

interface UnifiedCardProps {
  leftTile: React.ReactNode;
  title: string;
  details: React.ReactNode;
  avatars: AvatarItem[];
  moreCount: number;
  countLabel: string | null;
  actionButtonLabel: string;
  /** Absent: the card is read-only (no press, no action button), as the Tournament teams card until its detail screen exists. */
  onPress?: () => void;
  accessibilityLabel: string;
  badge?: React.ReactNode;
  /** Rendered directly below the count line (e.g. a Join button). */
  belowCount?: React.ReactNode;
  perfScreen?: string;
}

export function UnifiedCard({
  leftTile,
  title,
  details,
  avatars,
  moreCount,
  countLabel,
  actionButtonLabel,
  onPress,
  accessibilityLabel,
  badge,
  belowCount,
  perfScreen,
}: UnifiedCardProps): React.JSX.Element {
  const hasAvatars = (avatars && avatars.length > 0) || moreCount > 0;
  // The 22 px avatars: tap only, View Details from the card's own data, no card request (UM-06).
  const menu = useUserMenu({ context: { type: 'none' } });

  const content = (
    <View style={styles.cardContent}>
        {/* (1) Left tile: date block or logo */}
        <View style={styles.leftTileContainer}>{leftTile}</View>

        {/* (2) Details column: badge (if present), title, details, and (3) avatars */}
        <View style={styles.infoCol}>
          {badge ? <View style={styles.badgeRow}>{badge}</View> : null}
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.detailsContainer}>{details}</View>
          {hasAvatars ? (
            <AvatarStack
              avatars={avatars}
              moreCount={moreCount}
              menu={menu}
              perfScreen={perfScreen}
              style={styles.avatarRowSpacing}
            />
          ) : null}
        </View>

        {/* (4) Right-hand column: count and action button */}
        <View style={styles.rightCol}>
          <View style={styles.countBlock}>
            {countLabel ? (
              <View style={styles.countContainer}>
                <PeopleGreenIcon size={14} />
                <Text style={styles.countText}>{countLabel}</Text>
              </View>
            ) : (
              <View />
            )}
            {belowCount}
          </View>

          {onPress ? (
            <View style={styles.actionBtn}>
              <Text style={styles.actionBtnText}>{actionButtonLabel}</Text>
            </View>
          ) : null}
        </View>
      </View>
  );

  return (
    <>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          onPress={onPress}
          style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
        >
          {content}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={accessibilityLabel} style={styles.card}>
          {content}
        </View>
      )}
    <UserMenuSheet menu={menu} />
    </>
  );
}

/**
 * Overlapped initials/photo avatars (max four) plus the "+n" badge. Each avatar is a tap target that opens the user menu from the card's own
 * data (UM-06); the controller and its sheet belong to the card that renders this.
 */
function AvatarStack({
  avatars,
  moreCount,
  menu,
  perfScreen,
  style,
}: {
  avatars: AvatarItem[];
  moreCount: number;
  menu: UserMenuApi;
  perfScreen?: string;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const t = useT();
  return (
    <View style={[styles.avatarRow, style]}>
      {avatars.slice(0, 4).map((person, idx) => (
        <View key={idx} style={[styles.avatarOverlap, { zIndex: 10 - idx }]}>
          <UserPressable
            person={{
              userId: person.user_id ?? null,
              displayName: person.display_name,
              photoUrl: person.photo_url,
            }}
            menu={menu}
            longPress={false}
            accessibilityLabel={person.display_name}
            testID="card-avatar"
          >
            <UserAvatar
              imageUrl={person.photo_url}
              name={person.display_name}
              size={22}
              accessibilityLabel={person.display_name}
              perfScreen={perfScreen}
            />
          </UserPressable>
        </View>
      ))}
      {moreCount > 0 ? (
        <View
          style={styles.moreBadge}
          accessible
          accessibilityLabel={t('mob.home.more_avatars', { count: moreCount })}
        >
          <Text style={styles.moreText}>+{moreCount}</Text>
        </View>
      ) : null}
    </View>
  );
}

interface ListCardProps {
  dateString: string;
  title: string;
  /** Chips left of the title, in order; the row wraps. */
  chips: React.ReactNode;
  /** The rows between the header and the footer; the card spaces them. */
  children: React.ReactNode;
  /** Footer, left: avatars (game) or the registered count (tournament). */
  footerLeft: React.ReactNode;
  /** Footer, right of a game card: the "x of y going" count before the button. */
  footerCount?: React.ReactNode;
  actionButtonLabel: string;
  onPress: () => void;
  accessibilityLabel: string;
  /** Rendered under the footer (the Join button of a game card). */
  belowFooter?: React.ReactNode;
}

/**
 * Phone list card of games and tournaments (DES-MEETUP-ADDENDUM-nov10-enhancements AD-7, NE-06; boards docs/design/list-cards/): full-width
 * rows under a header of date block, chips and title, and a footer with the action button. The card and the button open the detail.
 */
function ListCard({
  dateString,
  title,
  chips,
  children,
  footerLeft,
  footerCount,
  actionButtonLabel,
  onPress,
  accessibilityLabel,
  belowFooter,
}: ListCardProps): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.listCard, pressed ? styles.pressed : null]}
      testID="list-card"
    >
      <View style={styles.listHeader}>
        <DateBlock dateString={dateString} />
        <View style={styles.listHeaderText}>
          <View style={styles.listChips}>{chips}</View>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        </View>
      </View>

      {children}

      <View style={styles.listFooter}>
        {footerLeft}
        <View style={styles.listFooterRight}>
          {footerCount}
          <View style={styles.actionBtnList} testID="list-card-button">
            <Text style={styles.actionBtnText}>{actionButtonLabel}</Text>
          </View>
        </View>
      </View>
      {belowFooter}
    </Pressable>
  );
}

/** "x of y going" / "n registered": green line people icon and the count in the brand blue (board footer). */
function ListCardCount({ label }: { label: string }): React.JSX.Element {
  return (
    <View style={styles.countContainer} testID="list-card-count">
      <PeopleLineIcon size={14} color={colors.success} />
      <Text style={styles.countText}>{label}</Text>
    </View>
  );
}

/** One 12 px text row of a list card: 16 px line icon (optional) and the text. */
function ListCardRow({
  icon,
  children,
  testID,
}: {
  icon?: React.ReactNode;
  children: string;
  testID?: string;
}): React.JSX.Element {
  return (
    <View style={styles.listRowLine} testID={testID}>
      {icon}
      <Text style={styles.metaText} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

/** Date tile for Game Cards */
function DateBlock({ dateString }: { dateString: string }): React.JSX.Element {
  const date = new Date(dateString);
  const isValid = !isNaN(date.getTime());
  const weekday = isValid
    ? date.toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase()
    : '—';
  const day = isValid ? String(date.getDate()) : '—';
  const month = isValid
    ? date.toLocaleDateString(undefined, { month: 'short' }).toUpperCase()
    : '—';

  return (
    <View style={styles.dateBlock} testID="date-block">
      <Text style={styles.dateWeekdayText}>{weekday}</Text>
      <Text style={styles.dateDayText}>{day}</Text>
      <Text style={styles.dateMonthText}>{month}</Text>
    </View>
  );
}

/** Logo tile for Group Cards */
function GroupLogoBlock({
  logoUrl,
  perfScreen,
}: {
  logoUrl: string | null | undefined;
  perfScreen?: string;
}): React.JSX.Element {
  const [loadFailed, setLoadFailed] = useState(false);

  if (logoUrl && !loadFailed) {
    return (
      <View style={styles.groupLogoContainer}>
        <Image
          source={{ uri: logoUrl }}
          style={styles.groupLogoImage}
          resizeMode="cover"
          onLoadStart={
            perfScreen ? () => perfImageLoadStart(perfScreen, logoUrl, 'group_logo') : undefined
          }
          onLoad={
            perfScreen
              ? event =>
                  perfImageLoad(
                    perfScreen,
                    logoUrl,
                    'group_logo',
                    event.nativeEvent.source.width,
                    event.nativeEvent.source.height,
                  )
              : undefined
          }
          onError={() => {
            setLoadFailed(true);
            if (perfScreen) {
              perfImageError(perfScreen, logoUrl, 'group_logo');
            }
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.groupLogoFallback}>
      <GroupsIcon size={24} />
    </View>
  );
}

const GAME_BADGE_LABEL_KEY: Record<GameBadge, LabelKey> = {
  Hosting: 'mob.game_badge.hosting',
  Going: 'mob.game_badge.going',
  Waitlisted: 'mob.game_badge.waitlisted',
  Open: 'mob.game_badge.open',
  Declined: 'mob.respond.declined',
  Invited: 'mob.game_badge.invited',
};

export function GameStatusBadge({ badge }: { badge: GameBadge }): React.JSX.Element {
  const t = useT();
  const isOpen = badge === 'Open';
  const isDeclined = badge === 'Declined';
  return (
    <View
      style={[
        styles.statusPill,
        isOpen ? styles.statusOpen : null,
        isDeclined ? styles.statusDeclined : null,
      ]}
    >
      <Text
        style={[
          styles.statusText,
          isOpen ? styles.statusOpenText : null,
          isDeclined ? styles.statusDeclinedText : null,
        ]}
      >
        {t(GAME_BADGE_LABEL_KEY[badge])}
      </Text>
    </View>
  );
}

const ITEM_KIND_LABEL_KEY: Record<'game' | 'tournament', LabelKey> = {
  game: 'mob.browse.badge_game',
  tournament: 'mob.browse.badge_tournament',
};

/** Game / Tournament badge on rows of a list that holds both kinds (priority-changes-nov30 v1.3 AD-13, AD-16). */
export function ItemKindBadge({ kind }: { kind: 'game' | 'tournament' }): React.JSX.Element {
  const t = useT();
  return (
    <View style={styles.statusPill} testID={`kind-badge-${kind}`}>
      <Text style={styles.statusText}>{t(ITEM_KIND_LABEL_KEY[kind])}</Text>
    </View>
  );
}

/** Game Card implementation using UnifiedCard */
export function UnifiedGameCard({
  event,
  onPress,
  badge,
  perfScreen,
  onJoin,
  joining = false,
  showStatus = false,
}: {
  event: Event;
  onPress: () => void;
  badge?: GameBadge | null | React.ReactNode;
  perfScreen?: string;
  /** When given, a Join button shows directly below the "x/y going" line. */
  onJoin?: () => void;
  joining?: boolean;
  /** Also show the game's display-status pill next to the role badge (My games history). */
  showStatus?: boolean;
}): React.JSX.Element {
  const t = useT();

  const venue = event.venue_name || event.location || t('mob.home.card.location_tbc');
  const dateFormatted = formatRowDate(event.starts_at);
  const timeLine = event.sport ? `${dateFormatted} · ${event.sport}` : dateFormatted;

  const countLabel =
    event.capacity != null
      ? t('mob.game_row.going', {
          count: event.participant_count,
          capacity: event.capacity,
        })
      : t('mob.home.card.players_count_open', {
          count: event.participant_count,
        });

  const preview = event.players_preview ?? [];
  const more = Math.max(0, event.participant_count - preview.length);

  const badgeNode =
    typeof badge === 'string' ? (
      <GameStatusBadge badge={badge as GameBadge} />
    ) : (
      badge
    );
  const effectiveStatus: LifecycleStatus | 'completed' =
    event.lifecycle_status ??
    (event.status === 'cancelled' || event.display_status === 'cancelled'
      ? 'cancelled'
      : event.display_status === 'completed'
      ? 'completed'
      : 'active');
  const statusLabel = getLifecycleStatusText(effectiveStatus, event.closure_outcome, t);
  const badgeWithStatus = showStatus ? (
    <>
      {badgeNode}
      <LifecycleStatusChip
        status={effectiveStatus}
        closureOutcome={event.closure_outcome}
      />
    </>
  ) : (
    badgeNode
  );

  const menu = useUserMenu({ context: { type: 'none' } });

  return (
    <>
      <ListCard
        dateString={event.starts_at}
        title={event.title}
        chips={badgeWithStatus}
        footerLeft={
          preview.length > 0 || more > 0 ? (
            <AvatarStack avatars={preview} moreCount={more} menu={menu} perfScreen={perfScreen} />
          ) : (
            <View />
          )
        }
        footerCount={<ListCardCount label={countLabel} />}
        actionButtonLabel={t('mob.home.view_game')}
        onPress={onPress}
        accessibilityLabel={
          showStatus
            ? `${event.title}, ${timeLine}, ${venue}, ${statusLabel}, ${countLabel}`
            : `${event.title}, ${timeLine}, ${venue}, ${countLabel}`
        }
        belowFooter={
          onJoin ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('mob.game_detail.join')}, ${event.title}`}
              accessibilityState={{ disabled: joining, busy: joining }}
              disabled={joining}
              onPress={onJoin}
              style={({ pressed }) => [styles.joinBtn, joining ? styles.joinBtnBusy : null, pressed ? styles.pressed : null]}
              testID="card-join-button"
            >
              <Text style={styles.joinBtnText}>{t('mob.game_detail.join')}</Text>
            </Pressable>
          ) : null
        }
      >
        <View style={styles.listRows}>
          <ListCardRow icon={<ClockLineIcon size={16} color={colors.textSecondary} />} testID="game-card-time">
            {timeLine}
          </ListCardRow>
          {/* The venue of a game stays plain text: not a tap target. */}
          <ListCardRow icon={<PinLineIcon size={16} color={colors.accent} />} testID="game-card-venue">
            {venue}
          </ListCardRow>
        </View>
      </ListCard>
      <UserMenuSheet menu={menu} />
    </>
  );
}

const TOURNAMENT_REG_LABEL_KEY: Record<TournamentRegistrationStatus, LabelKey> = {
  none: 'mob.tournament.reg_none',
  registered: 'mob.tournament.reg_registered',
  withdrawn: 'mob.tournament.reg_withdrawn',
};

/**
 * Registration badge using the game badge treatment: "not registered" takes
 * the highlighted `Open` look (an action is available); the others take the
 * default pill like Going/Waitlisted/Hosting.
 */
export function TournamentRegistrationBadge({
  status,
}: {
  status: TournamentRegistrationStatus;
}): React.JSX.Element {
  const t = useT();
  const isOpen = status === 'none';
  return (
    <View style={[styles.statusPill, isOpen ? styles.statusOpen : null]}>
      <Text style={[styles.statusText, isOpen ? styles.statusOpenText : null]}>
        {t(TOURNAMENT_REG_LABEL_KEY[status])}
      </Text>
    </View>
  );
}

/**
 * Tournament Card using UnifiedCard. `participant_count` and
 * `current_user_registration_status` are `null` when the backend did not
 * supply them: the count and the registration badge are then hidden (never
 * "0" or "Not Registered"). No avatars: the list response has no photos.
 */
export function UnifiedTournamentCard({
  tournament,
  onPress,
  leadingBadges,
}: {
  tournament: Tournament;
  onPress: () => void;
  /** Shown before the registration badge (the Tournament badge and the Invited chip on mixed lists, v1.3). */
  leadingBadges?: React.ReactNode;
}): React.JSX.Element {
  const t = useT();
  const sportLabel = useSportDisplayName(tournament.sport);

  const venue =
    tournament.venue_name ||
    tournament.venue_label ||
    tournament.venue_snapshot?.name ||
    t('mob.home.card.location_tbc');
  const dateFormatted = formatRowDate(tournament.starts_at);
  const sportFormat = `${sportLabel} · ${tournament.format}`;

  const countLabel =
    tournament.participant_count != null
      ? t('web.tournament.registered_count', { count: tournament.participant_count })
      : null;

  const badgeNode =
    tournament.current_user_registration_status != null ? (
      <TournamentRegistrationBadge status={tournament.current_user_registration_status} />
    ) : null;
  const statusLabel = getLifecycleStatusText(tournament.lifecycle_status, tournament.closure_outcome, t);
  const combinedBadge = (
    <>
      {leadingBadges}
      {badgeNode}
      <LifecycleStatusChip
        status={tournament.lifecycle_status}
        closureOutcome={tournament.closure_outcome}
      />
      {tournament.is_full === true ? <Badge label={t('web.tournament.full_chip')} variant="warning" /> : null}
    </>
  );

  return (
    <ListCard
      dateString={tournament.starts_at}
      title={tournament.name}
      chips={combinedBadge}
      footerLeft={countLabel ? <ListCardCount label={countLabel} /> : <View />}
      actionButtonLabel={t('mob.done.btn_view_tournament')}
      onPress={onPress}
      accessibilityLabel={[tournament.name, dateFormatted, venue, sportFormat, statusLabel, countLabel]
        .filter(Boolean)
        .join(', ')}
    >
      <VenueRow
        snapshot={tournament.venue_snapshot}
        fallbackText={venue}
        venueName={tournament.venue_name}
        venueAddress={tournament.venue_address}
        venueLat={tournament.venue_lat}
        venueLng={tournament.venue_lng}
        venuePlaceId={tournament.venue_place_id}
        showAddress
      />
      <View style={styles.listRows}>
        <ListCardRow icon={<ClockLineIcon size={16} color={colors.textSecondary} />} testID="tournament-card-time">
          {dateFormatted}
        </ListCardRow>
        <ListInviteTypeRow
          visibility={tournament.visibility}
          groups={(tournament.audience_groups ?? []).map(group => ({ key: group.id, name: group.name }))}
          menuContext={{ type: 'tournament', id: tournament.id }}
        />
        <ListCardRow icon={<PeopleLineIcon size={16} color={colors.success} />} testID="tournament-card-sport">
          {sportFormat}
        </ListCardRow>
        <ListCardRow testID="tournament-card-status">
          {t('mob.tournament.status_line', { status: tournament.status })}
        </ListCardRow>
      </View>
    </ListCard>
  );
}

/**
 * Tournament team card (teams-payments AD-4): the tournament-list card layout. A tap opens the team detail (team-screens-remarks AD-1, TS-01)
 * when `onPress` is given. Every number and the role come from `GET /teams/mine`; null hides the line (the Discover list carries neither).
 */
export function UnifiedTeamCard({ team, onPress }: { team: Team; onPress?: () => void }): React.JSX.Element {
  const t = useT();
  const sportLabel = useSportDisplayName(team.sport);
  const roleLabel = team.my_role ? t(team.my_role === 'captain' ? 'mob.teams.role_captain' : 'mob.teams.role_player') : null;
  const visibilityLabel = t(team.visibility === 'private' ? 'mob.teams.visibility_private' : 'mob.teams.visibility_public');
  const countLabel = typeof team.player_count === 'number' ? t('mob.teams.players_count', { count: team.player_count }) : null;

  return (
    <UnifiedCard
      leftTile={
        <View style={styles.groupLogoFallback}>
          <ShieldIcon size={24} />
        </View>
      }
      badge={
        roleLabel ? (
          <View style={[styles.rolePill, { backgroundColor: getRolePillColor(team.my_role === 'captain' ? 'owner' : 'member') }]}>
            <Text style={styles.roleText}>{roleLabel}</Text>
          </View>
        ) : null
      }
      title={team.name}
      details={
        <View>
          <View style={styles.detailRow}>
            <PeopleGreenIcon size={16} />
            <Text style={styles.metaText} numberOfLines={1}>
              {sportLabel}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.metaText} numberOfLines={1}>
              {visibilityLabel}
            </Text>
          </View>
        </View>
      }
      avatars={[]}
      moreCount={0}
      countLabel={countLabel}
      actionButtonLabel={t('mob.common.view_arrow')}
      onPress={onPress}
      accessibilityLabel={[team.name, sportLabel, roleLabel, visibilityLabel, countLabel].filter(Boolean).join(', ')}
    />
  );
}

/** Group Card implementation using UnifiedCard */
export function UnifiedGroupCard({
  group,
  onPress,
  currentUserId,
  showRolePill = false,
  perfScreen,
}: {
  group: Group;
  onPress: () => void;
  currentUserId?: string;
  showRolePill?: boolean;
  perfScreen?: string;
}): React.JSX.Element {
  const t = useT();

  const isMine =
    group.current_user_role === 'owner' ||
    (Boolean(currentUserId) && Boolean(group.owner_id) && group.owner_id === currentUserId);

  const effectiveRole: GroupRole = isMine ? 'owner' : (group.current_user_role ?? 'member');
  const roleLabel = t(
    isMine
      ? 'mob.group_role.owner'
      : (ROLE_BADGE_LABEL_KEY[effectiveRole] ?? 'mob.group_role.member'),
  );
  const roleBg = getRolePillColor(effectiveRole);

  const ownerName =
    group.owner?.display_name ||
    group.owner?.nickname ||
    group.owner_nickname ||
    (isMine ? t('mob.group_card.owner_self') : t('mob.group_card.owner_fallback'));

  const ownerLine = `${t('mob.home.card.owner')}: ${ownerName}${isMine ? ` (${t('mob.home.card.you')})` : ''}`;

  const memberCount = group.member_count;
  const countLabel =
    memberCount !== null && memberCount !== undefined
      ? `${memberCount} ${t('mob.home.card.members')}`
      : null;

  const preview = group.members_preview ?? [];
  const more =
    memberCount !== null && memberCount !== undefined
      ? Math.max(0, memberCount - preview.length)
      : 0;

  return (
    <UnifiedCard
      leftTile={<GroupLogoBlock logoUrl={group.logo_url} perfScreen={perfScreen} />}
      badge={
        showRolePill && effectiveRole !== 'none' ? (
          <View style={[styles.rolePill, { backgroundColor: roleBg }]}>
            <Text style={styles.roleText}>{roleLabel}</Text>
          </View>
        ) : null
      }
      title={group.name}
      details={
        <View>
          <View style={styles.detailRow}>
            <OwnerCrownIcon size={16} />
            <Text style={styles.ownerText} numberOfLines={1}>
              {ownerLine}
            </Text>
          </View>
          {group.description ? (
            <Text style={styles.descriptionText} numberOfLines={2}>
              {group.description}
            </Text>
          ) : null}
        </View>
      }
      avatars={preview}
      moreCount={more}
      countLabel={countLabel}
      actionButtonLabel={t('mob.home.view_group')}
      onPress={onPress}
      accessibilityLabel={`${group.name}, ${ownerLine}${countLabel ? `, ${countLabel}` : ''}`}
      perfScreen={perfScreen}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: dashRadius.card,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  pressed: {
    opacity: 0.88,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  leftTileContainer: {
    marginRight: spacing.sm + 2,
    flexShrink: 0,
  },
  infoCol: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  badgeRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
    alignSelf: 'flex-start',
  },
  roleText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '600',
  },
  title: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontSize: 15,
  },
  rightCol: {
    flexShrink: 0,
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginLeft: spacing.sm,
    minHeight: 48,
  },
  countBlock: {
    alignItems: 'flex-end',
  },
  countContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  countText: {
    ...typography.caption,
    fontWeight: '700',
    color: dash.brand,
    fontSize: 12,
  },
  detailsContainer: {
    marginTop: 3,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 12,
    flexShrink: 1,
  },
  ownerText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
    fontSize: 11,
    flexShrink: 1,
  },
  descriptionText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarRowSpacing: {
    marginTop: 7,
  },
  // List cards (NE-06 boards): 10 between sections, full card width, 4 between the text rows.
  listCard: {
    gap: spacing.sm + 2,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  listHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  listChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  listRows: {
    gap: spacing.xs,
  },
  listRowLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  listFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm + 4,
  },
  listFooterRight: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
  },
  actionBtnList: {
    backgroundColor: '#E3ECFF',
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm + 6,
    paddingVertical: 7,
  },
  avatarOverlap: {
    marginRight: -8,
    borderWidth: 2,
    borderColor: '#ffffff',
    borderRadius: 13,
  },
  moreBadge: {
    backgroundColor: '#f1f5f9',
    borderColor: '#ffffff',
    borderWidth: 2,
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
    zIndex: 5,
  },
  moreText: {
    ...typography.caption,
    fontWeight: '700',
    fontSize: 10,
    color: colors.textSecondary,
  },
  actionBtn: {
    backgroundColor: '#E3ECFF',
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 5,
    marginTop: spacing.xs,
  },
  joinBtn: {
    minWidth: 56,
    height: 28,
    marginTop: 0,
    alignSelf: 'flex-end',
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.md,
    backgroundColor: dash.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBtnBusy: { opacity: 0.6 },
  joinBtnText: {
    ...typography.caption,
    fontWeight: '700',
    color: dash.white,
    fontSize: 12,
  },
  actionBtnText: {
    ...typography.caption,
    fontWeight: '700',
    color: '#1741B8',
    fontSize: 12,
  },
  dateBlock: {
    width: 48,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: '#DDF3E8',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  dateWeekdayText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#0A5A36',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dateDayText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0A5A36',
    lineHeight: 19,
  },
  dateMonthText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#0A5A36',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  groupLogoContainer: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  groupLogoImage: {
    width: '100%',
    height: '100%',
  },
  groupLogoFallback: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  statusPill: {
    borderRadius: dashRadius.chip,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    backgroundColor: dash.page,
    borderWidth: 1,
    borderColor: dash.cardBorder,
    alignSelf: 'flex-start',
  },
  statusOpen: {
    backgroundColor: dash.white,
    borderColor: dash.brand,
  },
  statusText: {
    ...typography.label,
    color: dash.text,
  },
  statusOpenText: {
    color: dash.brand,
  },
  statusDeclined: {
    backgroundColor: dash.tabIdleBg,
    borderColor: dash.cardBorder,
  },
  statusDeclinedText: {
    color: dash.textMuted,
  },
});
