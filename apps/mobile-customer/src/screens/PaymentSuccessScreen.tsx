import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
        <View style={styles.iconCircle}>
          <Text style={styles.icon}>✓</Text>
        </View>
        <Text style={styles.title}>Order Placed!</Text>
        <Text style={styles.subtitle}>Your order {order.order_no} has been confirmed.</Text>

        <View style={styles.card}>
          <Row label="Order Number" value={order.order_no} />
          <Row label="Payment Mode" value={order.payment_method ?? 'COD'} />
          <Row label="Amount Paid" value={formatCurrency(order.grand_total)} />
          <Row label="Delivery Address" value={`${order.shipping_line1}, ${order.shipping_city_district}`} />
        </View>

        <AppButton label="View Order" onPress={() => navigation.replace('OrderDetail', { id: order.id })} style={styles.btn} />
        <AppButton label="Continue Shopping" variant="outline" onPress={handleContinue} style={styles.btn} />
      </View>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center' },
  iconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  icon: { fontSize: 36, color: '#fff', fontWeight: '800' },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 13, color: colors.textMuted, marginTop: 6, textAlign: 'center' },
  card: { width: '100%', backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 16, marginTop: 24, marginBottom: 24 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  rowLabel: { fontSize: 12, color: colors.textMuted },
  rowValue: { fontSize: 12, color: colors.text, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  btn: { width: '100%', marginBottom: 10 },
});
