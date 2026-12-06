import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import RazorpayCheckout from 'react-native-razorpay';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../store/AuthContext';
import { useCart } from '../store/CartContext';
import { fetchAddresses } from '../api/auth';
import { checkout, fetchOrderDetail, previewOrder } from '../api/orders';
import { createRazorpayOrder, verifyRazorpayPayment } from '../api/payments';
import { couponStorage } from '../utils/storage';
import { getApiErrorMessage } from '../api/client';
import { AppButton, ErrorBanner, LoadingView } from '../components/common';
import { colors } from '../config/theme';
import { formatCurrency } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { Address } from '../types/auth';
import type { OrderPreview } from '../types/order';
import type { PaymentMethod } from '../types/order';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Checkout'>;

export function CheckoutScreen() {
  const navigation = useNavigation<Nav>();
  const { customer } = useAuth();
  const { cart, clear } = useCart();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('RAZORPAY');
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const addrs = await fetchAddresses();
      setAddresses(addrs);
      const defaultAddr = addrs.find(a => Number(a.is_default) === 1) ?? addrs[0];
      setSelectedAddressId(defaultAddr?.id ?? null);

      const couponCode = await couponStorage.get();
      const items = cart.items.map(i => ({ variant_id: i.variant_id, quantity: i.quantity }));
      const p = await previewOrder(items, defaultAddr?.pincode, couponCode ?? undefined);
      setPreview(p);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not prepare checkout.'));
    } finally {
      setLoading(false);
    }
  }, [cart.items]);

  useFocusEffect(
    useCallback(() => {
      load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  async function refreshPreviewForAddress(addressId: number) {
    const addr = addresses.find(a => a.id === addressId);
    if (!addr) return;
    setSelectedAddressId(addressId);
    try {
      const couponCode = await couponStorage.get();
      const items = cart.items.map(i => ({ variant_id: i.variant_id, quantity: i.quantity }));
      setPreview(await previewOrder(items, addr.pincode, couponCode ?? undefined));
    } catch {
      // keep previous preview on transient failure
    }
  }

  async function handlePlaceOrder() {
    const address = addresses.find(a => a.id === selectedAddressId);
    if (!address) {
      setError('Please select or add a delivery address.');
      return;
    }
    setError(null);
    setPlacing(true);
    let createdOrderId = 0;
    try {
      const couponCode = await couponStorage.get();
      const items = cart.items.map(i => ({ variant_id: i.variant_id, quantity: i.quantity }));
      const order = await checkout(
        items,
        {
          name: address.name,
          phone: address.phone,
          line1: address.line1,
          line2: address.line2 ?? undefined,
          city_district: address.city_district,
          state: address.state,
          pincode: address.pincode,
        },
        paymentMethod,
        couponCode ?? undefined,
      );
      createdOrderId = order.id;

      if (paymentMethod === 'COD') {
        await clear();
        await couponStorage.clear();
        navigation.replace('PaymentSuccess', { orderId: order.id });
        return;
      }

      // ONLINE/RAZORPAY: mint a Razorpay order then open native checkout.
      const rzpOrder = await createRazorpayOrder(order.id);
      const result = await RazorpayCheckout.open({
        key: rzpOrder.key_id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        order_id: rzpOrder.razorpay_order_id,
        name: 'Shop with Adams',
        description: `Order ${rzpOrder.order_no}`,
        prefill: { name: customer?.name, email: customer?.email ?? undefined, contact: customer?.phone ?? undefined },
        theme: { color: colors.primary },
      });

      // Verify server-side with automatic retries in case of transient mobile network switch after UPI app
      let verified = false;
      let lastVerifyErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await verifyRazorpayPayment({
            order_id: order.id,
            razorpay_order_id: result.razorpay_order_id || rzpOrder.razorpay_order_id,
            razorpay_payment_id: result.razorpay_payment_id,
            razorpay_signature: result.razorpay_signature,
          });
          verified = true;
          break;
        } catch (vErr) {
          lastVerifyErr = vErr;
          await new Promise<void>(r => setTimeout(r, 1200));
        }
      }

      if (!verified) {
        const latest = await fetchOrderDetail(order.id).catch(() => null);
        if (latest?.payment_status !== 'PAID') {
          throw lastVerifyErr ?? new Error('Payment verification failed.');
        }
      }

      await clear();
      await couponStorage.clear();
      navigation.replace('PaymentSuccess', { orderId: order.id });
    } catch (err: unknown) {
      if (createdOrderId > 0) {
        // Double-check server status in case UPI debited & webhook confirmed while SDK/network errored
        await new Promise<void>(r => setTimeout(r, 1500));
        const latest = await fetchOrderDetail(createdOrderId).catch(() => null);
        if (latest?.payment_status === 'PAID') {
          await clear();
          await couponStorage.clear();
          navigation.replace('PaymentSuccess', { orderId: createdOrderId });
          return;
        }
      }

      const rzpError = err as { code?: number | string; description?: string; error?: { description?: string } };
      if (typeof rzpError?.code === 'number' || createdOrderId > 0) {
        navigation.replace('PaymentFailed', {
          orderId: createdOrderId,
          reason:
            rzpError?.description ??
            rzpError?.error?.description ??
            getApiErrorMessage(err, 'Payment was not completed.'),
        });
        return;
      }
      setError(getApiErrorMessage(err, 'Could not place your order.'));
    } finally {
      setPlacing(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <ErrorBanner message={error} /> : null}

        <Text style={styles.sectionTitle}>Delivery Address</Text>
        {addresses.length === 0 ? (
          <Text style={styles.noAddress}>No saved addresses yet.</Text>
        ) : (
          addresses.map(addr => (
            <Pressable
              key={addr.id}
              style={[styles.addressCard, selectedAddressId === addr.id && styles.addressCardActive]}
              onPress={() => refreshPreviewForAddress(addr.id)}
            >
              <Text style={styles.addressName}>
                {addr.name} · {addr.phone}
              </Text>
              <Text style={styles.addressLine}>
                {addr.line1}
                {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city_district}, {addr.state} - {addr.pincode}
              </Text>
            </Pressable>
          ))
        )}
        <AppButton label="+ Add New Address" variant="outline" onPress={() => navigation.navigate('AddressForm', {})} style={styles.addAddressBtn} />

        <Text style={styles.sectionTitle}>Payment Method</Text>
        <View style={styles.paymentRow}>
          <PaymentOption label="Pay Online (Razorpay)" selected={paymentMethod === 'RAZORPAY'} onPress={() => setPaymentMethod('RAZORPAY')} />
          <PaymentOption label="Cash on Delivery" selected={paymentMethod === 'COD'} onPress={() => setPaymentMethod('COD')} />
        </View>

        {preview && (
          <View style={styles.summary}>
            <Text style={styles.sectionTitle}>Order Summary</Text>
            <SummaryRow label="Subtotal" value={formatCurrency(preview.subtotal)} />
            {Number(preview.coupon_discount) > 0 && <SummaryRow label="Coupon Discount" value={`- ${formatCurrency(preview.coupon_discount)}`} valueColor={colors.success} />}
            {Number(preview.referral_discount) > 0 && <SummaryRow label="Referral Discount" value={`- ${formatCurrency(preview.referral_discount)}`} valueColor={colors.success} />}
            <SummaryRow label="Delivery" value={Number(preview.shipping_total) === 0 ? 'Free' : formatCurrency(preview.shipping_total)} />
            <SummaryRow label="Tax" value={formatCurrency(preview.tax_total)} />
            <View style={styles.divider} />
            <SummaryRow label="Grand Total" value={formatCurrency(preview.grand_total)} bold />
            {preview.minimum_order_error ? <ErrorBanner message={preview.minimum_order_error} /> : null}
          </View>
        )}

        <AppButton
          label={placing ? 'Placing Order…' : `Place Order · ${preview ? formatCurrency(preview.grand_total) : ''}`}
          onPress={handlePlaceOrder}
          loading={placing}
          disabled={!selectedAddressId || !!preview?.minimum_order_error}
          style={styles.placeOrderBtn}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function PaymentOption({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.paymentOption, selected && styles.paymentOptionActive]} onPress={onPress}>
      <View style={[styles.radio, selected && styles.radioActive]} />
      <Text style={styles.paymentLabel}>{label}</Text>
    </Pressable>
  );
}

function SummaryRow({ label, value, bold, valueColor }: { label: string; value: string; bold?: boolean; valueColor?: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryLabel, bold && styles.summaryBold]}>{label}</Text>
      <Text style={[styles.summaryValue, bold && styles.summaryBold, valueColor ? { color: valueColor } : null]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 16, paddingBottom: 32 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 20, marginBottom: 10 },
  noAddress: { fontSize: 13, color: colors.textMuted },
  addressCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, marginBottom: 10 },
  addressCardActive: { borderColor: colors.primary, backgroundColor: '#fef2f2' },
  addressName: { fontSize: 13, fontWeight: '700', color: colors.text },
  addressLine: { fontSize: 12, color: colors.textMuted, marginTop: 4, lineHeight: 18 },
  addAddressBtn: { marginTop: 4 },
  paymentRow: { gap: 10 },
  paymentOption: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14 },
  paymentOptionActive: { borderColor: colors.primary },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.border, marginRight: 10 },
  radioActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  paymentLabel: { fontSize: 13, fontWeight: '600', color: colors.text },
  summary: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: colors.border, marginTop: 4 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  summaryLabel: { fontSize: 13, color: colors.textMuted },
  summaryValue: { fontSize: 13, color: colors.text, fontWeight: '600' },
  summaryBold: { fontSize: 16, fontWeight: '800', color: colors.text },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 8 },
  placeOrderBtn: { marginTop: 20 },
});
