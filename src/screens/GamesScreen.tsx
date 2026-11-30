/**
 * Games tab screen (DES-MEETUP-ADDENDUM-dashboard.md AD-5, AD-15): one screen
 * with a segmented switch "Games | Tournaments", default Games.
 *
 * - Tournaments segment: the existing tournaments list, unchanged
 *   (`TournamentsListContent`: `getTournaments()` + registration badges).
 * - Games segment: ONE list of future, non-cancelled games — the My games
 *   set plus the Open (Recommended) set — earliest first, via the same
 *   `utils/gameLists` module Home uses. Scope chips All / Mine / Open sit
 *   under the switch and combine with the same sport chips as Home (AD-9:
 *   multi-select, skill default on first render, never overwritten). Chips
 *   read Mine | Public | All, Mine by default; the Active | All switch sits in
 *   the same row, right-aligned (DES-MEETUP-ADDENDUM-game-view-redesign GV-1, AD-8).
 *   Rows reuse Home's `GameRow` and add one status badge.
 *
 * Games list paging (DES-MEETUP-ADDENDUM-priority-changes-nov30 AD-8): the rows come a page at a time from
 * `GET /events/paged`, which applies scope, view and sports on the server; the next page loads as the list nears its
 * end, with a loading or Retry footer. Changing scope, view or sport starts again from the first page.
 *
 * Each segment keeps its own state when you switch (both stay mounted once
 * visited, the hidden one is just not displayed) and loads, empties and
 * fails independently.
 *
 * Entry points (Home): My games View all -> scope Mine; Recommended View all
 * -> scope Open; My games tile -> scope All. They arrive as the `scope` +
 * `entryKey` route params and always land on the Games segment.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { getEventsPaged, type PagedEvents, type PagedEventsScope } from '../api/events';
import { withCorrelationId } from '../api/correlationId';
import { getProfile } from '../api/profile';
import { getSports } from '../api/sports';
import { useAuth } from '../auth/AuthContext';
import { UnifiedGameCard } from '../components/home/UnifiedCard';
import {
  COPY,
  EmptyText,
  InlineError,
  SkeletonRows,
} from '../components/home/SectionParts';
import SportChipsRow from '../components/home/SportChipsRow';
import SegmentedSwitch from '../components/SegmentedSwitch';
import TournamentsListContent from '../components/TournamentsListContent';
import WipStrip from '../components/WipStrip';
import PagedListFooter from '../components/paging/PagedListFooter';
import { usePagedList } from '../hooks/usePagedList';
import { useRefetchOnFocus } from '../hooks/useRefetchOnFocus';
import { useResource } from '../hooks/useResource';
import { useSportFilter } from '../hooks/useSportFilter';
import type { GamesScope, TournamentsStackParamList } from '../navigation/types';
import { dash, dashRadius, dashSize } from '../theme/dashboardTheme';
import { spacing, typography } from '../theme/tokens';
import type { Event } from '../types/event';
import { filteredEmptyMessage, getGameBadge } from '../utils/gameLists';
import { useT } from '../labels/LabelsContext';
import type { LabelKey } from '../labels/fallbackLabels';
import { usePerfRender, usePerfScreen } from '../hooks/usePerfScreen';

type Props = NativeStackScreenProps<TournamentsStackParamList, 'TournamentsList'>;

type Segment = 'games' | 'tournaments';

/** Rows per page of the Games list (priority-changes-nov30 AD-8: 1-50, server default 20). */
export const GAMES_PAGE_SIZE = 20;

const SEGMENTS: ReadonlyArray<{ value: Segment; labelKey: LabelKey }> = [
  { value: 'games', labelKey: 'mob.games.segment_games' },
  { value: 'tournaments', labelKey: 'mob.games.segment_tournaments' },
];

const SCOPES: ReadonlyArray<{ value: GamesScope; labelKey: LabelKey; a11yKey: LabelKey }> = [
  { value: 'mine', labelKey: 'mob.games.scope_mine', a11yKey: 'mob.games.scope_mine_a11y' },
  { value: 'open', labelKey: 'mob.games.scope_open', a11yKey: 'mob.games.scope_open_a11y' },
  { value: 'all', labelKey: 'mob.games.scope_all', a11yKey: 'mob.games.scope_all_a11y' },
];

