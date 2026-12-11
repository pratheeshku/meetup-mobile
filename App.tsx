/**
 * Meetup Mobile
 *
 * @format
 */

import React, { useEffect } from 'react';
import { StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CaptureRoot } from '@pratheeshku/capture-core-rn';

import { getCaptureConfig } from './src/api/captureConfig';
import { startCapture } from './src/capture/capture';

import { AuthProvider } from './src/auth/AuthContext';
import ForceUpdateGate from './src/components/ForceUpdateGate';
import { LabelsProvider } from './src/labels/LabelsContext';
import RootNavigator from './src/navigation/RootNavigator';

function App(): React.JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';

  // capture-onboarding CO-09 (v1.1): the app's capture-core values come from the public
  // GET /public/capture-config at start, before sign-in; an empty or missing write key leaves the
  // SDK unstarted (getCaptureConfig never throws).
  useEffect(() => {
    getCaptureConfig().then(startCapture);
  }, []);

  return (
    // CO-08: <CaptureRoot> at the root records taps (testID / nativeID and the screen only).
    <CaptureRoot>
      <SafeAreaProvider>
        <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
        {/* Outside ForceUpdateGate/AuthProvider: GET /api/labels is
            unauthenticated (§4.9) and independent of session/update-gate
            state, so the fetch starts at true cold start regardless of
            either. */}
        <LabelsProvider>
          <ForceUpdateGate>
            <AuthProvider>
              <RootNavigator />
            </AuthProvider>
          </ForceUpdateGate>
        </LabelsProvider>
      </SafeAreaProvider>
    </CaptureRoot>
  );
}

export default App;
