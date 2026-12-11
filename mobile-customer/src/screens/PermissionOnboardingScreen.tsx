import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Feather';
import { AppButton } from '../components/common';
import { colors } from '../config/theme';
import {
  checkAllAppPermissions,
  isPermissionGranted,
  openAppPermissionSettings,
  requestAppPermission,
  type AppPermissionType,
  type PermissionState,
} from '../utils/permissions';
import { permissionStorage } from '../utils/storage';

interface PermissionItemConfig {
  type: AppPermissionType;
  icon: string;
  title: string;
  description: string;
  deniedHint: string;
  blockedHint: string;
}

const PERMISSION_ITEMS: PermissionItemConfig[] = [
  {
    type: 'notifications',
    icon: 'bell',
    title: 'Order & Delivery Notifications',
    description: 'Receive real-time order confirmations, live delivery status, and promotional offers.',
    deniedHint: 'You can enable notifications anytime to never miss an order update.',
    blockedHint: 'Notifications are disabled in system settings. Open App Settings to enable them.',
  },
  {
    type: 'location',
    icon: 'map-pin',
    title: 'Delivery Location',
    description: 'Detect your current area for faster delivery availability checks and address entry.',
    deniedHint: 'You can still enter your pincode and delivery address manually anytime.',
    blockedHint: 'Location access is disabled in system settings. Open App Settings to enable it.',
  },
  {
    type: 'camera',
    icon: 'camera',
    title: 'Camera Access',
    description: 'Take profile photos or capture product and return images directly from the app.',
    deniedHint: 'Camera access is optional and only needed when capturing photos.',
    blockedHint: 'Camera access is disabled in system settings. Open App Settings to enable it.',
  },
];

