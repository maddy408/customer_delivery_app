import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { fetchDeliveries } from '../api/deliveries';
import { getApiErrorMessage } from '../api/client';
import { DeliveryListItem } from '../components/DeliveryListItem';
import { EmptyState, ErrorBanner, LoadingView } from '../components/common';
import { colors } from '../config/theme';
import { DELIVERY_STATUS_FILTERS, type DeliveryListItem as DeliveryListItemType, type DeliveryStatus } from '../types/delivery';
import type { DeliveriesStackParamList } from '../navigation/types';
import { useDebouncedValue } from '../utils/useDebouncedValue';

const PAGE_SIZE = 20;
const FILTERS: Array<{ label: string; value: DeliveryStatus | 'ALL' }> = [
  { label: 'All', value: 'ALL' },
  ...DELIVERY_STATUS_FILTERS.map(s => ({ label: s.replace(/_/g, ' '), value: s })),
];

type Nav = NativeStackNavigationProp<DeliveriesStackParamList, 'DeliveriesList'>;

export function DeliveriesListScreen() {
  const navigation = useNavigation<Nav>();
  const [activeFilter, setActiveFilter] = useState<DeliveryStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 400);

  const [items, setItems] = useState<DeliveryListItemType[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (opts: { page: number; append: boolean; isRefresh?: boolean }) => {
      opts.isRefresh ? setRefreshing(true) : opts.append ? setLoadingMore(true) : setLoading(true);
      setError(null);
      try {
        const res = await fetchDeliveries({
          status: activeFilter === 'ALL' ? undefined : activeFilter,
          search: debouncedSearch || undefined,
          page: opts.page,
          limit: PAGE_SIZE,
        });
        setItems(prev => (opts.append ? [...prev, ...res.deliveries] : res.deliveries));
        setTotal(res.total);
        setPage(opts.page);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Could not load deliveries.'));
      } finally {
        setRefreshing(false);
        setLoadingMore(false);
        setLoading(false);
      }
    },
    [activeFilter, debouncedSearch],
  );

  useEffect(() => {
    load({ page: 1, append: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFilter, debouncedSearch]);

  useFocusEffect(
    useCallback(() => {
      load({ page: 1, append: false, isRefresh: items.length > 0 });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const hasMore = items.length < total;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.searchWrap}>
        <TextInput
          style={styles.search}
          placeholder="Order #, customer, pincode…"
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={styles.filterContent}>
        {FILTERS.map(f => (
          <Text
            key={f.value}
            onPress={() => setActiveFilter(f.value)}
            style={[styles.filterChip, activeFilter === f.value && styles.filterChipActive]}
          >
            {f.label}
          </Text>
        ))}
      </ScrollView>

      {error ? <ErrorBanner message={error} /> : null}

      {loading ? (
        <LoadingView />
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={items.length === 0 ? styles.emptyContainer : styles.listContent}
          renderItem={({ item }) => (
            <DeliveryListItem item={item} onPress={() => navigation.navigate('DeliveryDetail', { id: item.id })} />
          )}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load({ page: 1, append: false, isRefresh: true })} colors={[colors.primary]} />
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasMore && !loadingMore) load({ page: page + 1, append: true });
          }}
          ListEmptyComponent={<EmptyState title="No deliveries found" subtitle="Try a different status filter or search term." />}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={styles.footerSpinner} color={colors.primary} /> : undefined}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  searchWrap: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  search: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  filterRow: { flexGrow: 0, marginBottom: 8 },
  filterContent: { paddingHorizontal: 16, gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    marginRight: 8,
    overflow: 'hidden',
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    color: '#fff',
  },
  listContent: { paddingVertical: 8, paddingBottom: 24 },
  emptyContainer: { flexGrow: 1 },
  footerSpinner: { marginVertical: 16 },
});
