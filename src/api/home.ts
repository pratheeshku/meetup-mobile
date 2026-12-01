/**
 * Home API (Shuttlr Home v2 backend contract).
 *
 * Endpoints (built in parallel):
 * - GET /home/banners (authenticated)
 * - GET /home/summary (authenticated, query param sports)
 *
 * Caching:
 * If /home/banners fails, returns last good response from AsyncStorage cache
 * (`@meetup/home_banners_cache`), or bundled fallback banner data if no cache exists.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import appConfig from '../../config/appConfig.json';
import { apiClient } from './client';
import type { Event } from '../types/event';
import { type EventApiItem, mapEventApiItem } from './events';
import { mapTournamentApiItem, type TournamentApiItem } from './tournaments';
import type { CourtProvider, Tournament } from '../types/tournament';
import { FIRST_PAGE_SIZE } from '../utils/paging';

export interface BannerItem {
  id: string;
  image_url: string;
  alt_text: string;
  click_url: string | null;
  is_sponsored: boolean;
}

export interface BannerFallback {
  image_url: string | null;
  alt_text: string;
  click_url: string | null;
  is_sponsored: boolean;
}

export interface HomeBannersResponse {
  interval_seconds: number;
  banners: BannerItem[];
  fallback: BannerFallback;
}

export interface HomeSummaryResponse {
  upcoming_games_this_week: number;
  active_groups: number;
  /** priority-changes-nov30 v1.3 AD-16: games and tournaments in the Upcoming set; absent on older servers. */
  upcoming_total?: number;
}

export interface HomeMenuLinks {
  about_url: string | null;
  privacy_url: string | null;
  terms_url: string | null;
  help_url: string | null;
}

export interface HomeMenuResponse {
  links: HomeMenuLinks;
  active_groups: number;
  upcoming_games: number;
}

interface RequestOptions {
  correlationId?: string;
}

export const BANNERS_CACHE_KEY = '@meetup/home_banners_cache';
export const MENU_CACHE_KEY = '@meetup/home_menu_cache';
export const LEGAL_LINKS_CACHE_KEY = '@meetup/legal_links_cache';

export const BANNERS_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const MENU_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const LEGAL_LINKS_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface CacheEnvelope<T> {
  savedAt: number;
  data: T;
}

export const BUNDLED_FALLBACK_BANNER: HomeBannersResponse = {
  interval_seconds: 5,
  banners: [],
  fallback: {
    image_url: null,
    alt_text: `Welcome to ${appConfig.appName} — Play together`,
    click_url: null,
    is_sponsored: false,
  },
};

export async function getCachedBanners(): Promise<HomeBannersResponse | null> {
  try {
    const raw = await AsyncStorage.getItem(BANNERS_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.savedAt !== 'number' || !parsed.data) {
      // Old format without savedAt counts as expired
      return null;
    }
    const age = Date.now() - parsed.savedAt;
    if (age > BANNERS_CACHE_TTL_MS || age < 0) {
      return null;
    }
    return parsed.data as HomeBannersResponse;
  } catch {
    return null;
  }
}

export async function setCachedBanners(data: HomeBannersResponse): Promise<void> {
  try {
    const envelope: CacheEnvelope<HomeBannersResponse> = {
      savedAt: Date.now(),
      data,
    };
    await AsyncStorage.setItem(BANNERS_CACHE_KEY, JSON.stringify(envelope));
  } catch {
    // Non-blocking cache write failure
  }
}

export async function getHomeBanners(options?: RequestOptions): Promise<HomeBannersResponse> {
  try {
    const { data } = await apiClient.get<HomeBannersResponse>('/home/banners', {
      correlationId: options?.correlationId,
    });
    if (data && Array.isArray(data.banners)) {
      await setCachedBanners(data);
      return data;
    }
    throw new Error('Invalid banners response');
  } catch {
    const cached = await getCachedBanners();
    if (cached) {
      return cached;
    }
    return BUNDLED_FALLBACK_BANNER;
  }
}

