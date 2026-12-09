import React, { useCallback, useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/Feather';
import { fetchMyOrders, fetchOrderDetail } from '../api/orders';
import { fetchProductImagesMap } from '../api/catalog';
import { useAuth } from '../store/AuthContext';
import { EmptyState, ErrorBanner, LoadingView } from '../components/common';
import { getApiErrorMessage, resolveImageUrl } from '../api/client';
import { colors, getStatusColor } from '../config/theme';
import { formatCurrency, formatDate, formatStatusLabel } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { OrderItemLine, OrderListItem } from '../types/order';

type Nav = NativeStackNavigationProp<RootStackParamList>;

interface EnrichedOrder extends OrderListItem {
  items?: OrderItemLine[];
  firstImage?: string;
}

export function OrdersScreen() {
  const navigation = useNavigation<Nav>();
  const { isLoggedIn } = useAuth();
  const [orders, setOrders] = useState<EnrichedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    isRefresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const list = await fetchMyOrders();
      setOrders(list);

      // Enrich visible orders with item details & product thumbnails
      const details = await Promise.all(
        list.slice(0, 20).map(async o => {
          try {
            const d = await fetchOrderDetail(o.id);
            return { id: o.id, items: d.items };
          } catch {
            return { id: o.id, items: [] as OrderItemLine[] };
          }
        }),
      );
      const detailMap = new Map(details.map(d => [d.id, d.items]));
      const firstProductIds = details
        .map(d => d.items[0]?.product_id)
        .filter((id): id is number => Boolean(id));
      const imageMap = await fetchProductImagesMap(firstProductIds);

      setOrders(
        list.map(o => {
          const items = detailMap.get(o.id) ?? [];
          const firstPid = items[0]?.product_id;
          return {
            ...o,
            items,
            firstImage: firstPid ? imageMap[firstPid] : undefined,
          };
        }),
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load orders.'));
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (isLoggedIn) load();
      else setLoading(false);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isLoggedIn]),
  );

  if (!isLoggedIn) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <EmptyState title="Log in to see your orders" subtitle="Sign in to track your orders, invoices, and returns." />
        <Pressable style={styles.loginBtn} onPress={() => navigation.navigate('Login', { redirectTo: 'Main' })}>
          <Text style={styles.loginBtnText}>Log In</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.topHeader}>
        <Text style={styles.pageTitle}>My Orders</Text>
        <View style={styles.countPill}>
          <Text style={styles.countPillText}>{orders.length} {orders.length === 1 ? 'order' : 'orders'}</Text>
        </View>
      </View>

      {error ? <ErrorBanner message={error} /> : null}
      <FlatList
        data={orders}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={orders.length === 0 ? styles.emptyContainer : styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.primary]} />}
        renderItem={({ item }) => {
          const statusColor = getStatusColor(item.status);
          const paymentColor = getStatusColor(item.payment_status);
          const firstItem = item.items?.[0];
          const extraCount = (item.items?.length ?? 0) > 1 ? (item.items?.length ?? 0) - 1 : 0;
          const totalQty = (item.items ?? []).reduce((sum, line) => sum + Number(line.quantity || 0), 0);
          const thumbUri = resolveImageUrl(item.firstImage);

          return (
            <Pressable style={styles.card} onPress={() => navigation.navigate('OrderDetail', { id: item.id })}>
              <View style={styles.cardTopRow}>
                <View>
                  <Text style={styles.orderNo}>{item.order_no}</Text>
                  <Text style={styles.date}>{formatDate(item.created_at)}</Text>
                </View>
                <View style={styles.badgeRow}>
                  <View style={[styles.badge, { backgroundColor: statusColor.bg }]}>
                    <Text style={[styles.badgeText, { color: statusColor.fg }]}>{formatStatusLabel(item.status)}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.productRow}>
                {thumbUri ? (
                  <Image source={{ uri: thumbUri }} style={styles.thumb} resizeMode="cover" />
                ) : (
                  <View style={styles.thumbPlaceholder}>
                    <Icon name="package" size={22} color={colors.primary} />
                  </View>
                )}
                <View style={styles.productInfo}>
                  <Text style={styles.productName} numberOfLines={2}>
                    {firstItem ? firstItem.product_name_snapshot : `Order #${item.order_no}`}
                  </Text>
                  {firstItem?.variant_label_snapshot ? (
                    <Text style={styles.variantText} numberOfLines={1}>
                      {firstItem.variant_label_snapshot}
                    </Text>
                  ) : null}
                  <View style={styles.qtyLine}>
                    {totalQty > 0 ? <Text style={styles.qtyText}>Qty: {totalQty}</Text> : null}
                    {extraCount > 0 ? (
                      <View style={styles.morePill}>
                        <Text style={styles.morePillText}>+{extraCount} more</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.totalBlock}>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={styles.total}>{formatCurrency(item.grand_total)}</Text>
                  <View style={[styles.payBadge, { backgroundColor: paymentColor.bg }]}>
                    <Text style={[styles.payBadgeText, { color: paymentColor.fg }]}>
                      {formatStatusLabel(item.payment_status)}
                    </Text>
                  </View>
                </View>
                <View style={styles.viewBtn}>
                  <Text style={styles.viewBtnText}>View Details</Text>
                  <Icon name="chevron-right" size={14} color={colors.primary} />
                </View>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={<EmptyState title="No orders yet" subtitle="Your placed orders will show up here." />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F6F4FA' },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pageTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  countPill: {
    backgroundColor: colors.primaryTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countPillText: { fontSize: 12, fontWeight: '700', color: colors.primary },
  list: { padding: 14, paddingBottom: 28 },
  emptyContainer: { flexGrow: 1 },
  loginBtn: { alignSelf: 'center', backgroundColor: colors.primary, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 12, marginTop: 16 },
  loginBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  orderNo: { fontSize: 14.5, fontWeight: '800', color: colors.text },
  date: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 6 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  thumb: { width: 62, height: 62, borderRadius: 12, backgroundColor: '#F3F0FA' },
  thumbPlaceholder: {
    width: 62,
    height: 62,
    borderRadius: 12,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productInfo: { flex: 1 },
  productName: { fontSize: 14, fontWeight: '700', color: colors.text, lineHeight: 19 },
  variantText: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  qtyLine: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 },
  qtyText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  morePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  morePillText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  totalBlock: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  totalLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  total: { fontSize: 15.5, fontWeight: '900', color: colors.text },
  payBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  payBadgeText: { fontSize: 10.5, fontWeight: '700' },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.primaryTint,
  },
  viewBtnText: { fontSize: 12, fontWeight: '700', color: colors.primary },
});
