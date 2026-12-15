import React, { useEffect, useMemo, useRef, useState } from 'react';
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

  const imageUri = resolveImageUrl(product.primary_image || product.image);

  useEffect(() => {
    setImgError(false);
  }, [imageUri]);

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
              <Text style={styles.deliveryTagText}>Free delivery</Text>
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
                <View pointerEvents="none" style={styles.addBtnSheen} />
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
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
    padding: 8,
    marginBottom: 14,
  },
  imageWrap: {
    aspectRatio: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 6,
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  imageDim: { opacity: 0.45 },
  imagePlaceholder: { backgroundColor: colors.primaryTint },
  discountBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: colors.badgeDiscount,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  discountBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', letterSpacing: 0.2 },
  wishlistBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.navy,
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  wishlistIcon: { fontSize: 16, color: colors.textMuted },
  wishlistIconActive: { color: colors.primary },
  oosOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14, 28, 71, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  oosText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  body: { paddingTop: 9, paddingHorizontal: 2, paddingBottom: 2 },
  name: { fontSize: 13.5, fontWeight: '700', color: colors.navy, minHeight: 36, lineHeight: 18 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 5, marginTop: 3 },
  price: { fontSize: 15, fontWeight: '800', color: colors.primary },
  mrp: { fontSize: 11.5, color: colors.textMuted, textDecorationLine: 'line-through' },
  offText: { fontSize: 11, fontWeight: '800', color: colors.discount },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 4 },
  ratingPill: {
    backgroundColor: colors.successTint,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  ratingText: { color: colors.success, fontSize: 10.5, fontWeight: '800' },
  deliveryTagText: { color: colors.success, fontSize: 11, fontWeight: '600' },
  packBtn: {
    maxWidth: '55%',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.primaryTint,
  },
  packBtnText: { fontSize: 10.5, fontWeight: '700', color: colors.primary },
  packSingle: { fontSize: 10.5, color: colors.textMuted, maxWidth: '50%' },
  actionRow: { marginTop: 9 },
  addBtn: {
    height: 36,
    borderRadius: 999,
    backgroundColor: colors.gold,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
    shadowColor: colors.goldBorder,
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  addBtnSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: colors.goldShine,
    opacity: 0.6,
  },
  addBtnText: { fontSize: 12.5, fontWeight: '800', color: colors.navy },
  stepper: {
    height: 36,
    borderRadius: 999,
    backgroundColor: colors.navy,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBtn: { paddingHorizontal: 14, height: '100%', justifyContent: 'center' },
  stepBtnText: { color: colors.gold, fontSize: 16, fontWeight: '800' },
  stepQty: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  oosBtn: {
    height: 36,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  oosBtnText: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
});
