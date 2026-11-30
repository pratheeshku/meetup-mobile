/**
 * Invited bottom sheet (DES-MEETUP-ADDENDUM-game-view-redesign GV-3, AD-2; board
 * docs/design/game-view-redesign/popups, B).
 *
 * Groups first (from the game or tournament payload, visible to any viewer), then "People · by
 * response" grouped Accepted, Declined, Pending from the organizer-only responses listing
 * (GV-P1). `people` is null for a viewer who may not read it: the sheet then shows the groups only.
 * A person row opens the combined user pop-up, hosted inside this sheet so the two modals stack in
 * the right order.
 *
 * Source tags: only what the data carries is shown (an email invite reads "email", a decline keeps
 * its existing "Invited / Public / Joined" tag). Per-person "via <group>" / "individual" is not in
 * any payload the app reads; see docs/reports/gv-mobile-report.md (blocked item).
 */
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useUserMenu } from '../../hooks/useUserMenu';
import { useT } from '../../labels/LabelsContext';
import { colors, radius, sizes, spacing, typography } from '../../theme/tokens';
import type { UserMenuContext } from '../../types/userMenu';
import type { InvitedPeople } from '../../utils/responseGroups';
import { CrossIcon } from '../icons/ActionIcons';
import ScreenContainer from '../ScreenContainer';
import UserMenuSheet from '../user/UserMenuSheet';
import InvitedContent, { type InvitationSource, type InvitedGroup } from './InvitedContent';

export type { InvitedGroup };

interface InvitedSheetProps {
  visible: boolean;
  onClose: () => void;
  groups: readonly InvitedGroup[];
  people: InvitedPeople | null;
  /** Source of each invitation (organizer/committee); null = no source tags. */
  invitations?: InvitationSource[] | null;
  menuContext: UserMenuContext;
  currentUserId?: string | null;
  /** Called after a pop-up action ran, so the host refetches. */
  onChanged?: () => void;
  nicknames?: Record<string, string | null | undefined>;
}

export default function InvitedSheet({
  visible,
  onClose,
  groups,
  people,
  invitations = null,
  menuContext,
  currentUserId,
  onChanged,
  nicknames,
}: InvitedSheetProps): React.JSX.Element {
  const t = useT();
  const menu = useUserMenu({ context: menuContext, currentUserId, onChanged });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('mob.common.close')}
        />
        <ScreenContainer edges="bottom" fill={false} style={styles.sheetSafe}>
          <View style={styles.sheet} testID="invited-sheet">
            <View style={styles.grabber} />
            <View style={styles.headerRow}>
              <Text style={styles.caption} accessibilityRole="header">
                {t('mob.gv.invited_title')}
              </Text>
              <Pressable
                onPress={onClose}
                style={styles.closeTarget}
                accessibilityRole="button"
                accessibilityLabel={t('mob.common.close')}
                testID="invited-sheet-close"
              >
                <CrossIcon size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView style={styles.body}>
              <InvitedContent
                groups={groups}
                people={people}
                invitations={invitations}
                nicknames={nicknames}
                menu={menu}
              />
            </ScrollView>
          </View>
        </ScreenContainer>
        <UserMenuSheet menu={menu} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.scrim,
    justifyContent: 'flex-end',
  },
  sheetSafe: { backgroundColor: colors.surface },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    maxHeight: '90%',
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  caption: {
    ...typography.label,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  closeTarget: {
    width: sizes.touchTarget,
    height: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flexGrow: 0 },
});
