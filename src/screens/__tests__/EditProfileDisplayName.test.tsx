/** Edit profile display name, 20 characters; no First name field (DES-MEETUP-ADDENDUM-greeting v1.7 AD-23). */
import React from 'react';

import { getProfile, getSkillLevels, updateProfile } from '../../api/profile';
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
const mount = (displayName: string): Promise<Instance> => {
  (getProfile as jest.Mock).mockResolvedValue({
    id: 'u-1',
    nickname: 'sam',
    display_name: displayName,
    avatar_url: null,
    cover_url: null,
    mobile_number: null,
    skill_levels: [],
  });
  return renderAsync(<EditProfileScreen {...({ navigation, route: { params: undefined } } as unknown as Props)} />);
};
const input = (root: Instance): Instance =>
  root.find(n => (n.type as unknown) === 'TextInput' && n.props.placeholder === 'Display name');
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
  (updateProfile as jest.Mock).mockResolvedValue({});
});

const LONG = 'Muthukrishnan Venkataraman'; // 26 characters, stored before the cap

it('has no First name field', async () => {
  const root = await mount('Sam Tan');
  expect(root.findAll(n => n.props.accessibilityLabel === 'First name (optional)')).toHaveLength(0);
  expect(root.findAll(n => n.props.testID === 'edit-profile-first-name')).toHaveLength(0);
  expect(root.findAll(n => (n.type as unknown) === 'TextInput')).toHaveLength(1);
});

it('limits the display name input to 20 characters', async () => {
  const root = await mount('Sam Tan');
  expect(input(root).props.value).toBe('Sam Tan');
  expect(input(root).props.maxLength).toBe(20);
});

it('shows a stored name longer than 20 as it is, and it can only be shortened', async () => {
  const root = await mount(LONG);
  expect(input(root).props.value).toBe(LONG);
  expect(input(root).props.maxLength).toBe(LONG.length);
  await type(root, 'Muthu Venkat');
  expect(input(root).props.maxLength).toBe(20);
});

it('saving with a long stored name unchanged never sends display_name', async () => {
  const root = await mount(LONG);
  await save(root);
  expect(updateProfile).not.toHaveBeenCalled();
  expect(mockUpdateUser).not.toHaveBeenCalled();
});

it('a shortened name is saved, trimmed, and merged into the signed-in user', async () => {
  const root = await mount(LONG);
  await type(root, ' Muthu Venkat ');
  await save(root);
  expect(updateProfile).toHaveBeenCalledWith({ display_name: 'Muthu Venkat' });
  expect(mockUpdateUser).toHaveBeenCalledWith({ display_name: 'Muthu Venkat' });
  expect(JSON.stringify((updateProfile as jest.Mock).mock.calls)).not.toMatch(/first_name/);
});
