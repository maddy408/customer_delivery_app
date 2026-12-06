import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../config/theme';
import { formatCurrency, calcDiscountPercent, resolveImageUrl } from '../utils/formatters';
import { useWishlist } from '../store/WishlistContext';
import type { ProductSummary } from '../types/product';

export function ProductCard({ product, onPress }: { product: ProductSummary; onPress: () => void }) {
  const { isWishlisted, toggle } = useWishlist();
  const wishlisted = isWishlisted(product.id);
  const price = Number(product.min_price ?? 0);
  const mrp = Number(product.mrp ?? price);
  const discount = product.show_discount ? calcDiscountPercent(mrp, price) : 0;
  const outOfStock = product.total_stock <= 0;

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.imageWrap}>
        {resolveImageUrl(product.primary_image) ? (
          <Image source={{ uri: resolveImageUrl(product.primary_image)! }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={[styles.image, styles.imagePlaceholder]} />
        )}
        <Pressable style={styles.wishlistBtn} onPress={() => toggle(product.id)} hitSlop={8}>
          <Text style={styles.wishlistIcon}>{wishlisted ? '♥' : '♡'}</Text>
        </Pressable>
        {discount > 0 ? (
          <View style={styles.discountBadge}>
            <Text style={styles.discountText}>{discount}% OFF</Text>
          </View>
        ) : null}
        {outOfStock ? (
          <View style={styles.oosOverlay}>
            <Text style={styles.oosText}>Out of Stock</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.name} numberOfLines={2}>
        {product.short_name ?? product.name}
      </Text>
      {product.brand_name ? <Text style={styles.brand}>{product.brand_name}</Text> : null}

      <View style={styles.priceRow}>
        <Text style={styles.price}>{formatCurrency(price)}</Text>
        {mrp > price ? <Text style={styles.mrp}>{formatCurrency(mrp)}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexBasis: '48%', backgroundColor: colors.surface, borderRadius: 14, padding: 10, marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  imageWrap: { aspectRatio: 1, borderRadius: 10, overflow: 'hidden', backgroundColor: '#f1f5f9', marginBottom: 8 },
  image: { width: '100%', height: '100%' },
  imagePlaceholder: { backgroundColor: '#e2e8f0' },
  wishlistBtn: { position: 'absolute', top: 6, right: 6, backgroundColor: '#ffffffdd', borderRadius: 999, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  wishlistIcon: { fontSize: 15, color: colors.primary },
  discountBadge: { position: 'absolute', left: 6, top: 6, backgroundColor: colors.success, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  discountText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  oosOverlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15,23,42,0.5)', alignItems: 'center', justifyContent: 'center' },
  oosText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  name: { fontSize: 13, fontWeight: '600', color: colors.text, minHeight: 34 },
  brand: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 6 },
  price: { fontSize: 15, fontWeight: '800', color: colors.text },
  mrp: { fontSize: 12, color: colors.textMuted, textDecorationLine: 'line-through' },
});
