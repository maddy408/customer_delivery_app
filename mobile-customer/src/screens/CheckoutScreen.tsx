import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import RazorpayCheckout from 'react-native-razorpay';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../store/AuthContext';
import { useCart } from '../store/CartContext';
import { createAddress, fetchAddresses } from '../api/auth';
import { fetchPincodeServiceability } from '../api/catalog';
import { previewOrder, checkout } from '../api/orders';
import { createRazorpayOrder, verifyRazorpayPayment } from '../api/payments';
import { couponStorage } from '../utils/storage';
import { getApiErrorMessage } from '../api/client';
import { AppButton, ErrorBanner, LoadingView } from '../components/common';
import { NavySilkHeader } from '../components/NavySilkHeader';
import { colors } from '../config/theme';
import { formatCurrency } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { Address } from '../types/auth';
import type { OrderPreview, PaymentMethod } from '../types/order';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Checkout'>;

export function CheckoutScreen() {
  const navigation = useNavigation<Nav>();
  const { customer } = useAuth();
  const { cart, clear } = useCart();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | 'new'>('new');
  const [saveAddressToProfile, setSaveAddressToProfile] = useState(true);

  const [fullName, setFullName] = useState(customer?.name ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [email, setEmail] = useState(customer?.email ?? '');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [cityDistrict, setCityDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');

  const [pincodeStatus, setPincodeStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [checkingPincode, setCheckingPincode] = useState(false);
  const [postOffices, setPostOffices] = useState<string[]>([]);
  const [pincodeDistrict, setPincodeDistrict] = useState('');
  const [showCityDropdown, setShowCityDropdown] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('RAZORPAY');
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshPreview = useCallback(
    async (pin?: string) => {
      if (cart.items.length === 0) return;
      try {
        const couponCode = await couponStorage.get();
        const items = cart.items.map(i => ({ variant_id: i.variant_id, quantity: i.quantity }));
        const validPin = pin && /^[1-9]\d{5}$/.test(pin) ? pin : undefined;
        setPreview(await previewOrder(items, validPin, couponCode ?? undefined));
      } catch {
        // keep previous preview on transient failure
      }
    },
    [cart.items],
  );

  const applySavedAddress = useCallback(
    (addr: Address) => {
      setSelectedAddressId(addr.id);
      setFullName(addr.name || customer?.name || '');
      setPhone(addr.phone || customer?.phone || '');
      setLine1(addr.line1 || '');
      setLine2(addr.line2 || '');
      setCityDistrict(addr.city_district || '');
      setStateName(addr.state || '');
      setPincode(addr.pincode || '');
      setPincodeStatus(null);
      refreshPreview(addr.pincode);
    },
    [customer?.name, customer?.phone, refreshPreview],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const addrs = await fetchAddresses().catch(() => [] as Address[]);
      setAddresses(addrs);
      const defaultAddr = addrs.find(a => Number(a.is_default) === 1) ?? addrs[0];
      if (defaultAddr) {
        applySavedAddress(defaultAddr);
      } else {
        setSelectedAddressId('new');
        setFullName(prev => prev || customer?.name || '');
        setPhone(prev => prev || customer?.phone || '');
        setEmail(prev => prev || customer?.email || '');
        await refreshPreview();
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not prepare checkout.'));
    } finally {
      setLoading(false);
    }
  }, [applySavedAddress, customer?.email, customer?.name, customer?.phone, refreshPreview]);

  useFocusEffect(
    useCallback(() => {
      load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  // Auto-lookup city, state, serviceability, and delivery fee when a 6-digit Indian pincode is entered
  useEffect(() => {
    const clean = pincode.trim();
    if (!/^[1-9]\d{5}$/.test(clean)) {
      setPincodeStatus(null);
      setPostOffices([]);
      return;
    }
    let alive = true;
    setCheckingPincode(true);
    fetchPincodeServiceability(clean)
      .then(res => {
        if (!alive) return;
        if (res?.serviceable) {
          const offices: string[] = Array.isArray(res.post_offices) && res.post_offices.length > 0
            ? res.post_offices
            : res.area
              ? [String(res.area)]
              : [];
          setPostOffices(offices);
          setPincodeDistrict(String(res.district || ''));
          if (res.district || res.area) setCityDistrict(prev => prev || res.district || res.area || '');
          if (res.state) setStateName(prev => prev || res.state || '');
          setPincodeStatus({ ok: true, msg: res.message || `Delivery available (${clean})` });
          refreshPreview(clean);
        } else {
          setPostOffices([]);
          setPincodeStatus({ ok: false, msg: res?.message || 'Delivery not available for this pincode.' });
        }
      })
      .catch(err => {
        if (!alive) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not verify this pincode.';
        setPincodeStatus({ ok: false, msg });
      })
      .finally(() => {
        if (alive) setCheckingPincode(false);
      });
    return () => {
      alive = false;
    };
  }, [pincode, refreshPreview]);

  function handleSelectNewAddress() {
    setSelectedAddressId('new');
    setFullName(customer?.name ?? '');
    setPhone(customer?.phone ?? '');
    setLine1('');
    setLine2('');
    setCityDistrict('');
    setStateName('');
    setPincode('');
    setPincodeStatus(null);
  }

  function validateForm(): string | null {
    if (!fullName.trim()) return 'Please enter recipient full name.';
    if (!/^[6-9]\d{9}$/.test(phone.trim())) return 'Please enter a valid 10-digit mobile number.';
    if (!line1.trim()) return 'Please enter your street address / house no.';
    if (!cityDistrict.trim()) return 'Please enter your city / district.';
    if (!stateName.trim()) return 'Please enter your state.';
    if (!/^[1-9]\d{5}$/.test(pincode.trim())) return 'Please enter a valid 6-digit Indian pincode.';
    if (pincodeStatus && !pincodeStatus.ok) return pincodeStatus.msg;
    return null;
  }

  async function handlePlaceOrder() {
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setPlacing(true);
    try {
      const addressInput = {
        name: fullName.trim(),
        phone: phone.trim(),
        line1: line1.trim(),
        line2: line2.trim() || undefined,
        city_district: cityDistrict.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
      };

      if (selectedAddressId === 'new' && saveAddressToProfile) {
        await createAddress({ ...addressInput, is_default: addresses.length === 0 }).catch(() => {});
      }

      const couponCode = await couponStorage.get();
      const items = cart.items.map(i => ({ variant_id: i.variant_id, quantity: i.quantity }));
      const order = await checkout(items, addressInput, paymentMethod, couponCode ?? undefined);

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
        prefill: {
          name: fullName.trim() || customer?.name,
          email: email.trim() || customer?.email || undefined,
          contact: phone.trim() || customer?.phone || undefined,
        },
        theme: { color: colors.primary },
      });

      await verifyRazorpayPayment({
        order_id: order.id,
        razorpay_order_id: result.razorpay_order_id,
        razorpay_payment_id: result.razorpay_payment_id,
        razorpay_signature: result.razorpay_signature,
      });

      await clear();
      await couponStorage.clear();
      navigation.replace('PaymentSuccess', { orderId: order.id });
    } catch (err: unknown) {
      const rzpError = err as { code?: number; description?: string; error?: { description?: string } };
      if (rzpError?.code !== undefined) {
        navigation.replace('PaymentFailed', {
          orderId: 0,
          reason: rzpError.description ?? rzpError.error?.description ?? 'Payment was not completed.',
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
      <View style={styles.safe}>
        <NavySilkHeader slim title="Checkout" onBack={() => navigation.goBack()} />
        <LoadingView label="Loading checkout…" />
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <NavySilkHeader slim title="Checkout" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {error ? <ErrorBanner message={error} /> : null}

          {addresses.length > 0 ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Saved Addresses</Text>
              {addresses.map(addr => (
                <Pressable
                  key={addr.id}
                  style={[styles.addressCard, selectedAddressId === addr.id && styles.addressCardActive]}
                  onPress={() => applySavedAddress(addr)}
                >
                  <Text style={styles.addressName}>
                    {addr.name} · {addr.phone}
                  </Text>
                  <Text style={styles.addressLine}>
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city_district}, {addr.state} - {addr.pincode}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                style={[styles.addressCard, selectedAddressId === 'new' && styles.addressCardActive]}
                onPress={handleSelectNewAddress}
              >
                <Text style={styles.newAddrText}>+ Deliver to a new address</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Delivery Details</Text>
            <Field label="Full Name *" value={fullName} onChangeText={setFullName} placeholder="Recipient full name" />
            <Field
              label="Mobile Number *"
              value={phone}
              onChangeText={setPhone}
              placeholder="10-digit mobile number"
              keyboardType="phone-pad"
              maxLength={10}
            />
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="Email for order updates (optional)"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Field
              label={checkingPincode ? 'Pincode * (checking…)' : 'Pincode *'}
              value={pincode}
              onChangeText={val => {
                setPincode(val);
                if (selectedAddressId !== 'new') setSelectedAddressId('new');
              }}
              placeholder="6-digit Indian pincode"
              keyboardType="number-pad"
              maxLength={6}
            />
            {pincodeStatus ? (
              <Text style={[styles.pinNote, pincodeStatus.ok ? styles.pinOk : styles.pinErr]}>{pincodeStatus.msg}</Text>
            ) : null}
            <Field label="Street Address / House No. *" value={line1} onChangeText={setLine1} placeholder="House no, building, street" />
            <Field label="Landmark / Area" value={line2} onChangeText={setLine2} placeholder="Apartment, landmark (optional)" />
            <View style={styles.twoCol}>
              <View style={styles.col}>
                <Field
                  label="City / Area *"
                  value={cityDistrict}
                  onChangeText={val => {
                    setCityDistrict(val);
                    if (postOffices.length > 0) setShowCityDropdown(true);
                  }}
                  onFocus={() => {
                    if (postOffices.length > 0) setShowCityDropdown(true);
                  }}
                  placeholder="Type area or city"
                />
              </View>
              <View style={styles.col}>
                <Field label="State *" value={stateName} onChangeText={setStateName} placeholder="State" />
              </View>
            </View>
            {showCityDropdown && postOffices.length > 0 ? (() => {
              const q = cityDistrict.trim().toLowerCase();
              const filtered = q ? postOffices.filter(po => po.toLowerCase().includes(q)) : postOffices;
              const listToShow = filtered.length > 0 ? filtered : postOffices;
              return (
                <View style={styles.dropdownBox}>
                  <Text style={styles.dropdownHint}>Select locality ({listToShow.length} for {pincode})</Text>
                  <ScrollView style={styles.dropdownScroll} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                    {listToShow.map(po => (
                      <Pressable
                        key={po}
                        style={styles.dropdownItem}
                        onPress={() => {
                          setCityDistrict(pincodeDistrict ? `${po}, ${pincodeDistrict}` : po);
                          setShowCityDropdown(false);
                        }}
                      >
                        <Text style={styles.dropdownItemText}>{po}</Text>
                        {pincodeDistrict ? <Text style={styles.dropdownItemSub}>{pincodeDistrict}</Text> : null}
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              );
            })() : null}

            {selectedAddressId === 'new' ? (
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Save this address to my profile</Text>
                <Switch
                  value={saveAddressToProfile}
                  onValueChange={setSaveAddressToProfile}
                  trackColor={{ true: colors.primary }}
                />
              </View>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Items ({cart.item_count})</Text>
            {cart.items.map(item => (
              <View key={item.cart_item_id} style={styles.itemRow}>
                <Text style={styles.itemName} numberOfLines={1}>
                  {item.name} × {item.quantity}
                </Text>
                <Text style={styles.itemPrice}>{formatCurrency(item.line_total)}</Text>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Payment Method</Text>
            <View style={styles.paymentRow}>
              <PaymentOption
                label="UPI / Card / Netbanking (Razorpay)"
                selected={paymentMethod === 'RAZORPAY'}
                onPress={() => setPaymentMethod('RAZORPAY')}
              />
              <PaymentOption
                label="Cash on Delivery (COD)"
                selected={paymentMethod === 'COD'}
                onPress={() => setPaymentMethod('COD')}
              />
            </View>
          </View>

          {preview ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Order Summary</Text>
              <SummaryRow label="Subtotal" value={formatCurrency(preview.subtotal)} />
              {Number(preview.coupon_discount) > 0 ? (
                <SummaryRow label="Coupon Discount" value={`- ${formatCurrency(preview.coupon_discount)}`} valueColor={colors.success} />
              ) : null}
              {Number(preview.referral_discount) > 0 ? (
                <SummaryRow label="Referral Discount" value={`- ${formatCurrency(preview.referral_discount)}`} valueColor={colors.success} />
              ) : null}
              <SummaryRow
                label="Delivery"
                value={Number(preview.shipping_total) === 0 ? 'Free' : formatCurrency(preview.shipping_total)}
                valueColor={Number(preview.shipping_total) === 0 ? colors.success : undefined}
              />
              <SummaryRow label="Tax" value={formatCurrency(preview.tax_total)} />
              <View style={styles.divider} />
              <SummaryRow label="Grand Total" value={formatCurrency(preview.grand_total)} bold />
              {preview.minimum_order_error ? <ErrorBanner message={preview.minimum_order_error} /> : null}
            </View>
          ) : null}

          <AppButton
            label={placing ? 'Placing Order…' : `Place Order · ${preview ? formatCurrency(preview.grand_total) : formatCurrency(cart.subtotal)}`}
            onPress={handlePlaceOrder}
            loading={placing}
            disabled={cart.items.length === 0 || !!preview?.minimum_order_error}
            style={styles.placeOrderBtn}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  onFocus,
  placeholder,
  keyboardType,
  maxLength,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  onFocus?: () => void;
  placeholder: string;
  keyboardType?: 'default' | 'phone-pad' | 'number-pad' | 'email-address';
  maxLength?: number;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        onFocus={onFocus}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardType={keyboardType}
        maxLength={maxLength}
        autoCapitalize={autoCapitalize}
      />
    </View>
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
  flex: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 36, gap: 14 },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.navy, marginBottom: 12 },
  addressCard: { backgroundColor: colors.primarySubtle, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 13, marginBottom: 8 },
  addressCardActive: { borderColor: colors.navy, borderWidth: 1.5, backgroundColor: colors.primaryTint },
  addressName: { fontSize: 13.5, fontWeight: '700', color: colors.navy },
  addressLine: { fontSize: 12, color: colors.textMuted, marginTop: 3, lineHeight: 17 },
  newAddrText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  field: { marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '700', color: colors.navy, marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.navy,
    backgroundColor: colors.primarySubtle,
  },
  pinNote: { fontSize: 11.5, fontWeight: '600', marginTop: -6, marginBottom: 10 },
  pinOk: { color: colors.success },
  pinErr: { color: colors.danger },
  twoCol: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  switchLabel: { fontSize: 13, fontWeight: '600', color: colors.text },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
  itemName: { flex: 1, fontSize: 13, color: colors.text, marginRight: 10 },
  itemPrice: { fontSize: 13, fontWeight: '700', color: colors.text },
  paymentRow: { gap: 10 },
  paymentOption: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14 },
  paymentOptionActive: { borderColor: colors.navy, borderWidth: 1.5, backgroundColor: colors.primaryTint },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.border, marginRight: 10 },
  radioActive: { borderColor: colors.navy, backgroundColor: colors.navy },
  paymentLabel: { fontSize: 13.5, fontWeight: '700', color: colors.navy },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  summaryLabel: { fontSize: 13, color: colors.textMuted },
  summaryValue: { fontSize: 13, color: colors.navy, fontWeight: '600' },
  summaryBold: { fontSize: 16, fontWeight: '800', color: colors.primary },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 8 },
  placeOrderBtn: { marginTop: 4 },
  dropdownBox: {
    borderWidth: 1,
    borderColor: '#D6E0FA',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  dropdownHint: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    backgroundColor: colors.primaryTint,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  dropdownScroll: { maxHeight: 170 },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  dropdownItemText: { fontSize: 13, fontWeight: '700', color: colors.navy },
  dropdownItemSub: { fontSize: 11.5, color: colors.textMuted },
});
