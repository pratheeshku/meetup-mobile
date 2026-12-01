/**
 * Cursor paging for a list screen (DES-MEETUP-ADDENDUM-priority-changes-nov30 AD-8).
 *
 * - `reload(fresh)` starts again from the first page. `fresh` drops the rows held and shows the loading state (a
 *   focus, or a change of scope, view, sport or search); otherwise the rows stay until the answer arrives
 *   (pull to refresh).
 * - `loadMore()` asks for the next page as the person nears the end of the list. A failure keeps the rows already
 *   shown and sets `moreError`, so the footer can offer Retry (which calls `loadMore` again).
 * - The cursor is opaque: it is passed back exactly as the server sent it and never read.
 * - A request counter drops an answer that arrives after a newer reload, so an old page never lands in a new list.
 * - v1.3 AD-8: the first page asks for 8 rows and each later page for 6 (`limit` is passed to `fetchPage`).
 *   `usePagedListLookAhead` asks for the next page once 3 or fewer loaded rows remain below the visible part of the
 *   list, and at once while the rows do not fill the screen. One page request is in flight per list at a time, and a
 *   failed page is not retried on its own (the footer's Retry does that).
 * Each page is its own user action and gets its own correlation id.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ViewToken } from 'react-native';

import { withCorrelationId } from '../api/correlationId';
import { pageLimit, shouldLookAhead } from '../utils/paging';

export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

export type FetchPage<T, P extends Page<T>> = (cursor: string | null, correlationId: string, limit: number) => Promise<P>;

export interface PagedList<T, P extends Page<T>> {
  /** Null until the first page arrives (or after a fresh reload). */
  items: T[] | null;
  /** The last page received, for extra fields such as `total`. */
  lastPage: P | null;
  /** True when the first page failed and there are no rows to show. */
  error: boolean;
  loadingFirst: boolean;
  loadingMore: boolean;
  moreError: boolean;
  refreshing: boolean;
  hasMore: boolean;
  reload: (fresh?: boolean) => Promise<void>;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
}

export function usePagedList<T, P extends Page<T> = Page<T>>(fetchPage: FetchPage<T, P>): PagedList<T, P> {
  const [items, setItems] = useState<T[] | null>(null);
  const [lastPage, setLastPage] = useState<P | null>(null);
  const [error, setError] = useState(false);
  const [loadingFirst, setLoadingFirst] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);

  const seq = useRef(0);
  const moreInFlight = useRef(false);
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;
  const cursorRef = useRef<string | null>(null);
  cursorRef.current = cursor;
  const hasRowsRef = useRef(false);
  hasRowsRef.current = items !== null;

  const firstPage = useCallback(async (fresh: boolean, isRefresh: boolean) => {
    const mine = ++seq.current;
    moreInFlight.current = false;
    setLoadingMore(false);
    setMoreError(false);
    setError(false);
    if (fresh) {
      setItems(null);
      setLastPage(null);
      setCursor(null);
    }
    if (isRefresh) {
      setRefreshing(true);
    }
    setLoadingFirst(true);
    try {
      const page = await withCorrelationId(correlationId => fetchRef.current(null, correlationId, pageLimit(null)));
      if (mine === seq.current) {
        setItems(page.items);
        setLastPage(page);
        setCursor(page.next_cursor);
      }
    } catch {
      if (mine === seq.current) {
        if (fresh || !hasRowsRef.current) {
          setItems(null);
          setError(true);
        }
      }
    } finally {
      if (mine === seq.current) {
        setLoadingFirst(false);
        setRefreshing(false);
      }
    }
  }, []);

  const reload = useCallback((fresh: boolean = true) => firstPage(fresh, false), [firstPage]);
  const refresh = useCallback(() => firstPage(false, true), [firstPage]);

  const loadMore = useCallback(async () => {
    const next = cursorRef.current;
    if (!next || moreInFlight.current || !hasRowsRef.current) {
      return;
    }
    const mine = seq.current;
    moreInFlight.current = true;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const page = await withCorrelationId(correlationId => fetchRef.current(next, correlationId, pageLimit(next)));
      if (mine === seq.current) {
        setItems(prev => [...(prev ?? []), ...page.items]);
        setLastPage(page);
        setCursor(page.next_cursor);
      }
    } catch {
      if (mine === seq.current) {
        setMoreError(true);
      }
    } finally {
      if (mine === seq.current) {
        moreInFlight.current = false;
        setLoadingMore(false);
      }
    }
  }, []);

  return {
    items,
    lastPage,
    error,
    loadingFirst,
    loadingMore,
    moreError,
    refreshing,
    hasMore: cursor !== null,
    reload,
    refresh,
    loadMore,
  };
}

const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 1 };

export interface LookAheadProps {
  onViewableItemsChanged: (info: { viewableItems: ViewToken[] }) => void;
  viewabilityConfig: typeof VIEWABILITY_CONFIG;
  onEndReached: () => void;
  onEndReachedThreshold: number;
}

/**
 * FlatList props for the v1.3 look-ahead (AD-8): spread them on the list that shows `list.items`. The end-reached
 * call stays as a backstop for the last rows.
 */
export function usePagedListLookAhead<T, P extends Page<T>>(list: PagedList<T, P>): LookAheadProps {
  const lastVisible = useRef(-1);
  const state = useRef(list);
  state.current = list;

  const check = useCallback(() => {
    const current = state.current;
    if (!current.items || !current.hasMore || current.moreError || current.loadingMore) {
      return;
    }
    if (shouldLookAhead(current.items.length, lastVisible.current)) {
      current.loadMore();
    }
  }, []);

  // FlatList does not accept a new viewability callback after mount, so this one stays the same and reads refs.
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    lastVisible.current = viewableItems.reduce(
      (max, token) => (typeof token.index === 'number' && token.index > max ? token.index : max),
      -1,
    );
    check();
  }).current;

  const rows = list.items?.length ?? -1;
  if (list.items === null) {
    lastVisible.current = -1;
  }
  // A page that arrives while the screen is not yet filled asks for the next one straight away.
  useEffect(() => {
    check();
  }, [rows, list.loadingMore, list.hasMore, check]);

  const onEndReached = useCallback(() => {
    if (!state.current.moreError) {
      state.current.loadMore();
    }
  }, []);

  return {
    onViewableItemsChanged,
    viewabilityConfig: VIEWABILITY_CONFIG,
    onEndReached,
    onEndReachedThreshold: 0.5,
  };
}
