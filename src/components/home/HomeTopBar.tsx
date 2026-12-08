/**
 * Home top bar and greeting.
 *
 * - Top bar: hamburger, wordmark and tagline, bell with unread count badge, profile photo.
 * - Greeting on the left.
 * - Sport selector at top right below the profile photo (multi-select, filters
 *   content, defaults to sports the user has a skill level for).
 * - Greeting switch on (DES-MEETUP-ADDENDUM-greeting AD-15, boards M2 to M11): one plain-text line
 *   in place of the prefix and name, 14/600 line height 18, no clamp or truncation, in navy
 *   (v1.13); a tappable line has a trailing chevron in brand blue (v1.9), and the whole block is
 *   the button. A server line carries AD-25 spans (**bold** at the heaviest weight, ==accent== in
 *   brand blue, same size); the local fallback is never parsed. While the line is held back
 *   (`holding`) the block keeps the line's 48 minimum height and shows nothing.
 */
import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import appConfig from '../../../config/appConfig.json';
import { SportIcon, AllSportsIcon } from '../icons/DashboardIcons';
import { BellGoldIcon } from '../icons/HomeV2Icons';
import UserAvatar from '../UserAvatar';
import { useT } from '../../labels/LabelsContext';
import { dash, dashRadius, sportTileColors } from '../../theme/dashboardTheme';
import { colors, groupView, sizes, spacing, typography } from '../../theme/tokens';
import { accessibleText, parseStyledLine, type Segment } from '../../greeting/styledLine';
import { formatBadgeCount } from '../../utils/badgeCount';
import type { SportOption } from '../../utils/gameLists';
import type { GreetingView } from '../../hooks/useHomeGreeting';

const WORDMARK_ASSET = require('../../assets/gameonsg-wordmark.png');
/**
 * Board M2: the chevron is a glyph in the line's colour, not a label, 4 px after the text and
 * wrapping with the last word. A nested Text takes no margin, so a no-break space (about 4 px at
 * 14 px) gives the gap and keeps the chevron on the last word's line.
 */
const GREETING_CHEVRON = '\u00A0\u203A';

/** AD-25: only a server line is parsed; the local fallback (AD-16) stays one plain segment. */
function greetingSegments(greeting: { text: string; source: 'server' | 'fallback' }): Segment[] {
  return greeting.source === 'server' ? parseStyledLine(greeting.text) : [{ kind: 'plain', text: greeting.text }];
}

/** Plain segments are bare strings in the line's Text; bold and accent are nested Text (same size). */
function renderSegments(segments: readonly Segment[]): React.ReactNode[] {
  return segments.map((segment, index) =>
    segment.kind === 'plain' ? (
      segment.text
    ) : (
      <Text
        key={index}
        testID={`home-greeting-${segment.kind}`}
        style={segment.kind === 'bold' ? styles.greetingBold : styles.greetingAccent}
      >
        {segment.text}
      </Text>
    ),
  );
}

interface HomeTopBarProps {
  name: string;
  photoUrl: string | null | undefined;
  unreadCount: number;
  onHamburgerPress: () => void;
  onBellPress: () => void;
  onProfilePress: () => void;
  // Sport filter props (reduced size)
  sportOptions: readonly SportOption[];
  selectedSports: readonly string[];
  onToggleSport: (key: string | null) => void;
  isLoadingSports?: boolean;
  /** Greeting line (AD-15); absent or `static` keeps today's welcome (AD-14). */
  greeting?: GreetingView;
  onGreetingPress?: () => void;
}

