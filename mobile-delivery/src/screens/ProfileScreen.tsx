import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../store/AuthContext';
import { AppButton } from '../components/common';
import { cardShadow, colors } from '../config/theme';

export function ProfileScreen() {
  const { user, isDriverOnly, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.hero}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(user?.name ?? '?').charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={styles.name}>{user?.name ?? 'Driver'}</Text>
        <View style={styles.rolePill}>
          <Text style={styles.role}>{isDriverOnly ? 'Delivery Partner' : user?.role ?? 'Staff'}</Text>
        </View>
      </View>

      <View style={styles.content}>
        <View style={[styles.statusCard, cardShadow]}>
          <View style={styles.statusDot} />
          <View style={{ flex: 1 }}>
            <Text style={styles.statusTitle}>Duty Status: Active</Text>
            <Text style={styles.statusText}>Receiving assigned deliveries &amp; COD updates</Text>
          </View>
        </View>

        <View style={[styles.infoCard, cardShadow]}>
          <Text style={styles.infoLabel}>App</Text>
          <Text style={styles.infoValue}>Adams Delivery Partner</Text>
        </View>

        <AppButton label="Log Out" variant="danger" onPress={handleLogout} loading={loggingOut} style={styles.logoutButton} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.navy },
  hero: {
    backgroundColor: colors.navy,
    alignItems: 'center',
    paddingTop: 22,
    paddingBottom: 28,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.gold,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  avatarText: { fontSize: 34, fontWeight: '800', color: colors.navy },
  name: { fontSize: 21, fontWeight: '800', color: '#FFFFFF' },
  rolePill: {
    marginTop: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  role: { fontSize: 12, fontWeight: '700', color: '#E2E8F0' },
  content: { flex: 1, backgroundColor: colors.background, padding: 20 },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  statusDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.success, marginRight: 12 },
  statusTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  statusText: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  infoCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  infoLabel: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
  infoValue: { fontSize: 13.5, fontWeight: '800', color: colors.navy },
  logoutButton: { width: '100%', marginTop: 'auto' },
});
