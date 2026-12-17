import React, { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Feather';
import * as ordersApi from '../api/orders';
import { getApiErrorMessage } from '../api/client';
import { AppButton, ErrorBanner, LoadingView } from '../components/common';
import { colors, getStatusColor } from '../config/theme';
import { formatCurrency, formatDateTime, formatStatusLabel } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { OrderDetail, OrderItemLine } from '../types/order';

type DetailRoute = RouteProp<RootStackParamList, 'OrderDetail'>;

const CANCELLABLE_STATUSES = ['PENDING', 'CONFIRMED'];

const RETURN_REASONS = [
  'Damaged product',
  'Defective / not working',
  'Wrong product received',
  'Missing parts or accessories',
  'Product different from description',
  'Quality not satisfactory',
  'Size / fit issue',
  'Ordered by mistake',
  'Other',
];

const RETURN_CONDITIONS = ['Unopened / Sealed', 'Opened but unused', 'Damaged / Defective'];

export function OrderDetailScreen() {
  const insets = useSafeAreaInsets();
  const { params } = useRoute<DetailRoute>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [delivery, setDelivery] = useState<Awaited<ReturnType<typeof ordersApi.fetchOrderDelivery>>>(null);
  const [returnData, setReturnData] = useState<ordersApi.OrderReturnRecord | null>(null);
  const [eligibility, setEligibility] = useState<ordersApi.ReturnEligibilityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const [returnModalVisible, setReturnModalVisible] = useState(false);
  const [returnTargetItem, setReturnTargetItem] = useState<(OrderItemLine & { remaining_qty?: number }) | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [returnDescription, setReturnDescription] = useState('');
  const [returnQty, setReturnQty] = useState(1);
  const [returnCondition, setReturnCondition] = useState('');
  const [returnPackaging, setReturnPackaging] = useState<'yes' | 'no' | ''>('');
  const [returnResolution, setReturnResolution] = useState<'REFUND' | 'REPLACEMENT'>('REFUND');
  const [returnConfirmed, setReturnConfirmed] = useState(false);
  const [returnSubmitting, setReturnSubmitting] = useState(false);
  const [returnError, setReturnError] = useState<string | null>(null);
  const [returnSuccess, setReturnSuccess] = useState<string | null>(null);

  const [invoiceModalVisible, setInvoiceModalVisible] = useState(false);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [invoiceData, setInvoiceData] = useState<ordersApi.CustomerInvoiceResponse | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);

  async function handleOpenInvoice() {
    if (!order) return;
    setInvoiceModalVisible(true);
    setInvoiceLoading(true);
    setInvoiceError(null);
    try {
      const data = await ordersApi.fetchOrderInvoice(order.id);
      setInvoiceData(data);
    } catch (err) {
      setInvoiceError(getApiErrorMessage(err, 'Could not load invoice.'));
    } finally {
      setInvoiceLoading(false);
    }
  }

  async function handleShareInvoice() {
    if (!invoiceData?.invoice) return;
    const inv = invoiceData.invoice;
    const lines = (inv.items || [])
      .map(it => `- ${it.product_name_snapshot} x${it.quantity} = ${formatCurrency(it.line_total)}`)
      .join('\n');
    const summary = [
      `${invoiceData.store?.store_name || 'Shop with Adams'} — TAX INVOICE`,
      `Invoice: ${inv.invoice_no}`,
      `Order: ${invoiceData.order.order_no}`,
      `Date: ${formatDateTime(inv.created_at)}`,
      '',
      lines,
      '',
      `Subtotal: ${formatCurrency(inv.subtotal)}`,
      `Tax: ${formatCurrency(inv.tax_total)}`,
      `Delivery: ${Number(inv.shipping_total) > 0 ? formatCurrency(inv.shipping_total) : 'Free'}`,
      `Grand Total: ${formatCurrency(inv.grand_total)}`,
    ].join('\n');
    await Share.share({ message: summary, title: `Invoice ${inv.invoice_no}` }).catch(() => {});
  }

  const load = useCallback(
    async (isRefresh = false) => {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError(null);
      try {
        const [orderData, deliveryData, retData, eligData] = await Promise.all([
          ordersApi.fetchOrderDetail(params.id),
          ordersApi.fetchOrderDelivery(params.id),
          ordersApi.fetchOrderReturn(params.id),
          ordersApi.fetchReturnEligibility(params.id),
        ]);
        setOrder(orderData);
        setDelivery(deliveryData);
        setReturnData(retData);
        setEligibility(eligData);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Could not load this order.'));
      } finally {
        setRefreshing(false);
        setLoading(false);
      }
    },
    [params.id],
  );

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
      setCancelReason('');
    } catch (err) {
      setCancelError(getApiErrorMessage(err, 'Could not cancel this order.'));
    } finally {
      setCancelSubmitting(false);
    }
  }

  function openReturnModal(item: OrderItemLine, remainingQty?: number) {
    setReturnTargetItem({ ...item, remaining_qty: remainingQty });
    setReturnReason('');
    setReturnDescription('');
    setReturnQty(1);
    setReturnCondition('');
    setReturnPackaging('');
    setReturnResolution('REFUND');
    setReturnConfirmed(false);
    setReturnError(null);
    setReturnModalVisible(true);
  }

  async function handleSubmitReturn() {
    if (!returnTargetItem) return;
    if (!returnReason) {
      setReturnError('Please select a return reason.');
      return;
    }
    if (returnReason === 'Other' && !returnDescription.trim()) {
      setReturnError('Please describe the reason when "Other" is selected.');
      return;
    }
    if (!returnCondition) {
      setReturnError('Please select the product condition.');
      return;
    }
    if (!returnPackaging) {
      setReturnError('Please specify whether original packaging is available.');
      return;
    }
    if (!returnConfirmed) {
      setReturnError('Please confirm that the return details are accurate.');
      return;
    }

    setReturnError(null);
    setReturnSubmitting(true);
    try {
      const formData = new FormData();
      formData.append(
        'payload',
        JSON.stringify({
          reason: returnReason,
          description: returnDescription.trim(),
          condition: returnCondition,
          packaging_available: returnPackaging === 'yes',
          resolution: returnResolution,
          confirmed: true,
          items: [{ order_item_id: returnTargetItem.id, qty: returnQty }],
        }),
      );
      const created = await ordersApi.submitOrderReturn(params.id, formData);
      setReturnModalVisible(false);
      setReturnSuccess(
        created?.return_no
          ? `Return Request #${created.return_no} submitted! Our team is reviewing it.`
          : 'Return request submitted! Our team is reviewing it.',
      );
      load(true);
    } catch (err) {
      setReturnError(getApiErrorMessage(err, 'Failed to submit return request.'));
    } finally {
      setReturnSubmitting(false);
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
  const maxReturnQty = Math.max(1, returnTargetItem?.remaining_qty ?? returnTargetItem?.quantity ?? 1);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.primary]} />}
      >
        {returnSuccess ? (
          <View style={styles.successBanner}>
            <Text style={styles.successBannerText}>{returnSuccess}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.orderNo}>{order.order_no}</Text>
            <View style={[styles.badge, { backgroundColor: statusColor.bg }]}>
              <Text style={[styles.badgeText, { color: statusColor.fg }]}>{formatStatusLabel(order.status)}</Text>
            </View>
          </View>
          <Text style={styles.meta}>Placed {formatDateTime(order.placed_at)}</Text>
          {(order as any).approval_status === 'PENDING_APPROVAL' && order.status !== 'CANCELLED' ? (
            <View style={{ marginTop: 10, backgroundColor: '#FEF3C7', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#FDE68A' }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#92400E' }}>
                ⏳ Awaiting Store Approval (Beyond 10 km) — We will notify you once approved.
              </Text>
            </View>
          ) : null}
          {order.status === 'DELIVERED' ? (
            <Pressable style={styles.invoiceBtn} onPress={handleOpenInvoice}>
              <Icon name="file-text" size={15} color={colors.gold} />
              <Text style={styles.invoiceBtnText}>View / Share Invoice</Text>
            </Pressable>
          ) : null}
        </View>

        {delivery && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Delivery Tracking</Text>
            {delivery.courier_name ? <Text style={styles.meta}>Courier: {delivery.courier_name}</Text> : null}
            {delivery.tracking_number ? <Text style={styles.meta}>Tracking #: {delivery.tracking_number}</Text> : null}
            {delivery.expected_delivery_date ? <Text style={styles.meta}>Expected: {formatDateTime(delivery.expected_delivery_date)}</Text> : null}
            {delivery.delivered_at ? <Text style={styles.meta}>Delivered: {formatDateTime(delivery.delivered_at)}</Text> : null}
            {delivery.tracking_url ? (
              <Pressable style={styles.trackLink} onPress={() => Linking.openURL(delivery.tracking_url!).catch(() => {})}>
                <Text style={styles.trackLinkText}>Track Shipment ↗</Text>
              </Pressable>
            ) : null}
          </View>
        )}

        {returnData && (
          <View style={styles.card}>
            <View style={styles.headerRow}>
              <Text style={styles.sectionTitle}>
                Return {returnData.return_no ? `#${returnData.return_no}` : 'Status'}
              </Text>
              <View style={[styles.badge, { backgroundColor: getStatusColor(returnData.status).bg }]}>
                <Text style={[styles.badgeText, { color: getStatusColor(returnData.status).fg }]}>
                  {formatStatusLabel(returnData.status)}
                </Text>
              </View>
            </View>
            {returnData.reason ? <Text style={styles.meta}>Reason: {returnData.reason}</Text> : null}
            {returnData.resolution ? <Text style={styles.meta}>Resolution: {formatStatusLabel(returnData.resolution)}</Text> : null}
            {returnData.refund_amount ? <Text style={styles.meta}>Refund Amount: {formatCurrency(returnData.refund_amount)}</Text> : null}
            {returnData.admin_notes ? <Text style={styles.meta}>Note: {returnData.admin_notes}</Text> : null}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Items</Text>
          {order.items.map(item => {
            const eligItem = eligibility?.items?.find(e => Number(e.order_item_id) === Number(item.id));
            return (
              <View key={item.id} style={styles.itemBlock}>
                <View style={styles.itemRow}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.product_name_snapshot}
                    {item.variant_label_snapshot ? ` · ${item.variant_label_snapshot}` : ''}
                  </Text>
                  <Text style={styles.itemQty}>×{item.quantity}</Text>
                  <Text style={styles.itemPrice}>{formatCurrency(item.line_total)}</Text>
                </View>
                {eligItem?.eligible ? (
                  <Pressable style={styles.returnItemBtn} onPress={() => openReturnModal(item, eligItem.remaining_qty)}>
                    <Text style={styles.returnItemText}>Request Return</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
          {eligibility?.window_expired ? (
            <Text style={styles.meta}>Return window has expired for this order.</Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Price Breakdown</Text>
          <Row label="Subtotal" value={formatCurrency(order.subtotal)} />
          {Number(order.coupon_discount_total) > 0 && (
            <Row label={`Coupon (${order.coupon_code ?? ''})`} value={`- ${formatCurrency(order.coupon_discount_total)}`} />
          )}
          {Number(order.referral_discount_total) > 0 && (
            <Row label="Referral Discount" value={`- ${formatCurrency(order.referral_discount_total)}`} />
          )}
          <Row label="Delivery" value={formatCurrency(order.shipping_total)} />
          <Row label="Tax" value={formatCurrency(order.tax_total)} />
          <View style={styles.divider} />
          <Row label="Grand Total" value={formatCurrency(order.grand_total)} bold />
          <Row label="Payment Method" value={order.payment_method ?? 'COD'} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Shipping Address</Text>
          <Text style={styles.meta}>
            {order.shipping_name} · {order.shipping_phone}
          </Text>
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
            <Text style={styles.sectionTitle}>Refund</Text>
            <Text style={styles.meta}>Amount: {formatCurrency(order.refund.amount)}</Text>
            <Text style={styles.meta}>Status: {formatStatusLabel(order.refund.status)}</Text>
            {order.refund.status === 'FAILED' ? (
              <Text style={styles.refundWarning}>Your refund needs manual attention — please contact support.</Text>
            ) : (
              <Text style={styles.refundOk}>Your refund has been initiated and will reflect in your account shortly.</Text>
            )}
          </View>
        )}

        {canCancel && <AppButton label="Cancel Order" variant="danger" onPress={() => setCancelModalVisible(true)} style={styles.cancelBtn} />}
      </ScrollView>

      <Modal visible={cancelModalVisible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => setCancelModalVisible(false)}>
        <KeyboardAvoidingView behavior="padding" style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: Math.max(24, insets.bottom + 16) }]}>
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
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={returnModalVisible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => setReturnModalVisible(false)}>
        <KeyboardAvoidingView behavior="padding" style={styles.modalBackdrop}>
          <ScrollView style={styles.returnModalScroll} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.modalSheet, { paddingBottom: Math.max(24, insets.bottom + 16) }]}>
            <Text style={styles.modalTitle}>Request Return</Text>
            {returnTargetItem ? (
              <Text style={styles.meta}>{returnTargetItem.product_name_snapshot}</Text>
            ) : null}
            {returnError ? <ErrorBanner message={returnError} /> : null}

            <Text style={styles.fieldLabel}>Reason *</Text>
            <View style={styles.chipWrap}>
              {RETURN_REASONS.map(r => (
                <Pressable
                  key={r}
                  style={[styles.choiceChip, returnReason === r && styles.choiceChipActive]}
                  onPress={() => setReturnReason(r)}
                >
                  <Text style={[styles.choiceChipText, returnReason === r && styles.choiceChipTextActive]}>{r}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Condition *</Text>
            <View style={styles.chipWrap}>
              {RETURN_CONDITIONS.map(c => (
                <Pressable
                  key={c}
                  style={[styles.choiceChip, returnCondition === c && styles.choiceChipActive]}
                  onPress={() => setReturnCondition(c)}
                >
                  <Text style={[styles.choiceChipText, returnCondition === c && styles.choiceChipTextActive]}>{c}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Original packaging available? *</Text>
            <View style={styles.chipWrap}>
              {(['yes', 'no'] as const).map(opt => (
                <Pressable
                  key={opt}
                  style={[styles.choiceChip, returnPackaging === opt && styles.choiceChipActive]}
                  onPress={() => setReturnPackaging(opt)}
                >
                  <Text style={[styles.choiceChipText, returnPackaging === opt && styles.choiceChipTextActive]}>
                    {opt === 'yes' ? 'Yes' : 'No'}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Resolution</Text>
            <View style={styles.chipWrap}>
              {(['REFUND', 'REPLACEMENT'] as const).map(res => (
                <Pressable
                  key={res}
                  style={[styles.choiceChip, returnResolution === res && styles.choiceChipActive]}
                  onPress={() => setReturnResolution(res)}
                >
                  <Text style={[styles.choiceChipText, returnResolution === res && styles.choiceChipTextActive]}>
                    {res === 'REFUND' ? 'Refund' : 'Replacement'}
                  </Text>
                </Pressable>
              ))}
            </View>

            {maxReturnQty > 1 ? (
              <View style={styles.qtyRow}>
                <Text style={styles.fieldLabel}>Quantity (max {maxReturnQty})</Text>
                <View style={styles.qtyControls}>
                  <Pressable style={styles.qtyBtn} onPress={() => setReturnQty(q => Math.max(1, q - 1))}>
                    <Text style={styles.qtyBtnText}>−</Text>
                  </Pressable>
                  <Text style={styles.qtyVal}>{returnQty}</Text>
                  <Pressable style={styles.qtyBtn} onPress={() => setReturnQty(q => Math.min(maxReturnQty, q + 1))}>
                    <Text style={styles.qtyBtnText}>+</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            <Text style={styles.fieldLabel}>Details</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Describe the issue (required if 'Other')"
              placeholderTextColor={colors.textMuted}
              value={returnDescription}
              onChangeText={setReturnDescription}
              multiline
            />

            <Pressable style={styles.confirmRow} onPress={() => setReturnConfirmed(v => !v)}>
              <View style={[styles.checkbox, returnConfirmed && styles.checkboxChecked]}>
                {returnConfirmed ? <Text style={styles.checkMark}>✓</Text> : null}
              </View>
              <Text style={styles.confirmText}>I confirm the return details provided are accurate.</Text>
            </Pressable>

            <View style={styles.modalActions}>
              <AppButton label="Cancel" variant="secondary" onPress={() => setReturnModalVisible(false)} style={styles.modalBtn} />
              <AppButton label="Submit Return" loading={returnSubmitting} onPress={handleSubmitReturn} style={styles.modalBtn} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={invoiceModalVisible} transparent animationType="slide" onRequestClose={() => setInvoiceModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <ScrollView style={styles.returnModalScroll} contentContainerStyle={[styles.modalSheet, { paddingBottom: Math.max(24, insets.bottom + 16) }]}>
            <View style={styles.headerRow}>
              <Text style={styles.modalTitle}>Order Tax Invoice</Text>
              <Pressable onPress={() => setInvoiceModalVisible(false)} hitSlop={8}>
                <Icon name="x" size={20} color={colors.navy} />
              </Pressable>
            </View>
            {invoiceLoading ? (
              <LoadingView label="Loading invoice…" />
            ) : invoiceError ? (
              <ErrorBanner message={invoiceError} />
            ) : invoiceData?.invoice ? (
              <View>
                <View style={styles.invBox}>
                  <Text style={styles.invStore}>{invoiceData.store?.store_name || 'Shop with Adams'}</Text>
                  <Text style={styles.meta}>Invoice: {invoiceData.invoice.invoice_no}</Text>
                  <Text style={styles.meta}>Order: {invoiceData.order.order_no}</Text>
                  <Text style={styles.meta}>Date: {formatDateTime(invoiceData.invoice.created_at)}</Text>
                </View>

                <View style={styles.invBox}>
                  <Text style={styles.sectionTitle}>Billed / Shipped To</Text>
                  <Text style={styles.meta}>
                    {invoiceData.order.shipping_name} · {invoiceData.order.shipping_phone}
                  </Text>
                  <Text style={styles.meta}>
                    {[invoiceData.order.shipping_line1, invoiceData.order.shipping_city_district, invoiceData.order.shipping_state, invoiceData.order.shipping_pincode]
                      .filter(Boolean)
                      .join(', ')}
                  </Text>
                </View>

                <View style={styles.invBox}>
                  <Text style={styles.sectionTitle}>Items</Text>
                  {(invoiceData.invoice.items || []).map((it, idx) => (
                    <View key={it.id || idx} style={styles.itemRow}>
                      <Text style={styles.itemName} numberOfLines={2}>
                        {it.product_name_snapshot}
                      </Text>
                      <Text style={styles.itemQty}>×{it.quantity}</Text>
                      <Text style={styles.itemPrice}>{formatCurrency(it.line_total)}</Text>
                    </View>
                  ))}
                  <View style={styles.divider} />
                  <Row label="Subtotal" value={formatCurrency(invoiceData.invoice.subtotal)} />
                  <Row label="Tax" value={formatCurrency(invoiceData.invoice.tax_total)} />
                  <Row label="Delivery" value={Number(invoiceData.invoice.shipping_total) > 0 ? formatCurrency(invoiceData.invoice.shipping_total) : 'Free'} />
                  <Row label="Grand Total" value={formatCurrency(invoiceData.invoice.grand_total)} bold />
                </View>

                <View style={styles.modalActions}>
                  <AppButton label="Share / Save" onPress={handleShareInvoice} style={styles.modalBtn} />
                  <AppButton label="Close" variant="secondary" onPress={() => setInvoiceModalVisible(false)} style={styles.modalBtn} />
                </View>
              </View>
            ) : null}
          </ScrollView>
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
  successBanner: { backgroundColor: '#dcfce7', borderRadius: 10, padding: 12, marginBottom: 14 },
  successBannerText: { color: '#166534', fontSize: 13, fontWeight: '700' },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderNo: { fontSize: 17, fontWeight: '800', color: colors.text },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 4, lineHeight: 18 },
  trackLink: { marginTop: 8, alignSelf: 'flex-start' },
  trackLinkText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: 8 },
  itemBlock: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  itemRow: { flexDirection: 'row', alignItems: 'center' },
  itemName: { flex: 1, fontSize: 13, color: colors.text },
  itemQty: { fontSize: 13, color: colors.textMuted, marginHorizontal: 10 },
  itemPrice: { fontSize: 13, fontWeight: '700', color: colors.text },
  returnItemBtn: {
    marginTop: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: colors.primaryTint,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  returnItemText: { fontSize: 11, fontWeight: '700', color: colors.primary },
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
  returnModalScroll: { maxHeight: '88%' },
  modalSheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 8 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: colors.text, marginTop: 12, marginBottom: 6 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choiceChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.primarySubtle,
  },
  choiceChipActive: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  choiceChipText: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  choiceChipTextActive: { color: colors.primary, fontWeight: '700' },
  qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qtyBtn: { width: 30, height: 30, borderRadius: 8, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  qtyBtnText: { fontSize: 16, fontWeight: '800', color: colors.primary },
  qtyVal: { fontSize: 14, fontWeight: '800', color: colors.text },
  modalInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: colors.text,
    minHeight: 72,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  confirmRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkMark: { color: '#fff', fontSize: 12, fontWeight: '800' },
  confirmText: { flex: 1, fontSize: 12, color: colors.text },
  modalActions: { flexDirection: 'row', gap: 12 },
  modalBtn: { flex: 1 },
  invoiceBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.navy,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  invoiceBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  invBox: {
    backgroundColor: colors.primarySubtle,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  invStore: { fontSize: 15, fontWeight: '900', color: colors.navy, marginBottom: 4 },
});
