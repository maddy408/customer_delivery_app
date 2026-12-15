import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/Feather';
import { fetchMyOrders } from '../api/orders';
import { useAuth } from '../store/AuthContext';
import { useCart } from '../store/CartContext';
import { EmptyState, ErrorBanner, LoadingView } from '../components/common';
import { NavySilkHeader } from '../components/NavySilkHeader';
import { getApiErrorMessage } from '../api/client';
import { colors, getStatusColor } from '../config/theme';
import { formatCurrency, formatDate, formatStatusLabel } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { OrderListItem } from '../types/order';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function OrdersScreen() {
  const navigation = useNavigation<Nav>();
  const { isLoggedIn } = useAuth();
  const { cart } = useCart();
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DELIVERED' | 'IN_TRANSIT' | 'CANCELLED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    isRefresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      setOrders(await fetchMyOrders());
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

  const renderHeader = () => (
    <NavySilkHeader
      slim
      title="My Orders"
      onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      rightContent={
        <Pressable style={styles.cartIconBtn} onPress={() => navigation.navigate('Cart')}>
          <Icon name="shopping-cart" size={18} color="#FFFFFF" />
          {cart.item_count > 0 ? (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{cart.item_count > 9 ? '9+' : cart.item_count}</Text>
            </View>
          ) : null}
        </Pressable>
      }
    />
  );

  const filteredOrders = orders.filter(o => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'DELIVERED') return o.status === 'DELIVERED';
    if (statusFilter === 'CANCELLED') return o.status === 'CANCELLED' || o.status === 'RETURNED' || o.status === 'REFUNDED';
    return o.status !== 'DELIVERED' && o.status !== 'CANCELLED' && o.status !== 'RETURNED' && o.status !== 'REFUNDED';
  });

  if (!isLoggedIn) {
    return (
      <View style={styles.safe}>
        {renderHeader()}
        <View style={styles.guestWrap}>
          <EmptyState title="Log in to see your orders" subtitle="Track deliveries, view invoices, and reorder in one tap." />
          <Pressable style={styles.loginBtn} onPress={() => navigation.navigate('Login', { redirectTo: 'Main' })}>
            <Text style={styles.loginBtnText}>Log In</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.safe}>
        {renderHeader()}
        <LoadingView />
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      {renderHeader()}
      <View style={styles.filterBar}>
        {(
          [
            { key: 'ALL', label: 'All' },
            { key: 'DELIVERED', label: 'Delivered' },
            { key: 'IN_TRANSIT', label: 'In Transit' },
            { key: 'CANCELLED', label: 'Cancelled' },
          ] as const
        ).map(tab => {
          const active = statusFilter === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[styles.filterPill, active && styles.filterPillActive]}
              onPress={() => setStatusFilter(tab.key)}
            >
              <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <ErrorBanner message={error} /> : null}
      <FlatList
        data={filteredOrders}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={orders.length === 0 ? styles.emptyContainer : styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.primary]} />}
        renderItem={({ item }) => {
          const statusColor = getStatusColor(item.status);
          const paymentColor = getStatusColor(item.payment_status);
          return (
            <Pressable style={styles.card} onPress={() => navigation.navigate('OrderDetail', { id: item.id })}>
              <View style={styles.cardTop}>
                <View style={styles.iconBox}>
                  <Icon name="package" size={18} color={colors.navy} />
                </View>
                <View style={styles.orderMeta}>
                  <Text style={styles.orderNo} numberOfLines={1}>
                    #{item.order_no}
                  </Text>
                  <Text style={styles.date}>{formatDate(item.created_at)}</Text>
                </View>
                <Text style={styles.total}>{formatCurrency(item.grand_total)}</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.cardBottom}>
                <View style={styles.badgeRow}>
                  <View style={[styles.badge, { backgroundColor: statusColor.bg }]}>
                    <Text style={[styles.badgeText, { color: statusColor.fg }]}>
                      Order: {formatStatusLabel(item.status)}
                    </Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: paymentColor.bg }]}>
                    <Text style={[styles.badgeText, { color: paymentColor.fg }]}>
                      Pay: {formatStatusLabel(item.payment_status)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.viewLink}>Details →</Text>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={<EmptyState title="No orders yet" subtitle="Your placed orders will show up here." />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  pageTitle: { fontSize: 21, fontWeight: '900', color: colors.navy },
  countText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wishlistLink: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6, paddingHorizontal: 8 },
  wishlistText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  cartIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.lightBlueCard,
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
  },
  filterPillActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  filterPillText: { fontSize: 12, fontWeight: '700', color: colors.navy },
  filterPillTextActive: { color: '#FFFFFF' },
  cartBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  cartBadgeText: { color: colors.gold, fontSize: 9.5, fontWeight: '900' },
  guestWrap: { flex: 1, justifyContent: 'center', paddingBottom: 40 },
  list: { padding: 16, paddingBottom: 28 },
  emptyContainer: { flexGrow: 1 },
  loginBtn: { alignSelf: 'center', backgroundColor: colors.navy, paddingHorizontal: 30, paddingVertical: 13, borderRadius: 999, marginTop: 12 },
  loginBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderMeta: { flex: 1 },
  orderNo: { fontSize: 14.5, fontWeight: '800', color: colors.navy },
  date: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  total: { fontSize: 16, fontWeight: '900', color: colors.primary },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 11 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  viewLink: { fontSize: 12.5, fontWeight: '700', color: colors.primary },
});