export async function getHomeSummary(
  sports?: string[],
  options?: RequestOptions,
): Promise<HomeSummaryResponse> {
  const params: Record<string, string> = {};
  if (sports && sports.length > 0) {
    params.sports = sports.join(',');
  }
  const { data } = await apiClient.get<HomeSummaryResponse>('/home/summary', {
    params,
    correlationId: options?.correlationId,
  });
  return data;
}

export async function getCachedMenu(): Promise<HomeMenuResponse | null> {
  try {
    const raw = await AsyncStorage.getItem(MENU_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.savedAt !== 'number' || !parsed.data) {
      // Old format without savedAt counts as expired
      return null;
    }
    const age = Date.now() - parsed.savedAt;
    if (age > MENU_CACHE_TTL_MS || age < 0) {
      return null;
    }
    return parsed.data as HomeMenuResponse;
  } catch {
    return null;
  }
}

export async function setCachedMenu(data: HomeMenuResponse): Promise<void> {
  try {
    const envelope: CacheEnvelope<HomeMenuResponse> = {
      savedAt: Date.now(),
      data,
    };
    await AsyncStorage.setItem(MENU_CACHE_KEY, JSON.stringify(envelope));
  } catch {
    // Non-blocking cache write failure
  }
}

export async function getHomeMenu(options?: RequestOptions): Promise<HomeMenuResponse | null> {
  try {
    const { data } = await apiClient.get<HomeMenuResponse>('/home/menu', {
      correlationId: options?.correlationId,
    });
    if (data && typeof data.active_groups === 'number') {
      await setCachedMenu(data);
      return data;
    }
    throw new Error('Invalid menu response');
  } catch {
    return await getCachedMenu();
  }
}

export interface LegalLinksResponse {
  terms_url: string;
  privacy_url: string;
  terms_version?: string;
}

export async function getCachedLegalLinks(): Promise<LegalLinksResponse | null> {
  try {
    const raw = await AsyncStorage.getItem(LEGAL_LINKS_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.savedAt !== 'number' || !parsed.data) {
      // Old format without savedAt counts as expired
      return null;
    }
    const age = Date.now() - parsed.savedAt;
    if (age > LEGAL_LINKS_CACHE_TTL_MS || age < 0) {
      return null;
    }
    return parsed.data as LegalLinksResponse;
  } catch {
    return null;
  }
}

export async function setCachedLegalLinks(data: LegalLinksResponse): Promise<void> {
  try {
    const envelope: CacheEnvelope<LegalLinksResponse> = {
      savedAt: Date.now(),
      data,
    };
    await AsyncStorage.setItem(LEGAL_LINKS_CACHE_KEY, JSON.stringify(envelope));
  } catch {
    // Non-blocking cache write failure
  }
}

/**
 * Public legal links endpoint (DES-MEETUP-ADDENDUM-social-login AD-9).
 * Returns terms_url, privacy_url, and terms_version.
 * Caches in AsyncStorage with a 7-day maximum age; uses the cache only when the live call fails.
 */
export async function getLegalLinks(options?: RequestOptions): Promise<LegalLinksResponse | null> {
  try {
    const { data } = await apiClient.get<LegalLinksResponse>('/home/legal-links', {
      correlationId: options?.correlationId,
    });
    if (data && (typeof data.terms_url === 'string' || typeof data.privacy_url === 'string')) {
      await setCachedLegalLinks(data);
      return data;
    }
    throw new Error('Invalid legal links response');
  } catch {
    return await getCachedLegalLinks();
  }
}

/**
 * Helper to get the active terms version:
 * Returns the version from the live or cached legal-links response;
 * if none is available or it is empty, returns appConfig.json terms_version as the offline default.
 */
export async function getTermsVersion(options?: RequestOptions): Promise<string> {
  try {
    const links = await getLegalLinks(options);
    if (links?.terms_version && links.terms_version.trim().length > 0) {
      return links.terms_version.trim();
    }
  } catch {
    // Non-blocking fallback
  }
  return (appConfig as { terms_version?: string }).terms_version || '';
}

/**
 * One row of a list that holds games and tournaments (priority-changes-nov30 v1.3 AD-13, AD-16): the server sends
 * flat rows with a top-level `kind` and the row shape of that kind. A row without `kind` is a game (servers and
 * calls from before v1.3).
 */
