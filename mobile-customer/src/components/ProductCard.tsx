import React, { useMemo, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Icon from 'react-native-vector-icons/Feather';
import { resolveImageUrl } from '../api/client';
import { colors } from '../config/theme';
import { useCart } from '../store/CartContext';
import { useWishlist } from '../store/WishlistContext';
import { calcDiscountPercent, formatCurrency } from '../utils/formatters';
import { ScalePressable } from './AnimatedPrimitives';
import { PackPickerModal } from './PackPickerModal';
import type { ProductPack, ProductSummary } from '../types/product';

export function getProductPacks(product: ProductSummary): ProductPack[] {
  if (Array.isArray(product.packs) && product.packs.length > 0) {
    return product.packs;
  }
  return [
    {
      id: product.variant_id ?? null,
      label: '',
      price: product.min_price ?? 0,
      mrp: product.mrp ?? 0,
      available: Number(product.total_stock ?? 0),
    },
  ];
}

export function ProductCard({
  product,
  onPress,
  style,
  containerStyle,
}: {
  product: ProductSummary;
  onPress: () => void;
  style?: ViewStyle;
  containerStyle?: ViewStyle;
}) {
  const { isWishlisted, toggle } = useWishlist();
  const { cart, addItem, updateQuantity, removeItem } = useCart();
  const [picking, setPicking] = useState(false);
  const [imgError, setImgError] = useState(false);
  const heartScale = useRef(new Animated.Value(1)).current;

  const wishlisted = isWishlisted(product.id);
  const packs = useMemo(() => getProductPacks(product), [product]);
  const primaryPack = packs[0];
  const multi = packs.length > 1;

  const price = Number(primaryPack?.price ?? product.min_price ?? 0);
  const mrp = Number(primaryPack?.mrp ?? product.mrp ?? price);
  const showDiscount = product.show_discount !== 0 && product.show_discount !== '0' && product.show_discount !== false;
  const discount = showDiscount && mrp > price && price > 0 ? calcDiscountPercent(mrp, price) : 0;
  const outOfStock = packs.every(p => Number(p.available) <= 0);
  const rating = Number(product.avg_rating ?? 0);

  const line = multi ? undefined : cart.items.find(i => i.product_id === product.id && i.variant_id === primaryPack?.id);
  const qty = multi
    ? cart.items.filter(i => i.product_id === product.id).reduce((sum, i) => sum + Number(i.quantity || 0), 0)
    : Number(line?.quantity ?? 0);

  const imageUri = resolveImageUrl(product.primary_image);

  function handleToggleWishlist() {
    Animated.sequence([
      Animated.spring(heartScale, { toValue: 1.35, tension: 220, friction: 8, useNativeDriver: true }),
      Animated.spring(heartScale, { toValue: 1, tension: 180, friction: 12, useNativeDriver: true }),
    ]).start();
    toggle(product.id);
  }

  async function handleAdd() {
    if (multi) {
      setPicking(true);
      return;
    }
    if (!primaryPack?.id) {
      onPress();
      return;
    }
    try {
      await addItem(primaryPack.id, product.id, 1);
    } catch {
      onPress();
    }
  }

  async function handleStep(nextQty: number) {
    if (multi) {
      setPicking(true);
      return;
    }
    if (!line) return;
    try {
      if (nextQty <= 0) {
        await removeItem(line.cart_item_id || line.id);
      } else {
        await updateQuantity(line.cart_item_id || line.id, nextQty);
      }
    } catch {
      // ignore transient cart errors
    }
  }

  return (
    <>
      <ScalePressable scaleTo={0.97} containerStyle={containerStyle} style={[styles.card, style]} onPress={onPress}>
        <View style={styles.imageWrap}>
          {imageUri && !imgError ? (
            <Image
              source={{ uri: imageUri }}
              style={[styles.image, outOfStock && styles.imageDim]}
              resizeMode="contain"
              onError={() => setImgError(true)}
            />
          ) : (
            <View style={[styles.image, styles.imagePlaceholder]} />
          )}
          {discount > 0 ? (
            <View style={styles.discountBadge}>
              <Text style={styles.discountBadgeText}>{discount}% OFF</Text>
            </View>
          ) : null}
          <Pressable style={styles.wishlistBtn} onPress={handleToggleWishlist} hitSlop={8}>
            <Animated.View style={{ transform: [{ scale: heartScale }] }}>
              <Icon
                name="heart"
                size={15}
                color={wishlisted ? '#E11D48' : '#1F2937'}
              />
            </Animated.View>
          </Pressable>
          {outOfStock ? (
            <View style={styles.oosOverlay}>
              <Text style={styles.oosText}>Out of Stock</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={2}>
            {product.name}
          </Text>

          <View style={styles.priceRow}>
            <Text style={styles.price}>{formatCurrency(price)}</Text>
            {discount > 0 ? <Text style={styles.mrp}>{formatCurrency(mrp)}</Text> : null}
          </View>

          {discount > 0 ? (
            <View style={styles.discountRow}>
              <Icon name="check-circle" size={14} color="#16A34A" />
              <Text style={styles.offText}>{discount}% off</Text>
            </View>
          ) : rating > 0 ? (
            <View style={styles.discountRow}>
              <View style={styles.ratingPill}>
                <Text style={styles.ratingText}>{rating.toFixed(1)} ★</Text>
              </View>
            </View>
          ) : null}

          <View style={styles.metaRow}>
            <View style={styles.deliveryTag}>
              <Icon name="truck" size={11} color="#1E293B" />
              <Text style={styles.deliveryTagText}>Free Delivery</Text>
            </View>

            {multi ? (
              <Pressable style={styles.packBtn} onPress={() => setPicking(true)}>
                <Text style={styles.packBtnText} numberOfLines={1}>
                  {primaryPack.label || `${packs.length} packs`} ▾
                </Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.actionRow}>
            {outOfStock ? (
              <View style={styles.oosBtn}>
                <Text style={styles.oosBtnText}>Sold Out</Text>
              </View>
            ) : qty > 0 ? (
              <View style={styles.stepper}>
                <Pressable style={styles.stepBtn} onPress={() => handleStep(qty - 1)} hitSlop={4}>
                  <Text style={styles.stepBtnText}>−</Text>
                </Pressable>
                <Text style={styles.stepQty}>{qty}</Text>
                <Pressable style={styles.stepBtn} onPress={() => handleStep(qty + 1)} hitSlop={4}>
                  <Text style={styles.stepBtnText}>+</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable style={styles.addBtn} onPress={handleAdd} hitSlop={4}>
                <Icon name="shopping-cart" size={14} color="#FFFFFF" />
                <Text style={styles.addBtnText}>Add to Cart</Text>
              </Pressable>
            )}
          </View>
        </View>
      </ScalePressable>

      {picking ? <PackPickerModal visible={picking} product={product} packs={packs} onClose={() => setPicking(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#1E1B4B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  imageWrap: {
    aspectRatio: 1,
    backgroundColor: '#FFFFFF',
    padding: 8,
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  imageDim: { opacity: 0.45 },
  imagePlaceholder: { backgroundColor: colors.primarySubtle, borderRadius: 10 },
  discountBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#E53935',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  discountBadgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800', letterSpacing: 0.2 },
  wishlistBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
  },
  wishlistIcon: { fontSize: 15, color: colors.textMuted },
  wishlistIconActive: { color: '#E11D48' },
  oosOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(26, 26, 34, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  oosText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  body: { padding: 10, paddingTop: 6 },
  name: { fontSize: 13.5, fontWeight: '600', color: '#1F2937', minHeight: 36, lineHeight: 18 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  price: { fontSize: 17, fontWeight: '900', color: '#111827' },
  mrp: { fontSize: 12, color: '#9CA3AF', textDecorationLine: 'line-through' },
  discountRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  offText: { fontSize: 12, fontWeight: '800', color: '#16A34A' },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6 },
  ratingPill: {
    backgroundColor: colors.success,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  ratingText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  deliveryTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  deliveryTagText: { color: '#1E293B', fontSize: 10.5, fontWeight: '600' },
  packBtn: {
    maxWidth: '48%',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.primarySubtle,
  },
  packBtnText: { fontSize: 10.5, fontWeight: '600', color: colors.text },
  packSingle: { fontSize: 10.5, color: colors.textMuted, maxWidth: '50%' },
  actionRow: { marginTop: 10 },
  addBtn: {
    height: 36,
    borderRadius: 999,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  stepper: {
    height: 36,
    borderRadius: 999,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBtn: { paddingHorizontal: 14, height: '100%', justifyContent: 'center' },
  stepBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  stepQty: { color: '#fff', fontSize: 13, fontWeight: '800' },
  oosBtn: {
    height: 36,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  oosBtnText: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted },
});
