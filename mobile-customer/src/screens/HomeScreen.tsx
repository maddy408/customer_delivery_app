import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/Feather';
import * as catalogApi from '../api/catalog';
import { resolveImageUrl } from '../api/client';
import { fetchUnreadCount } from '../api/notifications';
import { useAuth } from '../store/AuthContext';
import { useCart } from '../store/CartContext';
import { ProductCard } from '../components/ProductCard';
import { FadeSlideIn, PulseBadge, ScalePressable } from '../components/AnimatedPrimitives';
import { LoadingView } from '../components/common';
import { HomeHero } from '../components/HomeHero';
import { Footer, type StoreSettings } from '../components/Footer';
import { PincodeCheckModal, type PincodeResult } from '../components/PincodeCheckModal';
import { PopupBannerModal } from '../components/PopupBannerModal';
import { PromotionalShowcaseCards } from '../components/PromotionalShowcaseCards';
import { FloatingCartBar } from '../components/FloatingCartBar';
import { colors } from '../config/theme';
import { formatCurrency } from '../utils/formatters';
import { getOrCreateSessionId } from '../utils/storage';
import type { RootStackParamList } from '../navigation/types';
import type { Banner, Category, HomeSection, ProductSummary } from '../types/product';

type Nav = NativeStackNavigationProp<RootStackParamList>;

interface SectionWithProducts {
  section: HomeSection;
  products: ProductSummary[];
}

interface CategoryGroup {
  category: Category;
  products: ProductSummary[];
}

function sectionQueryParams(section: HomeSection): catalogApi.ProductQueryParams | null {
  const limit = Number(section.item_limit) || 12;
  const key = (section.section_key || '').toLowerCase();
  const map: Record<string, string> = {
    FEATURED: 'featured',
    BEST_SELLERS: 'best_sellers',
    NEW_ARRIVALS: 'new_arrivals',
    DEALS: 'deals',
    POPULAR_SALE: 'popular_sale',
  };
  if (section.type === 'COMBOS' || key.startsWith('combo')) {
    return { category_slug: 'combo-offers', limit };
  }
  const s = map[section.type] || (section.type === 'CUSTOM' ? key : null);
  return s ? { section: s, limit } : null;
}

