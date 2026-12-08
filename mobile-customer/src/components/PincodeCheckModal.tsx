import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchPincodeServiceability } from '../api/catalog';
import { getApiErrorMessage } from '../api/client';
import { AppButton, ErrorBanner } from './common';
import { colors } from '../config/theme';

/**
 * Simplified parity with the storefront's LocationPromptModal: that web
 * version auto-detects GPS + reverse-geocodes via free third-party APIs
 * with no backend call until a pincode is known. Doing the same on RN
 * would need an extra native geolocation + permissions dependency this
 * build doesn't include — so here the shopper just types their pincode
 * directly, and we hit the same `/delivery/check-pincode` backend endpoint.
 */
export interface PincodeResult {
  serviceable: boolean;
  pincode?: string;
  location?: string;
  area?: string;
  district?: string;
  state?: string;
  message: string;
  estimated_delivery?: string;
  delivery_charge?: string;
}

export function PincodeCheckModal({
  visible,
  onClose,
  onSelectLocation,
}: {
  visible: boolean;
  onClose: () => void;
  onSelectLocation?: (res: PincodeResult) => void;
}) {
  const insets = useSafeAreaInsets();
  const [pincode, setPincode] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<PincodeResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCheck() {
    if (!/^[1-9]\d{5}$/.test(pincode)) {
      setError('Enter a valid 6-digit pincode.');
      return;
    }
    setError(null);
    setChecking(true);
    try {
      const res: PincodeResult = await fetchPincodeServiceability(pincode);
      setResult(res);
      if (res?.serviceable && onSelectLocation) {
        onSelectLocation({ ...res, pincode });
      }
    } catch (err: unknown) {
      const apiMsg =
        (err as { response?: { data?: { message?: string; error?: string } } })?.response?.data?.message ??
        getApiErrorMessage(err, 'Could not check this pincode right now.');
      setError(apiMsg);
    } finally {
      setChecking(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: Math.max(24, insets.bottom + 16) }]}>
          <Text style={styles.title}>Check Delivery Availability</Text>
          <Text style={styles.subtitle}>Enter your pincode to see delivery time and COD availability.</Text>

          {error ? <ErrorBanner message={error} /> : null}

          <TextInput
            style={styles.input}
            placeholder="6-digit pincode"
            placeholderTextColor={colors.textMuted}
            value={pincode}
            onChangeText={setPincode}
            keyboardType="number-pad"
            maxLength={6}
          />

          {result && (
            <View style={[styles.resultBox, { backgroundColor: result.serviceable ? '#dcfce7' : '#fee2e2' }]}>
              <Text style={[styles.resultText, { color: result.serviceable ? '#166534' : '#991b1b' }]}>{result.message}</Text>
            </View>
          )}

          <View style={styles.actions}>
            <AppButton label="Close" variant="secondary" onPress={onClose} style={styles.actionBtn} />
            <AppButton label="Check" onPress={handleCheck} loading={checking} style={styles.actionBtn} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 12, color: colors.textMuted, marginTop: 4, marginBottom: 14 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, marginBottom: 12 },
  resultBox: { borderRadius: 10, padding: 12, marginBottom: 12 },
  resultText: { fontSize: 12, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 12 },
  actionBtn: { flex: 1 },
});
