/**
 * Footer of a paged list (DES-MEETUP-ADDENDUM-priority-changes-nov30 AD-8): a loading row while the next page is on
 * its way, or an error with Retry while the rows already shown stay. Nothing otherwise. Theme tokens only.
 */
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useT } from '../../labels/LabelsContext';
import type { LabelKey } from '../../labels/fallbackLabels';
import { colors, spacing } from '../../theme/tokens';
import { InlineError } from '../home/SectionParts';

export default function PagedListFooter({
  loadingMore,
  moreError,
  onRetry,
  errorKey = 'mob.paging.more_error',
}: {
  loadingMore: boolean;
  moreError: boolean;
  onRetry: () => void;
  /** The error text (lists over games and tournaments use `mob.browse.more_error`, v1.3 AD-13). */
  errorKey?: LabelKey;
}): React.JSX.Element | null {
  const t = useT();
  if (moreError) {
    return (
      <View style={styles.wrap} testID="paged-footer-error">
        <InlineError message={t(errorKey)} onRetry={onRetry} />
      </View>
    );
  }
  if (loadingMore) {
    return (
      <View
        style={styles.wrap}
        accessibilityRole="progressbar"
        accessibilityLabel={t('mob.paging.loading_more')}
        testID="paged-footer-loading"
      >
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: spacing.md },
});
