import React, { useEffect, useRef, useState } from 'react';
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
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/Feather';
import { useAuth } from '../store/AuthContext';
import { sendOtp } from '../api/auth';
import { getApiErrorMessage } from '../api/client';
import { AppButton, ErrorBanner } from '../components/common';
import { colors } from '../config/theme';
import { env } from '../config/env';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Login'>;
type LoginRoute = RouteProp<RootStackParamList, 'Login'>;
type LoginMode = 'password' | 'otp';

const PHONE_REGEX = /^[6-9]\d{9}$/;

export function LoginScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<LoginRoute>();
  const insets = useSafeAreaInsets();
  const { loginWithOtp, loginWithPassword, loginWithGoogle } = useAuth();

  const [mode, setMode] = useState<LoginMode>('password');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  function goBackAfterLogin() {
    if (params?.redirectTo) {
      (navigation as unknown as { replace: (name: string) => void }).replace(params.redirectTo);
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Main', { screen: 'Home' });
    }
  }

  function switchMode(next: LoginMode) {
    setMode(next);
    setError(null);
  }

  async function handlePasswordLogin() {
    if (!PHONE_REGEX.test(phone)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await loginWithPassword(phone, password);
      goBackAfterLogin();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid mobile number or password.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendOtp() {
    const cleanPhone = phone.replace(/\D/g, '').slice(0, 10);
    if (!PHONE_REGEX.test(cleanPhone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setPhone(cleanPhone);
    setError(null);
    setSubmitting(true);
    try {
      const res = await sendOtp(cleanPhone, 'LOGIN');
      setOtpSent(true);
      if (res.debug_otp) {
        setOtp(res.debug_otp);
      }
      setCooldown(res.cooldown_seconds ?? 60);
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setCooldown(prev => {
          if (prev <= 1) {
            if (timerRef.current) {
              clearInterval(timerRef.current);
              timerRef.current = null;
            }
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
    const cleanPhone = phone.replace(/\D/g, '').slice(0, 10);
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await loginWithOtp(cleanPhone, otp.trim());
      goBackAfterLogin();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid or expired OTP.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    if (!env.GOOGLE_WEB_CLIENT_ID) {
      setError('Google Sign-In is not configured (missing Google Web Client ID).');
      return;
    }
    setGoogleSubmitting(true);
    try {
      GoogleSignin.configure({
        webClientId: env.GOOGLE_WEB_CLIENT_ID,
        offlineAccess: false,
      });
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const result = await GoogleSignin.signIn();
      const typedResult = result as { type?: string; idToken?: string; data?: { idToken?: string } | null };
      if (typedResult.type === 'cancelled') {
        return;
      }
      const idToken = typedResult.idToken ?? typedResult.data?.idToken;
      if (!idToken) throw new Error('Google sign-in did not return an id token.');
      await loginWithGoogle(idToken);
      goBackAfterLogin();
    } catch (err: unknown) {
      const code = (err as { code?: string | number })?.code;
      if (code === statusCodes.SIGN_IN_CANCELLED) {
        // user cancelled — no error banner needed
      } else {
        const nativeMsg = err instanceof Error ? err.message : '';
        const apiMsg = getApiErrorMessage(err, '');
        const detail =
          apiMsg ||
          (nativeMsg ? `${nativeMsg}${code ? ` (code: ${code})` : ''}` : 'Google sign-in failed. Please try again.');
        setError(detail);
      }
    } finally {
      setGoogleSubmitting(false);
    }
  }

  function openPolicy(slug: string, title: string) {
    navigation.navigate('Policy', { slug, title });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(24, insets.bottom + 16) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroHeader}>
            <View style={styles.brandBadge}>
              <Icon name="shopping-bag" size={24} color="#FFFFFF" />
            </View>
            <Text style={styles.brand}>Shop with Adams</Text>
            <Text style={styles.subtitle}>Welcome back! Sign in to continue shopping</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.modeTabs}>
              <Pressable
                style={[styles.modeTab, mode === 'password' && styles.modeTabActive]}
                onPress={() => switchMode('password')}
              >
                <Icon name="lock" size={14} color={mode === 'password' ? colors.primaryDark : colors.textMuted} />
                <Text style={[styles.modeTabText, mode === 'password' && styles.modeTabTextActive]}>Password</Text>
              </Pressable>
              <Pressable
                style={[styles.modeTab, mode === 'otp' && styles.modeTabActive]}
                onPress={() => switchMode('otp')}
              >
                <Icon name="smartphone" size={14} color={mode === 'otp' ? colors.primaryDark : colors.textMuted} />
                <Text style={[styles.modeTabText, mode === 'otp' && styles.modeTabTextActive]}>Mobile OTP</Text>
              </Pressable>
            </View>

            {error ? <ErrorBanner message={error} /> : null}

            <View style={styles.field}>
              <Text style={styles.label}>Mobile Number</Text>
              <View style={styles.inputWrap}>
                <Text style={styles.prefix}>+91</Text>
                <View style={styles.prefixDivider} />
                <TextInput
                  style={styles.inputInner}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="10-digit mobile number"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="phone-pad"
                  maxLength={10}
                  editable={mode === 'password' || !otpSent}
                />
                {mode === 'otp' && otpSent ? (
                  <Pressable
                    onPress={() => {
                      setOtpSent(false);
                      setOtp('');
                    }}
                    hitSlop={8}
                  >
                    <Text style={styles.changeText}>Change</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {mode === 'password' ? (
              <>
                <View style={styles.field}>
                  <Text style={styles.label}>Password</Text>
                  <View style={styles.inputWrap}>
                    <Icon name="lock" size={16} color={colors.textMuted} style={styles.leadingIcon} />
                    <TextInput
                      style={styles.inputInner}
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Enter your password"
                      placeholderTextColor={colors.textMuted}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <Pressable
                      onPress={() => setShowPassword(v => !v)}
                      hitSlop={10}
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                      style={styles.eyeBtn}
                    >
                      <Icon name={showPassword ? 'eye-off' : 'eye'} size={18} color={colors.textMuted} />
                    </Pressable>
                  </View>
                </View>

                <AppButton label="Log In" onPress={handlePasswordLogin} loading={submitting} style={styles.submit} />
              </>
            ) : (
              <>
                {otpSent ? (
                  <View style={styles.field}>
                    <Text style={styles.label}>Enter OTP</Text>
                    <View style={styles.inputWrap}>
                      <Icon name="key" size={16} color={colors.textMuted} style={styles.leadingIcon} />
                      <TextInput
                        style={styles.inputInner}
                        value={otp}
                        onChangeText={setOtp}
                        placeholder="6-digit OTP"
                        placeholderTextColor={colors.textMuted}
                        keyboardType="number-pad"
                        maxLength={6}
                      />
                    </View>
                    <Text
                      style={[styles.resend, cooldown > 0 && styles.resendDisabled]}
                      onPress={cooldown > 0 ? undefined : handleSendOtp}
                    >
                      {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                    </Text>
                  </View>
                ) : null}

                <AppButton
                  label={otpSent ? 'Verify & Log In' : 'Send OTP'}
                  onPress={otpSent ? handleVerifyAndLogin : handleSendOtp}
                  loading={submitting}
                  style={styles.submit}
                />
              </>
            )}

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
          </View>

          <Text style={styles.registerPrompt}>
            New to Shop with Adams?{' '}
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
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 18, paddingTop: 20 },
  heroHeader: { alignItems: 'center', marginBottom: 20 },
  brandBadge: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brand: { fontSize: 24, fontWeight: '800', color: colors.text, textAlign: 'center' },
  subtitle: { fontSize: 13.5, color: colors.textMuted, textAlign: 'center', marginTop: 4 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 4,
    marginBottom: 18,
    gap: 6,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
  },
  modeTabActive: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primarySubtle,
  },
  modeTabText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  modeTabTextActive: { color: colors.primaryDark, fontWeight: '700' },
  field: { marginBottom: 15 },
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
  prefix: { fontSize: 14, fontWeight: '700', color: colors.text },
  prefixDivider: { width: 1, height: 20, backgroundColor: colors.border, marginHorizontal: 10 },
  leadingIcon: { marginRight: 10 },
  inputInner: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
    paddingVertical: 11,
  },
  eyeBtn: { paddingLeft: 10, paddingVertical: 6 },
  changeText: { fontSize: 12, fontWeight: '700', color: colors.primary, paddingLeft: 8 },
  resend: { fontSize: 12, color: colors.primary, fontWeight: '700', marginTop: 8, textAlign: 'right' },
  resendDisabled: { color: colors.textMuted },
  submit: { marginTop: 4, marginBottom: 16 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { marginHorizontal: 12, color: colors.textMuted, fontSize: 11.5, fontWeight: '700' },
  registerPrompt: { textAlign: 'center', marginTop: 22, fontSize: 13.5, color: colors.textMuted },
  link: { color: colors.primary, fontWeight: '700' },
  policyRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginTop: 18 },
  policyLink: { fontSize: 11.5, color: colors.textMuted, textDecorationLine: 'underline' },
  policyDot: { fontSize: 11.5, color: colors.textMuted, marginHorizontal: 6 },
});
