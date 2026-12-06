import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../config/theme';
import { formatCurrency } from '../utils/formatters';

interface Props {
  label: string;
  count: number;
  amount?: number;
  accent?: string;
}

export function SummaryCard({ label, count, amount, accent = colors.primary }: Props) {
  return (
    <View style={styles.card}>
      <View style={[styles.accentBar, { backgroundColor: accent }]} />
      <Text style={styles.count}>{count}</Text>
      <Text style={styles.label}>{label}</Text>
      {amount !== undefined && <Text style={styles.amount}>{formatCurrency(amount)}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexBasis: '48%',
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  count: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
  },
  label: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
    fontWeight: '600',
  },
  amount: {
    fontSize: 13,
    color: colors.primary,
    marginTop: 6,
    fontWeight: '700',
  },
});
