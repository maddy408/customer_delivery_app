import React, { useEffect, useState } from 'react';
import { StatusBar, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/store/AuthContext';
import { CartProvider } from './src/store/CartContext';
import { WishlistProvider } from './src/store/WishlistContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { PermissionOnboardingScreen } from './src/screens/PermissionOnboardingScreen';
import { useDeviceTokenRegistration } from './src/utils/useDeviceTokenRegistration';
import { permissionStorage } from './src/utils/storage';
import { colors } from './src/config/theme';

function MainApp() {
  useDeviceTokenRegistration();
  return <RootNavigator />;
}

function AppContent() {
  const [onboardingDone, setOnboardingDone] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    permissionStorage
      .isOnboardingCompleted()
      .then(done => {
        if (active) setOnboardingDone(done);
      })
      .catch(() => {
        if (active) setOnboardingDone(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (onboardingDone === null) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  if (!onboardingDone) {
    return <PermissionOnboardingScreen onComplete={() => setOnboardingDone(true)} />;
  }

  return <MainApp />;
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" />
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <AppContent />
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
