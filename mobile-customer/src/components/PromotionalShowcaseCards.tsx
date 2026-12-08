import React from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { resolveImageUrl } from '../api/client';
import type { RootStackParamList } from '../navigation/types';
import type { Banner } from '../types/product';
import { navigateToBannerDestination, resolveBannerDestination } from '../utils/bannerNavigation';
import { ScalePressable } from './AnimatedPrimitives';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const NAMED_BASE_COLORS: Record<string, string> = {
  blue: '#1d4ed8',
  pink: '#db2777',
  orange: '#ea580c',
  teal: '#0d9488',
  purple: '#7c3aed',
  lavender: '#6d28d9',
  green: '#059669',
  red: '#dc2626',
  indigo: '#4338ca',
  amber: '#d97706',
};

function resolveCardColor(banner: Banner): string {
  const raw = (banner.background_color || banner.color_theme || '').trim().toLowerCase();
  return NAMED_BASE_COLORS[raw] || (raw.startsWith('#') ? raw : '#7663B5');
}

export function PromotionalShowcaseCards({ banners = [] }: { banners: Banner[] }) {
  const navigation = useNavigation<Nav>();
  const active = banners.filter(b => Number(b.is_active) === 1);
  if (active.length === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.container}
    >
      {active.map(banner => {
        const bgColor = resolveCardColor(banner);
        const fgColor = banner.text_color || '#FFFFFF';
        const ctaBg = banner.button_bg_color || '#FFFFFF';
        const ctaFg = banner.button_text_color || '#302844';
        const imgUri = resolveImageUrl(banner.image_mobile_path || banner.image_desktop_path || banner.image_path);
        const dest = resolveBannerDestination(banner);
        const ctaLabel = (banner.cta_text || (dest ? 'Shop Now' : '')).replace(/\s*→\s*$/, '');

        return (
          <ScalePressable
            key={banner.id}
            scaleTo={0.96}
            style={[styles.card, { backgroundColor: bgColor }]}
            onPress={() => dest && navigateToBannerDestination(navigation, banner)}
          >
            <View style={styles.top}>
              {banner.discount_text ? (
                <View style={[styles.badge, { backgroundColor: fgColor }]}>
                  <Text style={[styles.badgeText, { color: bgColor }]}>{banner.discount_text}</Text>
                </View>
              ) : null}
              {banner.title ? (
                <Text style={[styles.title, { color: fgColor }]} numberOfLines={2}>
                  {banner.title}
                </Text>
              ) : null}
              {banner.subtitle ? (
                <Text style={[styles.subtitle, { color: fgColor }]} numberOfLines={2}>
                  {banner.subtitle}
                </Text>
              ) : null}
            </View>

            {imgUri ? <Image source={{ uri: imgUri }} style={styles.image} resizeMode="contain" /> : null}

            {ctaLabel ? (
              <View style={[styles.ctaBtn, { backgroundColor: ctaBg }]}>
                <Text style={[styles.ctaText, { color: ctaFg }]}>{ctaLabel} →</Text>
              </View>
            ) : null}
          </ScalePressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 16 },
  row: { paddingHorizontal: 16, gap: 12 },
  card: {
    width: 220,
    minHeight: 280,
    borderRadius: 16,
    padding: 16,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  top: { gap: 6 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  title: { fontSize: 19, fontWeight: '900', lineHeight: 23 },
  subtitle: { fontSize: 12, fontWeight: '600', opacity: 0.9 },
  image: { width: '100%', height: 110, marginVertical: 8 },
  ctaBtn: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  ctaText: { fontSize: 12, fontWeight: '800' },
});
