/**
 * Footer of a paged list (DES-MEETUP-ADDENDUM-priority-changes-nov30 AD-8): a loading row while the next page is on
 * its way, or an error with Retry while the rows already shown stay. Nothing otherwise. Theme tokens only.
 */
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useT } from '../../labels/LabelsContext';
import { colors, spacing } from '../../theme/tokens';
import { InlineError } from '../home/SectionParts';

export default function PagedListFooter({
  loadingMore,
  moreError,
  onRetry,
}: {
  loadingMore: boolean;
  moreError: boolean;
  onRetry: () => void;
}): React.JSX.Element | null {
  const t = useT();
  if (moreError) {
    return (
      <View style={styles.wrap} testID="paged-footer-error">
        <InlineError message={t('mob.paging.more_error')} onRetry={onRetry} />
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
