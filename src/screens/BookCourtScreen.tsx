/**
 * Book court tab (DES-MEETUP-ADDENDUM-priority-changes-nov30 AD-5; also the "court booking View all" of PC-09).
 * No board (D-1): it reuses the court booking card and the StatGames search box.
 *
 * Every active provider from `GET /home/court-booking`, in admin order, as the existing court booking rows (logo, name,
 * description, Book opening the provider's https link outside the app). The search box filters by provider name on the
 * device: the list is complete and small. An empty state shows when no provider is active; the tab stays. Each provider's
 * `logo_display` decides a cropped or a full logo. The list reloads on every focus and on pull to refresh.
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { withCorrelationId } from '../api/correlationId';
import { getCourtBooking } from '../api/home';
import EmptyState from '../components/EmptyState';
import ErrorView from '../components/ErrorView';
import LoadingView from '../components/LoadingView';
import { CourtBookingFooter, CourtBookingHeader, CourtProviderRow } from '../components/court/CourtBookingBlock';
import { useRefetchOnFocus } from '../hooks/useRefetchOnFocus';
import { useT } from '../labels/LabelsContext';
import type { BookCourtStackParamList } from '../navigation/types';
import { dash, dashRadius, dashSize } from '../theme/dashboardTheme';
import { borderWidth, colors, radius, spacing, typography } from '../theme/tokens';
import type { CourtProvider } from '../types/tournament';

type Props = NativeStackScreenProps<BookCourtStackParamList, 'BookCourtHome'>;

const SEARCH_MAX = 100;

/** Case-insensitive name match; a blank query keeps every provider. */
export function filterProviders(providers: readonly CourtProvider[], query: string): CourtProvider[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return [...providers];
  }
  return providers.filter(provider => provider.name.toLowerCase().includes(needle));
}

export default function BookCourtScreen({ navigation }: Props): React.JSX.Element {
  const t = useT();
  const [providers, setProviders] = useState<CourtProvider[] | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const seq = useRef(0);

  const load = useCallback(async (isRefresh: boolean) => {
    const mine = ++seq.current;
    if (isRefresh) {
      setRefreshing(true);
    }
    setError(false);
    try {
      const items = await withCorrelationId(correlationId => getCourtBooking({ correlationId }));
      if (mine === seq.current) {
        setProviders(items);
      }
    } catch {
      if (mine === seq.current) {
        setError(true);
      }
    } finally {
      if (mine === seq.current) {
        setRefreshing(false);
      }
    }
  }, []);

  useRefetchOnFocus(
    navigation,
    useCallback(() => {
      load(false);
    }, [load]),
  );

  const shown = useMemo(() => (providers ? filterProviders(providers, query) : null), [providers, query]);

  if (providers === null && error) {
    return <ErrorView message={t('mob.court_page.error')} onRetry={() => load(false)} />;
  }
  if (providers === null || shown === null) {
    return <LoadingView />;
  }

  const trimmed = query.trim();
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => load(true)}
          colors={[colors.primary]}
          progressBackgroundColor={colors.surface}
        />
      }
      testID="book-court-screen"
    >
      {providers.length > 0 ? (
        <TextInput
          value={query}
          onChangeText={setQuery}
          maxLength={SEARCH_MAX}
          placeholder={t('mob.court_page.search_placeholder')}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={t('mob.court_page.search_a11y')}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={styles.search}
          testID="book-court-search"
        />
      ) : null}
      <View style={styles.card}>
        <CourtBookingHeader />
        {providers.length === 0 ? (
          <EmptyState title={t('mob.court_page.empty')} />
        ) : shown.length === 0 ? (
          <EmptyState title={t('mob.court_page.empty_search', { query: trimmed })} />
        ) : (
          <>
            {shown.map((provider, index) => (
              <CourtProviderRow key={provider.id} provider={provider} index={index} />
            ))}
            <CourtBookingFooter />
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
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
  card: {
    backgroundColor: dash.card,
    borderRadius: dashRadius.card,
    borderWidth: borderWidth.thin,
    borderColor: dash.cardBorder,
    padding: spacing.md,
  },
});
