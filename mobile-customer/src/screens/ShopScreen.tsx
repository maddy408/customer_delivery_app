import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/Feather';
import * as catalogApi from '../api/catalog';
import { useCart } from '../store/CartContext';
import { useWishlist } from '../store/WishlistContext';
import { ProductCard } from '../components/ProductCard';
import { Footer, type StoreSettings } from '../components/Footer';
import { FloatingCartBar } from '../components/FloatingCartBar';
import { EmptyState, ErrorBanner, LoadingView } from '../components/common';
import { NavySilkHeader } from '../components/NavySilkHeader';
import { getApiErrorMessage } from '../api/client';
import { colors } from '../config/theme';
import { useDebouncedValue } from '../utils/useDebouncedValue';
import type { RootStackParamList, MainTabParamList } from '../navigation/types';
import type { Category, ProductSummary, SortOption } from '../types/product';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type ShopRoute = RouteProp<RootStackParamList, 'Shop'>;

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
  const { cart } = useCart();

  const [search, setSearch] = useState(params?.search ?? '');
  const debouncedSearch = useDebouncedValue(search, 400);
  const [sort, setSort] = useState<SortOption>('newest');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);

  const [items, setItems] = useState<ProductSummary[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    catalogApi.fetchCategories().then(setCategories).catch(() => {});
    catalogApi.fetchStoreSettings().then(setStoreSettings).catch(() => {});
  }, []);

  const load = useCallback(
    async (opts: { page: number; append: boolean }) => {
      opts.append ? setLoadingMore(true) : setLoading(true);
      setError(null);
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
      } catch (err) {
        setError(getApiErrorMessage(err, 'Could not load products.'));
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
      // Shop reloads on filter change already
    }, []),
  );

  const visibleItems = params?.wishlist ? items.filter(p => wishlistIds.includes(p.id)) : items;
  const hasMore = items.length < total;
  const hasActiveFilter = Boolean(params?.categoryId || params?.categorySlug || params?.subcategoryId || params?.brandId || params?.section);

  const activeCategoryName = categories.find(c => c.id === params?.categoryId)?.name;
  const headerTitle = params?.title || activeCategoryName || (params?.wishlist ? 'Wishlist' : 'Products');

  return (
    <View style={styles.safe}>
      <NavySilkHeader
        slim
        title={headerTitle}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightContent={
          <View style={styles.headerRight}>
            <Pressable style={styles.headerIconBtn} onPress={() => navigation.navigate('Cart')}>
              <Icon name="shopping-cart" size={18} color="#FFFFFF" />
              {cart.item_count > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{cart.item_count > 9 ? '9+' : cart.item_count}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        }
      >
        <View style={styles.searchWrap}>
          <Icon name="search" size={16} color={colors.textMuted} />
          <TextInput
            style={styles.search}
            placeholder="Search products…"
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Icon name="x" size={15} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </NavySilkHeader>

      <View style={styles.headerBlock}>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={styles.filterContent}>
          {hasActiveFilter ? (
            <Pressable
              onPress={() =>
                navigation.setParams({ categoryId: undefined, categorySlug: undefined, subcategoryId: undefined, brandId: undefined, section: undefined })
              }
              style={[styles.chip, styles.clearChip]}
            >
              <Text style={styles.clearChipText}>✕ Clear filter</Text>
            </Pressable>
          ) : null}
          {SORT_OPTIONS.map(opt => {
            const active = sort === opt.value;
            return (
              <Pressable key={opt.value} onPress={() => setSort(opt.value)} style={[styles.chip, active && styles.chipActive]}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
              </Pressable>
            );
          })}
          <Pressable onPress={() => setInStockOnly(v => !v)} style={[styles.chip, inStockOnly && styles.chipActive]}>
            <Text style={[styles.chipText, inStockOnly && styles.chipTextActive]}>In Stock</Text>
          </Pressable>
        </ScrollView>

        {categories.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={styles.filterContent}>
            <Pressable
              onPress={() => navigation.setParams({ categoryId: undefined, categorySlug: undefined })}
              style={[styles.chip, !params?.categoryId && !params?.categorySlug && styles.chipActive]}
            >
              <Text style={[styles.chipText, !params?.categoryId && !params?.categorySlug && styles.chipTextActive]}>All Categories</Text>
            </Pressable>
            {categories.map(cat => {
              const active = params?.categoryId === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => navigation.setParams({ categoryId: cat.id, categorySlug: undefined })}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {error ? <ErrorBanner message={error} /> : null}
      {!loading && !error ? (
        <View style={styles.resultsMeta}>
          <Text style={styles.resultsCount}>
            Showing {visibleItems.length} {visibleItems.length === 1 ? 'product' : 'products'}
          </Text>
          <Text style={styles.resultsSort}>{SORT_OPTIONS.find(o => o.value === sort)?.label ?? 'Relevance'}</Text>
        </View>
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
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              containerStyle={styles.gridCard}
              onPress={() => navigation.navigate('ProductDetail', { id: item.id })}
            />
          )}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasMore && !loadingMore && !params?.wishlist) load({ page: page + 1, append: true });
          }}
          ListEmptyComponent={<EmptyState title="No products found" subtitle="Try a different search or filter." />}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator style={styles.footerLoader} color={colors.primary} />
            ) : (
              <Footer storeSettings={storeSettings} categories={categories} />
            )
          }
        />
      )}
      <FloatingCartBar />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  headerBlock: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 10,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 40,
  },
  search: { flex: 1, fontSize: 13.5, color: colors.navy, paddingVertical: 0 },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.badgeDiscount,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: colors.navy,
  },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },
  filterRow: { flexGrow: 0, marginTop: 8 },
  filterContent: { paddingHorizontal: 14, gap: 8, alignItems: 'center' },
  chip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { color: colors.navy, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#FFFFFF' },
  clearChip: { backgroundColor: colors.primaryTint, borderColor: colors.primary },
  clearChipText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  resultsMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 2,
  },
  resultsCount: { fontSize: 12.5, fontWeight: '600', color: colors.textMuted },
  resultsSort: { fontSize: 12.5, fontWeight: '700', color: colors.primary },
  listContent: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 88 },
  emptyContainer: { flex: 1 },
  row: { justifyContent: 'space-between' },
  gridCard: { width: '48.2%' },
  footerLoader: { marginVertical: 16 },
});
