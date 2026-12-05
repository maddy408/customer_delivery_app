import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../config/theme';
import { formatCurrency } from '../utils/formatters';
import { AppButton, ErrorBanner } from './common';

interface Props {
  visible: boolean;
  codAmount: number;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (notes: string) => void;
}

/**
 * The backend requires the collected amount to match `cod_amount` exactly
 * (within ±0.01) — it rejects partial or over-collection rather than
 * silently truncating. So the amount here is shown read-only (it's not
 * something the driver can get wrong) and only notes are editable.
 */
export function CollectCodModal({ visible, codAmount, submitting, error, onClose, onSubmit }: Props) {
  const [notes, setNotes] = useState('');

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Collect COD</Text>

          {error ? <ErrorBanner message={error} /> : null}

          <View style={styles.amountBox}>
            <Text style={styles.amountLabel}>Amount to collect</Text>
            <Text style={styles.amount}>{formatCurrency(codAmount)}</Text>
          </View>

          <TextInput
            style={styles.input}
            placeholder="Notes (optional)"
            placeholderTextColor={colors.textMuted}
            value={notes}
            onChangeText={setNotes}
            multiline
          />

          <View style={styles.actions}>
            <AppButton label="Cancel" variant="secondary" onPress={onClose} style={styles.actionButton} />
            <AppButton label="Confirm Collection" onPress={() => onSubmit(notes.trim())} loading={submitting} style={styles.actionButton} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  title: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 14 },
  amountBox: {
    backgroundColor: '#f0fdf4',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 14,
  },
  amountLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  amount: { fontSize: 28, fontWeight: '800', color: colors.success, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
    minHeight: 60,
    textAlignVertical: 'top',
    marginBottom: 14,
  },
  actions: { flexDirection: 'row', gap: 12 },
  actionButton: { flex: 1 },
});
