import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/Feather';
import { useCart } from '../store/CartContext';
import { colors } from '../config/theme';
import { formatCurrency } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function FloatingCartBar() {
  const navigation = useNavigation<Nav>();
  const { cart } = useCart();

  if (!cart.item_count || cart.item_count <= 0) {
    return null;
  }

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <Pressable
        style={({ pressed }) => [styles.bar, pressed && styles.barPressed]}
        onPress={() => navigation.navigate('Cart')}
      >
        <View style={styles.left}>
          <View style={styles.iconCircle}>
            <Icon name="shopping-bag" size={16} color={colors.navy} />
          </View>
          <View>
            <Text style={styles.countText}>
              {cart.item_count} {cart.item_count === 1 ? 'item' : 'items'} in cart
            </Text>
            <Text style={styles.totalText}>{formatCurrency(cart.subtotal)}</Text>
          </View>
        </View>

        <View style={styles.ctaPill}>
          <Text style={styles.ctaText}>View Cart →</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 12,
    zIndex: 40,
  },
  bar: {
    backgroundColor: colors.navy,
    borderRadius: 999,
    paddingVertical: 9,
    paddingLeft: 10,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: colors.navy,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
    borderWidth: 1,
    borderColor: '#1E3A8A',
  },
  barPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  totalText: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  ctaPill: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  ctaText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
