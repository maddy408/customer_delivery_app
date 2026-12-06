import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getStatusColor } from '../config/theme';
import { formatStatusLabel } from '../utils/formatters';

export function StatusBadge({ status }: { status: string }) {
  const { bg, fg } = getStatusColor(status);
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg }]}>{formatStatusLabel(status)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
  },
});
