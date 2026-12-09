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
              <View style={styles.brandLogoBox}>
                <Icon name="shopping-cart" size={20} color="#1E1B4B" />
              </View>
              <View style={styles.brandTextWrap}>
                <Text style={styles.brand} numberOfLines={1}>
                  {storeName}
                </Text>
                <Text style={styles.brandSub} numberOfLines={1}>
                  Super Market
                </Text>
              </View>
            </View>
            <View style={styles.headerIcons}>
              <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Wishlist')}>
                <Icon name="heart" size={18} color="#1E1B4B" />
              </Pressable>
              <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Notifications')}>
                <Icon name="bell" size={18} color="#1E1B4B" />
                {unreadCount > 0 ? (
                  <PulseBadge style={styles.unreadDot}>
                    <Text style={styles.unreadDotText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                  </PulseBadge>
                ) : null}
              </Pressable>
              <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Cart')}>
                <Icon name="shopping-cart" size={18} color="#1E1B4B" />
                {cart.item_count > 0 ? (
                  <PulseBadge style={styles.unreadDot}>
                    <Text style={styles.unreadDotText}>{cart.item_count > 9 ? '9+' : cart.item_count}</Text>
                  </PulseBadge>
                ) : null}
              </Pressable>
            </View>
          </View>

          <Pressable style={styles.searchBar} onPress={() => navigation.navigate('Main', { screen: 'Shop' })}>
            <Icon name="search" size={16} color={colors.textMuted} />
            <Text style={styles.searchPlaceholder}>Search by Keyword or Product Name</Text>
          </Pressable>

          <Pressable style={styles.deliveryBanner} onPress={() => setPincodeModalVisible(true)}>
            <Icon name="map-pin" size={13} color={colors.primary} />
            <Text style={styles.deliveryBannerText} numberOfLines={1}>
              {deliveryLocation?.serviceable
                ? `Delivering to ${deliveryLocation.location || deliveryLocation.area || deliveryLocation.pincode} (${deliveryLocation.pincode})`
                : 'Add delivery location to check availability'}
            </Text>
            <Icon name="chevron-down" size={14} color={colors.primary} />
          </Pressable>
        </View>

        <FadeSlideIn delay={40}>
          <HomeHero banners={banners} products={products} freeAbove={freeAbove} />
        </FadeSlideIn>

        <FadeSlideIn delay={100}>
          <PromotionalShowcaseCards banners={showcaseCards} />
        </FadeSlideIn>

        {groups.length > 0 ? (
          <FadeSlideIn delay={140}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.promoCardsRow} style={styles.promoCardsWrap}>
              {groups.slice(0, 3).map(({ category, products: catProducts }, idx) => {
                const prices = catProducts
                  .map(p => Number(p.packs?.[0]?.price ?? p.min_price))
                  .filter(n => Number.isFinite(n) && n > 0);
                const from = prices.length > 0 ? Math.min(...prices) : null;
                const pic = catProducts.find(p => p.primary_image)?.primary_image;
                const bg = idx === 0 ? colors.surface : idx === 1 ? colors.primaryTint : colors.primarySubtle;
                return (
                  <ScalePressable
                    key={category.id}
                    scaleTo={0.96}
                    style={[styles.promoCard, { backgroundColor: bg }]}
                    onPress={() => navigation.navigate('Main', { screen: 'Shop', params: { categoryId: category.id } })}
                  >
                    <View style={styles.promoCardBody}>
                      <Text style={styles.promoCardTitle} numberOfLines={2}>
                        {category.name}
                      </Text>
                      {from != null ? <Text style={styles.promoCardSub}>Starting at {formatCurrency(from)}</Text> : null}
                      <View style={styles.promoCardBtn}>
                        <Text style={styles.promoCardBtnText}>Shop now</Text>
                      </View>
                    </View>
                    {pic ? <Image source={{ uri: resolveImageUrl(pic) }} style={styles.promoCardImg} resizeMode="cover" /> : null}
                  </ScalePressable>
                );
              })}
            </ScrollView>
          </FadeSlideIn>
        ) : null}

        {groups.length > 0 ? (
          <FadeSlideIn delay={180} style={styles.section}>
            <Text style={styles.sectionTitle}>Shop by category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
              {groups.map(({ category, products: catProducts }) => {
                const imgUri =
                  resolveImageUrl(category.thumb_path || category.image_path) ||
                  resolveImageUrl(catProducts.find(p => p.primary_image)?.primary_image);
                return (
                  <ScalePressable
                    key={category.id}
                    scaleTo={0.93}
                    style={styles.categoryChip}
                    onPress={() => navigation.navigate('Main', { screen: 'Shop', params: { categoryId: category.id } })}
                  >
                    <View style={styles.categoryImageWrap}>
                      {imgUri ? <Image source={{ uri: imgUri }} style={styles.categoryImage} resizeMode="cover" /> : null}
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

        <ProductRail
          title="Bestsellers"
          products={bestRailProducts}
          onViewAll={() => navigation.navigate('Main', { screen: 'Shop', params: { section: 'best_sellers' } })}
          onPressProduct={id => navigation.navigate('ProductDetail', { id })}
        />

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
      </ScrollView>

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
        <Text style={styles.sectionTitle}>{title}</Text>
        {onViewAll ? (
          <Pressable onPress={onViewAll}>
            <Text style={styles.seeAll}>See all</Text>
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
  safe: { flex: 1, backgroundColor: '#F6F4FA' },
  topBar: {
    backgroundColor: '#F3F0FA',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E3F3',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10 },
  brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, marginRight: 8 },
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
  brand: { fontSize: 18, fontWeight: '900', color: '#1E1B4B', lineHeight: 21 },
  brandSub: { fontSize: 11.5, fontWeight: '600', color: '#475569' },
  headerIcons: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 16 },
  searchBar: {
    marginHorizontal: 14,
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  searchIcon: { fontSize: 14 },
  searchPlaceholder: { fontSize: 13.5, color: colors.textMuted, flex: 1 },
  unreadDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#EF4444',
    borderRadius: 999,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDotText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  deliveryBanner: {
    marginHorizontal: 14,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E3F3',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deliveryBannerText: { fontSize: 12.5, fontWeight: '600', color: '#1E1B4B', flex: 1 },
  promoCardsWrap: { marginTop: 14 },
  promoCardsRow: { paddingHorizontal: 14, gap: 12 },
  promoCard: {
    width: 248,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8E3F3',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    elevation: 1,
  },
  promoCardBody: { flex: 1, alignItems: 'flex-start' },
  promoCardTitle: { fontSize: 16, fontWeight: '800', color: '#1E1B4B' },
  promoCardSub: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
  promoCardBtn: { marginTop: 10, backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  promoCardBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  promoCardImg: { width: 76, height: 76, borderRadius: 10 },
  section: { marginTop: 14, backgroundColor: '#FFFFFF', paddingVertical: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#1E1B4B', paddingHorizontal: 14, marginBottom: 10 },
  seeAll: { fontSize: 13, fontWeight: '700', color: colors.primary, marginBottom: 10 },
  categoryRow: { paddingHorizontal: 14, gap: 14 },
  categoryChip: { alignItems: 'center', width: 76 },
  categoryImageWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#F3F0FA',
    borderWidth: 1.5,
    borderColor: '#E8E3F3',
    padding: 4,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryImage: { width: '100%', height: '100%' },
  categoryName: { marginTop: 6, fontSize: 11, fontWeight: '600', color: colors.text, textAlign: 'center' },
  railRow: { paddingHorizontal: 16, gap: 10 },
  railItem: { width: 164 },
  railCard: { marginBottom: 0 },
  bottomSpacer: { height: 28 },
});
