import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { resolveImageUrl } from '../api/client';
import { colors } from '../config/theme';
import type { RootStackParamList } from '../navigation/types';
import type { Banner, ProductSummary } from '../types/product';
import { navigateToBannerDestination, resolveBannerDestination } from '../utils/bannerNavigation';
import { formatCurrency } from '../utils/formatters';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const HERO_THEME_PRESETS: Record<string, { bg: string; fg: string; ctaBg: string; ctaFg: string; dark: boolean }> = {
  purple: { bg: '#4C1D95', fg: '#FFFFFF', ctaBg: '#FFFFFF', ctaFg: '#4C1D95', dark: true },
  blue: { bg: '#0369A1', fg: '#FFFFFF', ctaBg: '#FFFFFF', ctaFg: '#0C4A6E', dark: true },
  orange: { bg: '#EA580C', fg: '#FFFFFF', ctaBg: '#FFFFFF', ctaFg: '#9A3412', dark: true },
  lavender: { bg: '#F0EAF8', fg: '#302844', ctaBg: '#7663B5', ctaFg: '#FFFFFF', dark: false },
  pink: { bg: '#BE185D', fg: '#FFFFFF', ctaBg: '#FFFFFF', ctaFg: '#881337', dark: true },
  teal: { bg: '#0F766E', fg: '#FFFFFF', ctaBg: '#FFFFFF', ctaFg: '#134E4A', dark: true },
  green: { bg: '#15803D', fg: '#FFFFFF', ctaBg: '#FFFFFF', ctaFg: '#14532D', dark: true },
};

