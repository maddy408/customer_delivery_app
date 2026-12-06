import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../store/AuthContext';
import { sendOtp } from '../api/auth';
import { getApiErrorMessage } from '../api/client';
import { AppButton, ErrorBanner } from '../components/common';
import { colors } from '../config/theme';
import { env } from '../config/env';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Login'>;
type LoginRoute = RouteProp<RootStackParamList, 'Login'>;

const PHONE_REGEX = /^[6-9]\d{9}$/;

export function LoginScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<LoginRoute>();
  const { loginWithOtp, loginWithGoogle } = useAuth();

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function goBackAfterLogin() {
    if (params?.redirectTo) {
      navigation.navigate(params.redirectTo as never);
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Main', { screen: 'Home' });
    }
  }

  async function handleSendOtp() {
    if (!PHONE_REGEX.test(phone)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await sendOtp(phone, 'LOGIN');
      setOtpSent(true);
      setCooldown(res.cooldown_seconds ?? 60);
      const timer = setInterval(() => {
        setCooldown(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not send OTP. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyAndLogin() {
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await loginWithOtp(phone, otp.trim());
      goBackAfterLogin();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid or expired OTP.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    setGoogleSubmitting(true);
    try {
      GoogleSignin.configure({ webClientId: env.GOOGLE_WEB_CLIENT_ID, offlineAccess: false });
      await GoogleSignin.hasPlayServices();
      const result = await GoogleSignin.signIn();
      const idToken = (result as { idToken?: string; data?: { idToken?: string } }).idToken
        ?? (result as { data?: { idToken?: string } }).data?.idToken;
      if (!idToken) throw new Error('Google sign-in did not return an id token.');
      await loginWithGoogle(idToken);
      goBackAfterLogin();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === statusCodes.SIGN_IN_CANCELLED) {
        // user cancelled — no error banner needed
      } else {
        setError(getApiErrorMessage(err, 'Google sign-in failed. Please try again.'));
      }
    } finally {
      setGoogleSubmitting(false);
    }
  }

  function openPolicy(slug: string, title: string) {
    navigation.navigate('Policy', { slug, title });
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {navigation.canGoBack() ? (
            <Pressable onPress={() => navigation.goBack()} style={{ alignSelf: 'flex-start', marginBottom: 12, paddingVertical: 4 }} hitSlop={8}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>← Back</Text>
            </Pressable>
          ) : null}
          <Text style={styles.brand}>Shop with Adams</Text>
          <Text style={styles.subtitle}>Log in to continue shopping</Text>

          {error ? <ErrorBanner message={error} /> : null}

          <View style={styles.field}>
            <Text style={styles.label}>Mobile Number</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="10-digit mobile number"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              maxLength={10}
              editable={!otpSent}
            />
          </View>

          {otpSent && (
            <View style={styles.field}>
              <Text style={styles.label}>Enter OTP</Text>
              <TextInput
                style={styles.input}
                value={otp}
                onChangeText={setOtp}
                placeholder="6-digit OTP"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                maxLength={6}
              />
              <Text
                style={[styles.resend, cooldown > 0 && styles.resendDisabled]}
                onPress={cooldown > 0 ? undefined : handleSendOtp}
              >
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
              </Text>
            </View>
          )}

          <AppButton
            label={otpSent ? 'Verify & Log In' : 'Send OTP'}
            onPress={otpSent ? handleVerifyAndLogin : handleSendOtp}
            loading={submitting}
            style={styles.submit}
          />

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          <AppButton
            label="Continue with Google"
            variant="outline"
            onPress={handleGoogleLogin}
            loading={googleSubmitting}
          />

          <Text style={styles.registerPrompt}>
            New here?{' '}
            <Text style={styles.link} onPress={() => navigation.navigate('Register')}>
              Create an account
            </Text>
          </Text>

          <View style={styles.policyRow}>
            <Text style={styles.policyLink} onPress={() => openPolicy('privacy-policy', 'Privacy Policy')}>
              Privacy Policy
            </Text>
            <Text style={styles.policyDot}>·</Text>
            <Text style={styles.policyLink} onPress={() => openPolicy('refund-policy', 'Refund Policy')}>
              Refund Policy
            </Text>
            <Text style={styles.policyDot}>·</Text>
            <Text style={styles.policyLink} onPress={() => openPolicy('terms-and-conditions', 'Terms & Conditions')}>
              Terms & Conditions
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  brand: { fontSize: 26, fontWeight: '800', color: colors.primary, textAlign: 'center' },
  subtitle: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginTop: 6, marginBottom: 24 },
  field: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  resend: { fontSize: 12, color: colors.primary, fontWeight: '700', marginTop: 8, textAlign: 'right' },
  resendDisabled: { color: colors.textMuted },
  submit: { marginTop: 8, marginBottom: 20 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { marginHorizontal: 12, color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  registerPrompt: { textAlign: 'center', marginTop: 24, fontSize: 13, color: colors.textMuted },
  link: { color: colors.primary, fontWeight: '700' },
  policyRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginTop: 28 },
  policyLink: { fontSize: 11, color: colors.textMuted, textDecorationLine: 'underline' },
  policyDot: { fontSize: 11, color: colors.textMuted, marginHorizontal: 6 },
});
