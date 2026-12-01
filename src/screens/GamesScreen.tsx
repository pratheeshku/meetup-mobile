/**
 * Games tab screen: one Games list over games and tournaments (DES-MEETUP-ADDENDUM-priority-changes-nov30 v1.3
 * AD-13, AD-14, AD-17; replaces the dashboard AD-15 "Games | Tournaments" switch). No board (D-1).
 *
 * Top to bottom: the type switch All | Games | Tournaments; the scope chips Mine | Open | All with the Active | All
 * switch on the same row (game-view-redesign AD-8); the sport chips; the search box; the list.
 *
 * - Default (a fresh open without a scope or type): type All, scope Open, view Active, no sport, no search (AD-14).
 *   An entry point that names a scope or type keeps it (Home drawer, Profile, tournament pages, tournament create).
 * - The rows come a page at a time from `GET /home/browse`, which applies type, scope, view, sports and search to
 *   both kinds and orders them; the app shows the rows as they come and never filters, merges or reorders them.
 *   Paging: 8 rows, then 6, the next page requested ahead (AD-8). Any change of type, scope, view, sport or search
 *   starts again from the first page.
 * - Each row carries its Game or Tournament badge; a game row is the Games list card, a tournament row the
 *   Tournaments list card. A tap opens the game or the tournament page.
 * - Sport chips (AD-17): only sports in the first page's `sports_available` for this type, scope and view, in the
 *   admin sports order. A chosen sport that is no longer available after a change is dropped (all sports when none is
 *   left) and the first page is asked for again. No sport with rows: the chip row is hidden. A server without the
 *   field shows every sport.
 * - Access-consistency AC-10: every focus and app foreground fetches from the first page and shows no cached rows.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import {
  getBrowsePage,
  listItemKey,
  type BrowsePage,
  type BrowseScope,
  type BrowseType,
  type ListItem,
} from '../api/home';
import { withCorrelationId } from '../api/correlationId';
import { getSports } from '../api/sports';
import { useAuth } from '../auth/AuthContext';
import ListItemCard from '../components/home/ListItemCard';
import { COPY, EmptyText, InlineError, SkeletonRows } from '../components/home/SectionParts';
import SportChipsRow from '../components/home/SportChipsRow';
import SegmentedSwitch from '../components/SegmentedSwitch';
import WipStrip from '../components/WipStrip';
import PagedListFooter from '../components/paging/PagedListFooter';
import { usePagedList, usePagedListLookAhead } from '../hooks/usePagedList';
import { useRefetchOnFocus } from '../hooks/useRefetchOnFocus';
import { useResource } from '../hooks/useResource';
import type { GamesScope, TournamentsStackParamList } from '../navigation/types';
import { dash, dashRadius, dashSize } from '../theme/dashboardTheme';
import { borderWidth, colors, radius, spacing, typography } from '../theme/tokens';
import { getSportOptions, toggleSportSelection } from '../utils/gameLists';
import { useT } from '../labels/LabelsContext';
import type { LabelKey } from '../labels/fallbackLabels';
import { usePerfRender, usePerfScreen } from '../hooks/usePerfScreen';

type Props = NativeStackScreenProps<TournamentsStackParamList, 'TournamentsList'>;

const DEFAULT_TYPE: BrowseType = 'all';
const DEFAULT_SCOPE: GamesScope = 'open';
const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_MAX = 100;

const TYPES: ReadonlyArray<{ value: BrowseType; labelKey: LabelKey }> = [
  { value: 'all', labelKey: 'mob.browse.type_all' },
  { value: 'games', labelKey: 'mob.games.segment_games' },
  { value: 'tournaments', labelKey: 'mob.games.segment_tournaments' },
];

const SCOPES: ReadonlyArray<{ value: GamesScope; labelKey: LabelKey; a11yKey: LabelKey }> = [
  { value: 'mine', labelKey: 'mob.games.scope_mine', a11yKey: 'mob.games.scope_mine_a11y' },
  { value: 'open', labelKey: 'mob.games.scope_open', a11yKey: 'mob.games.scope_open_a11y' },
  { value: 'all', labelKey: 'mob.games.scope_all', a11yKey: 'mob.games.scope_all_a11y' },
];

const TYPE_EMPTY: Record<BrowseType, LabelKey> = {
  all: 'mob.browse.empty_all',
  games: 'mob.browse.empty_games',
  tournaments: 'mob.browse.empty_tournaments',
};

/** App scope chip -> `GET /home/browse` scope. */
const BROWSE_SCOPE: Record<GamesScope, BrowseScope> = { mine: 'mine', open: 'public', all: 'all' };

