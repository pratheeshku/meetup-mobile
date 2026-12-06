/**
 * Edit profile screen (Phase 2 revamp, EditProfile.png).
 *
 * Controls:
 * - Cover image card: 3:1 preview with "Default banner" badge, "Choose image" and "Use default" buttons
 * - Profile photo card: 72x72 avatar with camera badge, "Profile photo" title and "Change photo" link
 * - Form fields card: Display name (editable), First name (optional, greeting AD-23), Nickname (read-only), Mobile number (optional) with admin visibility hint
 * - Skill levels card: summary of saved levels, with an Edit link to the skill screen
 * - Sticky footer: Cancel and Save buttons
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import ImageCropPicker from 'react-native-image-crop-picker';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import {
  deleteAvatar,
  deleteCover,
  getProfile,
  getSkillLevels,
  updateProfile,
  uploadAvatar,
  uploadCover,
} from '../api/profile';
import { saveFirstName } from '../api/greeting';
import { getSports } from '../api/sports';
import { useAuth } from '../auth/AuthContext';
import { classifyMobileNumberError, updateMobileNumber } from '../api/mobileNumber';
import MobileNumberInput from '../components/MobileNumberInput';
import type { MobileNumberChange } from '../components/MobileNumberInput';
import { useMobileNumberConfig } from '../hooks/useMobileNumberConfig';
import { BannerBackground, SportIcon } from '../components/icons/DashboardIcons';
import { BackArrowIcon, CameraIcon } from '../components/icons/ActionIcons';
import ErrorView from '../components/ErrorView';
import LoadingView from '../components/LoadingView';
import KeyboardAwareScreen from '../components/KeyboardAwareScreen';
import ScreenContainer from '../components/ScreenContainer';
import { findSport } from '../sports/catalog';
import { sportPalette } from '../sports/style';
import { levelLabelKey } from '../components/skills/levels';
import { getDisplayName } from '../utils/displayName';
import { getApiErrorMessage } from '../utils/apiError';
import { getLabel, useLabels, useT } from '../labels/LabelsContext';
import { showCompletion } from '../navigation/showCompletion';
import type { CompletionRow } from '../navigation/showCompletion';
import {
  borderWidth,
  colors,
  radius,
  spacing,
  typography,
} from '../theme/tokens';
import type { Sport } from '../types/sport';
import type { SkillLevel, UserProfile } from '../types/user';
import type { ProfileStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<ProfileStackParamList, 'EditProfile'>;

/** Last four digits only. The full number is never logged. */
function maskMobileLast4(value: string): string {
  const digits = value.replace(/\D/g, '');
  const last4 = digits.slice(-4);
  if (!last4) {
    return '';
  }
  return `•••• ${last4}`;
}

