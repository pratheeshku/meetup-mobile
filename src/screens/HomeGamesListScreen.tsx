/**
 * View all list for the Home Upcoming games and Open Games panels (DES-MEETUP-ADDENDUM-priority-changes-nov30 AD-6,
 * AD-7, AD-8, AD-12). No board (D-1): it reuses the Games list card and frame and the StatGames search box.
 *
 * - `kind: 'upcoming'` reads `GET /home/upcoming`, `kind: 'public'` (titled "Open Games") reads `GET /home/public`,
 *   always paged (`limit`, `cursor`), so the list holds the full set of its definition, not the 4 shown on Home.
 * - The search box searches titles on the server (300 ms pause, at most 100 characters); a new search starts again
 *   from the first page. The server decides every row and the count; the app never recomputes them.
 * - Rows: the same card as the Games list with its role badge (an unanswered invitation reads "Invited"); a row opens
 *   the game page, where the existing actions are. No Join button here.
 * - v1.3 AD-16: Upcoming also holds the person's tournaments, in one order with the games; every Upcoming row carries
 *   its Game or Tournament badge and a tournament row opens the tournament page. Open Games stays games only.
 * - v1.3 AD-8: 8 rows, then 6, the next page requested ahead of the end of the list.
 * - Pull to refresh, loading and error states, an empty state, and a footer while the next page loads.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { getHomeGamesPage, listItemKey, type HomeGamesKind, type HomeListPage, type ListItem } from '../api/home';
import { useAuth } from '../auth/AuthContext';
import EmptyState from '../components/EmptyState';
import ErrorView from '../components/ErrorView';
import ListItemCard from '../components/home/ListItemCard';
import { SkeletonRows } from '../components/home/SectionParts';
import PagedListFooter from '../components/paging/PagedListFooter';
import { usePagedList, usePagedListLookAhead } from '../hooks/usePagedList';
import { navigationRef } from '../notifications/notificationRouting';
import { useT } from '../labels/LabelsContext';
import type { LabelKey } from '../labels/fallbackLabels';
import type { HomeStackParamList } from '../navigation/types';
import { dashSize } from '../theme/dashboardTheme';
import { borderWidth, colors, radius, spacing, typography } from '../theme/tokens';

type Props = NativeStackScreenProps<HomeStackParamList, 'HomeGamesList'>;

export const HOME_LIST_TITLE_KEYS: Record<HomeGamesKind, LabelKey> = {
  upcoming: 'mob.games_list.title_upcoming',
  public: 'mob.games_list.title_public',
};

const EMPTY_KEYS: Record<HomeGamesKind, LabelKey> = {
  upcoming: 'mob.closure.upcoming_empty',
  public: 'mob.home.public_empty',
};

const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_MAX = 100;

export default function HomeGamesListScreen({ navigation, route }: Props): React.JSX.Element {
  const t = useT();
  const { user } = useAuth();
  const kind = route.params.kind;
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    navigation.setOptions({ title: t(HOME_LIST_TITLE_KEYS[kind]) });
  }, [navigation, kind, t]);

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

  const fetchPage = useCallback(
    (cursor: string | null, correlationId: string, limit: number) =>
      getHomeGamesPage(kind, { q: search, limit, cursor }, { correlationId, currentUserId: user?.id }),
    [kind, search, user?.id],
  );
  const list = usePagedList<ListItem, HomeListPage>(fetchPage);
  const { reload, refresh, loadMore } = list;
  const lookAhead = usePagedListLookAhead(list);

  // First open, and every new search, starts from the first page.
  useEffect(() => {
    reload(true);
  }, [fetchPage, reload]);

  const openGame = useCallback(
    (eventId: string) => navigation.navigate('EventDetail', { eventId }),
    [navigation],
  );
  // The tournament page lives on the Games tab (as from the Home stats lists).
  const openTournament = useCallback((tournamentId: string) => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('Tournaments', { screen: 'TournamentDetail', params: { tournamentId }, initial: false });
    }
  }, []);

  const searchBox = (
    <TextInput
      value={query}
      onChangeText={setQuery}
      maxLength={SEARCH_MAX}
      placeholder={t('mob.games_list.search_placeholder')}
      placeholderTextColor={colors.textMuted}
      accessibilityLabel={t('mob.games_list.search_a11y')}
      autoCorrect={false}
      returnKeyType="search"
      clearButtonMode="while-editing"
      style={styles.search}
      testID="home-games-search"
    />
  );

  if (list.error && !list.items) {
    return (
      <View style={styles.screen}>
        <View style={styles.searchWrap}>{searchBox}</View>
        <ErrorView message={t('mob.games_list.error')} onRetry={() => reload(true)} />
      </View>
    );
  }

  const windowDays = list.lastPage?.window_days ?? 30;
  return (
    <View style={styles.screen}>
      <View style={styles.searchWrap}>{searchBox}</View>
      {list.items === null ? (
        <View style={styles.pad}>
          <SkeletonRows count={3} testID="home-games-skeleton" />
        </View>
      ) : (
        <FlatList
          testID="home-games-list"
          data={list.items}
          keyExtractor={listItemKey}
          contentContainerStyle={list.items.length === 0 ? styles.emptyContainer : styles.listContainer}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={list.refreshing}
              onRefresh={refresh}
              colors={[colors.primary]}
              progressBackgroundColor={colors.surface}
            />
          }
          {...lookAhead}
          ListEmptyComponent={
            <EmptyState
              title={
                search
                  ? t('mob.games_list.empty_search', { query: search })
                  : t(EMPTY_KEYS[kind], { days: windowDays })
              }
            />
          }
          ListFooterComponent={
            <PagedListFooter
              loadingMore={list.loadingMore}
              moreError={list.moreError}
              onRetry={loadMore}
              errorKey={kind === 'upcoming' ? 'mob.browse.more_error' : 'mob.paging.more_error'}
            />
          }
          renderItem={({ item }) => (
            <ListItemCard
              item={item}
              userId={user?.id}
              showKind={kind === 'upcoming'}
              perfScreen="HomeGamesListScreen"
              onOpenGame={openGame}
              onOpenTournament={openTournament}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  searchWrap: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
  pad: { paddingHorizontal: spacing.md },
  listContainer: { padding: spacing.md, paddingTop: 0 },
  emptyContainer: { flexGrow: 1, padding: spacing.md, paddingTop: 0 },
  search: {
    ...typography.body,
    height: dashSize.touchTarget,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
    borderRadius: radius.full,
    borderWidth: borderWidth.thin,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
  },
});
