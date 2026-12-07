import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { resolveImageUrl } from '../api/client';
import { colors } from '../config/theme';
import type { RootStackParamList } from '../navigation/types';
import type { Banner } from '../types/product';
import { navigateToBannerDestination } from '../utils/bannerNavigation';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const dismissedIds = new Set<number>();

export function PopupBannerModal({ banner }: { banner: Banner | null }) {
  const navigation = useNavigation<Nav>();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!banner || dismissedIds.has(banner.id)) {
      setVisible(false);
      return;
    }
    setVisible(true);
  }, [banner]);

  if (!visible || !banner) return null;

  const imgUri = resolveImageUrl(banner.image_mobile_path || banner.image_desktop_path || banner.image_path);

  function handleClose() {
    if (banner) dismissedIds.add(banner.id);
    setVisible(false);
  }

  function handleAction() {
    handleClose();
    navigateToBannerDestination(navigation, banner);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Pressable style={styles.closeBtn} onPress={handleClose} hitSlop={8}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>

          {imgUri ? <Image source={{ uri: imgUri }} style={styles.image} resizeMode="cover" /> : null}

          <View style={styles.body}>
            {banner.discount_text ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{banner.discount_text}</Text>
              </View>
            ) : null}
            {banner.title ? <Text style={styles.title}>{banner.title}</Text> : null}
            {banner.subtitle ? <Text style={styles.subtitle}>{banner.subtitle}</Text> : null}
            {banner.description ? <Text style={styles.desc}>{banner.description}</Text> : null}

            <Pressable style={styles.ctaBtn} onPress={handleAction}>
              <Text style={styles.ctaText}>{banner.cta_text || 'Explore Offer →'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  image: { width: '100%', height: 190, backgroundColor: colors.primarySubtle },
  body: { padding: 20, alignItems: 'center', gap: 8 },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.primaryTint,
  },
  badgeText: { fontSize: 11, fontWeight: '800', color: colors.primary, textTransform: 'uppercase' },
  title: { fontSize: 20, fontWeight: '900', color: colors.text, textAlign: 'center' },
  subtitle: { fontSize: 14, fontWeight: '700', color: colors.primary, textAlign: 'center' },
  desc: { fontSize: 12, color: colors.textMuted, textAlign: 'center', lineHeight: 18 },
  ctaBtn: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  ctaText: { color: '#fff', fontSize: 13, fontWeight: '800' },
});