export default function HomeTopBar({
  name,
  photoUrl,
  unreadCount,
  onHamburgerPress,
  onBellPress,
  onProfilePress,
  sportOptions,
  selectedSports,
  onToggleSport,
  isLoadingSports = false,
  greeting,
  onGreetingPress,
}: HomeTopBarProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const t = useT();

  const trimmed = name.trim();
  const greetingPrefix = t('mob.home.greeting_prefix');

  const greetingParts = greeting && greeting.mode === 'line' ? greetingSegments(greeting) : [];
  const greetingLabel = accessibleText(greetingParts);

  const badgeText = formatBadgeCount(unreadCount);
  const hasUnread = badgeText !== null;

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.xs }]}>
      {/* Row 1: hamburger, wordmark, bell, profile */}
      <View style={styles.topRow}>
        {/* Left: Hamburger */}
        <View style={styles.topLeft}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('mob.menu.title')}
            onPress={onHamburgerPress}
            style={({ pressed }) => [styles.hamburgerTouch, pressed ? styles.pressed : null]}
          >
            <View style={styles.hamburgerIcon}>
              <View style={styles.hamburgerBar} />
              <View style={styles.hamburgerBar} />
              <View style={styles.hamburgerBar} />
            </View>
          </Pressable>
        </View>

        {/* Center: Brand (GameOn SG Wordmark) centred between hamburger and bell */}
        <View style={styles.brandCenter} pointerEvents="none">
          <Image
            testID="home-app-icon"
            accessibilityLabel={appConfig.appName}
            source={WORDMARK_ASSET}
            style={styles.brandWordmark}
            resizeMode="contain"
          />
          <Text
            style={styles.brandTagline}
            numberOfLines={1}
            allowFontScaling={false}
          >
            {t('mob.brand.tagline')}
          </Text>
        </View>

        {/* Right: Bell & Profile */}
        <View style={styles.topRight}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              hasUnread
                ? t('mob.dashboard.notifications_unread_a11y', { count: unreadCount })
                : t('mob.dashboard.notifications_a11y')
            }
            onPress={onBellPress}
            style={({ pressed }) => [styles.bellTouch, pressed ? styles.pressed : null]}
          >
            <BellGoldIcon size={24} />
            {badgeText !== null ? (
              <View style={styles.badge} testID="notification-badge">
                <Text style={styles.badgeText} allowFontScaling={false}>
                  {badgeText}
                </Text>
              </View>
            ) : null}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('mob.dashboard.profile_a11y')}
            onPress={onProfilePress}
            style={({ pressed }) => [styles.avatarTouch, pressed ? styles.pressed : null]}
          >
            <UserAvatar imageUrl={photoUrl} name={trimmed} size={36} perfScreen="HomeScreen" />
          </Pressable>
        </View>
      </View>

      {/* Row 2: Greeting on the left; Sport selector at top right BELOW profile photo */}
      <View style={styles.subRow}>
        {greeting && greeting.mode === 'line' ? (
          greeting.tap ? (
            <Pressable
              testID="home-greeting-line"
              accessibilityRole="button"
              accessibilityLabel={greetingLabel}
              onPress={onGreetingPress}
              style={({ pressed }) => [styles.greetingBlock, styles.greetingLineBlock, pressed ? styles.pressed : null]}
            >
              <Text style={styles.greetingLine}>
                {[
                  ...renderSegments(greetingParts),
                  <Text key="chevron" style={styles.greetingChevron}>{GREETING_CHEVRON}</Text>,
                ]}
              </Text>
            </Pressable>
          ) : (
            <View testID="home-greeting-line" style={[styles.greetingBlock, styles.greetingLineBlock]}>
              <Text style={styles.greetingLine} accessibilityLabel={greetingLabel}>
                {renderSegments(greetingParts)}
              </Text>
            </View>
          )
        ) : greeting && greeting.mode === 'holding' ? (
          <View
            testID="home-greeting-hold"
            importantForAccessibility="no-hide-descendants"
            style={[styles.greetingBlock, styles.greetingLineBlock]}
          />
        ) : (
          <View style={styles.greetingBlock}>
            {/* priority-changes-nov30 AD-10 (v1.4): prefix, then the person's name and "!" below it, as the web.
                "Ready to play" stays removed; with no name the prefix stands alone. */}
            <Text style={styles.greetingPrefix}>{greetingPrefix}</Text>
            {trimmed ? (
              <Text testID="home-greeting-name" style={styles.greetingName} numberOfLines={1}>
                {`${trimmed}!`}
              </Text>
            ) : null}
          </View>
        )}

        {/* Sport selector (icon-only chips) */}
        <View style={styles.sportSelectorContainer}>
          {isLoadingSports ? (
            <View style={styles.sportLoading}>
              <Text style={styles.sportLoadingText}>{t('mob.dashboard.sports_loading')}...</Text>
            </View>
          ) : (
            <View style={styles.chipsContainer}>
              {/* "All" chip */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('mob.dashboard.sports_all')}
                accessibilityState={{ selected: selectedSports.length === 0 }}
                onPress={() => onToggleSport(null)}
                style={({ pressed }) => [
                  styles.chip,
                  selectedSports.length === 0 ? styles.chipSelected : styles.chipIdle,
                  pressed ? styles.pressed : null,
                ]}
              >
                <AllSportsIcon size={20} />
              </Pressable>

              {/* Individual sports (up to 4) */}
              {sportOptions.slice(0, 4).map(option => {
                const isSelected = selectedSports.includes(option.key);
                return (
                  <Pressable
                    key={option.key}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => onToggleSport(option.key)}
                    style={({ pressed }) => [
                      styles.chip,
                      isSelected ? styles.chipSelected : styles.chipIdle,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <SportIcon iconKey={option.icon_key} size={20} />
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: '#ffffff',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm + 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hamburgerTouch: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hamburgerIcon: {
    width: 20,
    height: 14,
    justifyContent: 'space-between',
  },
  hamburgerBar: {
    height: 2,
    backgroundColor: colors.textPrimary,
    borderRadius: 1,
    width: '100%',
  },
  brandCenter: {
    flexGrow: 1,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  brandWordmark: {
    height: 40,
    width: 107,
  },
  brandTagline: {
    alignSelf: 'center',
    flexShrink: 0,
    marginTop: 2,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    color: dash.text,
    textAlign: 'center',
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: spacing.sm,
  },
  bellTouch: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 0,
    minWidth: sizes.notificationBadge,
    height: sizes.notificationBadge,
    paddingHorizontal: 4,
    borderRadius: dashRadius.circle,
    backgroundColor: dash.badgeRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { ...typography.label, fontSize: 11, color: colors.white, lineHeight: 14 },
  avatarTouch: {
    borderRadius: dashRadius.circle,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  greetingBlock: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  // Boards M2/M10/M11: block at least 48 high, text centred; the row grows only past 2 lines. The tap
  // target ends 8 before the sport selector (margin, not padding, so the gap is not pressable).
  greetingLineBlock: {
    minHeight: 48,
    justifyContent: 'center',
    paddingRight: 0,
    marginRight: spacing.sm,
  },
  // v1.13 AD-15: the line is navy (the theme's navy token, #0B2A5B).
  greetingLine: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 18,
    color: groupView.navy,
  },
  // AD-25: bold raises the line's weight to the heaviest the (system) font offers; size unchanged.
  greetingBold: {
    fontWeight: '900',
  },
  // AD-25: the one accent colour is the brand blue; weight and size are the line's.
  greetingAccent: {
    color: dash.brand,
  },
  // v1.9 AD-15: the chevron is the only brand-blue part of a tappable line.
  greetingChevron: {
    fontWeight: '700',
    color: dash.brand,
  },
  greetingPrefix: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 12,
  },
  greetingName: {
    ...typography.h3,
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 1,
  },
  sportSelectorContainer: {
    alignItems: 'flex-end',
  },
  chipsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#DCE3F0',
    borderRadius: 18,
    padding: 3,
    gap: 2,
  },
  chip: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipIdle: {
    backgroundColor: sportTileColors.idle,
  },
  chipSelected: {
    backgroundColor: '#EEF3FF',
    borderWidth: 2,
    borderColor: '#1D4ED8',
  },
  sportLoading: {
    height: 36,
    justifyContent: 'center',
  },
  sportLoadingText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  pressed: {
    opacity: 0.7,
  },
});
