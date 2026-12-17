import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Feather';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { fetchDeliverySummary } from '../api/deliveries';
import { getApiErrorMessage } from '../api/client';
import { useAuth } from '../store/AuthContext';
import { SummaryCard } from '../components/SummaryCard';
import { ErrorBanner, LoadingView } from '../components/common';
import { cardShadow, colors } from '../config/theme';
import type { DeliverySummaryMetrics } from '../types/delivery';

export function DashboardScreen() {
  const { user } = useAuth();
  const navigation = useNavigation<any>();
  const [summary, setSummary] = useState<DeliverySummaryMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    isRefresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      setSummary(await fetchDeliverySummary());
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load dashboard.'));
    } finally {
      isRefresh ? setRefreshing(false) : setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <LoadingView label="Loading your deliveries…" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.navy]} />}
      >
        <View style={styles.heroHeader}>
          <View style={styles.heroTopRow}>
            <View style={styles.brandBadge}>
              <Text style={styles.brandBadgeText}>ADAMS DELIVERY</Text>
            </View>
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>Online</Text>
            </View>
          </View>
          <Text style={styles.greeting}>Hi, {user?.name?.split(' ')[0] ?? 'Partner'}</Text>
          <Text style={styles.date}>
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
        </View>

        <View style={styles.body}>
          {error ? <ErrorBanner message={error} /> : null}

          <Text style={styles.sectionTitle}>Today&apos;s Overview</Text>
          <View style={styles.grid}>
            <SummaryCard
              label="Ready to Dispatch"
              count={summary?.ready_to_dispatch.count ?? 0}
              amount={summary?.ready_to_dispatch.amount}
              accent="#D97706"
              icon="package"
            />
            <SummaryCard
              label="In Transit"
              count={summary?.in_transit.count ?? 0}
              amount={summary?.in_transit.amount}
              accent="#1E3A8A"
              icon="truck"
            />
            <SummaryCard
              label="Delivered Today"
              count={summary?.delivered_today.count ?? 0}
              amount={summary?.delivered_today.amount}
              accent="#16A34A"
              icon="check-circle"
            />
            <SummaryCard
              label="COD Pending"
              count={summary?.cod_pending.count ?? 0}
              amount={summary?.cod_pending.amount}
              accent="#DC2626"
              icon="credit-card"
            />
          </View>

          <Pressable
            style={({ pressed }) => [styles.actionBanner, cardShadow, pressed && { opacity: 0.9 }]}
            onPress={() => navigation.navigate('Deliveries')}
          >
            <View style={styles.actionBannerLeft}>
              <View style={styles.actionIconBox}>
                <Icon name="navigation" size={20} color={colors.navy} />
              </View>
              <View>
                <Text style={styles.actionTitle}>Manage Assigned Deliveries</Text>
                <Text style={styles.actionSubtitle}>Update delivery status, call &amp; collect COD</Text>
              </View>
            </View>
            <Icon name="chevron-right" size={20} color={colors.navy} />
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.navy },
  scroll: { flexGrow: 1, backgroundColor: colors.background, paddingBottom: 24 },
  heroHeader: {
    backgroundColor: colors.navy,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 26,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  brandBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  brandBadgeText: { fontSize: 10, fontWeight: '800', color: colors.gold, letterSpacing: 0.8 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(22, 163, 74, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#4ADE80' },
  liveText: { fontSize: 11, fontWeight: '700', color: '#DCFCE7' },
  greeting: { fontSize: 24, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  date: { fontSize: 13, color: '#CBD5E1', marginTop: 4, fontWeight: '500' },
  body: { padding: 16, marginTop: 4 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  actionBanner: {
    marginTop: 6,
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  actionIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  actionSubtitle: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  actionArrow: { fontSize: 20, fontWeight: '800', color: colors.navy, marginLeft: 8 },
});
