import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/Feather';
import { colors } from '../config/theme';
import { detectCurrentDeliveryLocation } from '../utils/locationService';
import { locationPromptStorage, type StoredDeliveryLocation } from '../utils/storage';

interface LocationPromptModalProps {
  visible: boolean;
  onClose: () => void;
  onEnterManually: () => void;
  onLocationDetected: (location: StoredDeliveryLocation) => void;
}

export function LocationPromptModal({
  visible,
  onClose,
  onEnterManually,
  onLocationDetected,
}: LocationPromptModalProps) {
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detected, setDetected] = useState<StoredDeliveryLocation | null>(null);

  async function handleDismiss() {
    await locationPromptStorage.setDismissed(true).catch(() => {});
    setError(null);
    onClose();
  }

  async function handleEnterManually() {
    await locationPromptStorage.setDismissed(true).catch(() => {});
    setError(null);
    onClose();
    onEnterManually();
  }

  async function handleAllowAndDetect() {
    if (detecting) return;
    setError(null);
    setDetecting(true);
    try {
      const result = await detectCurrentDeliveryLocation();
      setDetected(result);
      onLocationDetected(result);
      setTimeout(() => {
        setDetected(null);
        onClose();
      }, 1500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not detect your location.';
      setError(msg);
    } finally {
      setDetecting(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={handleDismiss}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.topAccent} />

          <Pressable style={styles.closeBtn} onPress={handleDismiss} hitSlop={10}>
            <Icon name="x" size={16} color={colors.textMuted} />
          </Pressable>

          {detected ? (
            <View style={styles.successWrap}>
              <View style={styles.successCircle}>
                <Icon name="check" size={26} color={colors.success} />
              </View>
              <View style={styles.successPill}>
                <Text style={styles.successPillText}>LOCATION ENABLED</Text>
              </View>
              <Text style={styles.successTitle}>
                {detected.location || detected.area || detected.pincode || 'Location Detected'}
              </Text>
              {detected.formattedAddress ? (
                <Text style={styles.successSub} numberOfLines={2}>
                  {detected.formattedAddress}
                </Text>
              ) : null}
              {detected.latitude != null && detected.longitude != null ? (
                <View style={styles.coordPill}>
                  <Icon name="navigation" size={12} color={colors.primary} />
                  <Text style={styles.coordText}>
                    Lat: {detected.latitude.toFixed(4)}, Lng: {detected.longitude.toFixed(4)}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={styles.body}>
              <View style={styles.headerRow}>
                <View style={styles.pinBadge}>
                  <Icon name="map-pin" size={22} color={colors.primary} />
                </View>
                <View style={styles.headerText}>
                  <Text style={styles.title}>Enable Your Location</Text>
                  <Text style={styles.subtitle}>
                    Allow location access to check instant delivery options, local grocery stock, and auto-fill your delivery address.
                  </Text>
                </View>
              </View>

              {error ? (
                <View style={styles.errorBox}>
                  <Icon name="alert-circle" size={14} color="#991B1B" />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <Pressable
                style={({ pressed }) => [styles.primaryBtn, (detecting || pressed) && styles.primaryBtnPressed]}
                onPress={handleAllowAndDetect}
                disabled={detecting}
              >
                {detecting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Icon name="navigation" size={15} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>ALLOW & DETECT LOCATION</Text>
                  </>
                )}
              </Pressable>

              <Pressable style={styles.manualBtn} onPress={handleEnterManually} disabled={detecting}>
                <Text style={styles.manualBtnText}>Enter Manually or Later</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 20, 62, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    paddingTop: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
    shadowColor: colors.navy,
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  topAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: colors.primary,
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  body: {
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingRight: 24,
  },
  pinBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.lightBlueCard,
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.navy,
  },
  subtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.textMuted,
    marginTop: 4,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    padding: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#991B1B',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 18,
    shadowColor: colors.primary,
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  primaryBtnPressed: {
    opacity: 0.88,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  manualBtn: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  manualBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textMuted,
  },
  successWrap: {
    alignItems: 'center',
    paddingVertical: 6,
    gap: 8,
  },
  successCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.successTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successPill: {
    backgroundColor: colors.successTint,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  successPillText: {
    fontSize: 10,
    fontWeight: '900',
    color: colors.success,
    letterSpacing: 0.5,
  },
  successTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.navy,
    textAlign: 'center',
  },
  successSub: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },
  coordPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primaryTint,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 2,
  },
  coordText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
});
