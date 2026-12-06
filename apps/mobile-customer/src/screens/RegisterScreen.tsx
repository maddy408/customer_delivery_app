import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../store/AuthContext';
import { sendOtp, verifyOtp } from '../api/auth';
import { getApiErrorMessage } from '../api/client';
import { AppButton, ErrorBanner } from '../components/common';
import { colors } from '../config/theme';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Register'>;
const PHONE_REGEX = /^[6-9]\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterScreen() {
  const navigation = useNavigation<Nav>();
  const { signup } = useAuth();

  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');

  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  function validateBaseFields(): string | null {
    if (!fullName.trim()) return 'Full name is required.';
    if (!PHONE_REGEX.test(mobileNumber)) return 'Enter a valid 10-digit mobile number.';
    if (email.trim() && !EMAIL_REGEX.test(email.trim())) return 'Enter a valid email address.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    if (password !== confirmPassword) return 'Passwords do not match.';
    return null;
  }

  async function handleSendOtp() {
    const validationError = validateBaseFields();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await sendOtp(mobileNumber, 'SIGNUP');
      setOtpSent(true);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not send OTP. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp() {
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await verifyOtp(mobileNumber, otp.trim(), 'SIGNUP');
      setOtpVerified(true);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid or expired OTP.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateAccount() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await signup({
        name: fullName.trim(),
        phone: mobileNumber,
        password,
        confirm_password: confirmPassword,
        email: email.trim() || undefined,
        referral_code: referralCode.trim() || undefined,
      });
      if (res.referralApplied) {
        setSuccessMessage('Account created! Your referral discount has been applied.');
        setTimeout(() => navigation.navigate('Main', { screen: 'Home' }), 1500);
      } else {
        navigation.navigate('Main', { screen: 'Home' });
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not create your account.'));
    } finally {
      setSubmitting(false);
    }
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
          <Text style={styles.title}>Create Account</Text>

          {error ? <ErrorBanner message={error} /> : null}
          {successMessage ? (
            <View style={styles.successBanner}>
              <Text style={styles.successText}>{successMessage}</Text>
            </View>
          ) : null}

          <Field label="Full Name" value={fullName} onChangeText={setFullName} editable={!otpSent} placeholder="Your name" />
          <Field
            label="Mobile Number"
            value={mobileNumber}
            onChangeText={setMobileNumber}
            editable={!otpSent}
            placeholder="10-digit mobile number"
            keyboardType="phone-pad"
            maxLength={10}
          />
          <Field label="Email (optional)" value={email} onChangeText={setEmail} editable={!otpSent} placeholder="you@example.com" keyboardType="email-address" />
          <Field label="Password" value={password} onChangeText={setPassword} editable={!otpSent} placeholder="Min. 6 characters" secureTextEntry />
          <Field label="Confirm Password" value={confirmPassword} onChangeText={setConfirmPassword} editable={!otpSent} placeholder="Re-enter password" secureTextEntry />
          <Field label="Referral Code (optional)" value={referralCode} onChangeText={setReferralCode} editable={!otpSent} placeholder="Friend's referral code" autoCapitalize="characters" />

          {otpSent && !otpVerified && (
            <Field label="Enter OTP" value={otp} onChangeText={setOtp} placeholder="6-digit OTP" keyboardType="number-pad" maxLength={6} />
          )}

          {!otpSent && <AppButton label="Send OTP" onPress={handleSendOtp} loading={submitting} style={styles.submit} />}
          {otpSent && !otpVerified && <AppButton label="Verify OTP" onPress={handleVerifyOtp} loading={submitting} style={styles.submit} />}
          {otpVerified && <AppButton label="Create Account" onPress={handleCreateAccount} loading={submitting} style={styles.submit} />}

          <Text style={styles.loginPrompt}>
            Already have an account?{' '}
            <Text style={styles.link} onPress={() => navigation.navigate('Login')}>
              Log in
            </Text>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  editable?: boolean;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'phone-pad' | 'email-address' | 'number-pad';
  maxLength?: number;
  autoCapitalize?: 'none' | 'characters' | 'words' | 'sentences';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        style={styles.input}
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor={colors.textMuted}
        editable={props.editable ?? true}
        secureTextEntry={props.secureTextEntry}
        keyboardType={props.keyboardType ?? 'default'}
        maxLength={props.maxLength}
        autoCapitalize={props.autoCapitalize ?? 'sentences'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { padding: 24, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 20 },
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.text, backgroundColor: colors.surface },
  submit: { marginTop: 10 },
  successBanner: { backgroundColor: '#dcfce7', borderRadius: 10, padding: 12, marginBottom: 14 },
  successText: { color: '#166534', fontSize: 13, fontWeight: '600' },
  loginPrompt: { textAlign: 'center', marginTop: 20, fontSize: 13, color: colors.textMuted },
  link: { color: colors.primary, fontWeight: '700' },
});
