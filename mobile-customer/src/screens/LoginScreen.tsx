import React, { useEffect, useRef, useState } from 'react';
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
      const nativeMsg = err instanceof Error ? err.message : '';
      if (code === statusCodes.SIGN_IN_CANCELLED) {
        // user cancelled — no error banner needed
      } else if (String(code) === '10' || nativeMsg.includes('DEVELOPER_ERROR')) {
        setError('Google Sign-In is not configured for this app build yet. Please use Mobile Number & Password or OTP.');
      } else {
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
            { paddingTop: Math.max(insets.top + 22, 42), paddingBottom: Math.max(54, insets.bottom + 36) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroHeader}>
            <View style={styles.brandBadge}>
              <View pointerEvents="none" style={styles.badgeHighlight} />
              <Icon name="shopping-bag" size={26} color="#FFFFFF" />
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
                <Icon name="lock" size={14} color={mode === 'password' ? colors.navy : colors.textMuted} />
                <Text style={[styles.modeTabText, mode === 'password' && styles.modeTabTextActive]}>Password</Text>
              </Pressable>
              <Pressable
                style={[styles.modeTab, mode === 'otp' && styles.modeTabActive]}
                onPress={() => switchMode('otp')}
              >
                <Icon name="smartphone" size={14} color={mode === 'otp' ? colors.navy : colors.textMuted} />
                <Text style={[styles.modeTabText, mode === 'otp' && styles.modeTabTextActive]}>Mobile OTP</Text>
              </Pressable>
            </View>

            {error ? <ErrorBanner message={error} /> : null}

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Icon name="phone" size={13} color={colors.navy} />
                <Text style={styles.label}>Mobile Number</Text>
              </View>
              <View style={styles.inputWrap}>
                <View style={styles.prefixPill}>
                  <Text style={styles.prefix}>+91</Text>
                </View>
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
                  <View style={styles.labelRow}>
                    <Icon name="lock" size={13} color={colors.navy} />
                    <Text style={styles.label}>Password</Text>
                  </View>
                  <View style={styles.inputWrap}>
                    <Icon name="lock" size={16} color={colors.navy} style={styles.leadingIcon} />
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

                <AppButton label="Log In →" onPress={handlePasswordLogin} loading={submitting} style={styles.submit} />
              </>
            ) : (
              <>
                {otpSent ? (
                  <View style={styles.field}>
                    <View style={styles.labelRow}>
                      <Icon name="key" size={13} color={colors.navy} />
                      <Text style={styles.label}>Enter OTP</Text>
                    </View>
                    <View style={styles.inputWrap}>
                      <Icon name="key" size={16} color={colors.navy} style={styles.leadingIcon} />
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
                  label={otpSent ? 'Verify & Log In →' : 'Send OTP →'}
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
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 18 },
  heroHeader: { alignItems: 'center', marginBottom: 18 },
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
  brand: { fontSize: 24, fontWeight: '900', color: colors.navy, textAlign: 'center' },
  subtitle: { fontSize: 13.5, color: colors.textMuted, textAlign: 'center', marginTop: 4 },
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
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: colors.lightBlueCard,
    borderRadius: 999,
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
    borderRadius: 999,
  },
  modeTabActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
  },
  modeTabText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  modeTabTextActive: { color: colors.navy, fontWeight: '800' },
  field: { marginBottom: 14 },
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
  prefixPill: {
    backgroundColor: colors.lightBlueCard,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 10,
  },
  prefix: { fontSize: 13.5, fontWeight: '800', color: colors.navy },
  leadingIcon: { marginRight: 10 },
  inputInner: {
    flex: 1,
    fontSize: 14.5,
    color: colors.navy,
    paddingVertical: 10,
  },
  eyeBtn: { paddingLeft: 10, paddingVertical: 6 },
  changeText: { fontSize: 12, fontWeight: '700', color: colors.primary, paddingLeft: 8 },
  resend: { fontSize: 12, color: colors.primary, fontWeight: '700', marginTop: 8, textAlign: 'right' },
  resendDisabled: { color: colors.textMuted },
  submit: { marginTop: 4, marginBottom: 16 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { marginHorizontal: 12, color: colors.textMuted, fontSize: 11.5, fontWeight: '700' },
  registerPrompt: { textAlign: 'center', marginTop: 18, fontSize: 13.5, color: colors.textMuted },
  link: { color: colors.navy, fontWeight: '800' },
  policyRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginTop: 14 },
  policyLink: { fontSize: 11.5, color: colors.textMuted, textDecorationLine: 'underline' },
  policyDot: { fontSize: 11.5, color: colors.textMuted, marginHorizontal: 6 },
});
