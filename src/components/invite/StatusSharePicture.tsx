/**
 * The Share status picture (DES-MEETUP-ADDENDUM-priority-changes-nov30 AD-4). No board (D-1).
 *
 * A header with the game or tournament name and its schedule, then the Invited sheet's content exactly as this viewer
 * gets it (`InvitedContent`, plain rows), at full length. It is rendered for capture only: it sits outside the visible
 * area and is never shown, so the sheet on screen does not change. What appears is what the server already sent this
 * viewer. Theme tokens only.
 */
import React, { forwardRef } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { colors, spacing, typography } from '../../theme/tokens';
import type { InvitedPeople } from '../../utils/responseGroups';
import InvitedContent, { type InvitationSource, type InvitedGroup } from './InvitedContent';

export interface StatusSharePictureProps {
  title: string;
  /** The schedule as the page shows it: a game's date and time, a tournament's start and end dates. */
  schedule: string;
  groups: readonly InvitedGroup[];
  people: InvitedPeople | null;
  invitations?: InvitationSource[] | null;
  nicknames?: Record<string, string | null | undefined>;
}

const StatusSharePicture = forwardRef<View, StatusSharePictureProps>(function StatusSharePictureView(
  { title, schedule, groups, people, invitations = null, nicknames },
  ref,
) {
  const { width } = useWindowDimensions();
  return (
    <View
      style={[styles.offscreen, { width, left: -(width + 1000) }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View ref={ref} collapsable={false} style={styles.picture} testID="status-share-picture">
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          {schedule ? <Text style={styles.schedule}>{schedule}</Text> : null}
        </View>
        <InvitedContent
          groups={groups}
          people={people}
          invitations={invitations}
          nicknames={nicknames}
          testIDPrefix="share-picture-"
        />
      </View>
    </View>
  );
});

export default StatusSharePicture;

const styles = StyleSheet.create({
  offscreen: { position: 'absolute', top: 0 },
  picture: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  header: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.sm,
    marginBottom: spacing.sm,
  },
  title: { ...typography.h3, color: colors.textPrimary },
  schedule: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
});
