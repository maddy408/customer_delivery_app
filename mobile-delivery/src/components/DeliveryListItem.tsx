import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/Feather';
import { cardShadow, colors } from '../config/theme';
import { formatCurrency, formatDateTime, joinAddress } from '../utils/formatters';
import { StatusBadge } from './StatusBadge';
import type { DeliveryListItem as DeliveryListItemType } from '../types/delivery';

export function DeliveryListItem({ item, onPress }: { item: DeliveryListItemType; onPress: () => void }) {
  const codPending = item.cod_status === 'PENDING';

  return (
    <Pressable style={({ pressed }) => [styles.card, cardShadow, pressed && styles.cardPressed]} onPress={onPress}>
      <View style={styles.headerRow}>
        <View style={styles.orderPill}>
          <Text style={styles.orderNo}>#{item.order_no}</Text>
        </View>
        <StatusBadge status={item.status} />
      </View>

      <Text style={styles.customer}>{item.customer_name ?? 'Customer'}</Text>
      <View style={styles.addressRow}>
        <Icon name="map-pin" size={13} color={colors.textMuted} />
        <Text style={styles.address} numberOfLines={1}>
          {joinAddress([item.shipping_city_district, item.shipping_pincode]) || 'Address pending'}
        </Text>
      </View>

      <View style={styles.divider} />

      <View style={styles.footerRow}>
        <View>
          <Text style={styles.totalLabel}>Order Value</Text>
          <Text style={styles.total}>{formatCurrency(item.grand_total)}</Text>
        </View>
        {codPending ? (
          <View style={styles.codChip}>
            <Text style={styles.codChipText}>COD Due {formatCurrency(item.cod_amount)}</Text>
          </View>
        ) : (
          <View style={styles.paidChip}>
            <Text style={styles.paid}>{item.payment_status === 'PAID' ? '✓ Prepaid' : item.payment_status}</Text>
          </View>
        )}
      </View>

      {item.expected_delivery_date ? (
        <View style={styles.etaRow}>
          <Icon name="clock" size={12} color={colors.textMuted} />
          <Text style={styles.eta}>ETA {formatDateTime(item.expected_delivery_date)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 15,
    marginHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  orderPill: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  orderNo: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.navy,
  },
  customer: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  address: {
    flex: 1,
    fontSize: 12.5,
    color: colors.textMuted,
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 11,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  total: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginTop: 1,
  },
  paidChip: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  paid: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#166534',
  },
  codChip: {
    backgroundColor: colors.goldSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  codChipText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#92400E',
  },
  etaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  eta: {
    fontSize: 11.5,
    color: colors.textMuted,
    fontWeight: '600',
  },
});