function getInitials(name?: string | null): string {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function SkillSummaryChip({
  skill,
  sport,
}: {
  skill: SkillLevel;
  sport: Sport | undefined;
}): React.JSX.Element {
  const labels = useLabels();
  const palette = sportPalette(sport?.color);
  const name = sport?.display_name ?? skill.sport;
  const level = getLabel(labels, levelLabelKey(skill.skill_level));

  return (
    <View style={[styles.skillChip, { backgroundColor: palette.chip }]}>
      <View style={[styles.skillIconCircle, { backgroundColor: colors.surface }]}>
        <SportIcon iconKey={sport?.icon_key} size={18} />
      </View>
      <View style={styles.skillTextCol}>
        <Text numberOfLines={1} style={styles.skillSportName}>
          {name}
        </Text>
        <Text style={[styles.skillLevelText, { color: palette.tint }]}>{level}</Text>
      </View>
    </View>
  );
}

export default function EditProfileScreen({ navigation }: Props): React.JSX.Element {
  const t = useT();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Home reads the cached auth user, so a rename is merged into it after a successful save.
  const { updateUser } = useAuth();

  // Form states
  const [displayName, setDisplayName] = useState('');
  // Greeting AD-23: null (never set) and '' (cleared) both show as an empty field; sent only when changed.
  const [firstName, setFirstName] = useState('');
  // Mobile number (teams-payments AD-6): the country dropdown (default +65) and the number are two fields, `MobileNumberInput`. `null` = not edited;
  // the stored number is E.164 and unchanged by the split. Hidden while the country list or consent text is unavailable (profile-onboarding §7).
  const mobileConfig = useMobileNumberConfig();
  const [mobileChange, setMobileChange] = useState<MobileNumberChange | null>(null);
  const [mobileError, setMobileError] = useState<string | null>(null);

  // Cover image states
  const [coverAction, setCoverAction] = useState<'keep' | 'new' | 'default'>('keep');
  const [coverPreviewUri, setCoverPreviewUri] = useState<string | null>(null);
  const [newCoverFile, setNewCoverFile] = useState<{ uri: string; name: string; type: string } | null>(null);

  // Avatar states
  const [avatarAction, setAvatarAction] = useState<'keep' | 'new' | 'remove'>('keep');
  const [avatarPreviewUri, setAvatarPreviewUri] = useState<string | null>(null);
  const [newAvatarFile, setNewAvatarFile] = useState<{ uri: string; name: string; type: string } | null>(null);

  const [savedSkills, setSavedSkills] = useState<SkillLevel[]>([]);
  const [adminSports, setAdminSports] = useState<Sport[]>([]);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const data = await getProfile();
      setProfile(data);
      setDisplayName(data.display_name || '');
      setFirstName(data.first_name ?? '');
      setSavedSkills(data.skill_levels ?? []);
    } catch {
      setLoadError(t('mob.profile.load_error'));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getSkillLevels()
        .then(levels => {
          if (active) {
            setSavedSkills(levels);
          }
        })
        .catch(() => undefined);
      getSports()
        .then(list => {
          if (active) {
            setAdminSports(list);
          }
        })
        .catch(() => undefined);
      return () => {
        active = false;
      };
    }, []),
  );

  // Cover picker
  const handleChooseCover = async (): Promise<void> => {
    try {
      const image = await ImageCropPicker.openPicker({
        mediaType: 'photo',
        cropping: true,
        width: 1200,
        height: 400,
        compressImageQuality: 0.85,
        forceJpg: true,
        cropperToolbarTitle: t('mob.profile.photo_crop_cover'),
      });
      if (image && image.path) {
        const name = image.filename || image.path.split('/').pop() || 'cover.jpg';
        const type = image.mime || 'image/jpeg';
        setCoverPreviewUri(image.path);
        setNewCoverFile({ uri: image.path, name, type });
        setCoverAction('new');
      }
    } catch (e: any) {
      if (e?.code === 'E_PICKER_CANCELLED' || e?.message?.toLowerCase().includes('cancel')) {
        return;
      }
      Alert.alert(t('mob.profile.cover_image'), t('mob.profile.photo_upload_error'));
    }
  };

  const handleUseDefaultCover = (): void => {
    setCoverAction('default');
    setCoverPreviewUri(null);
    setNewCoverFile(null);
  };

  // Avatar picker
  const pickAvatar = async (source: 'camera' | 'library'): Promise<void> => {
    try {
      const options = {
        mediaType: 'photo' as const,
        cropping: true,
        width: 500,
        height: 500,
        compressImageQuality: 0.8,
        forceJpg: true,
        cropperToolbarTitle: t('mob.profile.crop_title'),
      };
      const image =
        source === 'camera'
          ? await ImageCropPicker.openCamera(options)
          : await ImageCropPicker.openPicker(options);

      if (image && image.path) {
        const name = image.filename || image.path.split('/').pop() || 'avatar.jpg';
        const type = image.mime || 'image/jpeg';
        setAvatarPreviewUri(image.path);
        setNewAvatarFile({ uri: image.path, name, type });
        setAvatarAction('new');
      }
    } catch (e: any) {
      if (e?.code === 'E_PICKER_CANCELLED' || e?.message?.toLowerCase().includes('cancel')) {
        return;
      }
      Alert.alert(t('mob.profile.profile_photo'), t('mob.profile.photo_upload_error'));
    }
  };

  const handlePhotoPress = (): void => {
    const hasPhoto = avatarAction === 'new' || (avatarAction === 'keep' && Boolean(profile?.avatar_url));
    const buttons = [
      { text: t('mob.common.cancel'), style: 'cancel' as const },
      { text: t('mob.profile.take_photo'), onPress: () => pickAvatar('camera') },
      { text: t('mob.profile.choose_photo'), onPress: () => pickAvatar('library') },
    ];
    if (hasPhoto) {
      buttons.push({
        text: t('mob.profile.remove_photo'),
        style: 'destructive' as const,
        onPress: () => {
          setAvatarAction('remove');
          setAvatarPreviewUri(null);
          setNewAvatarFile(null);
        },
      } as any);
    }
    Alert.alert(t('mob.profile.profile_photo'), undefined, buttons);
  };

  const handleSave = async (): Promise<void> => {
    if (!profile) return;
    try {
      setIsSaving(true);
      setSaveError(null);

      // 1. Display name
      if (displayName.trim() && displayName.trim() !== profile.display_name) {
        await updateProfile({ display_name: displayName.trim() });
        updateUser({ display_name: displayName.trim() });
      }

      // 1b. First name (AD-23): only when the person changed it; empty or whitespace saves '' (cleared).
      if (firstName.trim() !== (profile.first_name ?? '').trim()) {
        const savedFirstName = await saveFirstName(firstName);
        updateUser({ first_name: savedFirstName });
      }

      // 2. Cover image
      if (coverAction === 'new' && newCoverFile) {
        await uploadCover(newCoverFile.uri, newCoverFile.name, newCoverFile.type);
      } else if (coverAction === 'default' && profile.cover_url) {
        await deleteCover();
      }

      // 3. Avatar
      if (avatarAction === 'new' && newAvatarFile) {
        await uploadAvatar(newAvatarFile.uri, newAvatarFile.name, newAvatarFile.type);
      } else if (avatarAction === 'remove' && profile.avatar_url) {
        await deleteAvatar();
      }

      // 4. Mobile number (only when it was edited): clear when emptied, else set with the current consent version (the server needs it to set).
      const storedMobile = profile.mobile_number ?? '';
      let savedMobile: string | null = null;
      let mobileCleared = false;
      if (mobileChange && mobileConfig.status === 'ready') {
        setMobileError(null);
        if (mobileChange.isEmpty) {
          if (storedMobile !== '') {
            await updateMobileNumber({ mobile_number: null });
            mobileCleared = true;
          }
        } else if (mobileChange.e164 === null) {
          setMobileError(t('mob.mobile_number.invalid'));
          return;
        } else if (mobileChange.e164 !== storedMobile) {
          try {
            await updateMobileNumber({
              mobile_number: mobileChange.e164,
              mobile_consent_version: mobileConfig.consent.version,
            });
            savedMobile = mobileChange.e164;
          } catch (failure) {
            // Fixed texts only: the number is never echoed and a server detail is never shown.
            const kind = classifyMobileNumberError(failure);
            if (kind === 'consent_version_stale') {
              await mobileConfig.reloadConsent();
              setMobileError(t('mob.mobile_number.reconfirm'));
            } else {
              setMobileError(t(kind === 'invalid_number' ? 'mob.mobile_number.invalid' : 'mob.mobile_number.save_failed'));
            }
            return;
          }
        }
      }

      const rows: CompletionRow[] = [];
      const nextName = displayName.trim();
      if (nextName && nextName !== profile.display_name) {
        rows.push({ label: t('mob.done.f_display_name'), value: nextName });
      }
      if (avatarAction === 'new') {
        rows.push({ label: t('mob.done.f_photo'), value: t('mob.done.v_updated') });
      } else if (avatarAction === 'remove' && profile.avatar_url) {
        rows.push({ label: t('mob.done.f_photo'), value: t('mob.done.v_removed') });
      }
      if (coverAction === 'new') {
        rows.push({ label: t('mob.done.f_cover'), value: t('mob.done.v_updated') });
      } else if (coverAction === 'default' && profile.cover_url) {
        rows.push({ label: t('mob.done.f_cover'), value: t('mob.done.v_removed') });
      }
      if (savedMobile !== null) {
        rows.push({ label: t('mob.done.f_mobile'), value: maskMobileLast4(savedMobile) });
      } else if (mobileCleared) {
        rows.push({ label: t('mob.done.f_mobile'), value: t('mob.done.v_removed') });
      }
      if (rows.length === 0) {
        navigation.goBack();
      } else {
        showCompletion({
          flow: 'profile_updated',
          rows,
          primary: 'profile',
        });
      }
    } catch (e: any) {
      setSaveError(getApiErrorMessage(e, t('mob.profile.save_error')));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <ScreenContainer edges="top">
        <LoadingView />
      </ScreenContainer>
    );
  }

  if (loadError || !profile) {
    return (
      <ScreenContainer edges="top">
        <ErrorView message={loadError ?? t('mob.profile.not_found')} onRetry={loadData} />
      </ScreenContainer>
    );
  }

  const isDefaultCover = coverAction === 'default' || (!profile.cover_url && coverAction === 'keep');
  const coverImageUri = coverAction === 'new' ? coverPreviewUri : coverAction === 'keep' ? profile.cover_url : null;
  const avatarImageUri = avatarAction === 'new' ? avatarPreviewUri : avatarAction === 'keep' ? profile.avatar_url : null;
  const initials = getInitials(displayName || getDisplayName(profile));

  return (
    <ScreenContainer edges="top" style={styles.screen}>
    <View style={styles.screen}>
      {/* Header bar */}
      <View style={styles.headerBar}>
        <Pressable
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={t('mob.common.back')}
        >
          <BackArrowIcon size={20} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('mob.profile.edit_profile')}</Text>
      </View>

      <KeyboardAwareScreen contentContainerStyle={styles.scrollContent}>
        {saveError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{saveError}</Text>
          </View>
        ) : null}

        {/* Card 1: Cover image */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>{t('mob.profile.cover_image')}</Text>
            <Text style={styles.cardSubtitleMuted}>{t('mob.profile.cover_only_you')}</Text>
          </View>

          <View style={styles.coverPreviewContainer}>
            {coverImageUri ? (
              <Image source={{ uri: coverImageUri }} style={styles.coverPreviewImage} resizeMode="cover" />
            ) : (
              <View style={styles.coverFallback}>
                <BannerBackground width="100%" height="100%" />
              </View>
            )}

            <View style={styles.coverBadge}>
              <Text style={styles.coverBadgeText}>
                {isDefaultCover ? t('mob.profile.default_banner') : t('mob.profile.custom_cover')}
              </Text>
            </View>
          </View>

          <View style={styles.coverActionsRow}>
            <Pressable
              style={styles.chooseImageButton}
              onPress={handleChooseCover}
              accessibilityRole="button"
              accessibilityLabel={t('mob.profile.choose_image')}
            >
              <CameraIcon size={16} color={colors.primary} />
              <Text style={styles.chooseImageText}>{t('mob.profile.choose_image')}</Text>
            </Pressable>

            <Pressable
              style={styles.useDefaultButton}
              onPress={handleUseDefaultCover}
              accessibilityRole="button"
              accessibilityLabel={t('mob.profile.use_default')}
            >
              <Text style={styles.useDefaultText}>{t('mob.profile.use_default')}</Text>
            </Pressable>
          </View>
        </View>

        {/* Card 2: Profile photo */}
        <View style={styles.card}>
          <View style={styles.photoRow}>
            <Pressable
              style={styles.avatarWrapper}
              onPress={handlePhotoPress}
              accessibilityRole="button"
              accessibilityLabel={t('mob.profile.change_photo')}
            >
              {avatarImageUri ? (
                <FastImage source={{ uri: avatarImageUri }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarInitials}>
                  <Text style={styles.avatarInitialsText}>{initials}</Text>
                </View>
              )}
              <View style={styles.cameraBadge}>
                <CameraIcon size={12} color={colors.white} />
              </View>
            </Pressable>

            <View style={styles.photoTextCol}>
              <Text style={styles.cardTitle}>{t('mob.profile.profile_photo')}</Text>
              <Pressable
                onPress={handlePhotoPress}
                accessibilityRole="button"
                accessibilityLabel={t('mob.profile.change_photo')}
              >
                <Text style={styles.changePhotoLink}>{t('mob.profile.change_photo')}</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Card 3: Inputs */}
        <View style={styles.card}>
          <View style={styles.inputFieldGroup}>
            <Text style={styles.inputLabel}>{t('mob.profile.display_name')}</Text>
            <TextInput
              style={styles.textInput}
              value={displayName}
              onChangeText={setDisplayName}
              maxLength={100}
              placeholder={t('mob.profile.display_name')}
              placeholderTextColor={colors.textMuted}
            />
          </View>

          <View style={styles.inputFieldGroup} testID="edit-profile-first-name">
            <Text style={styles.inputLabel}>{t('mob.profile.first_name_optional')}</Text>
            <TextInput
              style={styles.textInput}
              value={firstName}
              onChangeText={setFirstName}
              maxLength={50}
              accessibilityLabel={t('mob.profile.first_name_optional')}
              autoCapitalize="words"
              autoComplete="given-name"
              textContentType="givenName"
            />
          </View>

          <View style={styles.inputFieldGroup}>
            <Text style={styles.inputLabel}>{t('mob.profile.nickname_label')}</Text>
            <View style={styles.disabledInput}>
              <Text style={styles.disabledInputText}>{profile.nickname}</Text>
            </View>
          </View>

          {mobileConfig.status === 'ready' ? (
            <View style={styles.inputFieldGroup} testID="edit-profile-mobile">
              <Text style={styles.inputLabel}>{t('mob.profile.mobile_optional')}</Text>
              <MobileNumberInput
                countries={mobileConfig.countries}
                consentText={mobileConfig.consent.text}
                initialValue={profile.mobile_number}
                error={mobileError}
                onChange={change => {
                  setMobileChange(change);
                  setMobileError(null);
                }}
              />
              <Text style={styles.inputHelperText}>{t('mob.profile.mobile_visible_admins')}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>{t('mob.profile.skill_levels_title')}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('mob.common.edit')}
              onPress={() => navigation.navigate('EditSkillLevels')}
            >
              <Text style={styles.changePhotoLink}>{t('mob.common.edit')}</Text>
            </Pressable>
          </View>
          {savedSkills.length > 0 ? (
            <View style={styles.skillsList}>
              {savedSkills.map(skill => (
                <SkillSummaryChip
                  key={skill.sport}
                  skill={skill}
                  sport={findSport(adminSports, skill.sport)}
                />
              ))}
            </View>
          ) : (
            <Text style={styles.inputHelperText}>{t('mob.profile.no_skills')}</Text>
          )}
        </View>
      </KeyboardAwareScreen>

      {/* Sticky footer */}
      <View style={styles.footer}>
        <Pressable
          style={styles.cancelButton}
          onPress={() => navigation.goBack()}
          disabled={isSaving}
          accessibilityRole="button"
          accessibilityLabel={t('mob.common.cancel')}
        >
          <Text style={styles.cancelButtonText}>{t('mob.common.cancel')}</Text>
        </Pressable>

        <Pressable
          style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={isSaving}
          accessibilityRole="button"
          accessibilityLabel={t('mob.common.save')}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <Text style={styles.saveButtonText}>{t('mob.common.save')}</Text>
          )}
        </Pressable>
      </View>
    </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerBar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: borderWidth.thin,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: borderWidth.thin,
    borderColor: colors.border,
    padding: spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  cardTitle: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontSize: 16,
  },
  cardSubtitleMuted: {
    ...typography.caption,
    color: colors.textMuted,
  },
  coverPreviewContainer: {
    height: 120,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.primary,
    position: 'relative',
    marginBottom: spacing.md,
  },
  coverPreviewImage: {
    width: '100%',
    height: '100%',
  },
  coverFallback: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.primary,
  },
  coverBadge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    backgroundColor: colors.scrim,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  coverBadgeText: {
    ...typography.caption,
    color: colors.white,
    fontWeight: '600',
  },
  coverActionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chooseImageButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primaryLight,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  chooseImageText: {
    ...typography.bodyBold,
    color: colors.primary,
    fontSize: 14,
  },
  useDefaultButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: borderWidth.thin,
    borderColor: colors.border,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  useDefaultText: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontSize: 14,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarWrapper: {
    position: 'relative',
    width: 72,
    height: 72,
  },
  avatarImage: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  avatarInitials: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.avatarTint1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitialsText: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.avatarTintText1,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoTextCol: {
    flex: 1,
    gap: spacing.xs,
  },
  changePhotoLink: {
    ...typography.bodyBold,
    color: colors.primary,
    fontSize: 14,
  },
  inputFieldGroup: {
    marginBottom: spacing.md,
  },
  inputLabel: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  textInput: {
    borderWidth: borderWidth.thin,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    ...typography.body,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
  },
  disabledInput: {
    borderWidth: borderWidth.thin,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    backgroundColor: colors.background,
  },
  disabledInputText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  inputHelperText: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  skillsList: {
    gap: spacing.md,
  },
  skillChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  skillIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skillTextCol: { flex: 1 },
  skillSportName: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontSize: 14,
  },
  skillLevelText: {
    ...typography.caption,
    fontWeight: '600',
    marginTop: 1,
  },
  errorBanner: {
    backgroundColor: colors.errorLight,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
  errorText: {
    ...typography.caption,
    color: colors.error,
  },
  footer: {
    flexDirection: 'row',
    padding: spacing.md,
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: borderWidth.thin,
    borderTopColor: colors.border,
  },
  cancelButton: {
    flex: 1,
    borderWidth: borderWidth.thin,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  cancelButtonText: {
    ...typography.button,
    color: colors.textPrimary,
  },
  saveButton: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    ...typography.button,
    color: colors.white,
  },
});