/** A route's legacy `segment` names a type: Games or Tournaments. */
function routeType(params: Props['route']['params']): BrowseType | undefined {
  if (params?.type) {
    return params.type;
  }
  if (params?.segment) {
    return params.segment;
  }
  return undefined;
}

type BrowseListPage = BrowsePage & { isFirst: boolean };

/** Sports shown as chips: `null` = not known yet, `'all'` = the server did not say (show every sport). */
type Available = string[] | 'all' | null;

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

export default function GamesScreen({ navigation, route }: Props): React.JSX.Element {
  const t = useT();
  const { user } = useAuth();
  const userId = user?.id;

  const [type, setType] = useState<BrowseType>(
    routeType(route.params) ?? (route.params?.refreshKey !== undefined ? 'tournaments' : DEFAULT_TYPE),
  );
  const [scope, setScope] = useState<GamesScope>(route.params?.scope ?? DEFAULT_SCOPE);
  const [viewFilter, setViewFilter] = useState<'active' | 'all'>('active');
  const [selectedSports, setSelectedSports] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [available, setAvailable] = useState<Available>(null);

  const sports = useResource(options => getSports(options), 'getSports');
  const { load: loadSports } = sports;
  const sportOptions = React.useMemo(() => getSportOptions(sports.data ?? []), [sports.data]);

  // Entry points (Home drawer, Profile, tournament pages): a new `entryKey` applies the scope and type they name;
  // anything not named falls back to the default (AD-14).
  const entryKey = route.params?.entryKey;
  const entryScope = route.params?.scope;
  const entryType = routeType(route.params);
  const lastEntryKey = useRef(entryKey);
  useEffect(() => {
    if (entryKey !== undefined && entryKey !== lastEntryKey.current) {
      lastEntryKey.current = entryKey;
      setScope(entryScope ?? DEFAULT_SCOPE);
      setType(entryType ?? DEFAULT_TYPE);
    }
  }, [entryKey, entryScope, entryType]);

  // Create tournament (and a cancelled tournament) lands here with a fresh `refreshKey`: show type Tournaments.
  const refreshKey = route.params?.refreshKey;
  const lastRefreshKey = useRef(refreshKey);
  const [refreshTick, setRefreshTick] = useState(0);
  useEffect(() => {
    if (refreshKey !== undefined && refreshKey !== lastRefreshKey.current) {
      lastRefreshKey.current = refreshKey;
      setType('tournaments');
      setRefreshTick(tick => tick + 1);
    }
  }, [refreshKey]);

  // A typed search waits for a pause so each keystroke is not a request.
  const firstQuery = useRef(true);
  useEffect(() => {
    if (firstQuery.current) {
      firstQuery.current = false;
      return undefined;
    }
    const timer = setTimeout(() => setSearch(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const sportsKey = selectedSports.slice().sort().join(',');
  const fetchPage = useCallback(
    async (cursor: string | null, correlationId: string, limit: number): Promise<BrowseListPage> => {
      const page = await getBrowsePage(
        {
          type,
          scope: BROWSE_SCOPE[scope],
          view: viewFilter,
          sports: sportsKey ? sportsKey.split(',') : [],
          q: search,
          limit,
          cursor,
        },
        { correlationId, currentUserId: userId },
      );
      return { ...page, isFirst: cursor === null };
    },
    [type, scope, viewFilter, sportsKey, search, userId],
  );
  const list = usePagedList<ListItem, BrowseListPage>(fetchPage);
  const { reload, refresh, loadMore } = list;
  const lookAhead = usePagedListLookAhead(list);

  // AD-17: the chips follow each first page; a chosen sport that is no longer available is dropped, which asks for the
  // first page again (only in that case).
  const lastPage = list.lastPage;
  useEffect(() => {
    if (!lastPage?.isFirst) {
      return;
    }
    const next = lastPage.sports_available;
    setAvailable(next ?? 'all');
    if (next) {
      setSelectedSports(previous => {
        const kept = previous.filter(key => next.includes(key));
        return kept.length === previous.length ? previous : kept;
      });
    }
  }, [lastPage]);

  // Access-consistency AC-10: fetch on every focus and app foreground. `openTick` is 0 until the first focus.
  const [openTick, setOpenTick] = useState(0);
  useRefetchOnFocus(
    navigation,
    useCallback(() => setOpenTick(tick => tick + 1), []),
  );

  useEffect(() => {
    if (openTick > 0) {
      withCorrelationId(correlationId => loadSports(correlationId));
    }
  }, [openTick, loadSports]);

  // An open, or any change of type, scope, view, sport or search, starts again from the first page.
  useEffect(() => {
    if (openTick > 0) {
      reload(true);
    }
  }, [openTick, refreshTick, fetchPage, reload]);

  const listLoading = list.items === null && !list.error;
  usePerfRender('GamesScreen');
  usePerfScreen('GamesScreen', listLoading);

  const onRefresh = useCallback(async () => {
    await Promise.all([refresh(), withCorrelationId(correlationId => loadSports(correlationId))]);
  }, [refresh, loadSports]);

  const toggleSport = useCallback((key: string | null) => {
    setSelectedSports(previous => toggleSportSelection(previous, key));
  }, []);

  const openGame = useCallback(
    (eventId: string) =>
      navigation.getParent()?.navigate('Home', {
        screen: 'EventDetail',
        params: { eventId },
        initial: false,
      }),
    [navigation],
  );
  const openTournament = useCallback(
    (tournamentId: string) => navigation.navigate('TournamentDetail', { tournamentId }),
    [navigation],
  );

  const chipOptions =
    available === null || available === 'all'
      ? sportOptions
      : sportOptions.filter(option => available.includes(option.key));
  const chipsLoading = sports.status === 'loading' || available === null;
  const hideChips = !chipsLoading && chipOptions.length === 0;

  let body: React.JSX.Element;
  if (list.error) {
    body = (
      <View style={styles.pad}>
        <InlineError message={t(COPY.gamesError)} onRetry={() => reload(true)} />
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
        keyExtractor={listItemKey}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={list.refreshing}
            onRefresh={onRefresh}
            colors={[dash.brand]}
            progressBackgroundColor={dash.card}
          />
        }
        {...lookAhead}
        ListEmptyComponent={<EmptyText>{t(TYPE_EMPTY[type])}</EmptyText>}
        ListFooterComponent={
          <PagedListFooter
            loadingMore={list.loadingMore}
            moreError={list.moreError}
            onRetry={loadMore}
            errorKey="mob.browse.more_error"
          />
        }
        renderItem={({ item }) => (
          <ListItemCard
            item={item}
            userId={userId}
            showKind
            showStatus
            perfScreen="GamesScreen"
            onOpenGame={openGame}
            onOpenTournament={openTournament}
          />
        )}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.switchWrap}>
        <SegmentedSwitch
          options={TYPES.map(option => ({ value: option.value, label: t(option.labelKey) }))}
          value={type}
          onChange={setType}
        />
      </View>
      {type === 'tournaments' ? <WipStrip labelKey="mob.wip.banner_text" /> : null}
      <View style={styles.filters}>
        <ScopeChips
          value={scope}
          onChange={setScope}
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
        {hideChips ? null : (
          <View style={styles.sportsRow} testID="games-sport-chips">
            <SportChipsRow
              options={chipOptions}
              selected={selectedSports}
              onToggle={toggleSport}
              isLoading={chipsLoading}
            />
          </View>
        )}
        <TextInput
          value={query}
          onChangeText={setQuery}
          maxLength={SEARCH_MAX}
          placeholder={t('mob.browse.search_placeholder')}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={t('mob.browse.search_a11y')}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={styles.search}
          testID="games-search"
        />
      </View>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: dash.page },
  switchWrap: { padding: spacing.md, paddingBottom: spacing.sm },
  filters: { paddingHorizontal: spacing.md },
  sportsRow: { marginTop: spacing.sm },
  pad: { paddingHorizontal: spacing.md },
  listContent: { padding: spacing.md, paddingTop: 0 },
  search: {
    ...typography.body,
    height: dashSize.touchTarget,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: radius.full,
    borderWidth: borderWidth.thin,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
  },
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
