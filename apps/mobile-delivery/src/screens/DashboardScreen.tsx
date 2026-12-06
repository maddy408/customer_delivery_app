import React, { useCallback, useState } from 'react';
import { RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { fetchDeliverySummary } from '../api/deliveries';
import { getApiErrorMessage } from '../api/client';
import { useAuth } from '../store/AuthContext';
import { SummaryCard } from '../components/SummaryCard';
import { ErrorBanner, LoadingView } from '../components/common';
import { colors } from '../config/theme';
import type { DeliverySummaryMetrics } from '../types/delivery';

export function DashboardScreen() {
  const { user } = useAuth();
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
      <SafeAreaView style={styles.safe}>
        <LoadingView label="Loading your deliveries…" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.primary]} />}
      >
        <Text style={styles.greeting}>Hi {user?.name?.split(' ')[0] ?? 'there'} 👋</Text>
        <Text style={styles.date}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>

        {error ? <ErrorBanner message={error} /> : null}

        <View style={styles.grid}>
          <SummaryCard label="Ready to Dispatch" count={summary?.ready_to_dispatch.count ?? 0} amount={summary?.ready_to_dispatch.amount} accent="#d97706" />
          <SummaryCard label="In Transit" count={summary?.in_transit.count ?? 0} amount={summary?.in_transit.amount} accent="#1e40af" />
          <SummaryCard label="Delivered Today" count={summary?.delivered_today.count ?? 0} amount={summary?.delivered_today.amount} accent="#16a34a" />
          <SummaryCard label="COD Pending" count={summary?.cod_pending.count ?? 0} amount={summary?.cod_pending.amount} accent="#dc2626" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 16 },
  greeting: { fontSize: 22, fontWeight: '800', color: colors.text },
  date: { fontSize: 13, color: colors.textMuted, marginTop: 2, marginBottom: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
});
