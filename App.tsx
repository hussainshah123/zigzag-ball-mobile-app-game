/**
 * ZigZag Ball
 *
 * @format
 */

import React, { useEffect } from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { preloadSfx, releaseSfx } from './src/audio/sfx';
import { RootNavigator } from './src/navigation/RootNavigator';
import { ProgressProvider } from './src/state/progress';

function App() {
  useEffect(() => {
    // Decode every effect up front so the first tap of the first run is in sync.
    preloadSfx();
    return releaseSfx;
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        <ProgressProvider>
          <RootNavigator />
        </ProgressProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#04060A' },
});

export default App;
