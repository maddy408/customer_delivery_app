import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../store/AuthContext';
import { useCart } from '../store/CartContext';
import { validateCoupon, type CouponValidationResult } from '../api/coupons';
import { fetchAvailableCoupons, fetchDeliverySettings } from '../api/catalog';
import { getApiErrorMessage, resolveImageUrl } from '../api/client';
import { couponStorage } from '../utils/storage';
import Icon from 'react-native-vector-icons/Feather';
import { AppButton, EmptyState, ErrorBanner, QuantityStepper } from '../components/common';
import { NavySilkHeader } from '../components/NavySilkHeader';
import { colors } from '../config/theme';
import { formatCurrency } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { CartItem } from '../types/cart';
import type { Coupon } from '../types/product';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Cart'>;

export function CartScreen() {
  const navigation = useNavigation<Nav>();
  const { isLoggedIn } = useAuth();
  const { cart, updateQuantity, removeItem, clear } = useCart();

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidationResult | null>(null);
  const [couponSubmitting, setCouponSubmitting] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [deliverySettings, setDeliverySettings] = useState<{ free_delivery_threshold?: number; delivery_charge?: number; standard_delivery_fee?: number } | null>(null);
  const [availableCoupons, setAvailableCoupons] = useState<Coupon[]>([]);

  useEffect(() => {
    fetchDeliverySettings().then(setDeliverySettings).catch(() => {});
    fetchAvailableCoupons().then(setAvailableCoupons).catch(() => {});
    couponStorage.get().then(code => {
      if (code) setCouponCode(code);
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      // Re-validate the applied coupon whenever cart contents change, mirroring the storefront's auto-revalidation.
      if (appliedCoupon && cart.items.length > 0) {
        handleApplyCoupon(appliedCoupon.code, true);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cart.items.length]),
  );

  async function handleApplyCoupon(code: string, silent = false) {
    if (!code.trim()) return;
    if (!silent) setCouponSubmitting(true);
    setCouponError(null);
    try {
      const items = cart.items.map(item => ({
        variant_id: item.variant_id,
        product_id: item.product_id,
        quantity: item.quantity,
        price: Number(item.price),
        line_total: Number(item.line_total),
      }));
      const res = await validateCoupon(code.trim(), items);
      if (res.valid) {
        setAppliedCoupon(res);
        await couponStorage.set(res.code);
      } else {
        setAppliedCoupon(null);
        if (!silent) setCouponError(res.message || 'This coupon is not valid for your cart.');
      }
    } catch (err) {
      setAppliedCoupon(null);
      if (!silent) setCouponError(getApiErrorMessage(err, 'Could not apply this coupon.'));
    } finally {
      if (!silent) setCouponSubmitting(false);
    }
  }

  async function handleRemoveCoupon() {
    setAppliedCoupon(null);
    setCouponCode('');
    await couponStorage.clear();
  }

  const subtotal = Number(cart.subtotal);
  const discountAmount = Number(appliedCoupon?.discount_amount ?? 0);
  const freeThreshold = Number(deliverySettings?.free_delivery_threshold ?? Infinity);
  const standardFee = Number(deliverySettings?.delivery_charge ?? deliverySettings?.standard_delivery_fee ?? 0);
  const deliveryCharge = standardFee === 0 || subtotal >= freeThreshold || subtotal === 0 ? 0 : standardFee;
  const grandTotal = Math.max(0, subtotal - discountAmount + deliveryCharge);

  function handleCheckout() {
    if (!isLoggedIn) {
      navigation.navigate('Login', { redirectTo: 'Checkout' });
      return;
    }
    navigation.navigate('Checkout');
  }

  if (cart.items.length === 0) {
    return (
      <View style={styles.safe}>
        <NavySilkHeader
          slim
          title="My Cart"
          onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        />
        <EmptyState title="Your cart is empty" subtitle="Browse products and add something you like." />
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <NavySilkHeader
        slim
        title="My Cart"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightContent={
          <Pressable onPress={() => clear().catch(() => {})} hitSlop={8} style={styles.trashBtn}>
            <Icon name="trash-2" size={18} color="#FFFFFF" />
          </Pressable>
        }
      />
      {Number.isFinite(freeThreshold) && freeThreshold > 0 && standardFee > 0 ? (
        <View style={styles.freeDeliveryBar}>
          <Text style={styles.freeDeliveryText}>
            {subtotal >= freeThreshold
              ? 'You unlocked FREE delivery!'
              : `Add ${formatCurrency(freeThreshold - subtotal)} more for FREE delivery`}
          </Text>
        </View>
      ) : null}

      <FlatList
        data={cart.items}
        keyExtractor={item => String(item.cart_item_id)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <CartRow item={item} onChangeQuantity={q => updateQuantity(item.cart_item_id, q)} onRemove={() => removeItem(item.cart_item_id)} />
        )}
        ListFooterComponent={
          <View style={styles.footer}>
            <View style={styles.couponBox}>
              {appliedCoupon ? (
                <View style={styles.appliedCoupon}>
                  <Text style={styles.appliedCouponText}>
                    "{appliedCoupon.code}" applied — {formatCurrency(appliedCoupon.discount_amount)} off
                  </Text>
                  <Text style={styles.removeCouponLink} onPress={handleRemoveCoupon}>
                    Remove
                  </Text>
                </View>
              ) : (
                <View style={styles.couponInputRow}>
                  <TextInput
                    style={styles.couponInput}
                    placeholder="Enter coupon code"
                    placeholderTextColor={colors.textMuted}
                    value={couponCode}
                    onChangeText={setCouponCode}
                    autoCapitalize="characters"
                  />
                  <AppButton label="Apply" variant="outline" loading={couponSubmitting} onPress={() => handleApplyCoupon(couponCode)} style={styles.couponApplyBtn} />
                </View>
              )}
              {couponError ? <ErrorBanner message={couponError} /> : null}
              {!appliedCoupon && availableCoupons.length > 0 ? (
                <View style={styles.availCouponsWrap}>
                  <Text style={styles.availCouponsTitle}>Available coupons</Text>
                  <View style={styles.availCouponsRow}>
                    {availableCoupons.map(c => (
                      <Pressable
                        key={c.id}
                        style={styles.couponChip}
                        onPress={() => {
                          setCouponCode(c.code);
                          handleApplyCoupon(c.code);
                        }}
                      >
                        <Text style={styles.couponChipCode}>{c.code}</Text>
                        {c.description ? (
                          <Text style={styles.couponChipDesc} numberOfLines={1}>
                            {c.description}
                          </Text>
                        ) : null}
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>

            <View style={styles.summary}>
              <Text style={styles.summaryHeading}>Price Summary</Text>
              <SummaryRow label="Subtotal" value={formatCurrency(subtotal)} />
              {discountAmount > 0 && <SummaryRow label="Discount" value={`- ${formatCurrency(discountAmount)}`} valueColor={colors.success} />}
              <SummaryRow label="Delivery" value={deliveryCharge === 0 ? 'Free' : formatCurrency(deliveryCharge)} valueColor={deliveryCharge === 0 ? colors.success : undefined} />
              <View style={styles.divider} />
              <SummaryRow label="Total" value={formatCurrency(grandTotal)} bold valueColor={colors.primary} />
            </View>

            <AppButton label="Proceed to Checkout →" onPress={handleCheckout} style={styles.checkoutBtn} />
          </View>
        }
      />
    </View>
  );
}

function CartRow({ item, onChangeQuantity, onRemove }: { item: CartItem; onChangeQuantity: (q: number) => void; onRemove: () => void }) {
  return (
    <View style={styles.row}>
      {item.image ? <Image source={{ uri: resolveImageUrl(item.image) }} style={styles.rowImage} /> : <View style={[styles.rowImage, styles.imagePlaceholder]} />}
      <View style={styles.rowInfo}>
        <Text style={styles.rowName} numberOfLines={2}>
          {item.name}
        </Text>
        <Text style={styles.rowPrice}>{formatCurrency(item.price)}</Text>
        {!item.purchasable ? <Text style={styles.unavailable}>No longer available</Text> : null}
        <View style={styles.rowFooter}>
          <QuantityStepper value={item.quantity} onChange={onChangeQuantity} max={Math.max(1, item.available)} />
          <Text style={styles.removeLink} onPress={onRemove}>
            Remove
          </Text>
        </View>
      </View>
    </View>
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
  trashBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 16 },
  row: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  rowImage: { width: 76, height: 76, borderRadius: 12, backgroundColor: colors.primarySubtle },
  imagePlaceholder: { backgroundColor: colors.primaryTint },
  rowInfo: { flex: 1, marginLeft: 12 },
  rowName: { fontSize: 14, fontWeight: '700', color: colors.navy },
  rowPrice: { fontSize: 15, fontWeight: '800', color: colors.primary, marginTop: 4 },
  unavailable: { fontSize: 11, color: colors.danger, marginTop: 2 },
  rowFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  removeLink: { fontSize: 12, fontWeight: '600', color: colors.textMuted, textDecorationLine: 'underline' },
  footer: { marginTop: 8, paddingBottom: 20 },
  couponBox: { marginBottom: 16 },
  couponInputRow: { flexDirection: 'row', gap: 10 },
  couponInput: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 16, fontSize: 13, color: colors.navy, backgroundColor: colors.primarySubtle },
  couponApplyBtn: { paddingHorizontal: 20 },
  appliedCoupon: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.successTint, borderRadius: 14, padding: 12 },
  appliedCouponText: { fontSize: 12, fontWeight: '700', color: colors.success, flex: 1 },
  removeCouponLink: { fontSize: 12, color: colors.success, textDecorationLine: 'underline', marginLeft: 10 },
  summary: { backgroundColor: colors.primarySubtle, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border },
  summaryHeading: { fontSize: 15, fontWeight: '800', color: colors.navy, marginBottom: 12 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  summaryLabel: { fontSize: 13.5, color: colors.textMuted },
  summaryValue: { fontSize: 13.5, color: colors.navy, fontWeight: '700' },
  summaryBold: { fontSize: 16, fontWeight: '800', color: colors.navy },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 10 },
  checkoutBtn: { marginTop: 16 },
  freeDeliveryBar: { backgroundColor: colors.primaryTint, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  freeDeliveryText: { fontSize: 12, fontWeight: '700', color: colors.primary, textAlign: 'center' },
  availCouponsWrap: { marginTop: 10 },
  availCouponsTitle: { fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 },
  availCouponsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  couponChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primary, backgroundColor: colors.primaryTint, maxWidth: '100%' },
  couponChipCode: { fontSize: 12, fontWeight: '800', color: colors.primary },
  couponChipDesc: { fontSize: 10, color: colors.textMuted, marginTop: 1 },
});
