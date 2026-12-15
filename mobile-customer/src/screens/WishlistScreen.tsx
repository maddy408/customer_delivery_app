import React, { useCallback, useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as wishlistApi from '../api/wishlist';
import { resolveImageUrl } from '../api/client';
import { useWishlist } from '../store/WishlistContext';
import { EmptyState, ErrorBanner, LoadingView } from '../components/common';
import { NavySilkHeader } from '../components/NavySilkHeader';
import { getApiErrorMessage } from '../api/client';
import { colors } from '../config/theme';
import { formatCurrency } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { WishlistItem } from '../types/cart';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Wishlist'>;

export function WishlistScreen() {
  const navigation = useNavigation<Nav>();
  const { refresh: refreshIds } = useWishlist();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    isRefresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const res = await wishlistApi.fetchWishlist();
      setItems(res.items);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load wishlist.'));
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  async function handleRemove(productId: number) {
    setItems(prev => prev.filter(i => i.product_id !== productId));
    await wishlistApi.removeFromWishlist(productId);
    refreshIds();
  }

  if (loading) {
    return (
      <View style={styles.safe}>
        <NavySilkHeader
          slim
          title="Wishlist"
          onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        />
        <LoadingView />
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <NavySilkHeader
        slim
        title="Wishlist"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      {error ? <ErrorBanner message={error} /> : null}
      <FlatList
        data={items}
        keyExtractor={item => String(item.product_id)}
        numColumns={2}
        columnWrapperStyle={items.length > 0 ? styles.gridRow : undefined}
        contentContainerStyle={items.length === 0 ? styles.emptyContainer : styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.primary]} />}
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => navigation.navigate('ProductDetail', { id: item.product_id })}>
            <View style={styles.imageWrap}>
              {item.primary_image ? (
                <Image source={{ uri: resolveImageUrl(item.primary_image) }} style={styles.image} resizeMode="cover" />
              ) : (
                <View style={[styles.image, styles.imagePlaceholder]} />
              )}
              <Pressable style={styles.removeBtn} onPress={() => handleRemove(item.product_id)} hitSlop={8}>
                <Text style={styles.removeText}>♥</Text>
              </Pressable>
            </View>
            <View style={styles.info}>
              <Text style={styles.name} numberOfLines={2}>
                {item.name}
              </Text>
              <Text style={styles.price}>{formatCurrency(item.min_price)}</Text>
              <Text style={styles.delivery}>Free delivery</Text>
              <Pressable style={styles.addBtn} onPress={() => navigation.navigate('ProductDetail', { id: item.product_id })}>
                <Text style={styles.addBtnText}>View & Add</Text>
              </Pressable>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={<EmptyState title="Your wishlist is empty" subtitle="Tap the heart icon on any product to save it here." />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: 14 },
  gridRow: { justifyContent: 'space-between' },
  emptyContainer: { flexGrow: 1 },
  card: { width: '48.2%', marginBottom: 16 },
  imageWrap: {
    aspectRatio: 1,
    borderRadius: 16,
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  imagePlaceholder: { backgroundColor: colors.primaryTint },
  info: { paddingTop: 8, paddingHorizontal: 2 },
  name: { fontSize: 13.5, fontWeight: '700', color: colors.navy, minHeight: 36, lineHeight: 18 },
  price: { fontSize: 15, fontWeight: '800', color: colors.primary, marginTop: 3 },
  delivery: { fontSize: 11, fontWeight: '600', color: colors.success, marginTop: 2 },
  addBtn: {
    marginTop: 8,
    height: 36,
    borderRadius: 999,
    backgroundColor: colors.gold,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { fontSize: 12.5, fontWeight: '800', color: colors.navy },
  removeBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  removeText: { fontSize: 16, color: colors.primary },
});
