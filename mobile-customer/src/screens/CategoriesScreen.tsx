import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/Feather';
import * as catalogApi from '../api/catalog';
import { resolveImageUrl } from '../api/client';
import { EmptyState, LoadingView } from '../components/common';
import { NavySilkHeader } from '../components/NavySilkHeader';
import { ProductCard } from '../components/ProductCard';
import { FloatingCartBar } from '../components/FloatingCartBar';
import { colors } from '../config/theme';
import type { RootStackParamList } from '../navigation/types';
import type { Category, ProductSummary, Subcategory } from '../types/product';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function CategoriesScreen() {
  const navigation = useNavigation<Nav>();
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<number | null>(null);

  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoadingInit(true);
      try {
        const [cats, subs] = await Promise.all([
          catalogApi.fetchCategories().catch(() => [] as Category[]),
          catalogApi.fetchSubcategories().catch(() => [] as Subcategory[]),
        ]);
        if (!active) return;
        setCategories(cats);
        setSubcategories(subs);
        if (cats.length > 0) {
          setSelectedCategoryId(cats[0].id);
        }
      } finally {
        if (active) setLoadingInit(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const selectedCategory = useMemo(
    () => categories.find(c => c.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId],
  );

  const activeSubcategories = useMemo(() => {
    if (!selectedCategoryId) return [];
    return subcategories.filter(
      s => Array.isArray(s.category_ids) && s.category_ids.map(Number).includes(Number(selectedCategoryId)),
    );
  }, [subcategories, selectedCategoryId]);

  const loadProducts = useCallback(async (catId: number, subId: number | null) => {
    setLoadingProducts(true);
    try {
      const res = await catalogApi.fetchProducts({
        category_id: catId,
        subcategory_id: subId ?? undefined,
        limit: 30,
      });
      setProducts(res.items ?? []);
    } catch {
      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedCategoryId) return;
    loadProducts(selectedCategoryId, selectedSubcategoryId);
  }, [selectedCategoryId, selectedSubcategoryId, loadProducts]);

  function handleSelectCategory(catId: number) {
    if (catId === selectedCategoryId) return;
    setSelectedCategoryId(catId);
    setSelectedSubcategoryId(null);
  }

  return (
    <View style={styles.container}>
      <NavySilkHeader
        slim
        title="Categories"
        rightContent={
          <Pressable
            onPress={() => navigation.navigate('Shop')}
            style={styles.headerIconBtn}
            hitSlop={8}
          >
            <Icon name="search" size={19} color="#FFFFFF" />
          </Pressable>
        }
      />

      {loadingInit ? (
        <LoadingView label="Loading categories…" />
      ) : categories.length === 0 ? (
        <EmptyState title="No categories found" subtitle="Categories added in Admin will appear here." />
      ) : (
        <View style={styles.splitWrap}>
          {/* Left Category Sidebar */}
          <ScrollView style={styles.sidebar} showsVerticalScrollIndicator={false}>
            {categories.map(cat => {
              const active = cat.id === selectedCategoryId;
              const imgUri = resolveImageUrl(cat.thumb_path || cat.image_path);
              return (
                <Pressable
                  key={cat.id}
                  style={[styles.sideItem, active && styles.sideItemActive]}
                  onPress={() => handleSelectCategory(cat.id)}
                >
                  {active ? <View style={styles.activeBar} /> : null}
                  <View style={[styles.sideImgBox, active && styles.sideImgBoxActive]}>
                    {imgUri ? (
                      <Image source={{ uri: imgUri }} style={styles.sideImg} resizeMode="contain" />
                    ) : (
                      <Icon name="grid" size={20} color={active ? colors.navy : colors.textMuted} />
                    )}
                  </View>
                  <Text style={[styles.sideLabel, active && styles.sideLabelActive]} numberOfLines={2}>
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
            <View style={{ height: 24 }} />
          </ScrollView>

          {/* Right Pane: Subcategories + Products */}
          <View style={styles.rightPane}>
            {selectedCategory ? (
              <FlatList
                data={products}
                keyExtractor={item => String(item.id)}
                numColumns={2}
                columnWrapperStyle={styles.productRow}
                contentContainerStyle={styles.rightContent}
                showsVerticalScrollIndicator={false}
                ListHeaderComponent={
                  <View style={styles.rightHeader}>
                    <View style={styles.catTitleRow}>
                      <Text style={styles.catTitle} numberOfLines={1}>
                        {selectedCategory.name}
                      </Text>
                      <Pressable
                        onPress={() =>
                          navigation.navigate('Shop', {
                            categoryId: selectedCategory.id,
                            subcategoryId: selectedSubcategoryId ?? undefined,
                            title: selectedCategory.name,
                          })
                        }
                      >
                        <Text style={styles.viewAll}>View All →</Text>
                      </Pressable>
                    </View>

                    {activeSubcategories.length > 0 ? (
                      <View style={styles.subSection}>
                        <Text style={styles.subHeading}>Subcategories</Text>
                        <View style={styles.subGrid}>
                          <Pressable
                            style={[
                              styles.subCard,
                              selectedSubcategoryId === null && styles.subCardActive,
                            ]}
                            onPress={() => setSelectedSubcategoryId(null)}
                          >
                            <View style={styles.subImgWrap}>
                              <Icon name="grid" size={20} color={colors.navy} />
                            </View>
                            <Text style={styles.subName} numberOfLines={2}>
                              All
                            </Text>
                          </Pressable>

                          {activeSubcategories.map(sub => {
                            const subActive = selectedSubcategoryId === sub.id;
                            const subImg = resolveImageUrl(sub.thumb_path || sub.image_path);
                            return (
                              <Pressable
                                key={sub.id}
                                style={[styles.subCard, subActive && styles.subCardActive]}
                                onPress={() => setSelectedSubcategoryId(subActive ? null : sub.id)}
                              >
                                <View style={styles.subImgWrap}>
                                  {subImg ? (
                                    <Image source={{ uri: subImg }} style={styles.subImg} resizeMode="contain" />
                                  ) : (
                                    <Icon name="tag" size={18} color={colors.primary} />
                                  )}
                                </View>
                                <Text style={styles.subName} numberOfLines={2}>
                                  {sub.name}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    ) : null}

                    <Text style={styles.productsHeading}>
                      Products {loadingProducts ? '' : `(${products.length})`}
                    </Text>
                  </View>
                }
                renderItem={({ item }) => (
                  <ProductCard
                    product={item}
                    containerStyle={styles.productCell}
                    onPress={() => navigation.navigate('ProductDetail', { id: item.id })}
                  />
                )}
                ListEmptyComponent={
                  loadingProducts ? (
                    <ActivityIndicator style={styles.loader} size="small" color={colors.navy} />
                  ) : (
                    <View style={styles.emptyBox}>
                      <Text style={styles.emptyText}>No products in this category yet.</Text>
                    </View>
                  )
                }
              />
            ) : null}
          </View>
        </View>
      )}

      <FloatingCartBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitWrap: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    width: 94,
    flexGrow: 0,
    backgroundColor: colors.primarySubtle,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  sideItem: {
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    position: 'relative',
  },
  sideItemActive: {
    backgroundColor: '#FFFFFF',
  },
  activeBar: {
    position: 'absolute',
    left: 0,
    top: 8,
    bottom: 8,
    width: 4,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: colors.navy,
  },
  sideImgBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.lightBlueCard,
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 5,
  },
  sideImgBoxActive: {
    borderColor: colors.goldBorder,
    backgroundColor: '#FFFFFF',
  },
  sideImg: {
    width: '100%',
    height: '100%',
  },
  sideLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 14,
  },
  sideLabelActive: {
    fontWeight: '800',
    color: colors.navy,
  },
  rightPane: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  rightContent: {
    padding: 10,
    paddingBottom: 88,
  },
  rightHeader: {
    marginBottom: 8,
  },
  catTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  catTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '900',
    color: colors.navy,
    marginRight: 8,
  },
  viewAll: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  subSection: {
    marginBottom: 12,
  },
  subHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textMuted,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  subGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subCard: {
    width: '31%',
    backgroundColor: colors.lightBlueCard,
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  subCardActive: {
    borderColor: colors.navy,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
  },
  subImgWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  subImg: {
    width: '100%',
    height: '100%',
  },
  subName: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.navy,
    textAlign: 'center',
    lineHeight: 13,
  },
  productsHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.navy,
    marginBottom: 8,
  },
  productRow: {
    justifyContent: 'space-between',
  },
  productCell: {
    width: '48.5%',
  },
  loader: {
    marginTop: 28,
  },
  emptyBox: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12.5,
    color: colors.textMuted,
    fontWeight: '600',
  },
});