export function HomeScreen() {
  const navigation = useNavigation<Nav>();
  const { isLoggedIn } = useAuth();
  const { cart } = useCart();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [storeName, setStoreName] = useState('Shop with Adams');
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
  const [freeAbove, setFreeAbove] = useState(0);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [showcaseCards, setShowcaseCards] = useState<Banner[]>([]);
  const [popupBanner, setPopupBanner] = useState<Banner | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [bestSellers, setBestSellers] = useState<ProductSummary[]>([]);
  const [sections, setSections] = useState<SectionWithProducts[]>([]);
  const [recent, setRecent] = useState<ProductSummary[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pincodeModalVisible, setPincodeModalVisible] = useState(false);
  const [deliveryLocation, setDeliveryLocation] = useState<PincodeResult | null>(null);
  const hasLoadedOnce = useRef(false);

  const load = useCallback(async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
    if (mode === 'initial') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);
    try {
      const sessionId = await getOrCreateSessionId().catch(() => '');
      const [
        storeRes,
        deliveryRes,
        cats,
        allRes,
        bestRes,
        heroRes,
        showcaseRes,
        middleRes,
        popupRes,
        homeSectionsRes,
        recentRes,
      ] = await Promise.all([
        catalogApi.fetchStoreSettings().catch(() => null),
        catalogApi.fetchDeliverySettings().catch(() => null),
        catalogApi.fetchCategories().catch(() => [] as Category[]),
        catalogApi.fetchProducts({ limit: 100, sort: 'best_sellers' }).catch(() => ({ items: [] as ProductSummary[] })),
        catalogApi.fetchProducts({ section: 'best_sellers', limit: 12 }).catch(() => ({ items: [] as ProductSummary[] })),
        catalogApi.fetchBanners('HOME_HERO').catch(() => [] as Banner[]),
        catalogApi.fetchBanners('PROMOTIONAL_SHOWCASE_CARDS').catch(() => [] as Banner[]),
        catalogApi.fetchBanners('HOME_MIDDLE').catch(() => [] as Banner[]),
        catalogApi.fetchBanners('POPUP').catch(() => [] as Banner[]),
        catalogApi.fetchHomeSections().catch(() => [] as HomeSection[]),
        catalogApi.fetchRecentlyViewedBySession(sessionId, 12).catch(() => [] as ProductSummary[]),
      ]);

      if (storeRes) setStoreSettings(storeRes);
      if (storeRes?.store_name) setStoreName(String(storeRes.store_name));
      if (deliveryRes?.free_delivery_threshold != null) setFreeAbove(Number(deliveryRes.free_delivery_threshold) || 0);
      setCategories(cats);
      setProducts(allRes.items ?? []);
      setBestSellers(bestRes.items ?? []);
      setBanners(heroRes);
      setShowcaseCards(showcaseRes.length > 0 ? showcaseRes : middleRes);
      setPopupBanner(popupRes[0] ?? null);
      setRecent(recentRes);

      const activeSections = (Array.isArray(homeSectionsRes) ? homeSectionsRes : []).filter(
        s =>
          s.is_active !== 0 &&
          s.is_active !== false &&
          s.type !== 'BANNER' &&
          s.type !== 'CATEGORIES' &&
          s.type !== 'BEST_SELLERS' &&
          s.section_key !== 'best_sellers',
      );
      const withProducts = await Promise.all(
        activeSections.map(async section => {
          const query = sectionQueryParams(section);
          if (!query) return { section, products: [] as ProductSummary[] };
          const res = await catalogApi.fetchProducts(query).catch(() => ({ items: [] as ProductSummary[] }));
          return { section, products: res.items ?? [] };
        }),
      );
      setSections(withProducts.filter(s => s.products.length > 0));
      hasLoadedOnce.current = true;
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load('initial');
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      if (isLoggedIn) {
        fetchUnreadCount().then(setUnreadCount).catch(() => {});
      }
      if (hasLoadedOnce.current) {
        load('silent');
      }
    }, [isLoggedIn, load]),
  );

  // Products grouped by category, in the admin's category order
  const groups = useMemo<CategoryGroup[]>(() => {
    return categories
      .map(category => ({
        category,
        products: products.filter(
          p =>
            Number(p.category_id) === Number(category.id) ||
            (p.category_ids || []).map(Number).includes(Number(category.id)),
        ),
      }))
      .filter(g => g.products.length > 0);
  }, [categories, products]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView label="Loading…" />
      </SafeAreaView>
    );
  }

  const bestRailProducts = bestSellers.length > 0 ? bestSellers : products.slice(0, 12);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} colors={[colors.primary]} />}
      >
        <View style={styles.topBar}>
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <View style={styles.brandAvatar}>
                <Icon name="shopping-bag" size={16} color={colors.gold} />
              </View>
              <Text style={styles.brand} numberOfLines={1}>
                {storeName.includes('Adams') ? (
                  <>
                    <Text style={{ color: colors.navy }}>Shop with </Text>
                    <Text style={{ color: colors.primary }}>Adams</Text>
                  </>
                ) : (
                  storeName
                )}
              </Text>
            </View>
            <View style={styles.headerIcons}>
              <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Wishlist')}>
                <Icon name="heart" size={18} color={colors.navy} />
              </Pressable>
              <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Notifications')}>
                <Icon name="bell" size={18} color={colors.navy} />
                {unreadCount > 0 ? (
                  <PulseBadge style={styles.unreadDot}>
                    <Text style={styles.unreadDotText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                  </PulseBadge>
                ) : null}
              </Pressable>
              <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Cart')}>
                <Icon name="shopping-bag" size={18} color={colors.navy} />
                {cart.item_count > 0 ? (
                  <PulseBadge style={styles.unreadDot}>
                    <Text style={styles.unreadDotText}>{cart.item_count > 9 ? '9+' : cart.item_count}</Text>
                  </PulseBadge>
                ) : null}
              </Pressable>
            </View>
          </View>

          <View style={styles.deliveryRow}>
            <Pressable style={styles.deliveryLeft} onPress={() => setPincodeModalVisible(true)}>
              <Icon name="map-pin" size={13} color={colors.navy} />
              <Text style={styles.deliveryBannerText} numberOfLines={1}>
                {deliveryLocation?.serviceable
                  ? `Deliver to ${deliveryLocation.location || deliveryLocation.area || deliveryLocation.pincode}`
                  : 'Deliver to your area'}
              </Text>
              <Icon name="chevron-down" size={14} color={colors.navy} />
            </Pressable>
            <Text style={styles.freeDeliveryHint} numberOfLines={1}>
              {freeAbove > 0 ? `Free delivery ₹${Math.round(freeAbove)}+` : 'Free delivery available'}
            </Text>
          </View>

          <Pressable style={styles.searchBar} onPress={() => navigation.navigate('Main', { screen: 'Shop' })}>
            <Icon name="search" size={16} color={colors.textMuted} />
            <Text style={styles.searchPlaceholder}>Search products, brands & more</Text>
            <Icon name="sliders" size={15} color={colors.primary} />
          </Pressable>
        </View>

        {groups.length > 0 ? (
          <FadeSlideIn delay={40} style={styles.categorySection}>
            <Text style={styles.sectionTitle}>Shop by category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
              {groups.map(({ category, products: catProducts }, idx) => {
                const imgUri =
                  resolveImageUrl(category.thumb_path || category.image_path) ||
                  resolveImageUrl(catProducts.find(p => p.primary_image)?.primary_image);
                const tileBgs = [colors.primaryTint, colors.goldTint, '#F1F5F9', colors.successTint, '#E0E7FF'];
                const tileBg = tileBgs[idx % tileBgs.length];
                return (
                  <ScalePressable
                    key={category.id}
                    scaleTo={0.93}
                    style={styles.categoryChip}
                    onPress={() => navigation.navigate('Main', { screen: 'Shop', params: { categoryId: category.id } })}
                  >
                    <View style={[styles.categoryImageWrap, { backgroundColor: tileBg }]}>
                      {imgUri ? <Image source={{ uri: imgUri }} style={styles.categoryImage} resizeMode="cover" /> : <Icon name="grid" size={22} color={colors.navy} />}
                    </View>
                    <Text style={styles.categoryName} numberOfLines={2}>
                      {category.name}
                    </Text>
                  </ScalePressable>
                );
              })}
            </ScrollView>
          </FadeSlideIn>
        ) : null}

        <FadeSlideIn delay={80}>
          <HomeHero banners={banners} products={products} freeAbove={freeAbove} />
        </FadeSlideIn>

        {bestRailProducts.length > 0 ? (
          <FadeSlideIn delay={120} style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitleInline}>Popular Products</Text>
              <Pressable onPress={() => navigation.navigate('Main', { screen: 'Shop', params: { section: 'best_sellers' } })}>
                <Text style={styles.seeAll}>View all →</Text>
              </Pressable>
            </View>
            <View style={styles.popularGrid}>
              {bestRailProducts.slice(0, 6).map(p => (
                <View key={p.id} style={styles.popularCell}>
                  <ProductCard product={p} onPress={() => navigation.navigate('ProductDetail', { id: p.id })} />
                </View>
              ))}
            </View>
          </FadeSlideIn>
        ) : null}

        <FadeSlideIn delay={140}>
          <PromotionalShowcaseCards banners={showcaseCards} />
        </FadeSlideIn>

        {sections.map(({ section, products: sectionItems }) => {
          const q = sectionQueryParams(section);
          return (
            <ProductRail
              key={section.id}
              title={section.title || section.name || 'Featured'}
              products={sectionItems}
              onViewAll={
                q
                  ? () =>
                      navigation.navigate('Main', {
                        screen: 'Shop',
                        params: { section: q.section, categorySlug: q.category_slug },
                      })
                  : undefined
              }
              onPressProduct={id => navigation.navigate('ProductDetail', { id })}
            />
          );
        })}

        {groups.map(({ category, products: catProducts }) => (
          <ProductRail
            key={category.id}
            title={category.name}
            products={catProducts.slice(0, 16)}
            onViewAll={() => navigation.navigate('Main', { screen: 'Shop', params: { categoryId: category.id } })}
            onPressProduct={id => navigation.navigate('ProductDetail', { id })}
          />
        ))}

        {recent.length > 0 ? (
          <ProductRail
            title="Recently viewed"
            products={recent}
            onPressProduct={id => navigation.navigate('ProductDetail', { id })}
          />
        ) : null}

        <Footer storeSettings={storeSettings} categories={categories} />
        <View style={{ height: cart.item_count > 0 ? 74 : 16 }} />
      </ScrollView>

      <FloatingCartBar />

      <PincodeCheckModal
        visible={pincodeModalVisible}
        onClose={() => setPincodeModalVisible(false)}
        onSelectLocation={setDeliveryLocation}
      />
      <PopupBannerModal banner={popupBanner} />
    </SafeAreaView>
  );
}

