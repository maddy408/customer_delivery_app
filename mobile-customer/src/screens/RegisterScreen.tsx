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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/Feather';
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
  const insets = useSafeAreaInsets();
  const { signup } = useAuth();

  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(32, insets.bottom + 20) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroHeader}>
            <View style={styles.brandBadge}>
              <Icon name="user-plus" size={22} color="#FFFFFF" />
            </View>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join Shop with Adams for fast delivery & offers</Text>
          </View>

          <View style={styles.card}>
            {error ? <ErrorBanner message={error} /> : null}
            {successMessage ? (
              <View style={styles.successBanner}>
                <Icon name="check-circle" size={16} color="#166534" />
                <Text style={styles.successText}>{successMessage}</Text>
              </View>
            ) : null}

            <Field
              icon="user"
              label="Full Name"
              value={fullName}
              onChangeText={setFullName}
              editable={!otpSent}
              placeholder="Your full name"
            />
            <Field
              prefix="+91"
              label="Mobile Number"
              value={mobileNumber}
              onChangeText={setMobileNumber}
              editable={!otpSent}
              placeholder="10-digit mobile number"
              keyboardType="phone-pad"
              maxLength={10}
            />
            <Field
              icon="mail"
              label="Email (optional)"
              value={email}
              onChangeText={setEmail}
              editable={!otpSent}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Field
              icon="lock"
              label="Password"
              value={password}
              onChangeText={setPassword}
              editable={!otpSent}
              placeholder="Min. 6 characters"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              rightIcon={showPassword ? 'eye-off' : 'eye'}
              onRightPress={() => setShowPassword(v => !v)}
              rightLabel={showPassword ? 'Hide password' : 'Show password'}
            />
            <Field
              icon="shield"
              label="Confirm Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              editable={!otpSent}
              placeholder="Re-enter password"
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              rightIcon={showConfirmPassword ? 'eye-off' : 'eye'}
              onRightPress={() => setShowConfirmPassword(v => !v)}
              rightLabel={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
            />
            <Field
              icon="gift"
              label="Referral Code (optional)"
              value={referralCode}
              onChangeText={setReferralCode}
              editable={!otpSent}
              placeholder="Friend's referral code"
              autoCapitalize="characters"
            />

            {otpSent && !otpVerified ? (
              <Field
                icon="key"
                label="Enter OTP"
                value={otp}
                onChangeText={setOtp}
                placeholder="6-digit OTP"
                keyboardType="number-pad"
                maxLength={6}
              />
            ) : null}

            {!otpSent ? <AppButton label="Send OTP" onPress={handleSendOtp} loading={submitting} style={styles.submit} /> : null}
            {otpSent && !otpVerified ? (
              <AppButton label="Verify OTP" onPress={handleVerifyOtp} loading={submitting} style={styles.submit} />
            ) : null}
            {otpVerified ? (
              <AppButton label="Create Account" onPress={handleCreateAccount} loading={submitting} style={styles.submit} />
            ) : null}
          </View>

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
  icon?: string;
  prefix?: string;
  editable?: boolean;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'phone-pad' | 'email-address' | 'number-pad';
  maxLength?: number;
  autoCapitalize?: 'none' | 'characters' | 'words' | 'sentences';
  rightIcon?: string;
  onRightPress?: () => void;
  rightLabel?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <View style={[styles.inputWrap, props.editable === false && styles.inputDisabled]}>
        {props.prefix ? (
          <>
            <Text style={styles.prefix}>{props.prefix}</Text>
            <View style={styles.prefixDivider} />
          </>
        ) : props.icon ? (
          <Icon name={props.icon} size={16} color={colors.textMuted} style={styles.leadingIcon} />
        ) : null}
        <TextInput
          style={styles.inputInner}
          value={props.value}
          onChangeText={props.onChangeText}
          placeholder={props.placeholder}
          placeholderTextColor={colors.textMuted}
          editable={props.editable ?? true}
          secureTextEntry={props.secureTextEntry}
          keyboardType={props.keyboardType ?? 'default'}
          maxLength={props.maxLength}
          autoCapitalize={props.autoCapitalize ?? 'sentences'}
          autoCorrect={props.secureTextEntry ? false : undefined}
        />
        {props.rightIcon && props.onRightPress ? (
          <Pressable
            onPress={props.onRightPress}
            hitSlop={10}
            accessibilityLabel={props.rightLabel}
            style={styles.eyeBtn}
          >
            <Icon name={props.rightIcon} size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 18, paddingTop: 18 },
  heroHeader: { alignItems: 'center', marginBottom: 18 },
  brandBadge: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  title: { fontSize: 23, fontWeight: '800', color: colors.text, textAlign: 'center' },
  subtitle: { fontSize: 13, color: colors.textMuted, textAlign: 'center', marginTop: 4 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    minHeight: 48,
  },
  inputDisabled: { opacity: 0.65 },
  prefix: { fontSize: 14, fontWeight: '700', color: colors.text },
  prefixDivider: { width: 1, height: 20, backgroundColor: colors.border, marginHorizontal: 10 },
  leadingIcon: { marginRight: 10 },
  inputInner: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 11 },
  eyeBtn: { paddingLeft: 10, paddingVertical: 6 },
  submit: { marginTop: 8 },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#dcfce7',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  successText: { flex: 1, color: '#166534', fontSize: 13, fontWeight: '600' },
  loginPrompt: { textAlign: 'center', marginTop: 20, fontSize: 13.5, color: colors.textMuted },
  link: { color: colors.primary, fontWeight: '700' },
});
