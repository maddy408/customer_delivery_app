import React, { useCallback, useState } from 'react';
import { Linking, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { fetchDeliveryDetail, updateDeliveryStatus, collectCod } from '../api/deliveries';
import { getApiErrorMessage } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { UpdateStatusModal } from '../components/UpdateStatusModal';
import { CollectCodModal } from '../components/CollectCodModal';
import { ErrorBanner, LoadingView, AppButton } from '../components/common';
import { colors } from '../config/theme';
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

  async function handleCodSubmit(notes: string) {
    if (!delivery) return;
    setCodSubmitting(true);
    setCodError(null);
    try {
      const updated = await collectCod(params.id, Number(delivery.cod_amount), notes);
      setDelivery(updated);
      setCodModalVisible(false);
    } catch (err) {
      setCodError(getApiErrorMessage(err, 'Could not record COD collection.'));
    } finally {
      setCodSubmitting(false);
    }
  }

  if (loading && !delivery) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  if (!delivery) {
    return (
      <SafeAreaView style={styles.safe}>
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
  const showCollectCod = delivery.cod_status === 'PENDING';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <ErrorBanner message={error} /> : null}

        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.orderNo}>{delivery.order_no}</Text>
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
            <View style={[styles.pill, { backgroundColor: delivery.payment_status === 'PAID' ? '#dcfce7' : '#fef3c7' }]}>
              <Text style={styles.pillText}>{delivery.payment_status === 'PAID' ? 'Prepaid' : formatStatusLabel(delivery.payment_status)}</Text>
            </View>
            <View style={[styles.pill, { backgroundColor: showCollectCod ? '#fee2e2' : '#f1f5f9' }]}>
              <Text style={styles.pillText}>COD: {formatStatusLabel(delivery.cod_status)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Customer</Text>
          <Text style={styles.customerName}>{delivery.customer_name ?? '—'}</Text>
          <Text style={styles.address}>{address || 'No address on file'}</Text>

          <View style={styles.actionRow}>
            {delivery.customer_phone ? (
              <Pressable style={styles.actionBtn} onPress={() => openPhoneDialer(delivery.customer_phone!)}>
                <Text style={styles.actionBtnText}>📞 Call Customer</Text>
              </Pressable>
            ) : null}
            {address ? (
              <Pressable style={styles.actionBtn} onPress={() => openInMaps(address)}>
                <Text style={styles.actionBtnText}>🗺️ Open in Maps</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.card}>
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

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Status History</Text>
          {delivery.history.length === 0 ? (
            <Text style={styles.meta}>No history yet.</Text>
          ) : (
            delivery.history.map(entry => (
              <View key={entry.id} style={styles.historyRow}>
                <View style={styles.historyDot} />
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
        {showCollectCod ? (
          <AppButton label={`Collect COD · ${formatCurrency(delivery.cod_amount)}`} variant="danger" onPress={() => setCodModalVisible(true)} style={styles.bottomButton} />
        ) : null}
        <AppButton label="Update Status" onPress={() => setStatusModalVisible(true)} style={styles.bottomButton} />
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 16, paddingBottom: 100 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderNo: { fontSize: 18, fontWeight: '800', color: colors.text },
  meta: { fontSize: 13, color: colors.textMuted, marginTop: 4 },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  pillText: { fontSize: 11, fontWeight: '700', color: colors.text },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: 8 },
  customerName: { fontSize: 15, fontWeight: '700', color: colors.text },
  address: { fontSize: 13, color: colors.textMuted, marginTop: 4, lineHeight: 18 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  actionBtn: {
    flex: 1,
    backgroundColor: '#f0fdfa',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#99f6e4',
  },
  actionBtnText: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  itemName: { flex: 1, fontSize: 13, color: colors.text },
  itemQty: { fontSize: 13, color: colors.textMuted, marginHorizontal: 10 },
  itemPrice: { fontSize: 13, fontWeight: '700', color: colors.text },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  totalLabel: { flex: 1, fontSize: 14, fontWeight: '800', color: colors.text },
  totalValue: { fontSize: 15, fontWeight: '800', color: colors.primary },
  historyRow: { flexDirection: 'row', marginBottom: 14 },
  historyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 5, marginRight: 10 },
  historyBody: { flex: 1 },
  historyStatus: { fontSize: 13, fontWeight: '700', color: colors.text },
  historyNote: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  historyMeta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bottomButton: { flex: 1 },
});
