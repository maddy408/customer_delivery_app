import React from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveImageUrl } from '../api/client';
import { colors } from '../config/theme';
import { useCart } from '../store/CartContext';
import { calcDiscountPercent, formatCurrency } from '../utils/formatters';
import type { ProductPack, ProductSummary } from '../types/product';

interface PackPickerModalProps {
  visible: boolean;
  product: ProductSummary;
  packs: ProductPack[];
  onClose: () => void;
}

export function PackPickerModal({ visible, product, packs, onClose }: PackPickerModalProps) {
  const insets = useSafeAreaInsets();
  const { cart, addItem, updateQuantity, removeItem } = useCart();
  const img = resolveImageUrl(product.primary_image);

  async function handleQtyChange(pack: ProductPack, nextQty: number) {
    if (!pack.id) return;
    const line = cart.items.find(i => i.product_id === product.id && i.variant_id === pack.id);
    try {
      if (!line && nextQty > 0) {
        await addItem(pack.id, product.id, nextQty);
      } else if (line && nextQty <= 0) {
        await removeItem(line.cart_item_id || line.id);
      } else if (line) {
        await updateQuantity(line.cart_item_id || line.id, nextQty);
      }
    } catch {
      // handled silently to avoid disrupting browsing
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" navigationBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: Math.max(16, insets.bottom + 12) }]} onPress={() => {}}>
          <View style={styles.header}>
            {img ? <Image source={{ uri: img }} style={styles.thumb} resizeMode="contain" /> : null}
            <Text style={styles.title} numberOfLines={2}>
              {product.name}
            </Text>
            <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={8}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {packs.map((pack, idx) => {
              const line = cart.items.find(i => i.product_id === product.id && i.variant_id === pack.id);
              const qty = Number(line?.quantity ?? 0);
              const price = Number(pack.price) || 0;
              const mrp = Number(pack.mrp) || 0;
              const off = mrp > price && price > 0 ? calcDiscountPercent(mrp, price) : 0;
              const soldOut = Number(pack.available) <= 0;

              return (
                <View key={String(pack.id ?? idx)} style={[styles.row, qty > 0 && styles.rowActive]}>
                  <View style={styles.info}>
                    <Text style={styles.packLabel}>{pack.label || 'Standard Pack'}</Text>
                    <View style={styles.priceRow}>
                      <Text style={styles.price}>{formatCurrency(price)}</Text>
                      {off > 0 ? (
                        <>
                          <Text style={styles.mrp}>{formatCurrency(mrp)}</Text>
                          <Text style={styles.offText}>{off}% off</Text>
                        </>
                      ) : null}
                    </View>
                  </View>

                  {soldOut ? (
                    <Text style={styles.oos}>Out of stock</Text>
                  ) : qty > 0 ? (
                    <View style={styles.stepper}>
                      <Pressable style={styles.stepBtn} onPress={() => handleQtyChange(pack, qty - 1)}>
                        <Text style={styles.stepBtnText}>−</Text>
                      </Pressable>
                      <Text style={styles.stepQty}>{qty}</Text>
                      <Pressable style={styles.stepBtn} onPress={() => handleQtyChange(pack, qty + 1)}>
                        <Text style={styles.stepBtnText}>+</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable style={styles.addBtn} onPress={() => handleQtyChange(pack, 1)}>
                      <Text style={styles.addBtnText}>ADD</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  thumb: { width: 46, height: 46, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  title: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
  closeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  closeText: { fontSize: 15, fontWeight: '700', color: colors.text },
  list: { maxHeight: 360 },
  listContent: { padding: 14, gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowActive: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  info: { flex: 1 },
  packLabel: { fontSize: 14, fontWeight: '700', color: colors.text },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 },
  price: { fontSize: 14, fontWeight: '800', color: colors.text },
  mrp: { fontSize: 12, color: colors.textMuted, textDecorationLine: 'line-through' },
  offText: { fontSize: 12, fontWeight: '700', color: colors.discount },
  oos: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  addBtn: {
    minWidth: 74,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  addBtnText: { fontSize: 13, fontWeight: '800', color: colors.primary },
  stepper: {
    minWidth: 78,
    height: 34,
    borderRadius: 8,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBtn: { paddingHorizontal: 10, height: '100%', justifyContent: 'center' },
  stepBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  stepQty: { color: '#fff', fontSize: 13, fontWeight: '800' },
});
