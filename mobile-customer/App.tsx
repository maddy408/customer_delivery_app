import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, StatusBar, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/store/AuthContext';
import { CartProvider } from './src/store/CartContext';
import { WishlistProvider } from './src/store/WishlistContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { PermissionOnboardingModals } from './src/components/PermissionOnboardingModals';
import { useDeviceTokenRegistration } from './src/utils/useDeviceTokenRegistration';
import { colors } from './src/config/theme';

const BRAND_LOGO = require('./src/images/logo.png');

function SplashOverlay({ onDone }: { onDone: () => void }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    Animated.spring(scale, {
      toValue: 1,
      tension: 120,
      friction: 10,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) onDone();
      });
    }, 950);

    return () => clearTimeout(timer);
  }, [onDone, opacity, scale]);

  return (
    <Animated.View style={[styles.splashOverlay, { opacity }]}>
      <Animated.View style={[styles.splashInner, { transform: [{ scale }] }]}>
        <Image source={BRAND_LOGO} style={styles.splashLogo} resizeMode="contain" />
        <Text style={styles.splashTagline}>Fresh groceries &amp; daily essentials</Text>
      </Animated.View>
    </Animated.View>
  );
}

function AppContent() {
  useDeviceTokenRegistration();
  return (
    <>
      <RootNavigator />
      <PermissionOnboardingModals />
    </>
  );
}
export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" />
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <View style={{ flex: 1 }}>
                <AppContent />
                {showSplash ? <SplashOverlay onDone={() => setShowSplash(false)} /> : null}
              </View>
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  splashOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  splashInner: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  splashLogo: {
    width: 220,
    height: 104,
  },
  splashTagline: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.3,
  },
});
