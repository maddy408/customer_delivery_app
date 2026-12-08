import React, { useCallback, useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as wishlistApi from '../api/wishlist';
import { resolveImageUrl } from '../api/client';
import { useWishlist } from '../store/WishlistContext';
import { EmptyState, ErrorBanner, LoadingView } from '../components/common';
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
      <SafeAreaView style={styles.safe}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {error ? <ErrorBanner message={error} /> : null}
      <FlatList
        data={items}
        keyExtractor={item => String(item.product_id)}
        contentContainerStyle={items.length === 0 ? styles.emptyContainer : styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.primary]} />}
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => navigation.navigate('ProductDetail', { id: item.product_id })}>
            {item.primary_image ? <Image source={{ uri: resolveImageUrl(item.primary_image) }} style={styles.image} /> : <View style={[styles.image, styles.imagePlaceholder]} />}
            <View style={styles.info}>
              <Text style={styles.name} numberOfLines={2}>
                {item.name}
              </Text>
              {item.brand_name ? <Text style={styles.brand}>{item.brand_name}</Text> : null}
              <Text style={styles.price}>{formatCurrency(item.min_price)}</Text>
            </View>
            <Pressable style={styles.removeBtn} onPress={() => handleRemove(item.product_id)} hitSlop={8}>
              <Text style={styles.removeText}>✕</Text>
            </Pressable>
          </Pressable>
        )}
        ListEmptyComponent={<EmptyState title="Your wishlist is empty" subtitle="Tap the heart icon on any product to save it here." />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16 },
  emptyContainer: { flexGrow: 1 },
  card: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 14, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  image: { width: 64, height: 64, borderRadius: 10 },
  imagePlaceholder: { backgroundColor: '#e2e8f0' },
  info: { flex: 1, marginLeft: 12 },
  name: { fontSize: 13, fontWeight: '600', color: colors.text },
  brand: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  price: { fontSize: 14, fontWeight: '800', color: colors.text, marginTop: 4 },
  removeBtn: { padding: 6 },
  removeText: { fontSize: 14, color: colors.textMuted },
});
