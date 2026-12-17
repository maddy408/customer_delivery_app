import React, { useCallback, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Feather';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { fetchDeliveryDetail, updateDeliveryStatus, collectCod, sendDeliveryOtp, verifyDeliveryOtpAndComplete } from '../api/deliveries';
import { getApiErrorMessage } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { UpdateStatusModal } from '../components/UpdateStatusModal';
import { CollectCodModal, type CodPaymentMethod } from '../components/CollectCodModal';
import { OtpCompleteModal } from '../components/OtpCompleteModal';
import { ErrorBanner, LoadingView, AppButton } from '../components/common';
import { cardShadow, colors } from '../config/theme';
import { formatCurrency, formatDateTime, formatStatusLabel, joinAddress } from '../utils/formatters';
import type { DeliveriesStackParamList } from '../navigation/types';
import type { DeliveryDetail, DeliveryStatus } from '../types/delivery';

type DetailRoute = RouteProp<DeliveriesStackParamList, 'DeliveryDetail'>;

function openPhoneDialer(phone: string) {
  Linking.openURL(`tel:${phone}`).catch(() => {});
}

function openInMaps(address: string) {
  const query = encodeURIComponent(address);
  const url = Platform.select({
    ios: `maps:0,0?q=${query}`,
    default: `geo:0,0?q=${query}`,
  });
  Linking.openURL(url!).catch(() => {
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`).catch(() => {});
  });
}

export function DeliveryDetailScreen() {
  const { params } = useRoute<DetailRoute>();
  const [delivery, setDelivery] = useState<DeliveryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [codModalVisible, setCodModalVisible] = useState(false);
  const [codSubmitting, setCodSubmitting] = useState(false);
  const [codError, setCodError] = useState<string | null>(null);

  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDelivery(await fetchDeliveryDetail(params.id));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load this delivery.'));
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function handleStatusSubmit(status: DeliveryStatus, note: string, failureReason: string) {
    setStatusSubmitting(true);
    setStatusError(null);
    try {
      const updated = await updateDeliveryStatus(params.id, status, note, failureReason);
      setDelivery(updated);
      setStatusModalVisible(false);
    } catch (err) {
      setStatusError(getApiErrorMessage(err, 'Could not update status.'));
    } finally {
      setStatusSubmitting(false);
    }
  }

  async function handleCodSubmit(notes: string, paymentMethod: CodPaymentMethod) {
    if (!delivery) return;
    setCodSubmitting(true);
    setCodError(null);
    try {
      const updated = await collectCod(params.id, Number(delivery.cod_amount), notes, paymentMethod, true);
      setDelivery(updated);
      setCodModalVisible(false);
    } catch (err) {
      setCodError(getApiErrorMessage(err, 'Could not record COD collection.'));
    } finally {
      setCodSubmitting(false);
    }
  }

  async function handleSendOtp() {
    setSendingOtp(true);
    setOtpError(null);
    try {
      const res = await sendDeliveryOtp(params.id);
      setOtpSentTo(res.masked_phone || 'Customer');
    } catch (err) {
      setOtpError(getApiErrorMessage(err, 'Could not send delivery OTP.'));
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleVerifyOtpSubmit(otp: string, note: string) {
    setVerifyingOtp(true);
    setOtpError(null);
    try {
      const updated = await verifyDeliveryOtpAndComplete(params.id, otp, note);
      setDelivery(updated);
      setOtpModalVisible(false);
      setOtpSentTo(null);
    } catch (err) {
      setOtpError(getApiErrorMessage(err, 'Invalid OTP. Please try again.'));
    } finally {
      setVerifyingOtp(false);
    }
  }

  if (loading && !delivery) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  if (!delivery) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <ErrorBanner message={error ?? 'Delivery not found.'} />
      </SafeAreaView>
    );
  }

  const address = joinAddress([
    delivery.shipping_line1,
    delivery.shipping_line2,
    delivery.shipping_city_district,
    delivery.shipping_state,
    delivery.shipping_pincode,
  ]);
  const showCollectCod = delivery.cod_status === 'PENDING' && delivery.status !== 'DELIVERED';
  const isOnlinePaid = delivery.payment_status === 'PAID' && delivery.cod_status !== 'PENDING';
  const isCompleted = delivery.status === 'DELIVERED';

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <ErrorBanner message={error} /> : null}

        <View style={[styles.card, cardShadow]}>
          <View style={styles.headerRow}>
            <View style={styles.orderTag}>
              <Text style={styles.orderNo}>#{delivery.order_no}</Text>
            </View>
            <StatusBadge status={delivery.status} />
          </View>
          <Text style={styles.meta}>Placed {formatDateTime(delivery.placed_at)}</Text>
          {(delivery.tracking_number || delivery.awb) ? (
            <Text style={styles.meta}>Tracking: {delivery.tracking_number ?? delivery.awb}</Text>
          ) : null}
          {delivery.courier_name ?? delivery.courier_partner ? (
            <Text style={styles.meta}>Courier: {delivery.courier_name ?? delivery.courier_partner}</Text>
          ) : null}

          <View style={styles.badgeRow}>
            <View style={[styles.pill, { backgroundColor: delivery.payment_status === 'PAID' ? '#DCFCE7' : colors.goldSoft }]}>
              <Text style={[styles.pillText, { color: delivery.payment_status === 'PAID' ? '#166534' : '#92400E' }]}>
                {delivery.payment_status === 'PAID' ? '✓ Prepaid' : formatStatusLabel(delivery.payment_status)}
              </Text>
            </View>
            <View style={[styles.pill, { backgroundColor: showCollectCod ? '#FEE2E2' : '#F1F5F9' }]}>
              <Text style={[styles.pillText, { color: showCollectCod ? '#991B1B' : colors.text }]}>
                COD: {formatStatusLabel(delivery.cod_status)}
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.card, cardShadow]}>
          <Text style={styles.sectionTitle}>Customer &amp; Drop Location</Text>
          <Text style={styles.customerName}>{delivery.customer_name ?? '—'}</Text>
          <Text style={styles.address}>{address || 'No address on file'}</Text>

          <View style={styles.actionRow}>
            {delivery.customer_phone ? (
              <Pressable style={styles.actionBtn} onPress={() => openPhoneDialer(delivery.customer_phone!)}>
                <Icon name="phone" size={14} color={colors.navy} />
                <Text style={styles.actionBtnText}>Call Customer</Text>
              </Pressable>
            ) : null}
            {address ? (
              <Pressable style={[styles.actionBtn, styles.actionBtnGold]} onPress={() => openInMaps(address)}>
                <Icon name="map-pin" size={14} color="#92400E" />
                <Text style={[styles.actionBtnText, styles.actionBtnGoldText]}>Open Maps</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={[styles.card, cardShadow]}>
          <Text style={styles.sectionTitle}>Order Items ({delivery.items.length})</Text>
          {delivery.items.map(item => (
            <View key={item.id} style={styles.itemRow}>
              <Text style={styles.itemName} numberOfLines={2}>
                {item.product_name_snapshot}
                {item.variant_label_snapshot ? ` · ${item.variant_label_snapshot}` : ''}
              </Text>
              <Text style={styles.itemQty}>×{item.quantity}</Text>
              <Text style={styles.itemPrice}>{formatCurrency(item.line_total)}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <View style={styles.itemRow}>
            <Text style={styles.totalLabel}>Grand Total</Text>
            <Text style={styles.totalValue}>{formatCurrency(delivery.grand_total)}</Text>
          </View>
        </View>

        <View style={[styles.card, cardShadow]}>
          <Text style={styles.sectionTitle}>Status Timeline</Text>
          {delivery.history.length === 0 ? (
            <Text style={styles.meta}>No history yet.</Text>
          ) : (
            delivery.history.map((entry, idx) => (
              <View key={entry.id} style={styles.historyRow}>
                <View style={styles.timelineCol}>
                  <View style={styles.historyDot} />
                  {idx < delivery.history.length - 1 ? <View style={styles.timelineLine} /> : null}
                </View>
                <View style={styles.historyBody}>
                  <Text style={styles.historyStatus}>{formatStatusLabel(entry.to_status)}</Text>
                  {entry.note ? <Text style={styles.historyNote}>{entry.note}</Text> : null}
                  <Text style={styles.historyMeta}>
                    {formatDateTime(entry.created_at)}
                    {entry.actor_name ? ` · ${entry.actor_name}` : ''}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        {isCompleted ? (
          <View style={styles.completedBanner}>
            <Text style={styles.completedText}>✓ Delivery Completed</Text>
          </View>
        ) : (
          <>
            {showCollectCod ? (
              <AppButton
                label={`Collect ${formatCurrency(delivery.cod_amount)}`}
                variant="danger"
                onPress={() => setCodModalVisible(true)}
                style={styles.bottomButton}
              />
            ) : isOnlinePaid ? (
              <AppButton
                label="OTP &amp; Complete"
                onPress={() => setOtpModalVisible(true)}
                style={[styles.bottomButton, { backgroundColor: colors.success }]}
              />
            ) : null}
            <AppButton
              label="Update Status"
              onPress={() => setStatusModalVisible(true)}
              style={[styles.bottomButton, { backgroundColor: colors.navy }]}
            />
          </>
        )}
      </View>

      <UpdateStatusModal
        visible={statusModalVisible}
        currentStatus={delivery.status}
        submitting={statusSubmitting}
        error={statusError}
        onClose={() => {
          setStatusModalVisible(false);
          setStatusError(null);
        }}
        onSubmit={handleStatusSubmit}
      />

      <CollectCodModal
        visible={codModalVisible}
        codAmount={Number(delivery.cod_amount)}
        submitting={codSubmitting}
        error={codError}
        onClose={() => {
          setCodModalVisible(false);
          setCodError(null);
        }}
        onSubmit={handleCodSubmit}
      />

      <OtpCompleteModal
        visible={otpModalVisible}
        sendingOtp={sendingOtp}
        verifying={verifyingOtp}
        otpSentTo={otpSentTo}
        error={otpError}
        onSendOtp={handleSendOtp}
        onVerify={handleVerifyOtpSubmit}
        onClose={() => {
          setOtpModalVisible(false);
          setOtpError(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 16, paddingBottom: 108 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  orderTag: { backgroundColor: colors.primaryLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  orderNo: { fontSize: 16, fontWeight: '800', color: colors.navy },
  meta: { fontSize: 12.5, color: colors.textMuted, marginTop: 4, fontWeight: '500' },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  pillText: { fontSize: 11, fontWeight: '800' },
  sectionTitle: { fontSize: 12.5, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  customerName: { fontSize: 16, fontWeight: '800', color: colors.text },
  address: { fontSize: 13, color: colors.textMuted, marginTop: 4, lineHeight: 19 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: colors.primaryLight,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  actionBtnText: { fontSize: 13, fontWeight: '800', color: colors.navy },
  actionBtnGold: { backgroundColor: colors.goldSoft, borderColor: '#FDE68A' },
  actionBtnGoldText: { color: '#92400E' },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  itemName: { flex: 1, fontSize: 13.5, fontWeight: '600', color: colors.text },
  itemQty: { fontSize: 13, fontWeight: '700', color: colors.textMuted, marginHorizontal: 10 },
  itemPrice: { fontSize: 13.5, fontWeight: '800', color: colors.text },
  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 6 },
  totalLabel: { flex: 1, fontSize: 14, fontWeight: '800', color: colors.text },
  totalValue: { fontSize: 17, fontWeight: '800', color: colors.navy },
  historyRow: { flexDirection: 'row', marginBottom: 4 },
  timelineCol: { alignItems: 'center', marginRight: 12, width: 12 },
  historyDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.navy, marginTop: 4 },
  timelineLine: { width: 2, flex: 1, backgroundColor: '#CBD5E1', marginTop: 4, minHeight: 22 },
  historyBody: { flex: 1, paddingBottom: 14 },
  historyStatus: { fontSize: 13.5, fontWeight: '800', color: colors.text },
  historyNote: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  historyMeta: { fontSize: 11, color: colors.textMuted, marginTop: 3 },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bottomButton: { flex: 1 },
  completedBanner: {
    flex: 1,
    backgroundColor: '#DCFCE7',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  completedText: { fontSize: 15, fontWeight: '800', color: '#166534' },
});
