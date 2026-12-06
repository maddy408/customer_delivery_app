import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { fetchDeliveries } from '../api/deliveries';
import { getApiErrorMessage } from '../api/client';
import { EmptyState, ErrorBanner, LoadingView } from '../components/common';
import { colors } from '../config/theme';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import type { DeliveryListItem } from '../types/delivery';
import type { DeliveriesStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<DeliveriesStackParamList>;
type Tab = 'PENDING' | 'COLLECTED';

export function CodSummaryScreen() {
  const navigation = useNavigation<Nav>();
  const [tab, setTab] = useState<Tab>('PENDING');
  const [all, setAll] = useState<DeliveryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    isRefresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      // No dedicated "COD only" filter exists server-side, so pull a wide
      // page and split client-side by cod_status — every row already
      // carries cod_amount/cod_status, this just avoids an imprecise
      // payment_status-based server filter.
      const res = await fetchDeliveries({ limit: 100, page: 1 });
      setAll(res.deliveries.filter(d => Number(d.cod_amount) > 0));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load COD summary.'));
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const pending = all.filter(d => d.cod_status === 'PENDING');
  const collected = all.filter(d => d.cod_status === 'COLLECTED' || d.cod_status === 'RECONCILED');
  const list = tab === 'PENDING' ? pending : collected;

  const pendingTotal = pending.reduce((sum, d) => sum + Number(d.cod_amount), 0);
  const collectedTotal = collected.reduce((sum, d) => sum + Number(d.cod_collected_amount || d.cod_amount), 0);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.totalsRow}>
        <View style={[styles.totalCard, { backgroundColor: '#fee2e2' }]}>
          <Text style={styles.totalLabel}>Pending Collection</Text>
          <Text style={[styles.totalValue, { color: '#991b1b' }]}>{formatCurrency(pendingTotal)}</Text>
        </View>
        <View style={[styles.totalCard, { backgroundColor: '#dcfce7' }]}>
          <Text style={styles.totalLabel}>Collected</Text>
          <Text style={[styles.totalValue, { color: '#166534' }]}>{formatCurrency(collectedTotal)}</Text>
        </View>
      </View>

      <View style={styles.tabRow}>
        <Text onPress={() => setTab('PENDING')} style={[styles.tab, tab === 'PENDING' && styles.tabActive]}>
          Pending ({pending.length})
        </Text>
        <Text onPress={() => setTab('COLLECTED')} style={[styles.tab, tab === 'COLLECTED' && styles.tabActive]}>
          Collected ({collected.length})
        </Text>
      </View>

      {error ? <ErrorBanner message={error} /> : null}

      <FlatList
        data={list}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={list.length === 0 ? styles.emptyContainer : styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.primary]} />}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => navigation.navigate('DeliveryDetail', { id: item.id })}>
            <View style={styles.rowTop}>
              <Text style={styles.rowOrder}>{item.order_no}</Text>
              <Text style={styles.rowAmount}>{formatCurrency(item.cod_amount)}</Text>
            </View>
            <Text style={styles.rowCustomer}>{item.customer_name ?? 'Customer'}</Text>
            <Text style={styles.rowDate}>{formatDateTime(item.cod_collected_at ?? item.created_at)}</Text>
          </Pressable>
        )}
        ListEmptyComponent={<EmptyState title="Nothing here" subtitle="No COD deliveries in this list yet." />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  totalsRow: { flexDirection: 'row', gap: 12, padding: 16, paddingBottom: 8 },
  totalCard: { flex: 1, borderRadius: 14, padding: 14 },
  totalLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  totalValue: { fontSize: 20, fontWeight: '800', marginTop: 4 },
  tabRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 8 },
  tab: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textMuted,
    fontWeight: '700',
    fontSize: 13,
    overflow: 'hidden',
  },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary, color: '#fff' },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  emptyContainer: { flexGrow: 1 },
  row: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowOrder: { fontSize: 14, fontWeight: '800', color: colors.text },
  rowCustomer: { fontSize: 13, color: colors.textMuted, marginTop: 4 },
  rowAmount: { fontSize: 15, fontWeight: '800', color: colors.primary },
  rowDate: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
});
