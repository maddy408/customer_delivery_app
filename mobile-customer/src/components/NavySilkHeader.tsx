import React, { type ReactNode } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Feather';
import { colors } from '../config/theme';

interface NavySilkHeaderProps {
  title?: string;
  onBack?: () => void;
  leftContent?: ReactNode;
  rightContent?: ReactNode;
  children?: ReactNode;
  slim?: boolean;
}

/**
 * Royal Navy Blue header with a subtle diagonal silk sheen and metallic gold
 * curve accent, matching the Adams Navy + Gold + White visual system.
 */
export function NavySilkHeader({
  title,
  onBack,
  leftContent,
  rightContent,
  children,
  slim = false,
}: NavySilkHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 8) }]}>
      <StatusBar barStyle="light-content" />

      {/* Subtle shiny silk diagonal highlights */}
      <View pointerEvents="none" style={styles.silkLayerOne} />
      <View pointerEvents="none" style={styles.silkLayerTwo} />
      <View pointerEvents="none" style={styles.goldCurve} />

      <View style={[styles.bar, slim && styles.barSlim]}>
        {leftContent ? (
          <View style={styles.leftCustom}>{leftContent}</View>
        ) : (
          <View style={styles.leftSlot}>
            {onBack ? (
              <Pressable onPress={onBack} style={styles.backBtn} hitSlop={10}>
                <Icon name="chevron-left" size={24} color="#FFFFFF" />
              </Pressable>
            ) : null}
          </View>
        )}

        {title ? (
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        ) : !leftContent ? (
          <View style={styles.titleSpacer} />
        ) : null}

        <View style={styles.rightSlot}>{rightContent}</View>
      </View>

      {children ? <View style={styles.extra}>{children}</View> : null}

      {/* Bottom metallic gold hairline */}
      <View pointerEvents="none" style={styles.bottomGoldLine} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.navy,
    overflow: 'hidden',
    position: 'relative',
  },
  silkLayerOne: {
    position: 'absolute',
    top: -50,
    right: -40,
    width: 220,
    height: 150,
    borderRadius: 110,
    backgroundColor: colors.navySilk,
    opacity: 0.55,
    transform: [{ rotate: '-18deg' }],
  },
  silkLayerTwo: {
    position: 'absolute',
    top: -30,
    left: '22%',
    width: 180,
    height: 90,
    borderRadius: 90,
    backgroundColor: '#1E40AF',
    opacity: 0.25,
    transform: [{ rotate: '12deg' }],
  },
  goldCurve: {
    position: 'absolute',
    top: -18,
    right: -24,
    width: 110,
    height: 70,
    borderRadius: 55,
    borderWidth: 2,
    borderColor: colors.gold,
    opacity: 0.35,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 48,
  },
  barSlim: {
    paddingVertical: 6,
    minHeight: 44,
  },
  leftSlot: {
    minWidth: 40,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  leftCustom: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  titleSpacer: {
    flex: 1,
  },
  rightSlot: {
    minWidth: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  extra: {
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  bottomGoldLine: {
    height: 2,
    backgroundColor: colors.gold,
    opacity: 0.65,
  },
});