export function PermissionOnboardingScreen({ onComplete }: { onComplete: () => void }) {
  const [statuses, setStatuses] = useState<Record<AppPermissionType, PermissionState>>({
    notifications: 'denied',
    location: 'denied',
    camera: 'denied',
  });
  const [deniedOnce, setDeniedOnce] = useState<Partial<Record<AppPermissionType, boolean>>>({});
  const [requestingType, setRequestingType] = useState<AppPermissionType | null>(null);
  const [completing, setCompleting] = useState(false);

  const refreshStatuses = useCallback(async () => {
    const next = await checkAllAppPermissions();
    setStatuses(next);
  }, []);

  useEffect(() => {
    refreshStatuses();
    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        refreshStatuses();
      }
    });
    return () => sub.remove();
  }, [refreshStatuses]);

  async function finishOnboarding() {
    if (completing) return;
    setCompleting(true);
    try {
      await permissionStorage.setOnboardingCompleted(true);
    } finally {
      onComplete();
    }
  }

  async function handleRequestSingle(type: AppPermissionType) {
    if (requestingType || completing) return;
    setRequestingType(type);
    try {
      const next = await requestAppPermission(type);
      setStatuses(prev => ({ ...prev, [type]: next }));
      if (!isPermissionGranted(next)) {
        setDeniedOnce(prev => ({ ...prev, [type]: true }));
      }
    } finally {
      setRequestingType(null);
    }
  }

  async function handleAllowAllAndContinue() {
    if (requestingType || completing) return;
    setCompleting(true);
    try {
      const latest = await checkAllAppPermissions();
      const updated = { ...latest };

      for (const item of PERMISSION_ITEMS) {
        if (updated[item.type] === 'denied') {
          setRequestingType(item.type);
          const result = await requestAppPermission(item.type);
          updated[item.type] = result;
          setStatuses(prev => ({ ...prev, [item.type]: result }));
        }
      }
      setRequestingType(null);
      await permissionStorage.setOnboardingCompleted(true);
      onComplete();
    } catch {
      setRequestingType(null);
      await permissionStorage.setOnboardingCompleted(true).catch(() => {});
      onComplete();
    }
  }

  const allGranted = PERMISSION_ITEMS.every(item => isPermissionGranted(statuses[item.type]));
  const hasAnyDeniedPending = PERMISSION_ITEMS.some(item => statuses[item.type] === 'denied');

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <View style={styles.stepPill}>
          <Text style={styles.stepPillText}>App Permissions</Text>
        </View>
        <Pressable onPress={finishOnboarding} hitSlop={10} disabled={completing}>
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroIconWrap}>
            <Icon name="shield" size={28} color={colors.navy} />
          </View>
          <Text style={styles.title}>Personalize Your Shopping Experience</Text>
          <Text style={styles.subtitle}>
            All permissions below are optional. Allow only what you want — you can still browse and shop freely either way.
          </Text>
        </View>

        <View style={styles.list}>
          {PERMISSION_ITEMS.map(item => {
            const status = statuses[item.type];
            const granted = isPermissionGranted(status);
            const blocked = status === 'blocked';
            const unavailable = status === 'unavailable';
            const showDeniedHint = !granted && !blocked && deniedOnce[item.type];
            const isBusy = requestingType === item.type;

            return (
              <View key={item.type} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={[styles.iconBox, granted && styles.iconBoxGranted]}>
                    <Icon
                      name={granted ? 'check' : item.icon}
                      size={20}
                      color={granted ? colors.success : colors.primary}
                    />
                  </View>

                  <View style={styles.cardCopy}>
                    <View style={styles.cardTitleRow}>
                      <Text style={styles.cardTitle}>{item.title}</Text>
                      <View
                        style={[
                          styles.badge,
                          granted && styles.badgeGranted,
                          blocked && styles.badgeBlocked,
                        ]}
                      >
                        <Text
                          style={[
                            styles.badgeText,
                            granted && styles.badgeTextGranted,
                            blocked && styles.badgeTextBlocked,
                          ]}
                        >
                          {granted ? 'Allowed' : blocked ? 'Blocked' : unavailable ? 'Unavailable' : 'Optional'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.cardDesc}>{item.description}</Text>
                  </View>
                </View>

                {blocked ? (
                  <View style={styles.noticeBox}>
                    <Text style={styles.noticeText}>{item.blockedHint}</Text>
                    <Pressable
                      style={styles.settingsBtn}
                      onPress={() => openAppPermissionSettings()}
                    >
                      <Icon name="settings" size={14} color={colors.primary} />
                      <Text style={styles.settingsBtnText}>Open Settings</Text>
                    </Pressable>
                  </View>
                ) : showDeniedHint ? (
                  <View style={styles.noticeBox}>
                    <Text style={styles.noticeText}>{item.deniedHint}</Text>
                    <View style={styles.inlineActions}>
                      <Pressable
                        style={styles.inlineLinkBtn}
                        onPress={() => handleRequestSingle(item.type)}
                        disabled={Boolean(requestingType) || completing}
                      >
                        <Text style={styles.settingsBtnText}>{isBusy ? 'Requesting…' : 'Try Again'}</Text>
                      </Pressable>
                      <Pressable
                        style={styles.settingsBtn}
                        onPress={() => openAppPermissionSettings()}
                      >
                        <Icon name="settings" size={14} color={colors.primary} />
                        <Text style={styles.settingsBtnText}>Open Settings</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : !granted && !unavailable ? (
                  <View style={styles.cardFooter}>
                    <Pressable
                      style={[styles.allowBtn, isBusy && styles.allowBtnDisabled]}
                      onPress={() => handleRequestSingle(item.type)}
                      disabled={Boolean(requestingType) || completing}
                    >
                      <Text style={styles.allowBtnText}>{isBusy ? 'Requesting…' : 'Allow'}</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {allGranted || !hasAnyDeniedPending ? (
          <AppButton
            label="Continue to Shop"
            onPress={finishOnboarding}
            loading={completing}
          />
        ) : (
          <>
            <AppButton
              label="Allow & Continue"
              onPress={handleAllowAllAndContinue}
              loading={completing}
            />
            <Pressable style={styles.laterBtn} onPress={finishOnboarding} disabled={completing}>
              <Text style={styles.laterBtnText}>Continue without allowing</Text>
            </Pressable>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
  },
  stepPill: {
    backgroundColor: colors.primaryTint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  stepPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  skipText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textMuted,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
  },
  hero: {
    alignItems: 'center',
    marginBottom: 22,
  },
  heroIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: colors.goldTint,
    borderWidth: 1,
    borderColor: colors.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 8,
  },
  list: {
    gap: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxGranted: {
    backgroundColor: colors.successTint,
  },
  cardCopy: {
    flex: 1,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  badge: {
    backgroundColor: colors.primarySubtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeGranted: {
    backgroundColor: colors.successTint,
  },
  badgeBlocked: {
    backgroundColor: colors.goldTint,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
  },
  badgeTextGranted: {
    color: colors.success,
  },
  badgeTextBlocked: {
    color: colors.goldDark,
  },
  cardDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.textMuted,
    marginTop: 4,
  },
  cardFooter: {
    marginTop: 12,
    alignItems: 'flex-end',
  },
  allowBtn: {
    backgroundColor: colors.primaryTint,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  allowBtnDisabled: {
    opacity: 0.6,
  },
  allowBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  noticeBox: {
    marginTop: 12,
    backgroundColor: colors.primarySubtle,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  noticeText: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.textMuted,
  },
  inlineActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
  },
  inlineLinkBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  settingsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  settingsBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    gap: 8,
  },
  laterBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  laterBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
  },
});