export type ListItem =
  | { kind: 'game'; id: string; event: Event }
  | { kind: 'tournament'; id: string; tournament: Tournament; isInvited: boolean };

type ListItemWire = EventApiItem & { kind?: string };

export function mapListItem(raw: ListItemWire, currentUserId?: string): ListItem {
  if (raw?.kind === 'tournament') {
    const tournamentRaw = raw as unknown as TournamentApiItem & { is_invited?: boolean | null };
    return {
      kind: 'tournament',
      id: tournamentRaw.id,
      tournament: mapTournamentApiItem(tournamentRaw, currentUserId),
      isInvited: tournamentRaw.is_invited === true,
    };
  }
  const event = mapEventApiItem(raw);
  return { kind: 'game', id: event.id, event };
}

/** A game row as a list row (lists that hold games only). */
export function gameItem(event: Event): ListItem {
  return { kind: 'game', id: event.id, event };
}

/** Stable key for a mixed list: a game and a tournament may share an id. */
export function listItemKey(item: ListItem): string {
  return `${item.kind}-${item.id}`;
}

export interface HomeUpcomingResponse {
  total: number;
  window_days: number;
  items: ListItem[];
}

/** `GET /home/public` (games only). */
export interface HomeGamesResponse {
  total: number;
  window_days: number;
  items: Event[];
}

/** Optional paging and search of `GET /home/upcoming` and `GET /home/public` (priority-changes-nov30 AD-8). */
export interface HomeListPageParams {
  /** Title search, 1-100 characters; blank is not sent. */
  q?: string;
  /** 1-50. */
  limit?: number;
  cursor?: string | null;
}

export interface HomeListPage extends HomeUpcomingResponse {
  /** Null at the end of the list. */
  next_cursor: string | null;
}

export type HomeGamesKind = 'upcoming' | 'public';

const HOME_LIST_PATH: Record<HomeGamesKind, string> = {
  upcoming: '/home/upcoming',
  public: '/home/public',
};

type HomeListWire = { total: number; window_days: number; items: ListItemWire[]; next_cursor?: string | null };

function mapHomeList(data: HomeListWire, currentUserId?: string): HomeUpcomingResponse {
  return {
    total: data.total,
    window_days: data.window_days,
    items: Array.isArray(data.items) ? data.items.map(raw => mapListItem(raw, currentUserId)) : [],
  };
}

/**
 * Upcoming (DES-MEETUP-ADDENDUM-closure-report AD-8, DES-MEETUP-ADDENDUM-dashboard AD-20). Server-computed rolling
 * window. No sport filtering. Since priority-changes-nov30 AD-1 the set also holds games the caller is invited to and
 * has not answered (`is_invited`); since v1.3 AD-16 the app sends `include=tournaments`, so `total` and `items` cover
 * the caller's upcoming tournaments too, in one order with the games.
 */
export async function getUpcoming(
  options?: RequestOptions & { currentUserId?: string },
): Promise<HomeUpcomingResponse> {
  const { data } = await apiClient.get<HomeListWire>('/home/upcoming', {
    params: { include: 'tournaments' },
    correlationId: options?.correlationId,
  });
  return mapHomeList(data, options?.currentUserId);
}

/**
 * `GET /home/public` (priority-changes-nov30 AD-6): open public games in the Upcoming window that the caller has no
 * part in and is not invited to. Games only (AD-16). The server decides the set and the count.
 */
export async function getPublicGames(options?: RequestOptions): Promise<HomeGamesResponse> {
  const { data } = await apiClient.get<{ total: number; window_days: number; items: EventApiItem[] }>('/home/public', {
    correlationId: options?.correlationId,
  });
  return {
    total: data.total,
    window_days: data.window_days,
    items: Array.isArray(data.items) ? data.items.map(mapEventApiItem) : [],
  };
}

/**
 * One page of the Upcoming or Open Games View all list (priority-changes-nov30 AD-7, AD-8). Always sends `limit`, so
 * the server answers with a page and `next_cursor`; `total` counts every row matching `q`. Upcoming sends
 * `include=tournaments` (v1.3 AD-16); Open Games stays games only.
 */
