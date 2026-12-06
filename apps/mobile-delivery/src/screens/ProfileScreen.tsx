import React, { useState } from 'react';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../store/AuthContext';
import { AppButton } from '../components/common';
import { colors } from '../config/theme';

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
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(user?.name ?? '?').charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={styles.name}>{user?.name ?? 'Driver'}</Text>
        <Text style={styles.role}>{isDriverOnly ? 'Delivery Driver' : user?.role ?? ''}</Text>

        <View style={styles.statusCard}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>Active — receiving assigned deliveries</Text>
        </View>

        <AppButton label="Log Out" variant="danger" onPress={handleLogout} loading={loggingOut} style={styles.logoutButton} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, alignItems: 'center', padding: 24, paddingTop: 48 },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  avatarText: { fontSize: 32, fontWeight: '800', color: '#fff' },
  name: { fontSize: 20, fontWeight: '800', color: colors.text },
  role: { fontSize: 14, color: colors.textMuted, marginTop: 4, marginBottom: 24 },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 32,
    width: '100%',
  },
  statusDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success, marginRight: 10 },
  statusText: { fontSize: 13, fontWeight: '600', color: colors.text },
  logoutButton: { width: '100%', marginTop: 'auto' },
});
