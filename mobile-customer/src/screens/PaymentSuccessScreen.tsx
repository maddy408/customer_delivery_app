import React, { useEffect, useState } from 'react';
import {StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CommonActions, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { fetchOrderDetail } from '../api/orders';
import { AppButton, LoadingView } from '../components/common';
import { colors } from '../config/theme';
import { formatCurrency } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { OrderDetail } from '../types/order';

type Nav = NativeStackNavigationProp<RootStackParamList, 'PaymentSuccess'>;
type SuccessRoute = RouteProp<RootStackParamList, 'PaymentSuccess'>;

export function PaymentSuccessScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<SuccessRoute>();
  const [order, setOrder] = useState<OrderDetail | null>(null);

  useEffect(() => {
    fetchOrderDetail(params.orderId).then(setOrder).catch(() => {});
  }, [params.orderId]);

  function handleContinue() {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'Main', params: { screen: 'Home' } }],
      }),
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Text style={styles.brandMark}>
          <Text style={{ color: colors.navy }}>Shop with </Text>
          <Text style={{ color: colors.primary }}>Adams</Text>
        </Text>

        <View style={styles.iconCircle}>
          <Text style={styles.icon}>✓</Text>
        </View>
        <Text style={styles.title}>Order confirmed!</Text>
        <Text style={styles.subtitle}>Thank you for shopping with us. Your order {order.order_no} has been confirmed.</Text>

        <View style={styles.card}>
          <Row label="Order number" value={`#${order.order_no}`} accent />
          <Row label="Payment mode" value={order.payment_method ?? 'COD'} />
          <Row label="Delivering to" value={`${order.shipping_line1}, ${order.shipping_city_district}`} />
          <View style={styles.divider} />
          <Row label="Total paid" value={formatCurrency(order.grand_total)} bold />
        </View>

        <AppButton label="Continue shopping" onPress={handleContinue} style={styles.btn} />
        <AppButton label="View order in Profile" variant="secondary" onPress={() => navigation.replace('OrderDetail', { id: order.id })} style={styles.btn} />
      </View>
    </SafeAreaView>
  );
}

function Row({ label, value, accent, bold }: { label: string; value: string; accent?: boolean; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, accent && { color: colors.primary }, bold && { fontSize: 14, fontWeight: '800', color: colors.navy }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center' },
  brandMark: { fontSize: 18, fontWeight: '900', marginBottom: 28 },
  iconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.successTint, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  icon: { fontSize: 32, color: colors.success, fontWeight: '900' },
  title: { fontSize: 24, fontWeight: '900', color: colors.navy },
  subtitle: { fontSize: 13.5, color: colors.textMuted, marginTop: 8, textAlign: 'center', lineHeight: 19 },
  card: { width: '100%', backgroundColor: colors.primarySubtle, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 18, marginTop: 24, marginBottom: 28 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, gap: 12 },
  rowLabel: { fontSize: 13, color: colors.textMuted },
  rowValue: { fontSize: 13, color: colors.navy, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 8 },
  btn: { width: '100%', marginBottom: 10 },
});
