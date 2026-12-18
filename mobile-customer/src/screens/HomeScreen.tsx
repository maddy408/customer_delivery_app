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
import { useWishlist } from '../store/WishlistContext';
import { ProductCard } from '../components/ProductCard';
import { FadeSlideIn, PulseBadge, ScalePressable } from '../components/AnimatedPrimitives';
import { LoadingView } from '../components/common';
import { NavySilkHeader } from '../components/NavySilkHeader';
import { HomeHero } from '../components/HomeHero';
import { Footer, type StoreSettings } from '../components/Footer';
import { PincodeCheckModal, type PincodeResult } from '../components/PincodeCheckModal';
import { LocationPromptModal } from '../components/LocationPromptModal';
import { PopupBannerModal } from '../components/PopupBannerModal';
import { PromotionalShowcaseCards } from '../components/PromotionalShowcaseCards';
import { FloatingCartBar } from '../components/FloatingCartBar';
import { colors } from '../config/theme';
import { deliveryLocationStorage, getOrCreateSessionId, locationPromptStorage } from '../utils/storage';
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

const BRAND_LOGO = require('../images/logo.png');

export function HomeScreen() {
  const navigation = useNavigation<Nav>();
  const { isLoggedIn } = useAuth();
  const { cart } = useCart();
  const { productIds: wishlistIds } = useWishlist();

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
  const [locationPromptVisible, setLocationPromptVisible] = useState(false);
  const [deliveryLocation, setDeliveryLocation] = useState<PincodeResult | null>(null);
  const hasLoadedOnce = useRef(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      const saved = await deliveryLocationStorage.get().catch(() => null);
      if (!active) return;
      if (saved) {
        setDeliveryLocation(saved);
        return;
      }
      const dismissed = await locationPromptStorage.isDismissed().catch(() => false);
      if (active && !dismissed) {
        timer = setTimeout(() => {
          if (active) setLocationPromptVisible(true);
        }, 900);
      }
    })();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, []);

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

      const allProducts = allRes.items ?? [];
      if (storeRes) setStoreSettings(storeRes);
      if (storeRes?.store_name) setStoreName(String(storeRes.store_name));
      if (deliveryRes?.free_delivery_threshold != null) setFreeAbove(Number(deliveryRes.free_delivery_threshold) || 0);
      setCategories(cats);
      setProducts(allProducts);
      setBestSellers(bestRes.items ?? []);
      setBanners(heroRes);
      setShowcaseCards(showcaseRes.length > 0 ? showcaseRes : middleRes);
      setPopupBanner(popupRes[0] ?? null);
      setRecent(recentRes);

      const activeSections = (Array.isArray(homeSectionsRes) ? homeSectionsRes : [])
        .filter(
          s =>
            s.is_active !== 0 &&
            s.is_active !== false &&
            s.type !== 'BANNER' &&
            s.type !== 'CATEGORIES' &&
            s.type !== 'BEST_SELLERS' &&
            s.section_key !== 'best_sellers',
        )
        .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0));

      const withProducts = await Promise.all(
        activeSections.map(async section => {
          const limit = Number(section.item_limit) || 12;
          const query = sectionQueryParams(section);
          const res = query
            ? await catalogApi.fetchProducts(query).catch(() => ({ items: [] as ProductSummary[] }))
            : { items: [] as ProductSummary[] };
          let items = res.items ?? [];
          if (items.length === 0 && allProducts.length > 0) {
            const key = (section.section_key || section.type || '').toLowerCase();
            if (key.includes('deal')) {
              const discounted = allProducts.filter(
                p => Number(p.mrp) > Number(p.min_price ?? p.price ?? 0),
              );
              items = (discounted.length > 0 ? discounted : allProducts).slice(0, limit);
            } else if (key.includes('new')) {
              items = [...allProducts].sort((a, b) => Number(b.id) - Number(a.id)).slice(0, limit);
            } else {
              items = allProducts.slice(0, limit);
            }
          }
          return { section, products: items };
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
        fetchUnreadCount().then(setUnreadCount).catch(() => { });
      }
      if (hasLoadedOnce.current) {
        load('silent');
      }
    }, [isLoggedIn, load]),
  );

  // All admin categories (for Shop by category strip) and non-empty category rails
  const allCategoryGroups = useMemo<CategoryGroup[]>(() => {
    return categories.map(category => ({
      category,
      products: products.filter(
        p =>
          Number(p.category_id) === Number(category.id) ||
          (p.category_ids || []).map(Number).includes(Number(category.id)),
      ),
    }));
  }, [categories, products]);

  const groups = useMemo<CategoryGroup[]>(() => {
    return allCategoryGroups.filter(g => g.products.length > 0);
  }, [allCategoryGroups]);

  // Ensure 5 hero banners: use admin HOME_HERO banners first, then supplement from top categories
  const heroBanners = useMemo<Banner[]>(() => {
    const active = banners.filter(b => Number(b.is_active) === 1);
    if (active.length >= 5) return active.slice(0, 5);
    const themes = ['blue', 'purple', 'teal', 'orange', 'green'];
    const extras: Banner[] = groups
      .slice(0, 5 - active.length)
      .map(({ category, products: catProducts }, idx) => ({
        id: 900000 + category.id,
        position: 'HOME_HERO',
        discount_text: 'TOP PICKS',
        title: category.name,
        subtitle: `Explore ${catProducts.length}+ fresh essentials in ${category.name}`,
        cta_text: 'Shop Now',
        image_path: category.image_path || category.thumb_path || catProducts[0]?.primary_image || null,
        color_theme: themes[(active.length + idx) % themes.length],
        target_type: 'CATEGORY',
        target_id: category.id,
        is_active: 1,
      }));
    return [...active, ...extras].slice(0, 5);
  }, [banners, groups]);

  // Ensure 4 category-mapped offer cards: use admin showcase cards first, then supplement from categories
  const offerCards = useMemo<Banner[]>(() => {
    const active = showcaseCards.filter(b => Number(b.is_active) === 1);
    if (active.length >= 4) return active.slice(0, 4);
    const themes = ['purple', 'lavender', 'blue', 'teal'];
    const usedCatIds = new Set(
      active.filter(b => b.target_type === 'CATEGORY' && b.target_id).map(b => Number(b.target_id)),
    );
    const extras: Banner[] = groups
      .filter(g => !usedCatIds.has(g.category.id))
      .slice(0, 4 - active.length)
      .map(({ category, products: catProducts }, idx) => ({
        id: 910000 + category.id,
        position: 'PROMOTIONAL_SHOWCASE_CARDS',
        discount_text: 'SPECIAL OFFER',
        title: category.name,
        subtitle: `Save on ${category.name} essentials`,
        cta_text: 'Explore',
        image_path: category.image_path || category.thumb_path || catProducts[0]?.primary_image || null,
        color_theme: themes[(active.length + idx) % themes.length],
        target_type: 'CATEGORY',
        target_id: category.id,
        is_active: 1,
      }));
    return [...active, ...extras].slice(0, 4);
  }, [showcaseCards, groups]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView label="Loading…" />
      </SafeAreaView>
    );
  }

  const bestRailProducts = bestSellers.length > 0 ? bestSellers : products.slice(0, 12);

  return (
    <View style={styles.safe}>
      <NavySilkHeader
        leftContent={
          <View style={styles.brandLeft}>
            <View style={styles.brandAvatar}>
              <Image source={BRAND_LOGO} style={styles.brandLogoImg} resizeMode="contain" />
            </View>
            <View style={styles.brandCopy}>
              <Text style={styles.brand} numberOfLines={1}>
                {storeName}
              </Text>
              <Pressable style={styles.deliveryLeft} onPress={() => setPincodeModalVisible(true)}>
                <Icon name="map-pin" size={11} color={colors.gold} />
                <Text style={styles.deliveryBannerText} numberOfLines={1}>
                  {deliveryLocation?.serviceable
                    ? `Deliver to ${deliveryLocation.location || deliveryLocation.area || deliveryLocation.pincode}`
                    : 'Deliver to your area'}
                </Text>
                <Icon name="chevron-down" size={12} color={colors.gold} />
              </Pressable>
            </View>
          </View>
        }
        rightContent={
          <View style={styles.headerIcons}>
            <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Wishlist')}>
              <Icon name="heart" size={17} color="#FFFFFF" />
              {wishlistIds.length > 0 ? (
                <PulseBadge style={styles.unreadDot}>
                  <Text style={styles.unreadDotText}>{wishlistIds.length > 9 ? '9+' : wishlistIds.length}</Text>
                </PulseBadge>
              ) : null}
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Cart')}>
              <Icon name="shopping-cart" size={17} color="#FFFFFF" />
              {cart.item_count > 0 ? (
                <PulseBadge style={styles.unreadDot}>
                  <Text style={styles.unreadDotText}>{cart.item_count > 9 ? '9+' : cart.item_count}</Text>
                </PulseBadge>
              ) : null}
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Notifications')}>
              <Icon name="bell" size={17} color="#FFFFFF" />
              {unreadCount > 0 ? (
                <PulseBadge style={styles.unreadDot}>
                  <Text style={styles.unreadDotText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                </PulseBadge>
              ) : null}
            </Pressable>
          </View>
        }
      >
        <Pressable style={styles.searchBar} onPress={() => navigation.navigate('Shop')}>
          <Icon name="search" size={16} color={colors.textMuted} />
          <Text style={styles.searchPlaceholder}>Search groceries, brands and more...</Text>
          <Icon name="sliders" size={15} color={colors.navy} />
        </Pressable>
      </NavySilkHeader>

      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} colors={[colors.navy]} />}
      >
        <FadeSlideIn delay={60}>
          <HomeHero banners={heroBanners} products={products} freeAbove={freeAbove} />
        </FadeSlideIn>

        {allCategoryGroups.length > 0 ? (
          <FadeSlideIn delay={90} style={styles.categorySection}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
              {allCategoryGroups.slice(0, 12).map(({ category, products: catProducts }) => {
                const imgUri =
                  resolveImageUrl(category.thumb_path || category.image_path) ||
                  resolveImageUrl(catProducts.find(p => p.primary_image)?.primary_image);
                return (
                  <ScalePressable
                    key={category.id}
                    scaleTo={0.93}
                    style={styles.categoryChip}
                    onPress={() => navigation.navigate('Shop', { categoryId: category.id, title: category.name })}
                  >
                    <View style={styles.categoryImageWrap}>
                      {imgUri ? <Image source={{ uri: imgUri }} style={styles.categoryImage} resizeMode="contain" /> : <Icon name="grid" size={22} color={colors.navy} />}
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

        <FadeSlideIn delay={120}>
          <PromotionalShowcaseCards banners={offerCards} />
        </FadeSlideIn>

        {bestRailProducts.length > 0 ? (
          <FadeSlideIn delay={140} style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitleInline}>Best Deals</Text>
              <Pressable onPress={() => navigation.navigate('Shop', { section: 'best_sellers', title: 'Best Deals' })}>
                <Text style={styles.seeAll}>View All →</Text>
              </Pressable>
            </View>
            <View style={styles.popularGrid}>
              {bestRailProducts.slice(0, 10).map(p => (
                <View key={p.id} style={styles.popularCell}>
                  <ProductCard product={p} onPress={() => navigation.navigate('ProductDetail', { id: p.id })} />
                </View>
              ))}
            </View>
          </FadeSlideIn>
        ) : null}

        {sections.map(({ section, products: sectionItems }) => {
          const q = sectionQueryParams(section);
          const secTitle = section.title || section.name || 'Featured';
          return (
            <ProductRail
              key={section.id}
              title={secTitle}
              products={sectionItems}
              onViewAll={
                q
                  ? () =>
                      navigation.navigate('Shop', {
                        section: q.section,
                        categorySlug: q.category_slug,
                        title: secTitle,
                      })
                  : undefined
              }
              onPressProduct={id => navigation.navigate('ProductDetail', { id })}
            />
          );
        })}

        {groups.slice(0, 10).map(({ category, products: catProducts }) => (
          <ProductRail
            key={category.id}
            title={category.name}
            products={catProducts.slice(0, 16)}
            onViewAll={() => navigation.navigate('Shop', { categoryId: category.id, title: category.name })}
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

      <LocationPromptModal
        visible={locationPromptVisible}
        onClose={() => setLocationPromptVisible(false)}
        onEnterManually={() => setPincodeModalVisible(true)}
        onLocationDetected={loc => setDeliveryLocation(loc)}
      />

      <PincodeCheckModal
        visible={pincodeModalVisible}
        onClose={() => setPincodeModalVisible(false)}
        onSelectLocation={loc => {
          setDeliveryLocation(loc);
          deliveryLocationStorage.set(loc).catch(() => {});
          locationPromptStorage.setDismissed(true).catch(() => {});
        }}
      />
      <PopupBannerModal banner={popupBanner} />
    </View>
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
  brandLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, marginRight: 6 },
  brandCopy: { flex: 1 },
  brandAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandLogoImg: { width: '100%', height: '100%' },
  brand: { fontSize: 16.5, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.2 },
  headerIcons: { flexDirection: 'row', gap: 6 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliveryLeft: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  deliveryBannerText: { fontSize: 11.5, fontWeight: '600', color: colors.goldLight, flexShrink: 1 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  searchPlaceholder: { fontSize: 13.5, color: colors.textMuted, flex: 1 },
  unreadDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: colors.badgeDiscount,
    borderRadius: 999,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.navy,
  },
  unreadDotText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },
  categorySection: { marginTop: 14, paddingVertical: 2 },
  section: { marginTop: 16, backgroundColor: colors.surface, paddingVertical: 4 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.navy, paddingHorizontal: 16, marginBottom: 12 },
  sectionTitleInline: { fontSize: 17, fontWeight: '800', color: colors.navy },
  seeAll: { fontSize: 13, fontWeight: '700', color: colors.primary },
  categoryRow: { paddingHorizontal: 16, gap: 10 },
  categoryChip: {
    alignItems: 'center',
    width: 78,
    backgroundColor: colors.lightBlueCard,
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  categoryImageWrap: {
    width: 48,
    height: 48,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryImage: { width: '100%', height: '100%' },
  categoryName: { marginTop: 5, fontSize: 11, fontWeight: '700', color: colors.navy, textAlign: 'center', lineHeight: 14 },
  popularGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, justifyContent: 'space-between' },
  popularCell: { width: '48.2%' },
  railRow: { paddingHorizontal: 16, gap: 12 },
  railItem: { width: 164 },
  railCard: { marginBottom: 0 },
  bottomSpacer: { height: 28 },
});
