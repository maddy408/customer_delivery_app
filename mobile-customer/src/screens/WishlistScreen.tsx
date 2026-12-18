import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/Feather';
import * as catalogApi from '../api/catalog';
import * as wishlistApi from '../api/wishlist';
import { getApiErrorMessage } from '../api/client';
import { useWishlist } from '../store/WishlistContext';
import { AppButton, EmptyState, ErrorBanner, LoadingView } from '../components/common';
import { NavySilkHeader } from '../components/NavySilkHeader';
import { ProductCard } from '../components/ProductCard';
import { FloatingCartBar } from '../components/FloatingCartBar';
import { colors } from '../config/theme';
import type { RootStackParamList } from '../navigation/types';
import type { ProductDetail, ProductSummary } from '../types/product';
import type { WishlistItem } from '../types/cart';

type Nav = NativeStackNavigationProp<RootStackParamList>;

function toProductSummaryFromWishlist(w: WishlistItem): ProductSummary {
  return {
    id: Number(w.product_id),
    name: w.name,
    short_name: null,
    slug: w.slug,
    product_code: w.product_code,
    is_active: w.is_active,
    is_ecommerce_enabled: 1,
    is_featured: 0,
    is_trending: 0,
    is_deal: 0,
    show_discount: 1,
    short_description: null,
    brand_id: null,
    brand_name: w.brand_name,
    category_id: null,
    category_ids: [],
    primary_image: w.primary_image,
    min_price: w.min_price,
    max_price: w.max_price,
    mrp: w.mrp,
    variant_count: 1,
    total_stock: 1,
    avg_rating: null,
    review_count: 0,
  };
}

function toProductSummaryFromDetail(d: ProductDetail): ProductSummary {
  const defaultVar = d.variants.find(v => Number(v.is_default) === 1) ?? d.variants[0];
  return {
    ...d,
    primary_image: d.primary_image || d.images?.[0]?.image_path || null,
    variant_id: defaultVar?.id ?? null,
    min_price: defaultVar?.retail_price ?? d.min_price,
    mrp: defaultVar?.mrp ?? d.mrp,
    total_stock: d.variants.reduce((sum, v) => sum + Number(v.available ?? 0), 0),
    packs: d.variants.map(v => ({
      id: v.id,
      label:
        v.attribute_values?.map(a => a.value).join(' / ') ||
        v.size_label ||
        v.color_name ||
        v.sku ||
        '',
      price: v.retail_price,
      mrp: v.mrp,
      available: Number(v.available ?? 0),
    })),
  };
}

export function WishlistScreen() {
  const navigation = useNavigation<Nav>();
  const { productIds, refresh: refreshIds } = useWishlist();
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError(null);
      try {
        const res = await wishlistApi.fetchWishlist().catch(() => ({ items: [] as WishlistItem[], product_ids: [] as number[] }));
        const apiItems = Array.isArray(res.items) ? res.items : [];
        const byId = new Map<number, ProductSummary>();

        apiItems.forEach(item => {
          byId.set(Number(item.product_id), toProductSummaryFromWishlist(item));
        });

        // For any locally saved wishlist IDs not returned by the API (or when variants/packs are needed),
        // fetch full product details so Add to Cart and prices work seamlessly like Meesho.
        const allIds = Array.from(new Set([...productIds, ...apiItems.map(i => Number(i.product_id))]));
        if (allIds.length > 0) {
          const details = await Promise.all(
            allIds.map(id => catalogApi.fetchProductDetail(id).catch(() => null)),
          );
          details.forEach(detail => {
            if (detail) {
              byId.set(detail.id, toProductSummaryFromDetail(detail));
            }
          });
        }

        const ordered = allIds.map(id => byId.get(id)).filter((p): p is ProductSummary => Boolean(p));
        setProducts(ordered);
        await refreshIds();
      } catch (err) {
        setError(getApiErrorMessage(err, 'Could not load wishlist.'));
      } finally {
        setRefreshing(false);
        setLoading(false);
      }
    },
    [productIds, refreshIds],
  );

  useFocusEffect(
    useCallback(() => {
      load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [productIds.length]),
  );

  // Filter out immediately when user taps heart on a card inside WishlistScreen
  const visibleProducts = products.filter(p => productIds.includes(p.id));

  return (
    <View style={styles.safe}>
      <NavySilkHeader
        slim
        title={`My Wishlist (${visibleProducts.length})`}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightContent={
          <Pressable style={styles.searchBtn} onPress={() => navigation.navigate('Shop')} hitSlop={8}>
            <Icon name="search" size={18} color="#FFFFFF" />
          </Pressable>
        }
      />

      {error ? <ErrorBanner message={error} /> : null}

      {loading && visibleProducts.length === 0 ? (
        <LoadingView label="Loading wishlist…" />
      ) : (
        <FlatList
          data={visibleProducts}
          keyExtractor={item => String(item.id)}
          numColumns={2}
          columnWrapperStyle={visibleProducts.length > 0 ? styles.gridRow : undefined}
          contentContainerStyle={visibleProducts.length === 0 ? styles.emptyContainer : styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.navy]} />}
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              containerStyle={styles.gridCard}
              onPress={() => navigation.navigate('ProductDetail', { id: item.id })}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIconCircle}>
                <Icon name="heart" size={32} color={colors.primary} />
              </View>
              <EmptyState
                title="Your wishlist is empty"
                subtitle="Tap the heart icon on any product to save your favorites here."
              />
              <AppButton
                label="Explore Products"
                onPress={() => navigation.navigate('Shop')}
                style={styles.exploreBtn}
              />
            </View>
          }
        />
      )}

      <FloatingCartBar />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  searchBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 14, paddingBottom: 88 },
  gridRow: { justifyContent: 'space-between' },
  gridCard: { width: '48.2%' },
  emptyContainer: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  emptyWrap: { alignItems: 'center', gap: 12 },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.lightBlueCard,
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  exploreBtn: { minWidth: 200 },
});
