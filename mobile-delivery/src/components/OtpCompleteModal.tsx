import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../config/theme';
import { AppButton, ErrorBanner } from './common';

interface Props {
  visible: boolean;
  sendingOtp: boolean;
  verifying: boolean;
  otpSentTo: string | null;
  error: string | null;
  onSendOtp: () => void;
  onVerify: (otp: string, note: string) => void;
  onClose: () => void;
}

export function OtpCompleteModal({
  visible,
  sendingOtp,
  verifying,
  otpSentTo,
  error,
  onSendOtp,
  onVerify,
  onClose,
}: Props) {
  const [otp, setOtp] = useState('');
  const [note, setNote] = useState('');

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Online Paid — OTP Verification</Text>
          <Text style={styles.subtitle}>
            Send a verification OTP to the customer and enter it below to mark this order Completed.
          </Text>

          {error ? <ErrorBanner message={error} /> : null}

          <AppButton
            label={otpSentTo ? `Resend OTP (${otpSentTo})` : 'Send Delivery OTP to Customer'}
            variant="secondary"
            onPress={onSendOtp}
            loading={sendingOtp}
            style={styles.sendBtn}
          />

          {otpSentTo ? (
            <View style={styles.sentBanner}>
              <Text style={styles.sentText}>✓ OTP sent to {otpSentTo} &amp; customer app</Text>
            </View>
          ) : null}

          <Text style={styles.label}>Enter Customer OTP</Text>
          <TextInput
            style={styles.otpInput}
            placeholder="6-digit OTP"
            placeholderTextColor={colors.textMuted}
            value={otp}
            onChangeText={t => setOtp(t.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
          />

          <TextInput
            style={styles.noteInput}
            placeholder="Delivery note (optional)"
            placeholderTextColor={colors.textMuted}
            value={note}
            onChangeText={setNote}
          />

          <View style={styles.actions}>
            <AppButton label="Cancel" variant="secondary" onPress={onClose} style={styles.actionButton} />
            <AppButton
              label="Verify &amp; Complete"
              onPress={() => onVerify(otp.trim(), note.trim())}
              disabled={otp.trim().length < 4}
              loading={verifying}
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
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 13, color: colors.textMuted, marginTop: 4, marginBottom: 14, lineHeight: 18 },
  sendBtn: { marginBottom: 10 },
  sentBanner: {
    backgroundColor: '#DCFCE7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  sentText: { fontSize: 12.5, fontWeight: '700', color: '#166534' },
  label: { fontSize: 12, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', marginBottom: 6 },
  otpInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 6,
    textAlign: 'center',
    color: colors.navy,
    backgroundColor: '#F8FAFC',
    marginBottom: 10,
  },
  noteInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: colors.text,
    marginBottom: 14,
  },
  actions: { flexDirection: 'row', gap: 12 },
  actionButton: { flex: 1 },
});
