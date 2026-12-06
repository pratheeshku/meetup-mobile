/** Optional First name on Edit profile (DES-MEETUP-ADDENDUM-greeting AD-23). */
import React from 'react';

import { getProfile, getSkillLevels } from '../../api/profile';
import { saveFirstName } from '../../api/greeting';
import { act, pressableWithText, renderAsync } from '../../test-utils/render';
import type { Instance } from '../../test-utils/render';
import EditProfileScreen from '../EditProfileScreen';

type Props = React.ComponentProps<typeof EditProfileScreen>;

const mockUpdateUser = jest.fn();
jest.mock('../../navigation/showCompletion', () => ({ showCompletion: jest.fn() }));
jest.mock('@react-navigation/native', () => ({ ...jest.requireActual('@react-navigation/native'), useFocusEffect: jest.fn() }));
jest.mock('react-native-image-crop-picker', () => ({ openPicker: jest.fn(), openCamera: jest.fn() }));
jest.mock('../../api/sports', () => ({ getSports: jest.fn().mockResolvedValue([]) }));
jest.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ updateUser: mockUpdateUser }) }));
jest.mock('../../hooks/useMobileNumberConfig', () => ({ useMobileNumberConfig: () => ({ status: 'unavailable' }) }));
jest.mock('../../api/greeting', () => ({
  saveFirstName: jest.fn(async (value: string) => value.trim()),
}));
jest.mock('../../api/profile', () => ({
  getProfile: jest.fn(),
  getSkillLevels: jest.fn(),
  updateProfile: jest.fn(),
  uploadAvatar: jest.fn(),
  deleteAvatar: jest.fn(),
  uploadCover: jest.fn(),
  deleteCover: jest.fn(),
}));

const navigation = { goBack: jest.fn(), navigate: jest.fn(), setOptions: jest.fn() };
const mount = (firstName: string | null | undefined): Promise<Instance> => {
  (getProfile as jest.Mock).mockResolvedValue({
    id: 'u-1',
    nickname: 'sam',
    display_name: 'Sam Tan',
    avatar_url: null,
    cover_url: null,
    mobile_number: null,
    skill_levels: [],
    first_name: firstName,
  });
  return renderAsync(<EditProfileScreen {...({ navigation, route: { params: undefined } } as unknown as Props)} />);
};
const input = (root: Instance): Instance =>
  root.findAll(n => n.props.accessibilityLabel === 'First name (optional)' && typeof n.props.onChangeText === 'function')[0];
const type = async (root: Instance, text: string): Promise<void> => {
  await act(async () => {
    input(root).props.onChangeText(text);
  });
};
const save = async (root: Instance): Promise<void> => {
  await act(async () => {
    pressableWithText(root, 'Save').props.onPress();
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  (getSkillLevels as jest.Mock).mockResolvedValue([]);
});

it('shows never-set (null), cleared ("") and absent all as an empty field, max 50', async () => {
  for (const value of [null, '', undefined]) {
    const root = await mount(value);
    expect(input(root).props.value).toBe('');
    expect(input(root).props.maxLength).toBe(50);
  }
  const stored = await mount('Ann');
  expect(input(stored).props.value).toBe('Ann');
});

it('saving other fields never sends first_name, so a never-set value stays null', async () => {
  const root = await mount(null);
  await save(root);
  expect(saveFirstName).not.toHaveBeenCalled();
});

it('a typed first name is saved (trimmed) and merged into the signed-in user', async () => {
  const root = await mount(null);
  await type(root, '  Ann ');
  await save(root);
  expect(saveFirstName).toHaveBeenCalledWith('  Ann ');
  expect(mockUpdateUser).toHaveBeenCalledWith({ first_name: 'Ann' });
});

it('clearing a stored first name saves "" (cleared), never null', async () => {
  const root = await mount('Ann');
  await type(root, '   ');
  await save(root);
  expect(saveFirstName).toHaveBeenCalledWith('   ');
  expect(mockUpdateUser).toHaveBeenCalledWith({ first_name: '' });
});

it('an unchanged stored first name is not sent again', async () => {
  const root = await mount('Ann');
  await type(root, 'Ann ');
  await save(root);
  expect(saveFirstName).not.toHaveBeenCalled();
});
