import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as catalogApi from '../api/catalog';
import { useWishlist } from '../store/WishlistContext';
import { ProductCard } from '../components/ProductCard';
import { EmptyState, LoadingView } from '../components/common';
import { colors } from '../config/theme';
import { useDebouncedValue } from '../utils/useDebouncedValue';
import type { RootStackParamList, MainTabParamList } from '../navigation/types';
import type { Category, ProductSummary, SortOption } from '../types/product';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type ShopRoute = RouteProp<MainTabParamList, 'Shop'>;

const SORT_OPTIONS: Array<{ label: string; value: SortOption }> = [
  { label: 'Relevance', value: 'newest' },
  { label: 'Price: Low to High', value: 'price_asc' },
  { label: 'Price: High to Low', value: 'price_desc' },
  { label: 'Discount', value: 'discount' },
  { label: 'Name A-Z', value: 'name_asc' },
];

const PAGE_SIZE = 30;

export function ShopScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<ShopRoute>();
  const { productIds: wishlistIds } = useWishlist();

  const [search, setSearch] = useState(params?.search ?? '');
  const debouncedSearch = useDebouncedValue(search, 400);
  const [sort, setSort] = useState<SortOption>('newest');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);

  const [items, setItems] = useState<ProductSummary[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    catalogApi.fetchCategories().then(setCategories).catch(() => {});
  }, []);

  const load = useCallback(
    async (opts: { page: number; append: boolean }) => {
      opts.append ? setLoadingMore(true) : setLoading(true);
      try {
        const res = await catalogApi.fetchProducts({
          page: opts.page,
          limit: PAGE_SIZE,
          search: debouncedSearch || undefined,
          category_id: params?.categoryId,
          category_slug: params?.categorySlug,
          subcategory_id: params?.subcategoryId,
          brand_id: params?.brandId,
          section: params?.section,
          in_stock: inStockOnly ? 1 : undefined,
          sort,
        });
        setItems(prev => (opts.append ? [...prev, ...res.items] : res.items));
        setTotal(res.total ?? res.pagination?.total ?? res.items.length);
        setPage(opts.page);
      } finally {
        setLoadingMore(false);
        setLoading(false);
      }
    },
    [debouncedSearch, params?.categoryId, params?.categorySlug, params?.subcategoryId, params?.brandId, params?.section, inStockOnly, sort],
  );

  useEffect(() => {
    load({ page: 1, append: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, params?.categoryId, params?.categorySlug, params?.subcategoryId, params?.brandId, params?.section, inStockOnly, sort]);

  useFocusEffect(
    useCallback(() => {
      // no-op refresh hook kept for parity with other list screens; Shop reloads on filter change already
    }, []),
  );

  const visibleItems = params?.wishlist ? items.filter(p => wishlistIds.includes(p.id)) : items;
  const hasMore = items.length < total;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.headerRow}>
        <View style={styles.searchWrap}>
          <TextInput
            style={styles.search}
            placeholder="Search products…"
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
          />
        </View>
        <Pressable style={styles.headerIconBtn} onPress={() => navigation.navigate('Wishlist')}>
          <Text style={styles.headerIcon}>♡</Text>
        </Pressable>
        <Pressable style={styles.headerIconBtn} onPress={() => navigation.navigate('Cart')}>
          <Text style={styles.headerIcon}>🛒</Text>
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sortRow} contentContainerStyle={styles.sortContent}>
        {(params?.categoryId || params?.categorySlug || params?.subcategoryId || params?.brandId || params?.section) ? (
          <Pressable
            onPress={() => navigation.setParams({ categoryId: undefined, categorySlug: undefined, subcategoryId: undefined, brandId: undefined, section: undefined })}
            style={styles.clearFilterChip}
          >
            <Text style={styles.clearFilterText}>✕ Clear filter</Text>
          </Pressable>
        ) : null}
        {SORT_OPTIONS.map(opt => (
          <Text key={opt.value} onPress={() => setSort(opt.value)} style={[styles.sortChip, sort === opt.value && styles.sortChipActive]}>
            {opt.label}
          </Text>
        ))}
        <Text onPress={() => setInStockOnly(v => !v)} style={[styles.sortChip, inStockOnly && styles.sortChipActive]}>
          In Stock
        </Text>
      </ScrollView>

      {categories.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sortRow} contentContainerStyle={styles.sortContent}>
          <Text
            onPress={() => navigation.setParams({ categoryId: undefined, categorySlug: undefined })}
            style={[styles.sortChip, !params?.categoryId && !params?.categorySlug && styles.sortChipActive]}
          >
            All Categories
          </Text>
          {categories.map(cat => (
            <Text
              key={cat.id}
              onPress={() => navigation.setParams({ categoryId: cat.id, categorySlug: undefined })}
              style={[styles.sortChip, params?.categoryId === cat.id && styles.sortChipActive]}
            >
              {cat.name}
            </Text>
          ))}
        </ScrollView>
      ) : null}

      {loading ? (
        <LoadingView />
      ) : (
        <FlatList
          data={visibleItems}
          keyExtractor={item => String(item.id)}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={visibleItems.length === 0 ? styles.emptyContainer : styles.listContent}
          renderItem={({ item }) => <ProductCard product={item} onPress={() => navigation.navigate('ProductDetail', { id: item.id })} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasMore && !loadingMore && !params?.wishlist) load({ page: page + 1, append: true });
          }}
          ListEmptyComponent={<EmptyState title="No products found" subtitle="Try a different search or filter." />}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ marginVertical: 16 }} color={colors.primary} /> : undefined}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  headerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 8 },
  searchWrap: { flex: 1 },
  headerIconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  headerIcon: { fontSize: 16 },
  search: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text },
  sortRow: { flexGrow: 0, marginBottom: 8 },
  sortContent: { paddingHorizontal: 16, gap: 8 },
  sortChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, color: colors.textMuted, fontSize: 12, fontWeight: '700', marginRight: 8, overflow: 'hidden' },
  sortChipActive: { backgroundColor: colors.primary, borderColor: colors.primary, color: '#fff' },
  clearFilterChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.primaryTint, borderWidth: 1, borderColor: colors.primary, marginRight: 8, justifyContent: 'center' },
  clearFilterText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  row: { paddingHorizontal: 16, justifyContent: 'space-between' },
  listContent: { paddingBottom: 24 },
  emptyContainer: { flexGrow: 1 },
});
