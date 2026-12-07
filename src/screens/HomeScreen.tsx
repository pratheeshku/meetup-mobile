/**
 * Home Screen (Shuttlr Home v2).
 *
 * Requirements:
 * 1. HOME SCREEN:
 *    - Top bar: hamburger, app icon + "Shuttlr", bell with unread dot, profile photo.
 *      Greeting on the left; the sport selector at top right BELOW the profile photo
 *      at reduced size (multi-select, filters content, defaults to user skill sports).
 *    - Order: banner carousel with dots, two tab tiles, tab content, Create Game card, bottom menu.
 *    - Banner: 2+ banners auto-rotate at interval_seconds; swipe supported; pause while touched;
 *      if OS reduce-motion setting is on, no auto-advance. 1 banner static. 0 banners shows fallback.
 *      If API fails, use last good cached response, else bundled static fallback asset.
 *      Set accessibilityLabel from alt_text.
 *      Banner with click_url is pressable and opens system browser (re-check https scheme);
 *      without it not pressable. "Ad" tag only when is_sponsored.
 *    - Tab tiles: "Upcoming games" (default) and "My groups" (folder tabs); the selected tab opens into the panel,
 *      accessibilityRole tab with selected state, no chevrons. Content loads on selection and is cached per tab.
 *      Create Game card stays visible on both tabs.
 *      - Upcoming tile count = games in next 7 days; list = next 2 upcoming games, earliest first,
 *        View all goes to Games tab; sport filter applies.
 *      - Groups tile count = active groups; list = 4 of the user's groups at random (priority1-nov23 P1-02), View all goes to Groups tab;
 *        sport filter does not apply.
 *      - Empty state for each tab.
 *    - Game cards and group cards share one layout: left tile (date block, or group logo),
 *      title, details, avatars with +N, count on the right, View game / View group button.
 *      Show member and player photos when photo_url exists, otherwise initials.
 *      Group with no logo shows default group icon. Group owner line: "Owner: <display_name>".
 *      Description max 2 lines.
 *
 * DES-MEETUP-ADDENDUM-priority-changes-nov30 (supersedes the items above where they differ):
 *    - AD-1: Upcoming is the server's 30-day set (admin window) plus unanswered invitations; an invited row carries the
 *      Invited chip and no Join button. View all opens the Upcoming list screen (search, paging).
 *    - AD-6 / AD-12: the second tile is Open Games (`GET /home/public`): open public games in the same window that the
 *      person has no part in and is not invited to; rows like Upcoming without Join. My groups and its random four are
 *      retired. View all opens the Open Games list screen.
 *    - AD-2: the Book a court block is no longer on Home (it is the Book court tab). AD-10: no "Ready to play" text.
 *    - v1.3 AD-16: Upcoming (tile count, preview rows and View all) also holds the person's upcoming tournaments, in one
 *      order with the games (`include=tournaments`); each row carries its Game or Tournament badge and a tap opens the
 *      game or tournament page. No Join or Register button on Home. The tile count is the server's total of that set.
 * 2. MENU (hamburger drawer):
 *    - Drawer with Home, Groups, Tournament teams, Games, Tournaments, About links.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useScrollToTop } from '@react-navigation/native';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { withCorrelationId } from '../api/correlationId';
import { getEvents } from '../api/events';
import {
  BUNDLED_FALLBACK_BANNER,
  getCachedBanners,
  getCachedMenu,
  getHomeBanners,
  getHomeMenu,
  getHomeSummary,
  getPublicGames,
  gameItem,
  getUpcoming,
  listItemKey,
  type HomeBannersResponse,
  type HomeMenuResponse,
  type HomeSummaryResponse,
  type ListItem,
} from '../api/home';
import { getProfile, getProfileSummary, type ProfileSummary } from '../api/profile';
import { getSports } from '../api/sports';
import { useAuth } from '../auth/AuthContext';
import BannerCarousel from '../components/home/BannerCarousel';
import DrawerMenu from '../components/home/DrawerMenu';
import ProfileStatsStrip from '../components/ProfileStatsStrip';
import HomeTabTiles, { panelStyle, type HomeTab } from '../components/home/HomeTabTiles';
import HomeTopBar from '../components/home/HomeTopBar';
import {
  EmptyText,
  InlineError,
  SectionHeader,
  SkeletonRows,
} from '../components/home/SectionParts';
import ListItemCard from '../components/home/ListItemCard';
import { UnifiedGameCard } from '../components/home/UnifiedCard';
import Toast from '../components/Toast';
import { useHomeGreeting, type GreetingTap } from '../hooks/useHomeGreeting';
import { useRefetchOnFocus } from '../hooks/useRefetchOnFocus';
import { useResource } from '../hooks/useResource';
import { useSportFilter } from '../hooks/useSportFilter';
import { refreshUnreadCount, useUnreadBadgeCount } from '../hooks/useUnreadCount';
import { useT } from '../labels/LabelsContext';
import type { AppTabParamList, HomeStackParamList } from '../navigation/types';
import { colors, spacing } from '../theme/tokens';
import type { Event } from '../types/event';
import { getDisplayName, greetingNameFromDisplayName } from '../utils/displayName';
import {
  filteredEmptyMessage,
  getGameBadge,
  HOME_UPCOMING_DEFAULT_ROWS,
  selectGames,
} from '../utils/gameLists';
import { usePerfRender, usePerfScreen } from '../hooks/usePerfScreen';

type Props = CompositeScreenProps<
  NativeStackScreenProps<HomeStackParamList, 'EventsList'>,
  BottomTabScreenProps<AppTabParamList, 'Home'>
>;

export default function HomeScreen({ navigation, route }: Props): React.JSX.Element {
  const { user } = useAuth();
  const t = useT();
  // Greeting AD-15 / AD-17: the line beside the sport selector and where its tap goes.
  const openGreetingTap = useCallback(
    (tap: GreetingTap) => {
      if (tap.kind === 'game') {
        navigation.navigate('EventDetail', { eventId: tap.id });
      } else if (tap.kind === 'tournament') {
        navigation.navigate('Tournaments', {
          screen: 'TournamentDetail',
          params: { tournamentId: tap.id },
          initial: false,
        });
      } else {
        navigation.navigate('CreateGame');
      }
    },
    [navigation],
  );
  // Greeting v1.8 AD-16, AD-23: the local fallback names the person from display_name like the server
  // line does; no name left means null, so the fallback uses its no-name line.
  const greeting = useHomeGreeting({
    firstName: greetingNameFromDisplayName(user?.display_name) || null,
    onOpen: openGreetingTap,
  });
  const { refresh: refreshGreeting } = greeting;
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedTab, setSelectedTab] = useState<HomeTab>('upcoming');
  const [summaryData, setSummaryData] = useState<HomeSummaryResponse | null>(null);
  const [statsSummary, setStatsSummary] = useState<ProfileSummary | null>(null);
  const [menuData, setMenuData] = useState<HomeMenuResponse | null>(null);
  const [persistedBanners, setPersistedBanners] = useState<HomeBannersResponse | null>(null);

  const [liveUpcoming, setLiveUpcoming] = useState<{
    items: ListItem[] | null;
    total: number | null;
    window_days: number;
    status: 'idle' | 'loading' | 'success' | 'error';
    fromUpcomingEndpoint: boolean;
  }>({ items: null, total: null, window_days: 7, status: 'loading', fromUpcomingEndpoint: true });

  // priority-changes-nov30 AD-6: Open Games panel (`GET /home/public`); the server decides the rows and the count.
  const [livePublic, setLivePublic] = useState<{
    items: Event[] | null;
    total: number | null;
    window_days: number | null;
    status: 'idle' | 'loading' | 'success' | 'error';
  }>({ items: null, total: null, window_days: null, status: 'loading' });

  const scrollRef = useRef<ScrollView>(null);
  useScrollToTop(scrollRef);
  const unreadCount = useUnreadBadgeCount();

  // ── Perf: screen timing ────────────────────────────────────────────────────
  // First paint shows the active tab's list (skeleton while that list has no items
  // and is not in the error state).
  const homeIsLoading =
    selectedTab === 'upcoming'
      ? liveUpcoming.items === null && liveUpcoming.status !== 'error'
      : livePublic.items === null && livePublic.status !== 'error';
  usePerfRender('HomeScreen');
  usePerfScreen('HomeScreen', homeIsLoading);

  // Resources (bootstrap data & banners)
  const sports = useResource(options => getSports(options), 'getSports');
  const profile = useResource(options => getProfile(options), 'getProfile');
  const banners = useResource(options => getHomeBanners(options), 'getHomeBanners');

  const { load: loadSports } = sports;
  const { load: loadProfile } = profile;
  const { load: loadBanners } = banners;

  const [isRefreshing, setIsRefreshing] = useState(false);

  // Load cached menu on mount
  useEffect(() => {
    getCachedMenu().then(cached => {
      if (cached) {
        setMenuData(cached);
      }
    });
  }, []);

  // Load cached banners on mount so banners display immediately if cached
  useEffect(() => {
    getCachedBanners().then(cached => {
      if (cached) {
        setPersistedBanners(prev => (prev ? prev : cached));
      }
    });
  }, []);

  // Update persisted banners when banners resource arrives, keeping last real data
  useEffect(() => {
    if (banners.data) {
      setPersistedBanners(prev => {
        const next = banners.data!;
        if (next.banners.length > 0 || next.fallback?.image_url) {
          if (
            prev &&
            prev.banners.length === next.banners.length &&
            prev.banners.every((b, i) => b.id === next.banners[i]?.id) &&
            prev.interval_seconds === next.interval_seconds &&
            prev.fallback?.image_url === next.fallback?.image_url
          ) {
            return prev;
          }
          return next;
        }
        if (prev && prev.banners.length > 0) {
          return prev;
        }
        return next;
      });
    }
  }, [banners.data]);

  // Menu loader: GET /home/menu once per Home load
  const loadMenu = useCallback(async (correlationId?: string) => {
    try {
      const data = await getHomeMenu({ correlationId });
      if (data) {
        setMenuData(data);
      }
    } catch {
      // Handled internally by getHomeMenu falling back to cache
    }
  }, []);

  // Live upcoming games: GET /home/upcoming (AD-8). Total, window_days and capped items.
  // `fresh` (screen focus / app foreground) drops the rows held and shows the loading state
  // until the server answers; a failure shows the error state, never the old rows (AC-10).
  // The request counters keep a slow, older response from overwriting a newer one.
  const upcomingSeqRef = useRef(0);
  const publicSeqRef = useRef(0);
  const userIdRef = useRef(user?.id);
  userIdRef.current = user?.id;

  const loadLiveUpcoming = useCallback(
    async (correlationId?: string, fresh: boolean = false) => {
      const seq = ++upcomingSeqRef.current;
      setLiveUpcoming(prev =>
        fresh
          ? {
              items: null,
              total: null,
              window_days: prev.window_days,
              status: 'loading',
              fromUpcomingEndpoint: prev.fromUpcomingEndpoint,
            }
          : { ...prev, status: 'loading' },
      );
      try {
        let res: { items: ListItem[]; total: number; window_days: number };
        let fromEndpoint = true;
        if (typeof getUpcoming === 'function') {
          try {
            res = await getUpcoming({ correlationId, currentUserId: userIdRef.current });
          } catch {
            fromEndpoint = false;
            const eventsRes = await getEvents(
              { upcoming: true, limit: 100 },
              { correlationId },
            );
            res = {
              items: eventsRes.items.map(gameItem),
              total: eventsRes.total,
              window_days: 7,
            };
          }
        } else {
          fromEndpoint = false;
          const eventsRes = await getEvents(
            { upcoming: true, limit: 100 },
            { correlationId },
          );
          res = {
            items: eventsRes.items.map(gameItem),
            total: eventsRes.total,
            window_days: 7,
          };
        }
        if (seq === upcomingSeqRef.current) {
          setLiveUpcoming({
            items: res.items,
            total: res.total,
            window_days: res.window_days,
            status: 'success',
            fromUpcomingEndpoint: fromEndpoint,
          });
        }
      } catch {
        if (seq === upcomingSeqRef.current) {
          setLiveUpcoming(prev => ({
            ...prev,
            status: prev.items !== null ? 'success' : 'error',
          }));
        }
      }
    },
    [],
  );

  // Open Games (priority-changes-nov30 AD-6): GET /home/public. `fresh` behaves as for Upcoming.
  const loadLivePublic = useCallback(async (correlationId?: string, fresh: boolean = false) => {
    const seq = ++publicSeqRef.current;
    setLivePublic(prev =>
      fresh
        ? { items: null, total: null, window_days: prev.window_days, status: 'loading' }
        : { ...prev, status: 'loading' },
    );
    try {
      const res = await getPublicGames({ correlationId });
      if (seq === publicSeqRef.current) {
        setLivePublic({ items: res.items, total: res.total, window_days: res.window_days, status: 'success' });
      }
    } catch {
      if (seq === publicSeqRef.current) {
        setLivePublic(prev => ({
          ...prev,
          status: prev.items !== null ? 'success' : 'error',
        }));
      }
    }
  }, []);

  // Live summary: GET /home/summary?sports=...
  const loadSummary = useCallback(
    async (selectedSports: string[], correlationId?: string) => {
      try {
        const res = await getHomeSummary(selectedSports, { correlationId });
        setSummaryData(res);
      } catch {
        // Keep old summary data on failure; do not wipe it
      }
    },
    [],
  );

  // Stats strip: GET /users/me/profile-summary. Never blocks Home; on failure the
  // block is hidden silently (no banner).
  const loadStats = useCallback(async (correlationId?: string) => {
    try {
      setStatsSummary(await getProfileSummary({ correlationId }));
    } catch {
      setStatsSummary(null);
    }
  }, []);

  // Sport filter
  const filter = useSportFilter(sports, profile.data?.skill_levels, profile.status !== 'loading');
  const isFiltered = filter.selected.length > 0;
  const filteredEmpty = isFiltered ? filteredEmptyMessage(filter.selected, filter.options, t) : null;

  const selectedSportsRef = useRef(filter.selected);
  selectedSportsRef.current = filter.selected;

  // Dynamic Home endpoints loader (banners, menu, live upcoming, Open Games, summary)
  const loadDynamicHomeData = useCallback(
    (selectedSports: string[], correlationId: string, fresh: boolean) =>
      Promise.all([
        loadBanners(correlationId),
        loadMenu(correlationId),
        loadLiveUpcoming(correlationId, fresh),
        loadLivePublic(correlationId, fresh),
        loadSummary(selectedSports, correlationId),
        loadStats(correlationId),
      ]).then(() => undefined),
    [loadBanners, loadMenu, loadLiveUpcoming, loadLivePublic, loadSummary, loadStats],
  );

  // Bootstrap shared endpoints loader (sports, profile)
  const loadBootstrapData = useCallback(
    (correlationId: string) =>
      Promise.all([
        loadSports(correlationId),
        loadProfile(correlationId),
      ]).then(() => undefined),
    [loadSports, loadProfile],
  );

  // `isFresh`: a screen focus or app foreground, which drops the rows held and shows the
  // loading state until the server answers (AC-10). Pull-to-refresh and the post-create
  // refresh keep the rows loaded in this open. There is no throttle: every focus fetches.
  const executeHomeLoad = useCallback(
    async (options?: { isManualRefresh?: boolean; isBootstrap?: boolean; isFresh?: boolean }) => {
      const isManual = Boolean(options?.isManualRefresh);
      const isBootstrap = Boolean(options?.isBootstrap);
      const isFresh = Boolean(options?.isFresh);

      await withCorrelationId(async correlationId => {
        // Never awaited: Home and pull to refresh never wait for the greeting (AD-15).
        refreshGreeting(correlationId);
        const promises: Promise<unknown>[] = [
          loadDynamicHomeData(selectedSportsRef.current, correlationId, isFresh),
        ];
        if (isBootstrap || isManual) {
          promises.push(loadBootstrapData(correlationId));
        }
        await Promise.all(promises);
      });
    },
    [loadDynamicHomeData, loadBootstrapData, refreshGreeting],
  );

  // Fetch on every focus (the first included) and when the app returns to the foreground
  // while Home is the focused screen (AC-10). Sports and profile load on the first call only.
  const bootstrappedRef = useRef(false);
  const loadOnOpen = useCallback(() => {
    const isBootstrap = !bootstrappedRef.current;
    bootstrappedRef.current = true;
    refreshUnreadCount();
    executeHomeLoad({ isBootstrap, isFresh: true });
  }, [executeHomeLoad]);
  useRefetchOnFocus(navigation, loadOnOpen);

  // Re-fetch live summary only when sport filter selection changes (upcoming has no sport filter per AD-8)
  const selectedSportsKey = filter.selected.slice().sort().join(',');
  const lastSportsKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (lastSportsKeyRef.current === null) {
      lastSportsKeyRef.current = selectedSportsKey;
      return;
    }
    if (lastSportsKeyRef.current === selectedSportsKey) {
      return;
    }
    lastSportsKeyRef.current = selectedSportsKey;
    withCorrelationId(correlationId =>
      loadSummary(filter.selected, correlationId),
    );
  }, [selectedSportsKey, filter.selected, loadSummary]);

  // Handle route params refreshKey & toast
  const refreshKey = route.params?.refreshKey;
  const successMessage = route.params?.successMessage;
  const lastRefreshKey = useRef(refreshKey);
  useEffect(() => {
    if (refreshKey !== undefined && refreshKey !== lastRefreshKey.current) {
      lastRefreshKey.current = refreshKey;
      executeHomeLoad({ isManualRefresh: true, isBootstrap: false });
    }
  }, [refreshKey, executeHomeLoad]);

  const lastToastKey = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (successMessage && refreshKey !== undefined && refreshKey !== lastToastKey.current) {
      lastToastKey.current = refreshKey;
      setToastMessage(successMessage);
    }
  }, [refreshKey, successMessage]);

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await executeHomeLoad({ isManualRefresh: true, isBootstrap: true });
    } finally {
      setIsRefreshing(false);
    }
  }, [executeHomeLoad]);

  // Resolved counts: live summary data preferred, live items length fallback on failure
  // Resolved counts: live upcoming total preferred (AD-8), summary fallback, local items fallback
  // The rows: qualifying upcoming games returned directly from GET /home/upcoming
  const displayedUpcoming = useMemo(() => {
    if (!liveUpcoming.items) {
      return null;
    }
    if (liveUpcoming.fromUpcomingEndpoint) {
      // app-update-prompt §9 AD-U1: the rows are what GET /home/upcoming returns; the admin "Games shown" setting
      // sizes the list on the server, so the app no longer cuts it.
      return liveUpcoming.items;
    }
    const events = liveUpcoming.items.flatMap(item => (item.kind === 'game' ? [item.event] : []));
    return selectGames(events, 'all', {
      userId: user?.id,
      sportKeys: filter.selected,
    })
      .slice(0, HOME_UPCOMING_DEFAULT_ROWS)
      .map(gameItem);
  }, [liveUpcoming.items, liveUpcoming.fromUpcomingEndpoint, user?.id, filter.selected]);

  // v1.3 AD-16: the summary's `upcoming_total` (games and tournaments) when the Upcoming read has no total yet.
  const upcomingCount = liveUpcoming.fromUpcomingEndpoint
    ? liveUpcoming.total ??
      summaryData?.upcoming_total ??
      summaryData?.upcoming_games_this_week ??
      (displayedUpcoming ? displayedUpcoming.length : null)
    : summaryData?.upcoming_games_this_week ??
      (displayedUpcoming ? displayedUpcoming.length : null);
  const publicCount = livePublic.total;

  const isUpcomingLoading =
    liveUpcoming.status === 'loading' && displayedUpcoming === null;

  const upcomingError =
    liveUpcoming.status === 'error' && displayedUpcoming === null;

  const displayedPublic = livePublic.items;
  const isPublicLoading = livePublic.status === 'loading' && displayedPublic === null;
  const publicError = livePublic.status === 'error' && displayedPublic === null;

  const retryUpcoming = useCallback(() => {
    withCorrelationId(correlationId =>
      loadLiveUpcoming(correlationId),
    );
  }, [loadLiveUpcoming]);

  const retryPublic = useCallback(() => {
    withCorrelationId(correlationId =>
      loadLivePublic(correlationId),
    );
  }, [loadLivePublic]);

  const openEvent = useCallback(
    (event: Event) => navigation.navigate('EventDetail', { eventId: event.id }),
    [navigation],
  );
  const openGameId = useCallback(
    (eventId: string) => navigation.navigate('EventDetail', { eventId }),
    [navigation],
  );
  // The tournament page lives on the Games tab.
  const openTournament = useCallback(
    (tournamentId: string) =>
      navigation.navigate('Tournaments', {
        screen: 'TournamentDetail',
        params: { tournamentId },
        initial: false,
      }),
    [navigation],
  );

  // priority-changes-nov30 AD-7: View all opens the full list of the panel's own definition.
  const openAllUpcoming = useCallback(() => {
    navigation.navigate('HomeGamesList', { kind: 'upcoming' });
  }, [navigation]);

  const openAllPublic = useCallback(() => {
    navigation.navigate('HomeGamesList', { kind: 'public' });
  }, [navigation]);

  // Banner data: preferred from persisted/cached, fallback to resource data
  const bannerList = persistedBanners?.banners ?? (banners.data?.banners ?? []);
  const bannerFallback =
    persistedBanners?.fallback ?? (banners.data?.fallback ?? BUNDLED_FALLBACK_BANNER.fallback);
  const intervalSec =
    persistedBanners?.interval_seconds ?? (banners.data?.interval_seconds ?? 5);

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scrollRef}
        style={styles.screen}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        {/* Top bar & greeting with compact sport selector */}
        <HomeTopBar
          name={getDisplayName(user)}
          photoUrl={profile.data?.avatar_url}
          unreadCount={unreadCount}
          onHamburgerPress={() => setIsDrawerOpen(true)}
          onBellPress={() => navigation.navigate('NotificationHistory')}
          onProfilePress={() => navigation.navigate('Profile', { screen: 'ProfileHome' })}
          sportOptions={filter.options}
          selectedSports={filter.selected}
          onToggleSport={filter.toggle}
          isLoadingSports={filter.isLoading}
          greeting={greeting.view}
          onGreetingPress={greeting.press}
        />

        {/* Banner carousel with dots */}
        <BannerCarousel
          banners={bannerList}
          fallback={bannerFallback}
          intervalSeconds={intervalSec}
        />

        {/* Profile stats strip (renders when data arrives; hidden on failure) */}
        {statsSummary ? (
          <View style={styles.statsSection}>
            <ProfileStatsStrip
              gamesPlayed={statsSummary.games_played ?? 0}
              gamesHosted={statsSummary.games_hosted ?? 0}
              groupsCount={statsSummary.groups_count ?? 0}
              gamesWon={statsSummary.games_won}
              onPressPlayed={() => navigation.navigate('StatGames', { stat: 'played' })}
              onPressWon={() => navigation.navigate('StatGames', { stat: 'won' })}
              onPressHosted={() => navigation.navigate('StatGames', { stat: 'hosted' })}
              onPressGroups={() => navigation.navigate('Groups', { screen: 'GroupsList' })}
            />
          </View>
        ) : null}

        {/* Folder tabs: Upcoming games & Open Games (the tiles are the tabs) */}
        <HomeTabTiles
          selectedTab={selectedTab}
          onSelectTab={setSelectedTab}
          upcomingCount={upcomingCount}
          upcomingWindowDays={liveUpcoming.window_days}
          publicCount={publicCount}
          publicWindowDays={livePublic.window_days ?? liveUpcoming.window_days}
        />

        {/* Tab Content (cached per tab) */}
        {selectedTab === 'upcoming' ? (
          <View style={panelStyle('upcoming')} testID="upcoming-games-tab-content">
            <SectionHeader
              title={t('mob.home.tab_upcoming')}
              hideTitle
              onViewAll={openAllUpcoming}
              variant="panel"
            />

            {upcomingError ? (
              <InlineError message={t('mob.dashboard.games_error')} onRetry={retryUpcoming} />
            ) : isUpcomingLoading || !displayedUpcoming ? (
              <SkeletonRows count={2} />
            ) : displayedUpcoming.length === 0 ? (
              <EmptyText>
                {liveUpcoming.fromUpcomingEndpoint
                  ? t('mob.closure.upcoming_empty', { days: liveUpcoming.window_days })
                  : filteredEmpty ?? t('mob.home.upcoming_empty')}
              </EmptyText>
            ) : (
              displayedUpcoming.map(item => (
                <ListItemCard
                  key={listItemKey(item)}
                  item={item}
                  userId={user?.id}
                  showKind
                  perfScreen="HomeScreen"
                  onOpenGame={openGameId}
                  onOpenTournament={openTournament}
                />
              ))
            )}
          </View>
        ) : (
          <View style={panelStyle('public')} testID="public-games-tab-content">
            <SectionHeader
              title={t('mob.home.tab_public')}
              hideTitle
              onViewAll={openAllPublic}
              variant="panel"
            />

            {publicError ? (
              <InlineError message={t('mob.home.public_error')} onRetry={retryPublic} />
            ) : isPublicLoading || !displayedPublic ? (
              <SkeletonRows count={2} />
            ) : displayedPublic.length === 0 ? (
              <EmptyText>
                {t('mob.home.public_empty', { days: livePublic.window_days ?? liveUpcoming.window_days })}
              </EmptyText>
            ) : (
              displayedPublic.map(event => (
                <UnifiedGameCard
                  key={event.id}
                  event={event}
                  badge={getGameBadge(event, user?.id)}
                  perfScreen="HomeScreen"
                  onPress={() => openEvent(event)}
                />
              ))
            )}
          </View>
        )}      </ScrollView>

      {/* Hamburger Drawer Menu */}
      <DrawerMenu
        visible={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        user={user}
        avatarUrl={profile.data?.avatar_url}
        menuData={
          menuData
            ? {
                ...menuData,
                upcoming_games: liveUpcoming.total ?? menuData.upcoming_games,
              }
            : null
        }
        currentScreen="Home"
        onNavigateHome={() => {
          scrollRef.current?.scrollTo({ y: 0, animated: true });
        }}
        onNavigateGroups={() => {
          navigation.navigate('Groups', { screen: 'GroupsList' });
        }}
        onNavigateTournamentTeams={() => {
          navigation.navigate('Groups', { screen: 'TournamentTeams' });
        }}
        onNavigateGames={() => {
          navigation.navigate('Tournaments', {
            screen: 'TournamentsList',
            params: { scope: 'all', entryKey: Date.now(), segment: 'games' },
          });
        }}
        onNavigateTournaments={() => {
          navigation.navigate('Tournaments', {
            screen: 'TournamentsList',
            params: { segment: 'tournaments', entryKey: Date.now() },
          });
        }}
        onNavigateProfile={() => {
          navigation.navigate('Profile', { screen: 'ProfileHome' });
        }}
      />

      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  screen: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    paddingBottom: spacing.lg,
  },
  statsSection: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
});
