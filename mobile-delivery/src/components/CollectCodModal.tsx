import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Icon from 'react-native-vector-icons/Feather';
import { colors } from '../config/theme';
import { formatCurrency } from '../utils/formatters';
import { AppButton, ErrorBanner } from './common';

export type CodPaymentMethod = 'CASH' | 'GPAY' | 'UPI';

interface Props {
  visible: boolean;
  codAmount: number;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (notes: string, paymentMethod: CodPaymentMethod) => void;
}

const METHODS: Array<{ key: CodPaymentMethod; label: string; icon: string }> = [
  { key: 'CASH', label: 'Cash (COD)', icon: 'dollar-sign' },
  { key: 'GPAY', label: 'GPay / UPI', icon: 'smartphone' },
];

export function CollectCodModal({ visible, codAmount, submitting, error, onClose, onSubmit }: Props) {
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<CodPaymentMethod>('CASH');

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Collect Payment &amp; Complete</Text>

          {error ? <ErrorBanner message={error} /> : null}

          <View style={styles.amountBox}>
            <Text style={styles.amountLabel}>Amount to Collect</Text>
            <Text style={styles.amount}>{formatCurrency(codAmount)}</Text>
          </View>

          <Text style={styles.sectionLabel}>Payment Mode</Text>
          <View style={styles.methodRow}>
            {METHODS.map(m => {
              const active = paymentMethod === m.key;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => setPaymentMethod(m.key)}
                  style={[styles.methodBtn, active && styles.methodBtnActive]}
                >
                  <Icon name={m.icon} size={15} color={active ? colors.navy : colors.textMuted} />
                  <Text style={[styles.methodText, active && styles.methodTextActive]}>{m.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            style={styles.input}
            placeholder="Transaction ref / notes (optional)"
            placeholderTextColor={colors.textMuted}
            value={notes}
            onChangeText={setNotes}
            multiline
          />

          <View style={styles.actions}>
            <AppButton label="Cancel" variant="secondary" onPress={onClose} style={styles.actionButton} />
            <AppButton
              label="Collect &amp; Complete"
              onPress={() => onSubmit(notes.trim(), paymentMethod)}
              loading={submitting}
              style={[styles.actionButton, { backgroundColor: colors.navy }]}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  title: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 14 },
  amountBox: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginBottom: 14,
  },
  amountLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase' },
  amount: { fontSize: 28, fontWeight: '800', color: colors.success, marginTop: 4 },
  sectionLabel: { fontSize: 12, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', marginBottom: 8 },
  methodRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  methodBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodBtnActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.navy,
  },
  methodText: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
  methodTextActive: { color: colors.navy, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
    minHeight: 56,
    textAlignVertical: 'top',
    marginBottom: 14,
  },
  actions: { flexDirection: 'row', gap: 12 },
  actionButton: { flex: 1 },
});
