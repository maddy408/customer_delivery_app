import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import FeatherIcon from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useAuth } from '../store/AuthContext';
import { sendOtp } from '../api/auth';
import { getApiErrorMessage } from '../api/client';
import { ErrorBanner } from '../components/common';
import { env } from '../config/env';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Login'>;
type LoginRoute = RouteProp<RootStackParamList, 'Login'>;
type LoginMode = 'password' | 'otp';

const PHONE_REGEX = /^[6-9]\d{9}$/;

const CLAY = {
  bg: '#FBF4EE',
  card: '#FDF7F1',
  cardHighlight: '#FFFFFF',
  cardShade: '#E9DDD1',
  pillBg: '#FFFFFF',
  pillShade: '#EDE1D6',
  recessedBg: '#F2E7DC',
  purple: '#9472CE',
  purpleLight: '#B69BE8',
  purpleDark: '#7351AE',
  purpleText: '#7D5BB5',
  heartPink: '#F28599',
  sparkGold: '#F4C34E',
  text: '#3F3647',
  textMuted: '#7E7484',
  placeholder: '#9D93A3',
  divider: '#E5D8CC',
  shadowWarm: '#B89E8B',
};

function SparkRays({ side }: { side: 'left' | 'right' }) {
  const isLeft = side === 'left';
  return (
    <View style={[styles.sparkGroup, isLeft ? styles.sparkLeft : styles.sparkRight]}>
      <View
        style={[
          styles.sparkRay,
          styles.sparkRayShort,
          { transform: [{ rotate: isLeft ? '26deg' : '-26deg' }] },
        ]}
      />
      <View style={[styles.sparkRay, styles.sparkRayLong]} />
      <View
        style={[
          styles.sparkRay,
          styles.sparkRayShort,
          { transform: [{ rotate: isLeft ? '-26deg' : '26deg' }] },
        ]}
      />
    </View>
  );
}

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

  const primaryLabel =
    mode === 'password' ? 'Login' : otpSent ? 'Verify & Login' : 'Send OTP';
  const primaryAction =
    mode === 'password'
      ? handlePasswordLogin
      : otpSent
      ? handleVerifyAndLogin
      : handleSendOtp;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: Math.max(24, insets.bottom + 16) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Clay Heart & Welcome Title */}
          <View style={styles.heroHeader}>
            <View style={styles.heartWrap}>
              <Ionicons name="heart" size={22} color={CLAY.heartPink} />
            </View>

            <View style={styles.titleRow}>
              <SparkRays side="left" />
              <Text style={styles.title}>Welcome Back</Text>
              <SparkRays side="right" />
            </View>

            <Text style={styles.subtitle}>Login to continue your journey</Text>
          </View>

          {/* 3D Clay Character */}
          <View style={styles.characterWrap}>
            <Image
              source={require('../assets/clay-login-hero.jpg')}
              style={styles.characterImage}
              resizeMode="contain"
            />
          </View>

          {/* Elevated Clay Login Card */}
          <View style={styles.clayCard}>
            {/* Recessed Clay Mode Toggle */}
            <View style={styles.modeTabs}>
              <Pressable
                style={[styles.modeTab, mode === 'password' && styles.modeTabActive]}
                onPress={() => switchMode('password')}
              >
                <FeatherIcon
                  name="lock"
                  size={13}
                  color={mode === 'password' ? CLAY.purpleDark : CLAY.textMuted}
                />
                <Text
                  style={[
                    styles.modeTabText,
                    mode === 'password' && styles.modeTabTextActive,
                  ]}
                >
                  Password
                </Text>
              </Pressable>

              <Pressable
                style={[styles.modeTab, mode === 'otp' && styles.modeTabActive]}
                onPress={() => switchMode('otp')}
              >
                <FeatherIcon
                  name="smartphone"
                  size={13}
                  color={mode === 'otp' ? CLAY.purpleDark : CLAY.textMuted}
                />
                <Text
                  style={[
                    styles.modeTabText,
                    mode === 'otp' && styles.modeTabTextActive,
                  ]}
                >
                  Mobile OTP
                </Text>
              </Pressable>
            </View>

            {error ? <ErrorBanner message={error} /> : null}

            {/* Mobile Number Clay Input */}
            <View style={styles.inputRow}>
              <View style={styles.clayIconBadge}>
                <Ionicons name="person" size={20} color="#FFFFFF" />
              </View>
              <View style={styles.clayInputPill}>
                <Text style={styles.prefix}>+91</Text>
                <View style={styles.prefixDivider} />
                <TextInput
                  style={styles.inputInner}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Mobile Number"
                  placeholderTextColor={CLAY.placeholder}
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

            {/* Password or OTP Clay Input */}
            {mode === 'password' ? (
              <>
                <View style={styles.inputRow}>
                  <View style={styles.clayIconBadge}>
                    <Ionicons name="lock-closed" size={19} color="#FFFFFF" />
                  </View>
                  <View style={styles.clayInputPill}>
                    <TextInput
                      style={styles.inputInner}
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Password"
                      placeholderTextColor={CLAY.placeholder}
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
                      <FeatherIcon
                        name={showPassword ? 'eye-off' : 'eye'}
                        size={18}
                        color={CLAY.textMuted}
                      />
                    </Pressable>
                  </View>
                </View>

                <Pressable
                  onPress={() => switchMode('otp')}
                  hitSlop={8}
                  style={styles.forgotWrap}
                >
                  <Text style={styles.forgotText}>Forgot Password? Login via OTP</Text>
                </Pressable>
              </>
            ) : otpSent ? (
              <>
                <View style={styles.inputRow}>
                  <View style={styles.clayIconBadge}>
                    <Ionicons name="key" size={19} color="#FFFFFF" />
                  </View>
                  <View style={styles.clayInputPill}>
                    <TextInput
                      style={styles.inputInner}
                      value={otp}
                      onChangeText={setOtp}
                      placeholder="Enter 6-digit OTP"
                      placeholderTextColor={CLAY.placeholder}
                      keyboardType="number-pad"
                      maxLength={6}
                    />
                  </View>
                </View>

                <Pressable
                  onPress={cooldown > 0 ? undefined : handleSendOtp}
                  disabled={cooldown > 0}
                  style={styles.forgotWrap}
                >
                  <Text style={[styles.forgotText, cooldown > 0 && styles.resendDisabled]}>
                    {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                  </Text>
                </Pressable>
              </>
            ) : null}

            {/* Primary Puffy Clay Login Button */}
            <Pressable
              onPress={primaryAction}
              disabled={submitting}
              style={({ pressed }) => [
                styles.clayLoginBtn,
                pressed && styles.clayLoginBtnPressed,
                submitting && styles.clayBtnDisabled,
              ]}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.clayLoginText}>{primaryLabel}</Text>
              )}
            </Pressable>

            {/* Divider */}
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or continue with</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Circular Clay Google Button */}
            <View style={styles.socialRow}>
              <Pressable
                onPress={handleGoogleLogin}
                disabled={googleSubmitting}
                accessibilityLabel="Continue with Google"
                style={({ pressed }) => [
                  styles.socialClayCircle,
                  pressed && styles.socialClayCirclePressed,
                ]}
              >
                {googleSubmitting ? (
                  <ActivityIndicator size="small" color={CLAY.purpleDark} />
                ) : (
                  <Text style={styles.googleG}>
                    <Text style={{ color: '#4285F4' }}>G</Text>
                  </Text>
                )}
              </Pressable>
            </View>

            {/* Sign Up Prompt */}
            <Text style={styles.registerPrompt}>
              Don't have an account?{' '}
              <Text style={styles.signUpLink} onPress={() => navigation.navigate('Register')}>
                Sign Up
              </Text>
            </Text>
          </View>

          {/* Policy Footer */}
          <View style={styles.policyRow}>
            <Text
              style={styles.policyLink}
              onPress={() => openPolicy('privacy-policy', 'Privacy Policy')}
            >
              Privacy Policy
            </Text>
            <Text style={styles.policyDot}>·</Text>
            <Text
              style={styles.policyLink}
              onPress={() => openPolicy('refund-policy', 'Refund Policy')}
            >
              Refund Policy
            </Text>
            <Text style={styles.policyDot}>·</Text>
            <Text
              style={styles.policyLink}
              onPress={() => openPolicy('terms-and-conditions', 'Terms & Conditions')}
            >
              Terms & Conditions
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: CLAY.bg,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  heroHeader: {
    alignItems: 'center',
    marginBottom: 2,
  },
  heartWrap: {
    marginBottom: 4,
    shadowColor: CLAY.heartPink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    color: CLAY.purpleText,
    letterSpacing: -0.4,
    textShadowColor: 'rgba(115, 81, 174, 0.18)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  sparkGroup: {
    gap: 4,
    justifyContent: 'center',
  },
  sparkLeft: {
    alignItems: 'flex-end',
  },
  sparkRight: {
    alignItems: 'flex-start',
  },
  sparkRay: {
    height: 4,
    borderRadius: 3,
    backgroundColor: CLAY.sparkGold,
  },
  sparkRayShort: {
    width: 11,
  },
  sparkRayLong: {
    width: 15,
  },
  subtitle: {
    fontSize: 13.5,
    fontWeight: '500',
    color: CLAY.textMuted,
    marginTop: 4,
    textAlign: 'center',
  },
  characterWrap: {
    alignItems: 'center',
    marginTop: 2,
    marginBottom: -16,
    zIndex: 1,
  },
  characterImage: {
    width: 184,
    height: 184,
  },
  clayCard: {
    zIndex: 2,
    backgroundColor: CLAY.card,
    borderRadius: 30,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 22,
    borderWidth: 2,
    borderTopColor: CLAY.cardHighlight,
    borderLeftColor: CLAY.cardHighlight,
    borderRightColor: CLAY.cardShade,
    borderBottomColor: CLAY.cardShade,
    shadowColor: CLAY.shadowWarm,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 10,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: CLAY.recessedBg,
    borderRadius: 18,
    padding: 4,
    marginBottom: 16,
    gap: 6,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 14,
  },
  modeTabActive: {
    backgroundColor: CLAY.pillBg,
    borderWidth: 1,
    borderTopColor: '#FFFFFF',
    borderLeftColor: '#FFFFFF',
    borderRightColor: CLAY.pillShade,
    borderBottomColor: CLAY.pillShade,
    shadowColor: CLAY.shadowWarm,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 5,
    elevation: 3,
  },
  modeTabText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: CLAY.textMuted,
  },
  modeTabTextActive: {
    color: CLAY.purpleDark,
    fontWeight: '800',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  clayIconBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: CLAY.purple,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
    marginRight: -22,
    borderTopWidth: 2,
    borderLeftWidth: 1.5,
    borderRightWidth: 1,
    borderBottomWidth: 2.5,
    borderTopColor: CLAY.purpleLight,
    borderLeftColor: CLAY.purpleLight,
    borderRightColor: CLAY.purpleDark,
    borderBottomColor: CLAY.purpleDark,
    shadowColor: CLAY.purpleDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 7,
    elevation: 6,
  },
  clayInputPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CLAY.pillBg,
    borderRadius: 26,
    minHeight: 50,
    paddingLeft: 32,
    paddingRight: 14,
    borderWidth: 1.5,
    borderTopColor: '#FFFFFF',
    borderLeftColor: '#FFFFFF',
    borderRightColor: CLAY.pillShade,
    borderBottomColor: CLAY.pillShade,
    shadowColor: CLAY.shadowWarm,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 4,
  },
  prefix: {
    fontSize: 14,
    fontWeight: '700',
    color: CLAY.text,
  },
  prefixDivider: {
    width: 1,
    height: 18,
    backgroundColor: CLAY.divider,
    marginHorizontal: 8,
  },
  inputInner: {
    flex: 1,
    fontSize: 14.5,
    color: CLAY.text,
    paddingVertical: 11,
  },
  eyeBtn: {
    paddingLeft: 8,
    paddingVertical: 6,
  },
  changeText: {
    fontSize: 12,
    fontWeight: '700',
    color: CLAY.purpleText,
    paddingLeft: 8,
  },
  forgotWrap: {
    alignSelf: 'flex-end',
    marginTop: -4,
    marginBottom: 14,
  },
  forgotText: {
    fontSize: 12,
    fontWeight: '700',
    color: CLAY.purpleText,
  },
  resendDisabled: {
    color: CLAY.textMuted,
  },
  clayLoginBtn: {
    height: 54,
    borderRadius: 27,
    backgroundColor: CLAY.purple,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    borderTopWidth: 2,
    borderLeftWidth: 1.5,
    borderRightWidth: 1.5,
    borderBottomWidth: 3.5,
    borderTopColor: CLAY.purpleLight,
    borderLeftColor: CLAY.purpleLight,
    borderRightColor: CLAY.purpleDark,
    borderBottomColor: CLAY.purpleDark,
    shadowColor: CLAY.purpleDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.34,
    shadowRadius: 12,
    elevation: 8,
  },
  clayLoginBtnPressed: {
    transform: [{ scale: 0.985 }],
    shadowOpacity: 0.2,
  },
  clayBtnDisabled: {
    opacity: 0.65,
  },
  clayLoginText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: CLAY.divider,
  },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 12,
    fontWeight: '600',
    color: CLAY.textMuted,
  },
  socialRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 18,
    marginBottom: 16,
  },
  socialClayCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderTopColor: '#FFFFFF',
    borderLeftColor: '#FFFFFF',
    borderRightColor: CLAY.pillShade,
    borderBottomColor: CLAY.pillShade,
    shadowColor: CLAY.shadowWarm,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 5,
  },
  socialClayCirclePressed: {
    transform: [{ scale: 0.95 }],
  },
  googleG: {
    fontSize: 23,
    fontWeight: '900',
  },
  registerPrompt: {
    textAlign: 'center',
    fontSize: 13,
    color: CLAY.textMuted,
    fontWeight: '500',
  },
  signUpLink: {
    color: CLAY.purpleText,
    fontWeight: '800',
  },
  policyRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: 16,
  },
  policyLink: {
    fontSize: 11.5,
    color: CLAY.textMuted,
    textDecorationLine: 'underline',
  },
  policyDot: {
    fontSize: 11.5,
    color: CLAY.textMuted,
    marginHorizontal: 6,
  },
});
