import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
    <View style={styles.safe}>
      <StatusBar barStyle="light-content" />

      {/* Top Royal Navy Blue Silk Wave + Gold Curve */}
      <View pointerEvents="none" style={[styles.topWave, { height: 74 + insets.top }]}>
        <View style={styles.topSilkOne} />
        <View style={styles.topSilkTwo} />
        <View style={styles.topGoldLine} />
      </View>

      {/* Bottom Royal Navy Blue Silk Wave + Gold Curve */}
      <View pointerEvents="none" style={styles.bottomWave}>
        <View style={styles.bottomSilkOne} />
        <View style={styles.bottomGoldLine} />
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: Math.max(insets.top + 22, 42), paddingBottom: Math.max(48, insets.bottom + 32) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroHeader}>
            <View style={styles.brandBadge}>
              <View pointerEvents="none" style={styles.badgeHighlight} />
              <Icon name="user-plus" size={26} color="#FFFFFF" />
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
              labelIcon="user"
              icon="user"
              label="Full Name"
              value={fullName}
              onChangeText={setFullName}
              editable={!otpSent}
              placeholder="Your full name"
            />
            <Field
              labelIcon="phone"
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
              labelIcon="mail"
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
              labelIcon="lock"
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
              labelIcon="shield"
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
              labelIcon="gift"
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
                labelIcon="key"
                icon="key"
                label="Enter OTP"
                value={otp}
                onChangeText={setOtp}
                placeholder="6-digit OTP"
                keyboardType="number-pad"
                maxLength={6}
              />
            ) : null}

            {!otpSent ? <AppButton label="Send OTP →" onPress={handleSendOtp} loading={submitting} style={styles.submit} /> : null}
            {otpSent && !otpVerified ? (
              <AppButton label="Verify OTP →" onPress={handleVerifyOtp} loading={submitting} style={styles.submit} />
            ) : null}
            {otpVerified ? (
              <AppButton label="Create Account →" onPress={handleCreateAccount} loading={submitting} style={styles.submit} />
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
    </View>
  );
}

function Field(props: {
  label: string;
  labelIcon?: string;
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
      <View style={styles.labelRow}>
        {props.labelIcon ? <Icon name={props.labelIcon} size={13} color={colors.navy} /> : null}
        <Text style={styles.label}>{props.label}</Text>
      </View>
      <View style={[styles.inputWrap, props.editable === false && styles.inputDisabled]}>
        {props.prefix ? (
          <View style={styles.prefixPill}>
            <Text style={styles.prefix}>{props.prefix}</Text>
          </View>
        ) : props.icon ? (
          <Icon name={props.icon} size={16} color={colors.navy} style={styles.leadingIcon} />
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
  topWave: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.navy,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
  },
  topSilkOne: {
    position: 'absolute',
    top: -40,
    right: -30,
    width: 240,
    height: 150,
    borderRadius: 120,
    backgroundColor: colors.navySilk,
    opacity: 0.6,
    transform: [{ rotate: '-15deg' }],
  },
  topSilkTwo: {
    position: 'absolute',
    top: -30,
    left: -20,
    width: 190,
    height: 110,
    borderRadius: 95,
    backgroundColor: '#1E40AF',
    opacity: 0.28,
  },
  topGoldLine: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: colors.gold,
    opacity: 0.85,
  },
  bottomWave: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 44,
    backgroundColor: colors.navy,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    overflow: 'hidden',
  },
  bottomSilkOne: {
    position: 'absolute',
    top: -12,
    left: '20%',
    width: 220,
    height: 60,
    borderRadius: 110,
    backgroundColor: colors.navySilk,
    opacity: 0.55,
  },
  bottomGoldLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2.5,
    backgroundColor: colors.gold,
    opacity: 0.85,
  },
  scroll: { flexGrow: 1, paddingHorizontal: 18 },
  heroHeader: { alignItems: 'center', marginBottom: 16 },
  brandBadge: {
    width: 62,
    height: 62,
    borderRadius: 18,
    backgroundColor: colors.navy,
    borderWidth: 2,
    borderColor: colors.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    overflow: 'hidden',
    shadowColor: colors.navy,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  badgeHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: colors.navySilk,
    opacity: 0.65,
  },
  title: { fontSize: 24, fontWeight: '900', color: colors.navy, textAlign: 'center' },
  subtitle: { fontSize: 13, color: colors.textMuted, textAlign: 'center', marginTop: 4 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
    shadowColor: colors.primary,
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  field: { marginBottom: 13 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  label: { fontSize: 13, fontWeight: '700', color: colors.navy },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    minHeight: 46,
  },
  inputDisabled: { opacity: 0.65 },
  prefixPill: {
    backgroundColor: colors.lightBlueCard,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 10,
  },
  prefix: { fontSize: 13.5, fontWeight: '800', color: colors.navy },
  leadingIcon: { marginRight: 10 },
  inputInner: { flex: 1, fontSize: 14.5, color: colors.navy, paddingVertical: 10 },
  eyeBtn: { paddingLeft: 10, paddingVertical: 6 },
  submit: { marginTop: 8 },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#dcfce7',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  successText: { flex: 1, color: '#166534', fontSize: 13, fontWeight: '600' },
  loginPrompt: { textAlign: 'center', marginTop: 18, fontSize: 13.5, color: colors.textMuted },
  link: { color: colors.navy, fontWeight: '800' },
});
