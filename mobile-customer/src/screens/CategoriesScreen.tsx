import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/Feather';
import * as catalogApi from '../api/catalog';
import { resolveImageUrl } from '../api/client';
import { EmptyState, LoadingView } from '../components/common';
import { NavySilkHeader } from '../components/NavySilkHeader';
import { colors } from '../config/theme';
import type { RootStackParamList } from '../navigation/types';
import type { Category } from '../types/product';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function CategoriesScreen() {
  const navigation = useNavigation<Nav>();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const cats = await catalogApi.fetchCategories();
      setCategories(cats);
    } catch {
      // keep existing
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  return (
    <View style={styles.container}>
      <NavySilkHeader
        title="Categories"
        rightContent={
          <Pressable
            onPress={() => navigation.navigate('Shop')}
            style={styles.headerIconBtn}
            hitSlop={8}
          >
            <Icon name="search" size={20} color="#FFFFFF" />
          </Pressable>
        }
      />

      {loading ? (
        <LoadingView label="Loading categories…" />
      ) : (
        <FlatList
          data={categories}
          keyExtractor={item => String(item.id)}
          numColumns={3}
          columnWrapperStyle={styles.row}
          contentContainerStyle={categories.length === 0 ? styles.emptyContainer : styles.gridContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.navy]} />
          }
          renderItem={({ item }) => {
            const imgUri = resolveImageUrl(item.thumb_path || item.image_path);
            return (
              <Pressable
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                onPress={() =>
                  navigation.navigate('Shop', {
                    categoryId: item.id,
                    categorySlug: item.slug,
                  })
                }
              >
                <View style={styles.imageBox}>
                  {imgUri ? (
                    <Image source={{ uri: imgUri }} style={styles.image} resizeMode="contain" />
                  ) : (
                    <Icon name="grid" size={26} color={colors.primary} />
                  )}
                </View>
                <Text style={styles.label} numberOfLines={2}>
                  {item.name}
                </Text>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EmptyState title="No categories found" subtitle="Categories added in Admin will appear here." />
          }
        />
      )}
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
  gridContent: {
    padding: 14,
    paddingBottom: 24,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  row: {
    gap: 10,
    marginBottom: 10,
  },
  card: {
    flex: 1,
    maxWidth: '32%',
    backgroundColor: colors.lightBlueCard,
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 118,
  },
  cardPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.97 }],
  },
  imageBox: {
    width: 64,
    height: 64,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.navy,
    textAlign: 'center',
    lineHeight: 15,
  },
});
