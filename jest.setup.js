/* eslint-env jest */ // the whole file uses the `jest` global (as jest.setup.documents.js does)
// react-native-keychain wraps native Keystore/Keychain APIs that don't
// exist in the Jest environment. Mocked here so App-level smoke tests
// don't need a native module bridge; behavioural tests for
// src/storage/tokens.ts should mock this module per-suite instead.
jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly',
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'AccessibleAfterFirstUnlockThisDeviceOnly',
  },
  STORAGE_TYPE: { AES_CBC: 'KeystoreAESCBC', AES_GCM_NO_AUTH: 'KeystoreAESGCM_NoAuth' },
  setGenericPassword: jest.fn(async () => ({ service: 'mock', storage: 'KeystoreAESGCM_NoAuth' })),
  getGenericPassword: jest.fn(async () => false),
  resetGenericPassword: jest.fn(async () => true),
}));

// react-native-config reads native BuildConfig/Info.plist values that
// don't exist under Jest — its real index.js throws outright when the
// native TurboModule isn't registered (see its own source). Mocked to an
// empty config object, matching the real "no env injection wired yet"
// runtime behaviour documented in config/env.ts and CLAUDE.md's Stack
// Gotchas (every ENV.* falls through to its hardcoded default).
jest.mock('react-native-config', () => ({
  __esModule: true,
  default: {},
}));

// @react-native-google-signin/google-signin wraps native Credential/Play
// Services APIs with no Jest-environment equivalent. The auth module
// (src/auth/googleAuth.ts) and LoginScreen import it; mocked here per the
// same centralised-native-mock convention as react-native-keychain above
// — add to this mock, not a new ad hoc one per test file, if new APIs
// from this package are used.
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(async () => true),
    signIn: jest.fn(async () => ({ type: 'cancelled', data: null })),
    signOut: jest.fn(async () => null),
  },
  GoogleSigninButton: Object.assign(() => null, {
    Size: { Icon: 0, Standard: 1, Wide: 2 },
    Color: { Dark: 'dark', Light: 'light' },
  }),
  isSuccessResponse: jest.fn(response => response.type === 'success'),
  isCancelledResponse: jest.fn(response => response.type === 'cancelled'),
}));

// @invertase/react-native-apple-authentication wraps native AuthenticationServices
// APIs with no Jest-environment equivalent. Mocked centrally per convention.
jest.mock('@invertase/react-native-apple-authentication', () => {
  const React = require('react');
  const { Pressable, Text } = require('react-native');
  return {
    appleAuth: {
      isSupported: true,
      performRequest: jest.fn(async () => ({
        authorizationCode: 'mock-apple-auth-code',
        fullName: { givenName: 'John', familyName: 'Doe' },
      })),
      Operation: { LOGIN: '1', REFRESH: '2', LOGOUT: '3', IMPLICIT: '4' },
      Scope: { EMAIL: '0', FULL_NAME: '1' },
      Error: {
        UNKNOWN: '1000',
        CANCELED: '1001',
        INVALID_RESPONSE: '1002',
        NOT_HANDLED: '1003',
        FAILED: '1004',
      },
    },
    AppleButton: Object.assign(
      props =>
        React.createElement(
          Pressable,
          {
            accessibilityRole: 'button',
            accessibilityLabel: 'Continue with Apple',
            onPress: props.onPress,
            style: props.style,
            testID: 'apple-button',
          },
          React.createElement(Text, null, 'Continue with Apple'),
        ),
      {
        Type: { SIGN_IN: '0', CONTINUE: '1', SIGN_UP: '2' },
        Style: { WHITE: '0', WHITE_OUTLINE: '1', BLACK: '2' },
      },
    ),
  };
});

// @react-native-firebase/{app,messaging}: wiring the auth module pulls
// src/notifications/fcm.ts (used by googleAuth.signOut's FCM
// de-registration call) into the render tree for the first time. Its
// `getMessaging(getApp())` module-level call needs both mocked.
jest.mock('@react-native-firebase/app', () => ({
  getApp: jest.fn(() => ({})),
}));

// Push-notifications task additions: `onNotificationOpenedApp`,
// `getInitialNotification`, `setBackgroundMessageHandler` — used by
// src/notifications/fcm.ts's new background/quit-tap handlers, wired into
// the render tree via RootNavigator. Added to this same centralised mock
// per this file's own established convention (see the comment above)
// rather than a new ad hoc mock.
jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: jest.fn(() => ({})),
  requestPermission: jest.fn(async () => 1),
  hasPermission: jest.fn(async () => 1),
  AuthorizationStatus: { NOT_DETERMINED: -1, DENIED: 0, AUTHORIZED: 1, PROVISIONAL: 2 },
  getToken: jest.fn(async () => 'mock-fcm-token'),
  onTokenRefresh: jest.fn(() => () => {}),
  onMessage: jest.fn(() => () => {}),
  onNotificationOpenedApp: jest.fn(() => () => {}),
  getInitialNotification: jest.fn(async () => null),
  setBackgroundMessageHandler: jest.fn(),
}));

