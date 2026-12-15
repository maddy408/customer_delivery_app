import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/Feather';
import { colors } from '../config/theme';
import {
  checkAllAppPermissions,
  checkAppPermission,
  isPermissionGranted,
  openAppPermissionSettings,
  requestAppPermission,
  type AppPermissionType,
  type PermissionState,
} from '../utils/permissions';
import { permissionStorage } from '../utils/storage';

const STEP_ORDER: AppPermissionType[] = ['camera', 'location', 'notifications'];

interface StepConfig {
  type: AppPermissionType;
  icon: string;
  accentBg: string;
  accentColor: string;
  title: string;
  description: string;
  primaryLabel: string;
  blockedMessage: string;
}

const STEP_CONFIGS: Record<AppPermissionType, StepConfig> = {
  camera: {
    type: 'camera',
    icon: 'camera',
    accentBg: '#EEF2FC',
    accentColor: '#243D91',
    title: 'Allow Camera Access',
    description:
      'Use your camera to capture profile photos or upload product and return images quickly.',
    primaryLabel: 'Allow Camera',
    blockedMessage:
      'Camera access is permanently denied in device settings. Open App Settings to enable it, or skip to continue.',
  },
  location: {
    type: 'location',
    icon: 'map-pin',
    accentBg: '#FEF3C7',
    accentColor: '#B45309',
    title: 'Allow Location Access',
    description:
      'Detect your delivery area automatically to check stock availability and speed up checkout.',
    primaryLabel: 'Allow Location',
    blockedMessage:
      'Location access is permanently denied in device settings. Open App Settings to enable it, or skip to continue.',
  },
  notifications: {
    type: 'notifications',
    icon: 'bell',
    accentBg: '#DCFCE7',
    accentColor: '#15803D',
    title: 'Enable Notifications',
    description:
      'Get instant alerts for order confirmations, live delivery tracking, and exclusive offers.',
    primaryLabel: 'Enable Notifications',
    blockedMessage:
      'Notifications are turned off in device settings. Open App Settings to enable them, or skip to finish.',
  },
};

export function PermissionOnboardingModals() {
  const [activeStep, setActiveStep] = useState<AppPermissionType | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const statusesRef = useRef<Record<AppPermissionType, PermissionState>>({
    camera: 'denied',
    location: 'denied',
    notifications: 'denied',
  });

  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.9)).current;

  const animateIn = useCallback(() => {
    opacity.setValue(0);
    scale.setValue(0.9);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        tension: 120,
        friction: 14,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, scale]);

  const finishOnboarding = useCallback(async () => {
    await permissionStorage.setOnboardingCompleted(true).catch(() => {});
    setActiveStep(null);
    setIsBlocked(false);
  }, []);

  const advanceFrom = useCallback(
    async (current: AppPermissionType | null, latestStatuses?: Record<AppPermissionType, PermissionState>) => {
      const statuses = latestStatuses ?? (await checkAllAppPermissions());
      statusesRef.current = statuses;
      const startIndex = current ? STEP_ORDER.indexOf(current) + 1 : 0;

      for (let i = startIndex; i < STEP_ORDER.length; i++) {
        const candidate = STEP_ORDER[i];
        const status = statuses[candidate];
        if (!isPermissionGranted(status) && status !== 'unavailable') {
          setIsBlocked(status === 'blocked');
          setActiveStep(candidate);
          animateIn();
          return;
        }
      }

      await finishOnboarding();
    },
    [animateIn, finishOnboarding],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const completed = await permissionStorage.isOnboardingCompleted().catch(() => true);
      if (!active || completed) return;

      const statuses = await checkAllAppPermissions();
      if (!active) return;
      await advanceFrom(null, statuses);
    })();
    return () => {
      active = false;
    };
  }, [advanceFrom]);

  // Refresh current step when returning from Android App Settings
  useEffect(() => {
    if (!activeStep) return;
    const sub = AppState.addEventListener('change', async nextState => {
      if (nextState === 'active' && activeStep) {
        const refreshed = await checkAppPermission(activeStep);
        if (isPermissionGranted(refreshed)) {
          await advanceFrom(activeStep);
        } else {
          setIsBlocked(refreshed === 'blocked');
        }
      }
    });
    return () => sub.remove();
  }, [activeStep, advanceFrom]);

  async function handlePrimaryPress() {
    if (!activeStep || requesting) return;

    if (isBlocked) {
      await openAppPermissionSettings();
      return;
    }

    setRequesting(true);
    try {
      const result = await requestAppPermission(activeStep);
      if (result === 'blocked') {
        setIsBlocked(true);
        return;
      }
      await advanceFrom(activeStep);
    } finally {
      setRequesting(false);
    }
  }

  async function handleSkipPress() {
    if (!activeStep || requesting) return;
    await advanceFrom(activeStep);
  }

  if (!activeStep) return null;

  const config = STEP_CONFIGS[activeStep];
  const stepIndex = STEP_ORDER.indexOf(activeStep) + 1;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={handleSkipPress}
    >
      <Animated.View style={[styles.overlay, { opacity }]}>
        <Animated.View style={[styles.card, { transform: [{ scale }] }]}>
          <View style={styles.stepRow}>
            <Text style={styles.stepLabel}>
              Step {stepIndex} of {STEP_ORDER.length}
            </Text>
          </View>

          <View style={[styles.iconCircle, { backgroundColor: config.accentBg }]}>
            <Icon name={config.icon} size={28} color={config.accentColor} />
          </View>

          <Text style={styles.title}>{config.title}</Text>
          <Text style={styles.description}>
            {isBlocked ? config.blockedMessage : config.description}
          </Text>

          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              (requesting || pressed) && styles.primaryBtnPressed,
            ]}
            onPress={handlePrimaryPress}
            disabled={requesting}
          >
            {requesting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>
                {isBlocked ? 'Open App Settings' : config.primaryLabel}
              </Text>
            )}
          </Pressable>

          <Pressable style={styles.skipBtn} onPress={handleSkipPress} disabled={requesting}>
            <Text style={styles.skipBtnText}>{isBlocked ? 'Continue' : 'Skip'}</Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 20, 62, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 20,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  stepRow: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primarySubtle,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 8,
  },
  stepLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.navy,
    textAlign: 'center',
  },
  description: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
  primaryBtn: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnPressed: {
    opacity: 0.88,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  skipBtn: {
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  skipBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textMuted,
  },
});
