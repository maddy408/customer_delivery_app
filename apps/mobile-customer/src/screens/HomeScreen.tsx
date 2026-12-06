import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as catalogApi from '../api/catalog';
import { fetchUnreadCount } from '../api/notifications';
import { useAuth } from '../store/AuthContext';
import { useCart } from '../store/CartContext';
import { ProductCard } from '../components/ProductCard';
import { LoadingView } from '../components/common';
import { PincodeCheckModal } from '../components/PincodeCheckModal';
import { colors } from '../config/theme';
import { resolveImageUrl } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { Banner, Category, ProductSummary } from '../types/product';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function HomeScreen() {
  const navigation = useNavigation<Nav>();
  const { width } = useWindowDimensions();
  const { isLoggedIn } = useAuth();
  const { cart } = useCart();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [bestSellers, setBestSellers] = useState<ProductSummary[]>([]);
  const [newArrivals, setNewArrivals] = useState<ProductSummary[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pincodeModalVisible, setPincodeModalVisible] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    isRefresh ? setRefreshing(true) : setLoading(true);
    try {
      const [bannerRes, catRes, bestRes, newRes] = await Promise.all([
        catalogApi.fetchBanners('HOME_HERO'),
        catalogApi.fetchCategories(),
        catalogApi.fetchProducts({ section: 'best_sellers', limit: 10 }),
        catalogApi.fetchProducts({ section: 'new_arrivals', limit: 10 }),
      ]);
      setBanners(bannerRes);
      setCategories(catRes);
      setBestSellers(bestRes.items);
      setNewArrivals(newRes.items);
    } catch {
      // keep whatever loaded successfully; individual sections fail silently rather than blocking the whole screen
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      if (isLoggedIn) {
        fetchUnreadCount().then(setUnreadCount).catch(() => {});
      }
    }, [isLoggedIn]),
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.primary]} />}
      >
        <View style={styles.header}>
          <Text style={styles.brand}>Shop with Adams</Text>
          <View style={styles.headerIcons}>
            <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Main', { screen: 'Shop' })}>
              <Text style={styles.icon}>🔍</Text>
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Notifications')}>
              <Text style={styles.icon}>🔔</Text>
              {unreadCount > 0 ? (
                <View style={styles.unreadDot}>
                  <Text style={styles.unreadDotText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={() => navigation.navigate('Cart')}>
              <Text style={styles.icon}>🛒</Text>
              {cart.item_count > 0 ? (
                <View style={styles.unreadDot}>
                  <Text style={styles.unreadDotText}>{cart.item_count > 9 ? '9+' : cart.item_count}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>

        <Pressable style={styles.deliveryBanner} onPress={() => setPincodeModalVisible(true)}>
          <Text style={styles.deliveryBannerText}>📍 Check delivery availability for your pincode</Text>
        </Pressable>

        {loading && categories.length === 0 && bestSellers.length === 0 ? (
          <View style={{ paddingVertical: 40 }}>
            <LoadingView label="Loading store…" />
          </View>
        ) : null}

        {banners.length > 0 && (
          <FlatList
            data={banners}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={b => String(b.id)}
            renderItem={({ item }) => {
              const bannerUri = resolveImageUrl((item as unknown as { image_desktop_path?: string; image_mobile_path?: string }).image_desktop_path || (item as unknown as { image_mobile_path?: string }).image_mobile_path || item.image_path);
              return bannerUri ? (
                <Image source={{ uri: bannerUri }} style={{ width: width - 32, height: (width - 32) * 0.45, borderRadius: 16, marginHorizontal: 16 }} resizeMode="cover" />
              ) : null;
            }}
            style={styles.bannerList}
          />
        )}

        {categories.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Shop by Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
              {categories.map(cat => (
                <Pressable key={cat.id} style={styles.categoryChip} onPress={() => navigation.navigate('Main', { screen: 'Shop', params: { categoryId: cat.id } })}>
                  <View style={styles.categoryImageWrap}>
                    {resolveImageUrl((cat as unknown as { thumb_path?: string }).thumb_path || cat.image_path) ? (
                      <Image source={{ uri: resolveImageUrl((cat as unknown as { thumb_path?: string }).thumb_path || cat.image_path)! }} style={styles.categoryImage} />
                    ) : null}
                  </View>
                  <Text style={styles.categoryName} numberOfLines={1}>
                    {cat.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        <ProductRail
          title="Bestsellers"
          products={bestSellers}
          onViewAll={() => navigation.navigate('Main', { screen: 'Shop', params: { section: 'best_sellers' } })}
          onPressProduct={id => navigation.navigate('ProductDetail', { id })}
        />

        <ProductRail
          title="New Arrivals"
          products={newArrivals}
          onViewAll={() => navigation.navigate('Main', { screen: 'Shop', params: { section: 'new_arrivals' } })}
          onPressProduct={id => navigation.navigate('ProductDetail', { id })}
        />

        <View style={{ height: 24 }} />
      </ScrollView>

      <PincodeCheckModal visible={pincodeModalVisible} onClose={() => setPincodeModalVisible(false)} />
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
  onViewAll: () => void;
  onPressProduct: (id: number) => void;
}) {
  if (products.length === 0) return null;
  return (
    <View style={styles.section}>
      <View style={styles.railHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.viewAll} onPress={onViewAll}>
          View All
        </Text>
      </View>
      <FlatList
        data={products}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={p => String(p.id)}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        renderItem={({ item }) => (
          <View style={{ width: 150, marginRight: 12 }}>
            <ProductCard product={item} onPress={() => onPressProduct(item.id)} />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  brand: { fontSize: 20, fontWeight: '800', color: colors.primary },
  headerIcons: { flexDirection: 'row', gap: 8 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  icon: { fontSize: 16 },
  unreadDot: { position: 'absolute', top: -2, right: -2, backgroundColor: colors.danger, borderRadius: 999, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  unreadDotText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  deliveryBanner: { backgroundColor: '#fef2f2', marginHorizontal: 16, marginBottom: 14, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#fecaca' },
  deliveryBannerText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  bannerList: { marginBottom: 16 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.text, paddingHorizontal: 16, marginBottom: 10 },
  railHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
  viewAll: { fontSize: 12, fontWeight: '700', color: colors.primary, marginBottom: 10 },
  categoryRow: { paddingHorizontal: 16, gap: 14 },
  categoryChip: { alignItems: 'center', width: 64, marginRight: 14 },
  categoryImageWrap: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  categoryImage: { width: '100%', height: '100%' },
  categoryName: { fontSize: 11, color: colors.text, marginTop: 6, textAlign: 'center' },
});