function isDarkHex(color?: string | null): boolean {
  if (!color) return false;
  const hex = color.trim().replace(/^#/, '');
  const full = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.58;
}

function resolveHeroSlideStyle(banner: Banner) {
  const themeKey = String(banner.color_theme || '').trim().toLowerCase();
  const preset = HERO_THEME_PRESETS[themeKey] || HERO_THEME_PRESETS.lavender;
  const customBg = banner.background_color ? String(banner.background_color).trim() : '';
  const bg = customBg || preset.bg;
  const dark = customBg ? isDarkHex(customBg) : preset.dark;
  const fg = (banner.text_color && String(banner.text_color).trim()) || (customBg ? (dark ? '#FFFFFF' : '#302844') : preset.fg);
  const ctaBg = banner.button_bg_color || (customBg ? fg : preset.ctaBg);
  const ctaFg = banner.button_text_color || (customBg ? bg : preset.ctaFg);
  return { bg, fg, ctaBg, ctaFg, dark };
}

export function HomeHero({
  banners = [],
  products = [],
  freeAbove = 0,
}: {
  banners: Banner[];
  products?: ProductSummary[];
  freeAbove?: number;
}) {
  const navigation = useNavigation<Nav>();
  const { width } = useWindowDimensions();
  const activeBanners = banners.filter(b => Number(b.is_active) === 1);
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList<Banner>>(null);
  const cardWidth = width - 32;

  useEffect(() => {
    if (activeBanners.length < 2) return;
    const timer = setInterval(() => {
      setActiveIndex(prev => {
        const next = (prev + 1) % activeBanners.length;
        listRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [activeBanners.length]);

  if (activeBanners.length > 0) {
    return (
      <View style={styles.wrap}>
        <FlatList
          ref={listRef}
          data={activeBanners}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={b => String(b.id)}
          onMomentumScrollEnd={e => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / cardWidth);
            if (!Number.isNaN(idx)) setActiveIndex(idx);
          }}
          renderItem={({ item }) => {
            const theme = resolveHeroSlideStyle(item);
            const imgUri = resolveImageUrl(item.image_mobile_path || item.image_desktop_path || item.image_path);
            const dest = resolveBannerDestination(item);
            const ctaLabel = (item.cta_text || (dest ? 'Shop Now' : '')).replace(/\s*→\s*$/, '');

            return (
              <Pressable
                style={[styles.heroCard, { width: cardWidth, backgroundColor: theme.bg }]}
                onPress={() => dest && navigateToBannerDestination(navigation, item)}
              >
                <View style={styles.heroContent}>
                  {item.discount_text ? (
                    <View
                      style={[
                        styles.badge,
                        {
                          backgroundColor: theme.dark ? 'rgba(255,255,255,0.16)' : 'rgba(118,99,181,0.12)',
                          borderColor: theme.dark ? 'rgba(255,255,255,0.25)' : 'rgba(118,99,181,0.25)',
                        },
                      ]}
                    >
                      <Text style={[styles.badgeText, { color: theme.fg }]}>{item.discount_text}</Text>
                    </View>
                  ) : null}

                  {item.title ? (
                    <Text style={[styles.heroTitle, { color: theme.fg }]} numberOfLines={2}>
                      {item.title}
                    </Text>
                  ) : null}

                  {item.subtitle ? (
                    <Text style={[styles.heroSubtitle, { color: theme.fg }]} numberOfLines={2}>
                      {item.subtitle}
                    </Text>
                  ) : null}

                  {item.description ? (
                    <Text style={[styles.heroDesc, { color: theme.fg }]} numberOfLines={2}>
                      {item.description}
                    </Text>
                  ) : null}

                  {ctaLabel ? (
                    <View style={[styles.ctaBtn, { backgroundColor: theme.ctaBg }]}>
                      <Text style={[styles.ctaText, { color: theme.ctaFg }]}>{ctaLabel} →</Text>
                    </View>
                  ) : null}
                </View>

                {imgUri ? <Image source={{ uri: imgUri }} style={styles.heroImage} resizeMode="contain" /> : null}
              </Pressable>
            );
          }}
        />

        {activeBanners.length > 1 ? (
          <View style={styles.dotsRow}>
            {activeBanners.map((b, idx) => (
              <View key={b.id} style={[styles.dot, idx === activeIndex && styles.dotActive]} />
            ))}
          </View>
        ) : null}
      </View>
    );
  }

  const pics = products.filter(p => p.primary_image).slice(0, 2);
  return (
    <View style={styles.wrap}>
      <View style={[styles.heroCard, { width: cardWidth, backgroundColor: colors.primarySubtle }]}>
        <View style={styles.heroContent}>
          <Text style={[styles.heroTitle, { color: colors.text }]}>Groceries & daily essentials, delivered</Text>
          <Text style={[styles.heroDesc, { color: colors.textMuted }]}>
            Atta, dals, oils, snacks, personal and home care from brands you trust.
            {freeAbove > 0 ? ` Free delivery above ${formatCurrency(freeAbove)}.` : ''}
          </Text>
          <Pressable
            style={[styles.ctaBtn, { backgroundColor: colors.primary }]}
            onPress={() => navigation.navigate('Main', { screen: 'Shop' })}
          >
            <Text style={[styles.ctaText, { color: '#FFFFFF' }]}>Shop now</Text>
          </Pressable>
        </View>
        {pics[0]?.primary_image ? (
          <Image source={{ uri: resolveImageUrl(pics[0].primary_image) }} style={styles.heroImage} resizeMode="contain" />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: 16, marginTop: 12 },
  heroCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    minHeight: 176,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    overflow: 'hidden',
  },
  heroContent: { flex: 1, alignItems: 'flex-start', gap: 6 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  badgeText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  heroTitle: { fontSize: 20, fontWeight: '800', lineHeight: 24 },
  heroSubtitle: { fontSize: 13, fontWeight: '600', opacity: 0.92 },
  heroDesc: { fontSize: 12, opacity: 0.85, lineHeight: 17 },
  ctaBtn: { marginTop: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  ctaText: { fontSize: 12, fontWeight: '800' },
  heroImage: { width: 108, height: 128, borderRadius: 12 },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotActive: { width: 18, backgroundColor: colors.primary },
});
