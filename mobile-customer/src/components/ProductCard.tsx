import React, { useMemo, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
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
              resizeMode="cover"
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
            <Animated.Text style={[styles.wishlistIcon, wishlisted && styles.wishlistIconActive, { transform: [{ scale: heartScale }] }]}>
              {wishlisted ? '♥' : '♡'}
            </Animated.Text>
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
            {discount > 0 ? (
              <>
                <Text style={styles.mrp}>{formatCurrency(mrp)}</Text>
                <Text style={styles.offText}>{discount}% off</Text>
              </>
            ) : null}
          </View>

          <View style={styles.metaRow}>
            {rating > 0 ? (
              <View style={styles.ratingPill}>
                <Text style={styles.ratingText}>{rating.toFixed(1)} ★</Text>
              </View>
            ) : (
              <View style={styles.deliveryTag}>
                <Text style={styles.deliveryTagText}>Free Delivery</Text>
              </View>
            )}

            {multi ? (
              <Pressable style={styles.packBtn} onPress={() => setPicking(true)}>
                <Text style={styles.packBtnText} numberOfLines={1}>
                  {primaryPack.label || `${packs.length} packs`} ▾
                </Text>
              </Pressable>
            ) : primaryPack.label ? (
              <Text style={styles.packSingle} numberOfLines={1}>
                {primaryPack.label}
              </Text>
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
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  imageWrap: {
    aspectRatio: 1,
    backgroundColor: '#F6F4FA',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  imageDim: { opacity: 0.45 },
  imagePlaceholder: { backgroundColor: colors.primarySubtle },
  discountBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#E74724',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  discountBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', letterSpacing: 0.2 },
  wishlistBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#FFFFFFEB',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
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
  body: { padding: 10, paddingTop: 8 },
  name: { fontSize: 12.5, fontWeight: '500', color: colors.textMuted, minHeight: 34, lineHeight: 17 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 5, marginTop: 4 },
  price: { fontSize: 16, fontWeight: '900', color: colors.text },
  mrp: { fontSize: 11, color: colors.textMuted, textDecorationLine: 'line-through' },
  offText: { fontSize: 11, fontWeight: '800', color: colors.discount },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6 },
  ratingPill: {
    backgroundColor: colors.success,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  ratingText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  deliveryTag: {
    backgroundColor: '#F3F4F6',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  deliveryTagText: { color: colors.textMuted, fontSize: 10, fontWeight: '600' },
  packBtn: {
    maxWidth: '55%',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.primarySubtle,
  },
  packBtnText: { fontSize: 10.5, fontWeight: '600', color: colors.text },
  packSingle: { fontSize: 10.5, color: colors.textMuted, maxWidth: '50%' },
  actionRow: { marginTop: 10 },
  addBtn: {
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  stepper: {
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBtn: { paddingHorizontal: 14, height: '100%', justifyContent: 'center' },
  stepBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  stepQty: { color: '#fff', fontSize: 13, fontWeight: '800' },
  oosBtn: {
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  oosBtnText: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted },
});
