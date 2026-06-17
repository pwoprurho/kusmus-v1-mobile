import React, { useEffect, useState } from 'react';
import { AppState, AppStateStatus, View, StyleSheet } from 'react-native';
import { observer } from 'mobx-react';
import { authStore } from '../store/AuthStore';
import { AuthSheet } from './AuthSheet';

interface BiometricGateWrapperProps {
  children: React.ReactNode;
}

// A simple placeholder for a loading screen
const LoadingScreen = () => (
  <View style={styles.loadingContainer} />
);

export const BiometricGateWrapper = observer(({ children }: BiometricGateWrapperProps) => {
  const [isSheetVisible, setSheetVisible] = useState(false);

  useEffect(() => {
    // When the store is done loading, decide if the sheet should be shown.
    if (!authStore.isLoading) {
      setSheetVisible(!authStore.isUnlocked);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authStore.isLoading, authStore.isUnlocked]);

  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      // When app comes to foreground, lock it if a PIN is set.
      if (nextAppState === 'active') {
        authStore.lock();
        if (authStore.isPinSet) {
          setSheetVisible(true);
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, []);

  if (authStore.isLoading) {
    return <LoadingScreen />;
  }

  return (
    <>
      {authStore.isUnlocked ? children : <LoadingScreen />}
      <AuthSheet isVisible={isSheetVisible} onClose={() => setSheetVisible(false)} />
    </>
  );
});

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#121212'
  }
});