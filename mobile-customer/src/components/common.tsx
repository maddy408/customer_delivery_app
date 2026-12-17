import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors } from '../config/theme';

export function LoadingView({ label }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      {label ? <Text style={styles.loadingLabel}>{label}</Text> : null}
    </View>
  );
}

export function EmptyState({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.center}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <View style={styles.errorBanner}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'outline';
  style?: StyleProp<ViewStyle>;
}

export function AppButton({ label, onPress, disabled, loading, variant = 'primary', style }: ButtonProps) {
  const palette = {
    primary: { bg: colors.navy, fg: '#FFFFFF', border: colors.navy },
    secondary: { bg: colors.primaryTint, fg: colors.navy, border: colors.primaryTint },
    danger: { bg: colors.danger, fg: '#FFFFFF', border: colors.danger },
    outline: { bg: 'transparent', fg: colors.primary, border: colors.primary },
  }[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        buttonStyles.button,
        { backgroundColor: palette.bg, borderColor: palette.border, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} size="small" />
      ) : (
        <Text style={[buttonStyles.label, { color: palette.fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <View style={stepperStyles.row}>
      <Pressable
        style={stepperStyles.btn}
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - 1))}
      >
        <Text style={stepperStyles.btnText}>−</Text>
      </Pressable>
      <Text style={stepperStyles.value}>{value}</Text>
      <Pressable
        style={stepperStyles.btn}
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + 1))}
      >
        <Text style={stepperStyles.btnText}>+</Text>
      </Pressable>
    </View>
  );
}

export function StarRating({ rating, size = 14 }: { rating: number; size?: number }) {
  const rounded = Math.round(rating);
  return (
    <Text style={{ fontSize: size, color: '#f59e0b' }}>
      {'★'.repeat(rounded)}
      <Text style={{ color: colors.border }}>{'★'.repeat(Math.max(0, 5 - rounded))}</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingLabel: { marginTop: 12, color: colors.textMuted, fontSize: 14 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  emptySubtitle: { fontSize: 13, color: colors.textMuted, marginTop: 6, textAlign: 'center' },
  errorBanner: { backgroundColor: '#fee2e2', borderRadius: 10, padding: 12, marginHorizontal: 16, marginBottom: 12 },
  errorText: { color: '#991b1b', fontSize: 13, fontWeight: '600' },
});

const buttonStyles = StyleSheet.create({
  button: { paddingVertical: 14, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, paddingHorizontal: 20 },
  label: { fontSize: 15, fontWeight: '800' },
});

const stepperStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: 'hidden' },
  btn: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#f8fafc' },
  btnText: { fontSize: 16, fontWeight: '700', color: colors.text },
  value: { paddingHorizontal: 14, fontSize: 15, fontWeight: '700', color: colors.text, minWidth: 36, textAlign: 'center' },
});
