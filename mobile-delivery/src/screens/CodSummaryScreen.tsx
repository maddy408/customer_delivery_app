import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { fetchDeliveries } from '../api/deliveries';
import { getApiErrorMessage } from '../api/client';
import { EmptyState, ErrorBanner, LoadingView } from '../components/common';
import { cardShadow, colors } from '../config/theme';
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
      <SafeAreaView style={styles.safe} edges={['top']}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>COD Collections</Text>
        <Text style={styles.headerSub}>Track cash on delivery payouts</Text>
      </View>

      <View style={styles.contentWrap}>
        <View style={styles.totalsRow}>
          <View style={[styles.totalCard, cardShadow, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}>
            <Text style={[styles.totalLabel, { color: '#991B1B' }]}>Pending Collection</Text>
            <Text style={[styles.totalValue, { color: '#991B1B' }]}>{formatCurrency(pendingTotal)}</Text>
          </View>
          <View style={[styles.totalCard, cardShadow, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
            <Text style={[styles.totalLabel, { color: '#166534' }]}>Collected</Text>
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
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.navy]} />}
          renderItem={({ item }) => (
            <Pressable style={[styles.row, cardShadow]} onPress={() => navigation.navigate('DeliveryDetail', { id: item.id })}>
              <View style={styles.rowTop}>
                <View style={styles.orderTag}>
                  <Text style={styles.rowOrder}>#{item.order_no}</Text>
                </View>
                <Text style={styles.rowAmount}>{formatCurrency(item.cod_amount)}</Text>
              </View>
              <Text style={styles.rowCustomer}>{item.customer_name ?? 'Customer'}</Text>
              <Text style={styles.rowDate}>🕒 {formatDateTime(item.cod_collected_at ?? item.created_at)}</Text>
            </Pressable>
          )}
          ListEmptyComponent={<EmptyState title="Nothing here" subtitle="No COD deliveries in this list yet." />}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.navy },
  header: {
    backgroundColor: colors.navy,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 20,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  headerTitle: { fontSize: 21, fontWeight: '800', color: '#FFFFFF' },
  headerSub: { fontSize: 12.5, color: '#CBD5E1', marginTop: 2, fontWeight: '500' },
  contentWrap: { flex: 1, backgroundColor: colors.background },
  totalsRow: { flexDirection: 'row', gap: 12, padding: 16, paddingBottom: 10 },
  totalCard: { flex: 1, borderRadius: 16, padding: 14, borderWidth: 1 },
  totalLabel: { fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.3 },
  totalValue: { fontSize: 20, fontWeight: '800', marginTop: 4 },
  tabRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 10 },
  tab: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    overflow: 'hidden',
  },
  tabActive: { backgroundColor: colors.navy, borderColor: colors.navy, color: '#FFFFFF' },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  emptyContainer: { flexGrow: 1 },
  row: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderTag: { backgroundColor: colors.primaryLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  rowOrder: { fontSize: 13, fontWeight: '800', color: colors.navy },
  rowAmount: { fontSize: 16, fontWeight: '800', color: colors.text },
  rowCustomer: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 8 },
  rowDate: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
});
