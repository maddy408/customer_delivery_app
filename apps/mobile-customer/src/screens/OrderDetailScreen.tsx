import React, { useCallback, useState } from 'react';
import { Modal, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import RazorpayCheckout from 'react-native-razorpay';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import * as ordersApi from '../api/orders';
import { createRazorpayOrder, verifyRazorpayPayment } from '../api/payments';
import { getApiErrorMessage } from '../api/client';
import { useAuth } from '../store/AuthContext';
import { AppButton, ErrorBanner, LoadingView } from '../components/common';
import { colors, getStatusColor } from '../config/theme';
import { formatCurrency, formatDateTime, formatStatusLabel } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { OrderDetail } from '../types/order';

type DetailRoute = RouteProp<RootStackParamList, 'OrderDetail'>;

const CANCELLABLE_STATUSES = ['PENDING', 'CONFIRMED'];

export function OrderDetailScreen() {
  const { params } = useRoute<DetailRoute>();
  const { customer } = useAuth();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [delivery, setDelivery] = useState<Awaited<ReturnType<typeof ordersApi.fetchOrderDelivery>>>(null);
  const [loading, setLoading] = useState(true);
  const [retryingPayment, setRetryingPayment] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [orderData, deliveryData] = await Promise.all([ordersApi.fetchOrderDetail(params.id), ordersApi.fetchOrderDelivery(params.id)]);
      setOrder(orderData);
      setDelivery(deliveryData);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load this order.'));
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function handleCancel() {
    if (!cancelReason.trim()) {
      setCancelError('Please tell us why you are cancelling.');
      return;
    }
    setCancelError(null);
    setCancelSubmitting(true);
    try {
      const updated = await ordersApi.cancelOrder(params.id, cancelReason.trim());
      setOrder(updated);
      setCancelModalVisible(false);
    } catch (err) {
      setCancelError(getApiErrorMessage(err, 'Could not cancel this order.'));
    } finally {
      setCancelSubmitting(false);
    }
  }

  async function handleRetryPayment() {
    if (!order) return;
    setRetryingPayment(true);
    setError(null);
    try {
      const rzpOrder = await createRazorpayOrder(order.id);
      const result = await RazorpayCheckout.open({
        key: rzpOrder.key_id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        order_id: rzpOrder.razorpay_order_id,
        name: 'Shop with Adams',
        description: `Order ${rzpOrder.order_no}`,
        prefill: { name: customer?.name, email: customer?.email ?? undefined, contact: customer?.phone ?? undefined },
        theme: { color: colors.primary },
      });
      await verifyRazorpayPayment({
        order_id: order.id,
        razorpay_order_id: result.razorpay_order_id || rzpOrder.razorpay_order_id,
        razorpay_payment_id: result.razorpay_payment_id,
        razorpay_signature: result.razorpay_signature,
      });
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Payment was not completed. Pull down to refresh status.'));
    } finally {
      setRetryingPayment(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.safe}>
        <ErrorBanner message={error ?? 'Order not found.'} />
      </SafeAreaView>
    );
  }

  const statusColor = getStatusColor(order.status);
  const canCancel = CANCELLABLE_STATUSES.includes(order.status);
  const canRetryPayment =
    order.payment_status === 'PENDING' &&
    order.payment_method === 'RAZORPAY' &&
    order.status !== 'CANCELLED';

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} colors={[colors.primary]} />}
      >
        {error ? <ErrorBanner message={error} /> : null}
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.orderNo}>{order.order_no}</Text>
            <View style={[styles.badge, { backgroundColor: statusColor.bg }]}>
              <Text style={[styles.badgeText, { color: statusColor.fg }]}>{formatStatusLabel(order.status)}</Text>
            </View>
          </View>
          <Text style={styles.meta}>Placed {formatDateTime(order.placed_at)}</Text>
        </View>

        {delivery && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Delivery Tracking</Text>
            {delivery.courier_name ? <Text style={styles.meta}>Courier: {delivery.courier_name}</Text> : null}
            {delivery.tracking_number ? <Text style={styles.meta}>Tracking #: {delivery.tracking_number}</Text> : null}
            {delivery.expected_delivery_date ? <Text style={styles.meta}>Expected: {formatDateTime(delivery.expected_delivery_date)}</Text> : null}
            {delivery.delivered_at ? <Text style={styles.meta}>Delivered: {formatDateTime(delivery.delivered_at)}</Text> : null}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Items</Text>
          {order.items.map(item => (
            <View key={item.id} style={styles.itemRow}>
              <Text style={styles.itemName} numberOfLines={2}>
                {item.product_name_snapshot}
                {item.variant_label_snapshot ? ` · ${item.variant_label_snapshot}` : ''}
              </Text>
              <Text style={styles.itemQty}>×{item.quantity}</Text>
              <Text style={styles.itemPrice}>{formatCurrency(item.line_total)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Price Breakdown</Text>
          <Row label="Subtotal" value={formatCurrency(order.subtotal)} />
          {Number(order.coupon_discount_total) > 0 && <Row label={`Coupon (${order.coupon_code ?? ''})`} value={`- ${formatCurrency(order.coupon_discount_total)}`} />}
          {Number(order.referral_discount_total) > 0 && <Row label="Referral Discount" value={`- ${formatCurrency(order.referral_discount_total)}`} />}
          <Row label="Delivery" value={formatCurrency(order.shipping_total)} />
          <Row label="Tax" value={formatCurrency(order.tax_total)} />
          <View style={styles.divider} />
          <Row label="Grand Total" value={formatCurrency(order.grand_total)} bold />
          <Row label="Payment Method" value={order.payment_method ?? 'COD'} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Shipping Address</Text>
          <Text style={styles.meta}>{order.shipping_name} · {order.shipping_phone}</Text>
          <Text style={styles.meta}>
            {order.shipping_line1}
            {order.shipping_line2 ? `, ${order.shipping_line2}` : ''}, {order.shipping_city_district}, {order.shipping_state} - {order.shipping_pincode}
          </Text>
        </View>

        {order.status_history.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Status Timeline</Text>
            {order.status_history.map((entry, idx) => (
              <View key={idx} style={styles.historyRow}>
                <View style={styles.historyDot} />
                <View style={styles.historyBody}>
                  <Text style={styles.historyStatus}>{formatStatusLabel(entry.to_status)}</Text>
                  {entry.note ? <Text style={styles.historyNote}>{entry.note}</Text> : null}
                  <Text style={styles.historyMeta}>{formatDateTime(entry.created_at)}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {order.refund && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Refund ({order.refund.refund_no})</Text>
            <Text style={styles.meta}>Amount: {formatCurrency(order.refund.amount)}</Text>
            <Text style={styles.meta}>Method: {order.refund.method}</Text>
            <Text style={styles.meta}>Status: {formatStatusLabel(order.refund.status)}</Text>
            {order.refund.gateway_refund_id ? (
              <Text style={styles.meta}>Razorpay Refund ID: {order.refund.gateway_refund_id}</Text>
            ) : null}
            {order.refund.processed_at ? (
              <Text style={styles.meta}>Processed: {formatDateTime(order.refund.processed_at)}</Text>
            ) : null}
            {order.refund.status === 'FAILED' ? (
              <Text style={styles.refundWarning}>Your refund needs manual attention — please contact support.</Text>
            ) : order.refund.status === 'COMPLETED' ? (
              <Text style={styles.refundOk}>Refund completed via Razorpay. It will reflect in your bank/UPI within 5–7 business days.</Text>
            ) : (
              <Text style={styles.refundOk}>Your refund has been initiated and will reflect in your account shortly.</Text>
            )}
          </View>
        )}

        {canRetryPayment && (
          <AppButton
            label="Complete / Retry Payment"
            onPress={handleRetryPayment}
            loading={retryingPayment}
            style={styles.cancelBtn}
          />
        )}
        {canCancel && <AppButton label="Cancel Order" variant="danger" onPress={() => setCancelModalVisible(true)} style={styles.cancelBtn} />}
      </ScrollView>

      <Modal visible={cancelModalVisible} animationType="slide" transparent onRequestClose={() => setCancelModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Cancel Order</Text>
            {cancelError ? <ErrorBanner message={cancelError} /> : null}
            <TextInput
              style={styles.modalInput}
              placeholder="Reason for cancellation"
              placeholderTextColor={colors.textMuted}
              value={cancelReason}
              onChangeText={setCancelReason}
              multiline
            />
            <View style={styles.modalActions}>
              <AppButton label="Keep Order" variant="secondary" onPress={() => setCancelModalVisible(false)} style={styles.modalBtn} />
              <AppButton label="Confirm Cancel" variant="danger" loading={cancelSubmitting} onPress={handleCancel} style={styles.modalBtn} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, bold && styles.rowBold]}>{label}</Text>
      <Text style={[styles.rowValue, bold && styles.rowBold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 16, paddingBottom: 32 },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderNo: { fontSize: 17, fontWeight: '800', color: colors.text },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 4, lineHeight: 18 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: 8 },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  itemName: { flex: 1, fontSize: 13, color: colors.text },
  itemQty: { fontSize: 13, color: colors.textMuted, marginHorizontal: 10 },
  itemPrice: { fontSize: 13, fontWeight: '700', color: colors.text },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  rowLabel: { fontSize: 12, color: colors.textMuted },
  rowValue: { fontSize: 12, color: colors.text, fontWeight: '600' },
  rowBold: { fontSize: 15, fontWeight: '800', color: colors.text },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  historyRow: { flexDirection: 'row', marginBottom: 12 },
  historyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 5, marginRight: 10 },
  historyBody: { flex: 1 },
  historyStatus: { fontSize: 13, fontWeight: '700', color: colors.text },
  historyNote: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  historyMeta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  refundOk: { fontSize: 12, color: colors.success, fontWeight: '600', marginTop: 6 },
  refundWarning: { fontSize: 12, color: colors.warning, fontWeight: '600', marginTop: 6 },
  cancelBtn: { marginTop: 4, marginBottom: 20 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 14 },
  modalInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, fontSize: 14, color: colors.text, minHeight: 80, textAlignVertical: 'top', marginBottom: 16 },
  modalActions: { flexDirection: 'row', gap: 12 },
  modalBtn: { flex: 1 },
});
