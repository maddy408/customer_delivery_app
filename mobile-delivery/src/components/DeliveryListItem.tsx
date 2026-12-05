import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../config/theme';
import { formatCurrency, formatDateTime, joinAddress } from '../utils/formatters';
import { StatusBadge } from './StatusBadge';
import type { DeliveryListItem as DeliveryListItemType } from '../types/delivery';

export function DeliveryListItem({ item, onPress }: { item: DeliveryListItemType; onPress: () => void }) {
  const codPending = item.cod_status === 'PENDING';

  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]} onPress={onPress}>
      <View style={styles.headerRow}>
        <Text style={styles.orderNo}>{item.order_no}</Text>
        <StatusBadge status={item.status} />
      </View>

      <Text style={styles.customer}>{item.customer_name ?? 'Customer'}</Text>
      <Text style={styles.address} numberOfLines={1}>
        {joinAddress([item.shipping_city_district, item.shipping_pincode])}
      </Text>

      <View style={styles.footerRow}>
        <Text style={styles.total}>{formatCurrency(item.grand_total)}</Text>
        {codPending ? (
          <View style={styles.codChip}>
            <Text style={styles.codChipText}>COD due {formatCurrency(item.cod_amount)}</Text>
          </View>
        ) : (
          <Text style={styles.paid}>{item.payment_status === 'PAID' ? 'Prepaid' : item.payment_status}</Text>
        )}
      </View>

      {item.expected_delivery_date ? (
        <Text style={styles.eta}>ETA {formatDateTime(item.expected_delivery_date)}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardPressed: {
    opacity: 0.7,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  orderNo: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  customer: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  address: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  total: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  paid: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.success,
  },
  codChip: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  codChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400e',
  },
  eta: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 6,
  },
});