function ProductRail({
  title,
  products,
  onViewAll,
  onPressProduct,
}: {
  title: string;
  products: ProductSummary[];
  onViewAll?: () => void;
  onPressProduct: (id: number) => void;
}) {
  if (products.length === 0) return null;
  return (
    <FadeSlideIn delay={160} style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitleInline}>{title}</Text>
        {onViewAll ? (
          <Pressable onPress={onViewAll}>
            <Text style={styles.seeAll}>View all →</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railRow}>
        {products.map(p => (
          <View key={p.id} style={styles.railItem}>
            <ProductCard product={p} onPress={() => onPressProduct(p.id)} style={styles.railCard} />
          </View>
        ))}
      </ScrollView>
    </FadeSlideIn>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  topBar: {
    backgroundColor: colors.surface,
    paddingBottom: 12,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
  brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, marginRight: 8 },
  brandAvatar: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  brand: { flex: 1, fontSize: 20, fontWeight: '900', color: colors.navy, letterSpacing: -0.3 },
  headerIcons: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliveryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 8,
  },
  deliveryLeft: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 },
  deliveryBannerText: { fontSize: 12.5, fontWeight: '600', color: colors.navy, flexShrink: 1 },
  freeDeliveryHint: { fontSize: 11.5, fontWeight: '700', color: colors.success },
  searchBar: {
    marginHorizontal: 16,
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchPlaceholder: { fontSize: 13.5, color: colors.textMuted, flex: 1 },
  unreadDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: colors.navy,
    borderRadius: 999,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDotText: { color: colors.gold, fontSize: 10, fontWeight: '900' },
  categorySection: { marginTop: 8, paddingVertical: 4 },
  section: { marginTop: 18, backgroundColor: colors.surface, paddingVertical: 4 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.navy, paddingHorizontal: 16, marginBottom: 12 },
  sectionTitleInline: { fontSize: 17, fontWeight: '800', color: colors.navy },
  seeAll: { fontSize: 13, fontWeight: '700', color: colors.primary },
  categoryRow: { paddingHorizontal: 16, gap: 12 },
  categoryChip: { alignItems: 'center', width: 68 },
  categoryImageWrap: {
    width: 60,
    height: 60,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryImage: { width: '100%', height: '100%', borderRadius: 10 },
  categoryName: { marginTop: 6, fontSize: 11.5, fontWeight: '600', color: colors.navy, textAlign: 'center' },
  popularGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, justifyContent: 'space-between' },
  popularCell: { width: '48.2%' },
  railRow: { paddingHorizontal: 16, gap: 12 },
  railItem: { width: 164 },
  railCard: { marginBottom: 0 },
  bottomSpacer: { height: 28 },
});
