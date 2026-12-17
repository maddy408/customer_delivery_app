import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/Feather';
import { cardShadow, colors } from '../config/theme';
import { formatCurrency } from '../utils/formatters';

interface Props {
  label: string;
  count: number;
  amount?: number;
  accent?: string;
  icon?: string;
}

export function SummaryCard({ label, count, amount, accent = colors.primary, icon }: Props) {
  return (
    <View style={[styles.card, cardShadow]}>
      <View style={styles.topRow}>
        <View style={[styles.iconBadge, { backgroundColor: `${accent}18` }]}>
          <Icon name={icon ?? 'package'} size={18} color={accent} />
        </View>
        <View style={[styles.dot, { backgroundColor: accent }]} />
      </View>
      <Text style={styles.count}>{count}</Text>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      {amount !== undefined && (
        <View style={styles.amountPill}>
          <Text style={[styles.amount, { color: accent }]}>{formatCurrency(amount)}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexBasis: '48.2%',
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {
    fontSize: 18,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  count: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.5,
  },
  label: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
    fontWeight: '700',
  },
  amountPill: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  amount: {
    fontSize: 13,
    fontWeight: '800',
  },
});