export async function getHomeGamesPage(
  kind: HomeGamesKind,
  params: HomeListPageParams,
  options?: RequestOptions & { currentUserId?: string },
): Promise<HomeListPage> {
  const query: Record<string, string | number> = { limit: params.limit ?? FIRST_PAGE_SIZE };
  if (kind === 'upcoming') {
    query.include = 'tournaments';
  }
  const q = params.q?.trim();
  if (q) {
    query.q = q;
  }
  if (params.cursor) {
    query.cursor = params.cursor;
  }
  const { data } = await apiClient.get<HomeListWire>(HOME_LIST_PATH[kind], {
    params: query,
    correlationId: options?.correlationId,
  });
  return {
    ...mapHomeList(data, options?.currentUserId),
    next_cursor: typeof data.next_cursor === 'string' && data.next_cursor ? data.next_cursor : null,
  };
}

/** `GET /home/browse` type switch (priority-changes-nov30 v1.3 AD-13). */
export type BrowseType = 'all' | 'games' | 'tournaments';
export type BrowseScope = 'mine' | 'public' | 'all';

export interface BrowseParams {
  type: BrowseType;
  scope: BrowseScope;
  view: 'active' | 'all';
  sports?: string[];
  /** Title search, 1-100 characters; blank is not sent. */
  q?: string;
  /** 1-50. */
  limit: number;
  cursor?: string | null;
}

export interface BrowsePage {
  items: ListItem[];
  /** Null at the end of the list. */
  next_cursor: string | null;
  /**
   * AD-17: the sport keys with at least one row for this type, scope and view. Sent on a first page only; null when
   * the answer does not carry it (a later page, or a server without the field).
   */
  sports_available: string[] | null;
}

/**
 * `GET /home/browse` (priority-changes-nov30 v1.3 AD-13, AD-17): one page of the Games list over games and
 * tournaments. The server applies type, scope, view, sports and search to both kinds and orders the rows; the app
 * shows them as they come and never filters or merges them.
 */
export async function getBrowsePage(
  params: BrowseParams,
  options?: RequestOptions & { currentUserId?: string },
): Promise<BrowsePage> {
  const query: Record<string, string | number> = {
    type: params.type,
    scope: params.scope,
    view: params.view,
    limit: params.limit,
  };
  if (params.sports && params.sports.length > 0) {
    query.sports = params.sports.join(',');
  }
  const q = params.q?.trim();
  if (q) {
    query.q = q;
  }
  if (params.cursor) {
    query.cursor = params.cursor;
  }
  const { data } = await apiClient.get<{
    items?: ListItemWire[];
    next_cursor?: string | null;
    sports_available?: unknown;
  }>('/home/browse', {
    params: query,
    correlationId: options?.correlationId,
  });
  const available = data?.sports_available;
  return {
    items: Array.isArray(data?.items) ? data.items.map(raw => mapListItem(raw, options?.currentUserId)) : [],
    next_cursor: typeof data?.next_cursor === 'string' && data.next_cursor ? data.next_cursor : null,
    sports_available: Array.isArray(available)
      ? available.filter((key): key is string => typeof key === 'string')
      : null,
  };
}

/**
 * `GET /home/court-booking` (tournament-experience AD-T2, te-b1): the active booking providers in order. An empty list
 * means the Home block and the tournament Overview block are not rendered. A failed call also renders nothing (no
 * cache: the block is optional and carries no user data). Items without an https link are dropped here.
 */
export async function getCourtBooking(options?: RequestOptions): Promise<CourtProvider[]> {
  const { data } = await apiClient.get<{ items?: CourtProvider[] }>('/home/court-booking', {
    correlationId: options?.correlationId,
  });
  const items = Array.isArray(data?.items) ? data.items : [];
  return items
    .filter(item => item && typeof item.booking_url === 'string' && /^https:\/\/\S+$/.test(item.booking_url))
    .map((item): CourtProvider => ({ ...item, logo_display: item.logo_display === 'full' ? 'full' : 'cropped' }));
}