// @react-native-async-storage/async-storage v3 wraps a native module with no
// Jest-environment equivalent. Its own in-memory mock (same package, `./jest`
// export) is registered here, per this file's centralised-native-mock
// convention. Consumers: src/notifications/pushRegistration.ts (rationale
// -shown flag) and src/labels/LabelsContext.tsx (cached GET /api/labels
// response) — never used for tokens (R-014).
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);

// react-native-notify-kit (drop-in for the archived @notifee/react-native)
// wraps a native module with no Jest-environment equivalent, and is pulled
// into the tree via src/notifications/fcm.ts → participantHandler.ts. Its own
// shipped `jest-mock.js` is ESM source under node_modules, so an explicit
// mock is used instead of widening transformIgnorePatterns. Enum values match
// the library's real ones (EventType: DISMISSED=0, PRESS=1, ACTION_PRESS=2;
// AndroidImportance.HIGH=4) so tests can't pass on a wrong constant. Add to
// this mock — not a new ad hoc one per test file — if new APIs are used.
jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    createChannel: jest.fn(async () => 'plan'),
    displayNotification: jest.fn(async () => 'mock-notification-id'),
    cancelNotification: jest.fn(async () => undefined),
    getInitialNotification: jest.fn(async () => null),
    onBackgroundEvent: jest.fn(),
    onForegroundEvent: jest.fn(() => () => {}),
    setNotificationCategories: jest.fn(async () => undefined),
  },
  EventType: { DISMISSED: 0, PRESS: 1, ACTION_PRESS: 2, DELIVERED: 3 },
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
  AndroidStyle: { BIGPICTURE: 0, BIGTEXT: 1, INBOX: 2, MESSAGING: 3 },
}));

// react-native-device-info wraps native platform-info APIs (Android ID,
// etc.) with no Jest-environment equivalent. Added for the push-token
// device-scoped-registration bug fix (src/notifications/deviceId.ts).
// Centralised here per this file's established convention — add to this
// mock, not a new ad hoc one per test file, if new APIs from this package
// are used.
jest.mock('react-native-device-info', () => ({
  __esModule: true,
  default: {
    getAndroidId: jest.fn(async () => 'mock-android-id'),
    getVersion: jest.fn(() => '1.2.3'),
    getBuildNumber: jest.fn(() => '45'),
    getBrand: jest.fn(() => 'Google'),
    getModel: jest.fn(() => 'Pixel 8'),
    getSystemVersion: jest.fn(() => '15'),
    getApiLevel: jest.fn(async () => 35),
  },
}));

// @react-native-community/datetimepicker wraps native iOS/Android date/time
// picker dialogs with no Jest-environment equivalent. Added to this centralised
// mock per this file's established convention.
jest.mock('@react-native-community/datetimepicker', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockDateTimePicker = React.forwardRef((props, ref) => {
    return React.createElement(View, {
      ...props,
      ref,
      testID: props.testID || 'dateTimePicker',
    });
  });
  MockDateTimePicker.displayName = 'MockDateTimePicker';

  return {
    __esModule: true,
    default: MockDateTimePicker,
    DateTimePickerAndroid: {
      open: jest.fn(),
      dismiss: jest.fn(),
    },
  };
});

// react-native-image-crop-picker wraps native camera/gallery and crop
// controllers (uCrop on Android, TOCropViewController on iOS) with no
// Jest-environment equivalent. Added for profile photo upload + crop
// (replaces react-native-image-picker). Centralised here per this
// file's established convention.
const mockCropPicker = {
  openCamera: jest.fn(async () => {
    const error = new Error('User cancelled image selection');
    error.code = 'E_PICKER_CANCELLED';
    throw error;
  }),
  openPicker: jest.fn(async () => {
    const error = new Error('User cancelled image selection');
    error.code = 'E_PICKER_CANCELLED';
    throw error;
  }),
  openCropper: jest.fn(async () => {
    const error = new Error('User cancelled image selection');
    error.code = 'E_PICKER_CANCELLED';
    throw error;
  }),
  clean: jest.fn(async () => {}),
  cleanSingle: jest.fn(async () => {}),
};

