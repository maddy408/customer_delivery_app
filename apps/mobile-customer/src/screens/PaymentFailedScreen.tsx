import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppButton } from '../components/common';
import { colors } from '../config/theme';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'PaymentFailed'>;
type FailedRoute = RouteProp<RootStackParamList, 'PaymentFailed'>;

export function PaymentFailedScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<FailedRoute>();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Text style={styles.icon}>✕</Text>
        </View>
        <Text style={styles.title}>Payment Failed</Text>
        <Text style={styles.subtitle}>{params.reason ?? 'Something went wrong while processing your payment.'}</Text>
        <Text style={styles.note}>
          Your order was created but is not yet paid. If money was debited, open the order to refresh status or retry payment.
        </Text>

        {params.orderId > 0 ? (
          <AppButton
            label="View Order & Retry Payment"
            onPress={() => navigation.replace('OrderDetail', { id: params.orderId })}
            style={styles.btn}
          />
        ) : null}
        <AppButton
          label="View My Orders"
          variant={params.orderId > 0 ? 'outline' : 'primary'}
          onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Main', params: { screen: 'Orders' } }] })}
          style={styles.btn}
        />
        <AppButton
          label="Back to Home"
          variant="outline"
          onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Main', params: { screen: 'Home' } }] })}
          style={styles.btn}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center' },
  iconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  icon: { fontSize: 32, color: '#fff', fontWeight: '800' },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 13, color: colors.textMuted, marginTop: 6, textAlign: 'center' },
  note: { fontSize: 12, color: colors.textMuted, marginTop: 16, textAlign: 'center', lineHeight: 18 },
  btn: { width: '100%', marginTop: 20 },
});
