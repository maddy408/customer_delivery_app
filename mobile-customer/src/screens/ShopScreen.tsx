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
import { EmptyState, ErrorBanner, LoadingView } from '../components/common';
import { getApiErrorMessage } from '../api/client';
import { colors } from '../config/theme';
import { useDebouncedValue } from '../utils/useDebouncedValue';
import type { RootStackParamList, MainTabParamList } from '../navigation/types';
import type { Category, ProductSummary, SortOption } from '../types/product';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type ShopRoute = RouteProp<MainTabParamList, 'Shop'>;

const SORT_OPTIONS: Array<{ label: string; value: SortOption; icon: string }> = [
  { label: 'Relevance', value: 'newest', icon: 'star' },
  { label: 'Price: Low to High', value: 'price_asc', icon: 'arrow-up' },
  { label: 'Price: High to Low', value: 'price_desc', icon: 'arrow-down' },
  { label: 'Discount', value: 'discount', icon: 'percent' },
  { label: 'Name A-Z', value: 'name_asc', icon: 'type' },
];

function categoryIcon(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('grocer') || n.includes('food') || n.includes('beverage')) return 'coffee';
  if (n.includes('hair') || n.includes('beauty') || n.includes('jewel')) return 'star';
  if (n.includes('gift') || n.includes('combo') || n.includes('offer')) return 'gift';
  if (n.includes('bag') || n.includes('pouch')) return 'shopping-bag';
  if (n.includes('toy')) return 'smile';
  if (n.includes('storage') || n.includes('utility')) return 'box';
  return 'tag';
}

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
  const [showFilters, setShowFilters] = useState(true);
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
  const storeName = String(storeSettings?.store_name || 'Shop with Adams');
  const allCatActive = !params?.categoryId && !params?.categorySlug;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.headerBlock}>
        <View style={styles.topBrandRow}>
          <View style={styles.brandLeft}>
            <View style={styles.brandLogoBox}>
              <Icon name="shopping-cart" size={20} color="#1E1B4B" />
            </View>
            <View style={styles.brandTextWrap}>
              <Text style={styles.brandTitle} numberOfLines={1}>
                {storeName}
              </Text>
              <Text style={styles.brandSub} numberOfLines={1}>
                Super Market
              </Text>
            </View>
          </View>
          <View style={styles.brandActions}>
            <Pressable style={styles.headerIconBtn} onPress={() => navigation.navigate('Wishlist')}>
              <Icon name="heart" size={18} color="#1E1B4B" />
            </Pressable>
            <Pressable style={styles.headerIconBtn} onPress={() => navigation.navigate('Cart')}>
              <Icon name="shopping-cart" size={18} color="#1E1B4B" />
              {cart.item_count > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{cart.item_count > 9 ? '9+' : cart.item_count}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>

        <View style={styles.headerRow}>
          <View style={styles.searchWrap}>
            <Icon name="search" size={16} color={colors.textMuted} />
            <TextInput
              style={styles.search}
              placeholder="Search products..."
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
          <Pressable
            style={[styles.filterToggleBtn, showFilters && styles.filterToggleBtnActive]}
            onPress={() => setShowFilters(v => !v)}
            accessibilityLabel="Toggle filters"
          >
            <Icon name="sliders" size={18} color="#FFFFFF" />
          </Pressable>
        </View>

        {showFilters ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={styles.filterContent}>
              {hasActiveFilter ? (
                <Pressable
                  onPress={() =>
                    navigation.setParams({ categoryId: undefined, categorySlug: undefined, subcategoryId: undefined, brandId: undefined, section: undefined })
                  }
                  style={[styles.chip, styles.clearChip]}
                >
                  <Icon name="x" size={12} color={colors.primary} />
                  <Text style={styles.clearChipText}>Clear filter</Text>
                </Pressable>
              ) : null}
              {SORT_OPTIONS.map(opt => {
                const active = sort === opt.value;
                return (
                  <Pressable key={opt.value} onPress={() => setSort(opt.value)} style={[styles.chip, active && styles.chipActive]}>
                    <Icon name={opt.icon} size={13} color={active ? '#FFFFFF' : '#1E1B4B'} />
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
                  </Pressable>
                );
              })}
              <Pressable onPress={() => setInStockOnly(v => !v)} style={[styles.chip, inStockOnly && styles.chipActive]}>
                <Icon name="check-circle" size={13} color={inStockOnly ? '#FFFFFF' : '#1E1B4B'} />
                <Text style={[styles.chipText, inStockOnly && styles.chipTextActive]}>In Stock</Text>
              </Pressable>
            </ScrollView>

            {categories.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={styles.filterContent}>
                <Pressable
                  onPress={() => navigation.setParams({ categoryId: undefined, categorySlug: undefined })}
                  style={[styles.catChip, allCatActive && styles.catChipActive]}
                >
                  <Icon name="grid" size={14} color={allCatActive ? colors.primary : '#1E1B4B'} />
                  <Text style={[styles.catChipText, allCatActive && styles.catChipTextActive]}>All Categories</Text>
                </Pressable>
                {categories.map(cat => {
                  const active = params?.categoryId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => navigation.setParams({ categoryId: cat.id, categorySlug: undefined })}
                      style={[styles.catChip, active && styles.catChipActive]}
                    >
                      <Icon name={categoryIcon(cat.name)} size={14} color={active ? colors.primary : '#1E1B4B'} />
                      <Text style={[styles.catChipText, active && styles.catChipTextActive]}>{cat.name}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </>
        ) : null}
      </View>

      {error ? <ErrorBanner message={error} /> : null}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F6F4FA' },
  headerBlock: {
    backgroundColor: '#F3F0FA',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E3F3',
    paddingBottom: 12,
  },
  topBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
  },
  brandLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  brandLogoBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextWrap: { flex: 1 },
  brandTitle: { fontSize: 18, fontWeight: '900', color: '#1E1B4B', lineHeight: 21 },
  brandSub: { fontSize: 11.5, fontWeight: '600', color: '#475569' },
  brandActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 6, gap: 10 },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 44,
  },
  search: { flex: 1, fontSize: 14, color: colors.text, paddingVertical: 0 },
  filterToggleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1E1B4B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterToggleBtnActive: { backgroundColor: '#1E1B4B' },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  filterRow: { flexGrow: 0, marginTop: 8 },
  filterContent: { paddingHorizontal: 14, gap: 8, alignItems: 'center' },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: '#1E1B4B', fontSize: 12.5, fontWeight: '700' },
  chipTextActive: { color: '#FFFFFF' },
  catChip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  catChipActive: { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: '#FFFFFF' },
  catChipText: { color: '#1E1B4B', fontSize: 12.5, fontWeight: '700' },
  catChipTextActive: { color: colors.primary },
  clearChip: { backgroundColor: colors.primaryTint, borderColor: colors.primary },
  clearChipText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  listContent: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 24 },
  emptyContainer: { flex: 1 },
  row: { justifyContent: 'space-between' },
  gridCard: { width: '48.5%' },
  footerLoader: { marginVertical: 16 },
});
