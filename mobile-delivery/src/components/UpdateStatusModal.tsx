import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../config/theme';
import { formatStatusLabel } from '../utils/formatters';
import { AppButton, ErrorBanner } from './common';
import { ALLOWED_TRANSITIONS, type DeliveryStatus } from '../types/delivery';

interface Props {
  visible: boolean;
  currentStatus: DeliveryStatus;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (status: DeliveryStatus, note: string, failureReason: string) => void;
}

export function UpdateStatusModal({ visible, currentStatus, submitting, error, onClose, onSubmit }: Props) {
  const [selected, setSelected] = useState<DeliveryStatus | null>(null);
  const [note, setNote] = useState('');
  const [failureReason, setFailureReason] = useState('');

  const options = ALLOWED_TRANSITIONS[currentStatus] ?? [];
  const isFailed = selected === 'FAILED';
  const canSubmit = selected !== null && (!isFailed || note.trim() !== '' || failureReason.trim() !== '');

  function reset() {
    setSelected(null);
    setNote('');
    setFailureReason('');
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Update Delivery Status</Text>
          <Text style={styles.subtitle}>Current: {formatStatusLabel(currentStatus)}</Text>

          {error ? <ErrorBanner message={error} /> : null}

          {options.length === 0 ? (
            <Text style={styles.noOptions}>This delivery has no further status changes available.</Text>
          ) : (
            <ScrollView style={styles.optionsScroll}>
              {options.map(status => (
                <Pressable
                  key={status}
                  style={[styles.option, selected === status && styles.optionSelected]}
                  onPress={() => setSelected(status)}
                >
                  <Text style={[styles.optionText, selected === status && styles.optionTextSelected]}>
                    {formatStatusLabel(status)}
                  </Text>
                </Pressable>
              ))}

              {isFailed && (
                <TextInput
                  style={styles.input}
                  placeholder="Failure reason (required if no note)"
                  placeholderTextColor={colors.textMuted}
                  value={failureReason}
                  onChangeText={setFailureReason}
                />
              )}

              <TextInput
                style={[styles.input, styles.noteInput]}
                placeholder="Note (optional)"
                placeholderTextColor={colors.textMuted}
                value={note}
                onChangeText={setNote}
                multiline
              />
            </ScrollView>
          )}

          <View style={styles.actions}>
            <AppButton
              label="Cancel"
              variant="secondary"
              onPress={() => {
                reset();
                onClose();
              }}
              style={styles.actionButton}
            />
            <AppButton
              label="Confirm"
              onPress={() => selected && onSubmit(selected, note.trim(), failureReason.trim())}
              disabled={!canSubmit}
              loading={submitting}
              style={styles.actionButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '80%' },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 13, color: colors.textMuted, marginTop: 2, marginBottom: 12 },
  noOptions: { fontSize: 14, color: colors.textMuted, paddingVertical: 20 },
  optionsScroll: { marginBottom: 12 },
  option: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  optionSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  optionText: { fontSize: 14, fontWeight: '600', color: colors.text },
  optionTextSelected: { color: '#fff' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
    marginTop: 4,
    marginBottom: 8,
  },
  noteInput: { minHeight: 70, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', gap: 12 },
  actionButton: { flex: 1 },
});