jest.mock('react-native-image-crop-picker', () => ({
  __esModule: true,
  default: mockCropPicker,
  openCamera: mockCropPicker.openCamera,
  openPicker: mockCropPicker.openPicker,
  openCropper: mockCropPicker.openCropper,
  clean: mockCropPicker.clean,
  cleanSingle: mockCropPicker.cleanSingle,
}));

// @d11/react-native-fast-image wraps native Glide/SDWebImage caching APIs
// with no Jest-environment equivalent. Added for cached avatar rendering
// (DES-MEETUP-ADDENDUM-profile-photo §10.2, R-NEW-8). The mock renders a
// plain View (same pattern as DateTimePicker's mock above) and exposes the
// static enums (resizeMode, priority, cacheControl) that feature code
// references. Centralised here per this file's established convention.
jest.mock('@d11/react-native-fast-image', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockFastImage = React.forwardRef((props, ref) => {
    return React.createElement(View, {
      ...props,
      ref,
      testID: props.testID || 'fastImage',
    });
  });
  MockFastImage.displayName = 'MockFastImage';
  MockFastImage.resizeMode = {
    contain: 'contain',
    cover: 'cover',
    stretch: 'stretch',
    center: 'center',
  };
  MockFastImage.priority = {
    low: 'low',
    normal: 'normal',
    high: 'high',
  };
  MockFastImage.cacheControl = {
    immutable: 'immutable',
    web: 'web',
    cacheOnly: 'cacheOnly',
  };
  return {
    __esModule: true,
    default: MockFastImage,
  };
});

// Centralized mock for getLegalLinks (DES-MEETUP-ADDENDUM-social-login AD-9)
// so tests rendering SocialTermsNotice don't make unhandled background HTTP calls.
jest.mock('./src/api/home', () => {
  const actual = jest.requireActual('./src/api/home');
  return {
    ...actual,
    getLegalLinks: jest.fn(async () => null),
  };
});

// Centralized mock for @react-native-community/geolocation
jest.mock('@react-native-community/geolocation', () => ({
  __esModule: true,
  default: {
    setRNConfiguration: jest.fn(),
    requestAuthorization: jest.fn(),
    getCurrentPosition: jest.fn((success) => {
      success({
        coords: {
          latitude: 1.3521,
          longitude: 103.8198,
          altitude: null,
          accuracy: 10,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
        },
        timestamp: Date.now(),
      });
    }),
    watchPosition: jest.fn(() => 1),
    clearWatch: jest.fn(),
    stopObserving: jest.fn(),
  },
}));

// react-native-safe-area-context mock
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

// @react-navigation/native mock with jest.requireActual spread and useFocusEffect
jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  const React = require('react');
  return {
    ...actual,
    useFocusEffect: jest.fn(effect => {
      // Runs once on mount with the first render's effect, exactly as `useEffect(effect, [])` did.
      const latest = React.useRef(effect);
      latest.current = effect;
      React.useEffect(() => latest.current(), []);
    }),
  };
});

// priority1-nov23 P1-06: react-native-view-shot and react-native-share are native-only (screenshot capture and the
// share intent). Centralised mocks per this file's convention; tests read the calls through `jest.requireMock`.
jest.mock('react-native-view-shot', () => ({
  __esModule: true,
  captureRef: jest.fn(() => Promise.resolve('file:///tmp/status.png')),
}));
jest.mock('react-native-share', () => {
  const api = {
    Social: { WHATSAPP: 'whatsapp', WHATSAPPBUSINESS: 'whatsappbusiness' },
    open: jest.fn(() => Promise.resolve({ success: true })),
    shareSingle: jest.fn(() => Promise.resolve({ success: true })),
    isPackageInstalled: jest.fn(() => Promise.resolve({ isInstalled: false })),
  };
  return { __esModule: true, default: api, Social: api.Social };
});

// @pratheeshku/capture-core-rn (capture-onboarding CO-08): the SDK's native module (TurboModule
// "CaptureCore") does not exist under Jest, and no test may send events. Mocked centrally per the
// convention above; tests assert on these jest.fn()s. <CaptureRoot> renders its children only.
jest.mock('@pratheeshku/capture-core-rn', () => {
  const React = require('react');
  return {
    init: jest.fn(() => Promise.resolve()),
    track: jest.fn(),
    screen: jest.fn(),
    navigationStateChanged: jest.fn(),
    identify: jest.fn(),
    reset: jest.fn(),
    consent: jest.fn(),
    flush: jest.fn(() => Promise.resolve()),
    setEnabled: jest.fn(),
    CaptureRoot: ({ children }) => React.createElement(React.Fragment, null, children),
    SDK_NAME: 'capture-core-rn',
    SDK_VERSION: '1.1.1',
  };
});