const SCOPE_EMPTY: Record<GamesScope, LabelKey> = {
  all: COPY.gamesEmpty,
  mine: COPY.gamesEmpty,
  open: COPY.recommendedEmpty,
};

function ScopeChips({
  value,
  onChange,
  trailing,
}: {
  value: GamesScope;
  onChange: (scope: GamesScope) => void;
  /** Right-aligned control in the same row (the Active | All switch). */
  trailing?: React.ReactNode;
}): React.JSX.Element {
  const t = useT();
  return (
    <View style={styles.scopeRow}>
      <View style={styles.scopeChips}>
        {SCOPES.map(scope => {
          const selected = scope.value === value;
          return (
            <Pressable
              key={scope.value}
              accessibilityRole="button"
              accessibilityLabel={t(scope.a11yKey)}
              accessibilityState={{ selected }}
              onPress={() => onChange(scope.value)}
              style={({ pressed }) => [
                styles.scopeChip,
                selected ? styles.scopeChipSelected : null,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={[styles.scopeText, selected ? styles.scopeTextSelected : null]}>
                {t(scope.labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {trailing ? <View style={styles.scopeTrailing}>{trailing}</View> : null}
    </View>
  );
}

/** App scope chip -> `GET /events/paged` scope (priority-changes-nov30 AD-8). */
const PAGED_SCOPE: Record<GamesScope, PagedEventsScope> = { mine: 'mine', open: 'public', all: 'all' };

function GamesSegment({
  scope,
  onScopeChange,
  onOpenEvent,
  onListLoadingChange,
  openTick,
}: {
  scope: GamesScope;
  onScopeChange: (scope: GamesScope) => void;
  onOpenEvent: (event: Event) => void;
  onListLoadingChange: (loading: boolean) => void;
  /** Bumped by the screen on every focus and app foreground (AC-10); 0 = not opened yet. */
  openTick: number;
}): React.JSX.Element {
  const { user } = useAuth();
  const t = useT();
  const userId = user?.id;

  const [viewFilter, setViewFilter] = useState<'active' | 'all'>('active');
  const sports = useResource(options => getSports(options), 'getSports');
  const profile = useResource(options => getProfile(options), 'getProfile');
  const { load: loadSports } = sports;
  const { load: loadProfile } = profile;

  const filter = useSportFilter(sports, profile.data?.skill_levels, profile.status !== 'loading');
  const selectedSports = filter.selected;
  const sportsKey = selectedSports.slice().sort().join(',');

  // priority-changes-nov30 AD-8: the server applies scope, view and sports, one page at a time; the app shows the
  // rows as they come and never filters them again.
  const fetchPage = useCallback(
    (cursor: string | null, correlationId: string) =>
      getEventsPaged(
        {
          scope: PAGED_SCOPE[scope],
          view: viewFilter,
          sports: sportsKey ? sportsKey.split(',') : [],
          limit: GAMES_PAGE_SIZE,
          cursor,
        },
        { correlationId },
      ),
    [scope, viewFilter, sportsKey],
  );
  const list = usePagedList<Event, PagedEvents>(fetchPage);
  const { reload, refresh, loadMore } = list;

  // Focus / foreground (AC-10): refetch sports and profile, and start the list again from the first page.
  useEffect(() => {
    if (openTick > 0) {
      withCorrelationId(correlationId =>
        Promise.all([loadSports(correlationId), loadProfile(correlationId)]).then(() => undefined),
      );
    }
  }, [openTick, loadSports, loadProfile]);

  // A new scope, view or sport selection (or an open) starts again from the first page.
  useEffect(() => {
    if (openTick > 0) {
      reload(true);
    }
  }, [openTick, fetchPage, reload]);

  const listLoading = list.items === null && !list.error;
  useEffect(() => {
    onListLoadingChange(listLoading);
  }, [listLoading, onListLoadingChange]);

  const onRefresh = useCallback(async () => {
    await Promise.all([
      refresh(),
      withCorrelationId(correlationId =>
        Promise.all([loadSports(correlationId), loadProfile(correlationId)]).then(() => undefined),
      ),
    ]);
  }, [refresh, loadSports, loadProfile]);

  const emptyCopy =
    filter.selected.length > 0
      ? filteredEmptyMessage(filter.selected, filter.options, t)
      : t(SCOPE_EMPTY[scope]);

  const retry = useCallback(() => {
    reload(true);
  }, [reload]);

  let body: React.JSX.Element;
  if (list.error) {
    body = (
      <View style={styles.pad}>
        <InlineError message={t(COPY.gamesError)} onRetry={retry} />
      </View>
    );
  } else if (!list.items) {
    body = (
      <View style={styles.pad}>
        <SkeletonRows count={3} testID="games-skeleton" />
      </View>
    );
  } else {
    body = (
      <FlatList
        testID="games-list"
        data={list.items}
        keyExtractor={event => event.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={list.refreshing}
            onRefresh={onRefresh}
            colors={[dash.brand]}
            progressBackgroundColor={dash.card}
          />
        }
        onEndReached={() => {
          if (!list.moreError) {
            loadMore();
          }
        }}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={<EmptyText>{emptyCopy}</EmptyText>}
        ListFooterComponent={
          <PagedListFooter loadingMore={list.loadingMore} moreError={list.moreError} onRetry={loadMore} />
        }
        renderItem={({ item }) => (
          <UnifiedGameCard
            event={item}
            badge={getGameBadge(item, userId)}
            perfScreen="GamesScreen"
            showStatus={true}
            onPress={() => onOpenEvent(item)}
          />
        )}
      />
    );
  }

  return (
    <View style={styles.flex}>
      <View style={styles.filters}>
        <ScopeChips
          value={scope}
          onChange={onScopeChange}
          trailing={
            <SegmentedSwitch
              compact
              options={[
                {
                  value: 'active',
                  label: t('mob.closure.filter.active_games'),
                  shortLabel: t('mob.gv.view_active'),
                },
                {
                  value: 'all',
                  label: t('mob.closure.filter.all_games'),
                  shortLabel: t('mob.gv.view_all'),
                },
              ]}
              value={viewFilter}
              onChange={setViewFilter}
            />
          }
        />
        <View style={styles.sportsRow}>
          <SportChipsRow
            options={filter.options}
            selected={filter.selected}
            onToggle={filter.toggle}
            isLoading={filter.isLoading}
          />
        </View>
      </View>
      {body}
    </View>
  );
}

export default function GamesScreen({ navigation, route }: Props): React.JSX.Element {
  const t = useT();
  const [segment, setSegment] = useState<Segment>('games');
  const [scope, setScope] = useState<GamesScope>(route.params?.scope ?? 'mine');
  // Tournaments mounts the first time it is shown, then stays mounted.
  const [tournamentsVisited, setTournamentsVisited] = useState(false);

  const [gamesListLoading, setGamesListLoading] = useState(true);
  const [tournamentsListLoading, setTournamentsListLoading] = useState(true);
  const onGamesListLoading = useCallback((loading: boolean) => {
    setGamesListLoading(loading);
  }, []);
  const onTournamentsListLoading = useCallback((loading: boolean) => {
    setTournamentsListLoading(loading);
  }, []);

  // ── Perf: screen timing ────────────────────────────────────────────────────
  // first_content_ms waits for the list actually on screen (active segment).
  usePerfRender('GamesScreen');
  usePerfScreen(
    'GamesScreen',
    segment === 'tournaments' ? tournamentsListLoading : gamesListLoading,
  );

  // Counts the times the Tournaments segment is opened; each one refetches it (AC-10).
  const [segmentOpens, setSegmentOpens] = useState(0);

  // Home entry points: land on Games with the requested scope.
  const entryKey = route.params?.entryKey;
  const routeScope = route.params?.scope;
  const routeSegment = route.params?.segment;
  const lastEntryKey = useRef(entryKey);
  useEffect(() => {
    if (entryKey !== undefined && entryKey !== lastEntryKey.current) {
      lastEntryKey.current = entryKey;
      setScope(routeScope ?? 'mine');
      if (routeSegment) {
        if (routeSegment === 'tournaments') {
          setTournamentsVisited(true);
          setSegmentOpens(count => count + 1);
        }
        setSegment(routeSegment);
      } else {
        setSegment('games');
      }
    } else if (routeSegment) {
      if (routeSegment === 'tournaments') {
        setTournamentsVisited(true);
        setSegmentOpens(count => count + 1);
      }
      setSegment(routeSegment);
    }
  }, [entryKey, routeScope, routeSegment]);

  // Create Tournament lands here with a fresh `refreshKey`.
  const refreshKey = route.params?.refreshKey;
  useEffect(() => {
    if (refreshKey !== undefined) {
      setTournamentsVisited(true);
      setSegmentOpens(count => count + 1);
      setSegment('tournaments');
    }
  }, [refreshKey]);

  // Access-consistency AC-10: fetch on every focus and app foreground, and each time the
  // Tournaments segment is opened. `openTick` is 0 until the first focus.
  const [openTick, setOpenTick] = useState(0);
  useRefetchOnFocus(
    navigation,
    useCallback(() => setOpenTick(tick => tick + 1), []),
  );

  const changeSegment = useCallback((next: Segment) => {
    if (next === 'tournaments') {
      setTournamentsVisited(true);
      setSegmentOpens(count => count + 1);
    }
    setSegment(next);
  }, []);

  const openEvent = useCallback(
    (event: Event) =>
      navigation.getParent()?.navigate('Home', {
        screen: 'EventDetail',
        params: { eventId: event.id },
        initial: false,
      }),
    [navigation],
  );

  return (
    <View style={styles.screen}>
      <View style={styles.switchWrap}>
        <SegmentedSwitch
          options={SEGMENTS.map(option => ({ value: option.value, label: t(option.labelKey) }))}
          value={segment}
          onChange={changeSegment}
        />
      </View>
      <View style={[styles.flex, segment === 'games' ? null : styles.hidden]}>
        <GamesSegment
          scope={scope}
          onScopeChange={setScope}
          onOpenEvent={openEvent}
          onListLoadingChange={onGamesListLoading}
          openTick={openTick}
        />
      </View>
      {tournamentsVisited ? (
        <View style={[styles.flex, segment === 'tournaments' ? null : styles.hidden]}>
          <WipStrip labelKey="mob.wip.banner_text" />
          <TournamentsListContent
            refreshKey={refreshKey}
            reloadKey={openTick + segmentOpens}
            onLoadingChange={onTournamentsListLoading}
            onOpenTournament={tournamentId =>
              navigation.navigate('TournamentDetail', { tournamentId })
            }
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: dash.page },
  flex: { flex: 1 },
  hidden: { display: 'none' },
  switchWrap: { padding: spacing.md, paddingBottom: spacing.sm },
  filters: { paddingHorizontal: spacing.md },
  sportsRow: { marginTop: spacing.sm, marginBottom: spacing.sm },
  pad: { paddingHorizontal: spacing.md },
  listContent: { padding: spacing.md, paddingTop: spacing.sm },
  scopeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  scopeChips: { flexDirection: 'row', gap: spacing.sm, flexShrink: 1 },
  scopeTrailing: { flexShrink: 0 },
  scopeChip: {
    minHeight: dashSize.touchTarget,
    minWidth: dashSize.touchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: dashRadius.chip,
    borderWidth: 1,
    borderColor: dash.cardBorder,
    backgroundColor: dash.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeChipSelected: { backgroundColor: dash.brand, borderColor: dash.brand },
  pressed: { opacity: 0.8 },
  scopeText: { ...typography.bodyBold, color: dash.text },
  scopeTextSelected: { color: dash.white },
});
