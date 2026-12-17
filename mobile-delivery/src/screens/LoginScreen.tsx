import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Feather';
import { useAuth } from '../store/AuthContext';
import { getApiErrorMessage } from '../api/client';
import { AppButton, ErrorBanner } from '../components/common';
import { cardShadow, colors } from '../config/theme';

export function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <View style={styles.emblem}>
              <Icon name="truck" size={28} color={colors.navy} />
            </View>
            <Text style={styles.brand}>Adams Delivery</Text>
            <Text style={styles.subtitle}>Fleet &amp; Partner Portal</Text>
          </View>

          <View style={[styles.card, cardShadow]}>
            <Text style={styles.cardTitle}>Sign In</Text>
            <Text style={styles.cardDesc}>Enter your staff credentials to view assigned deliveries.</Text>

            {error ? <ErrorBanner message={error} /> : null}

            <View style={styles.field}>
              <Text style={styles.label}>Staff Email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="driver1@example.com"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                autoComplete="password"
              />
            </View>

            <AppButton label="Sign In to Dashboard" onPress={handleSubmit} loading={submitting} style={styles.submit} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.navy },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20, backgroundColor: colors.background },
  hero: {
    backgroundColor: colors.navy,
    borderRadius: 24,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginBottom: -22,
    zIndex: 1,
  },
  emblem: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emblemIcon: { fontSize: 30 },
  brand: { fontSize: 24, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.3 },
  subtitle: { fontSize: 13, color: '#CBD5E1', marginTop: 4, fontWeight: '600' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 22,
    paddingTop: 36,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  cardDesc: { fontSize: 13, color: colors.textMuted, marginTop: 4, marginBottom: 20 },
  field: { marginBottom: 16 },
  label: { fontSize: 12, fontWeight: '800', color: colors.text, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
  },
  submit: { marginTop: 8, backgroundColor: colors.navy },
});
