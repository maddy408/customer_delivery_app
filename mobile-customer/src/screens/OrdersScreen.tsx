import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { fetchMyOrders } from '../api/orders';
import { useAuth } from '../store/AuthContext';
import { EmptyState, ErrorBanner, LoadingView } from '../components/common';
import { getApiErrorMessage } from '../api/client';
import { getStatusColor } from '../config/theme';
import { colors } from '../config/theme';
import { formatCurrency, formatDate, formatStatusLabel } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { OrderListItem } from '../types/order';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function OrdersScreen() {
  const navigation = useNavigation<Nav>();
  const { isLoggedIn } = useAuth();
  const [orders, setOrders] = useState<OrderListItem[]>([]);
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

  if (!isLoggedIn) {
    return (
      <SafeAreaView style={styles.safe}>
        <EmptyState title="Log in to see your orders" />
        <Pressable style={styles.loginBtn} onPress={() => navigation.navigate('Login', { redirectTo: 'Main' })}>
          <Text style={styles.loginBtnText}>Log In</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {error ? <ErrorBanner message={error} /> : null}
      <FlatList
        data={orders}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={orders.length === 0 ? styles.emptyContainer : styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.primary]} />}
        renderItem={({ item }) => {
          const statusColor = getStatusColor(item.status);
          const paymentColor = getStatusColor(item.payment_status);
          return (
            <Pressable style={styles.card} onPress={() => navigation.navigate('OrderDetail', { id: item.id })}>
              <View style={styles.headerRow}>
                <Text style={styles.orderNo}>{item.order_no}</Text>
                <Text style={styles.total}>{formatCurrency(item.grand_total)}</Text>
              </View>
              <Text style={styles.date}>{formatDate(item.created_at)}</Text>
              <View style={styles.badgeRow}>
                <View style={[styles.badge, { backgroundColor: statusColor.bg }]}>
                  <Text style={[styles.badgeText, { color: statusColor.fg }]}>{formatStatusLabel(item.status)}</Text>
                </View>
                <View style={[styles.badge, { backgroundColor: paymentColor.bg }]}>
                  <Text style={[styles.badgeText, { color: paymentColor.fg }]}>{formatStatusLabel(item.payment_status)}</Text>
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
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16 },
  emptyContainer: { flexGrow: 1 },
  loginBtn: { alignSelf: 'center', backgroundColor: colors.primary, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 12, marginTop: 16 },
  loginBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderNo: { fontSize: 14, fontWeight: '800', color: colors.text },
  total: { fontSize: 14, fontWeight: '800', color: colors.text },
  date: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700' },
});
