import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/Feather';
import { colors } from '../config/theme';
import type { RootStackParamList } from '../navigation/types';
import type { Category } from '../types/product';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const STORE_MAPS_DIRECTIONS_URL =
  "https://www.google.com/maps/dir//Adam's+Supet+Market,+Courtallam+Rd,+Melagaram,+Tamil+Nadu+627818/@12.0435363,74.1618346,6.54z/data=!4m8!4m7!1m0!1m5!1m1!1s0x3b042938dfd1c58f:0x4ea89242fe9d979a!2m2!1d77.2962217!2d8.9498603?entry=ttu&g_ep=EgoyMDI2MTAyMC4wIKXMDSoASAFQAw%3D%3D";

export interface StoreSettings {
  store_name?: string;
  description?: string;
  phone?: string;
  whatsapp_number?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  support_hours?: string;
  copyright_text?: string;
}

export function Footer({
  storeSettings = null,
  categories = [],
}: {
  storeSettings?: StoreSettings | null;
  categories?: Category[];
}) {
  const navigation = useNavigation<Nav>();

  const storeName = storeSettings?.store_name || 'Shop with Adams';
  const about =
    storeSettings?.description ||
    'Groceries and daily essentials from Adams Super Market, Melagaram - delivered to your door.';
  const phone = storeSettings?.phone || '087541 93847';
  const telPhone = phone.replace(/[^0-9+]/g, '');
  const whatsapp = (storeSettings?.whatsapp_number || storeSettings?.phone || '08754193847').replace(/[^0-9]/g, '');
  const email = storeSettings?.email || 'info.adamsmart@gmail.com';
  const address = storeSettings?.address
    ? [storeSettings.address, storeSettings.city, storeSettings.state].filter(Boolean).join(', ') +
      (storeSettings.pincode ? ` - ${storeSettings.pincode}` : '')
    : 'Adams Super Market, Courtallam Rd, Melagaram, Tamil Nadu 627818';
  const hours = storeSettings?.support_hours || 'Open daily, closes 9:00 PM';
  const year = new Date().getFullYear();

  return (
    <View style={styles.footer}>
      <View style={styles.brandBlock}>
        <Text style={styles.brandTitle}>{storeName}</Text>
        <Text style={styles.about}>{about}</Text>
      </View>

      {categories.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.heading}>Categories</Text>
          <View style={styles.catGrid}>
            {categories.slice(0, 12).map(c => (
              <Pressable
                key={c.id}
                style={styles.catLinkWrap}
                onPress={() => navigation.navigate('Main', { screen: 'Shop', params: { categoryId: c.id } })}
              >
                <Text style={styles.link} numberOfLines={1}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={styles.heading}>Help & Policies</Text>
        <View style={styles.helpGrid}>
          <Pressable style={styles.helpLinkWrap} onPress={() => navigation.navigate('Main', { screen: 'Orders' })}>
            <Text style={styles.link}>My orders</Text>
          </Pressable>
          <Pressable
            style={styles.helpLinkWrap}
            onPress={() => navigation.navigate('Policy', { slug: 'shipping-policy', title: 'Shipping & Delivery' })}
          >
            <Text style={styles.link}>Shipping & delivery</Text>
          </Pressable>
          <Pressable
            style={styles.helpLinkWrap}
            onPress={() => navigation.navigate('Policy', { slug: 'return-policy', title: 'Return Policy' })}
          >
            <Text style={styles.link}>Return policy</Text>
          </Pressable>
          <Pressable
            style={styles.helpLinkWrap}
            onPress={() => navigation.navigate('Policy', { slug: 'refund-policy', title: 'Refund Policy' })}
          >
            <Text style={styles.link}>Refund policy</Text>
          </Pressable>
          <Pressable
            style={styles.helpLinkWrap}
            onPress={() => navigation.navigate('Policy', { slug: 'privacy-policy', title: 'Privacy Policy' })}
          >
            <Text style={styles.link}>Privacy policy</Text>
          </Pressable>
          <Pressable
            style={styles.helpLinkWrap}
            onPress={() => navigation.navigate('Policy', { slug: 'terms-and-conditions', title: 'Terms & Conditions' })}
          >
            <Text style={styles.link}>Terms & conditions</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.heading}>Contact Us</Text>
        <View style={styles.contactList}>
          <View style={styles.contactRow}>
            <Icon name="map-pin" size={14} color={colors.primary} style={styles.contactIcon} />
            <Text style={styles.contactText}>{address}</Text>
          </View>
          <View style={styles.contactRow}>
            <Icon name="clock" size={14} color={colors.primary} style={styles.contactIcon} />
            <Text style={styles.contactText}>{hours}</Text>
          </View>
          {phone ? (
            <Pressable style={styles.contactRow} onPress={() => Linking.openURL(`tel:${telPhone}`).catch(() => {})}>
              <Icon name="phone" size={14} color={colors.primary} style={styles.contactIcon} />
              <Text style={styles.contactLink}>{phone}</Text>
            </Pressable>
          ) : null}
          {email ? (
            <Pressable style={styles.contactRow} onPress={() => Linking.openURL(`mailto:${email}`).catch(() => {})}>
              <Icon name="mail" size={14} color={colors.primary} style={styles.contactIcon} />
              <Text style={styles.contactLink}>{email}</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.ctaRow}>
          {whatsapp ? (
            <Pressable
              style={styles.whatsappBtn}
              onPress={() => Linking.openURL(`https://wa.me/${whatsapp}`).catch(() => {})}
            >
              <Icon name="message-circle" size={14} color="#FFFFFF" />
              <Text style={styles.whatsappBtnText}>WhatsApp us</Text>
            </Pressable>
          ) : null}
          <Pressable
            style={styles.dirBtn}
            onPress={() => Linking.openURL(STORE_MAPS_DIRECTIONS_URL).catch(() => {})}
          >
            <Icon name="navigation" size={14} color={colors.text} />
            <Text style={styles.dirBtnText}>Get directions</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.bottomBar}>
        <Text style={styles.copyright}>
          © {year} {storeSettings?.copyright_text || `${storeName}. All rights reserved.`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    marginTop: 20,
    backgroundColor: colors.primarySubtle,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 16,
  },
  brandBlock: { marginBottom: 18 },
  brandTitle: { fontSize: 18, fontWeight: '900', color: colors.text },
  about: { marginTop: 6, fontSize: 12.5, color: colors.textMuted, lineHeight: 18 },
  section: { marginBottom: 18 },
  heading: { fontSize: 13.5, fontWeight: '800', color: colors.text, marginBottom: 8 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  catLinkWrap: { width: '50%', paddingVertical: 5, paddingRight: 8 },
  helpGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  helpLinkWrap: { width: '50%', paddingVertical: 5, paddingRight: 8 },
  link: { fontSize: 12.5, color: colors.textMuted, fontWeight: '500' },
  contactList: { gap: 8 },
  contactRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  contactIcon: { marginTop: 2 },
  contactText: { flex: 1, fontSize: 12.5, color: colors.textMuted, lineHeight: 18 },
  contactLink: { flex: 1, fontSize: 12.5, color: colors.primary, fontWeight: '600' },
  ctaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  whatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.success,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  whatsappBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  dirBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  dirBtnText: { color: colors.text, fontSize: 12.5, fontWeight: '700' },
  bottomBar: {
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  copyright: { fontSize: 11.5, color: colors.textMuted },
});
