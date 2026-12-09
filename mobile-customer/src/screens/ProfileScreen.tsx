import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Feather';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../store/AuthContext';
import { applyReferralCode, deleteAddress, fetchAddresses, fetchMe, updateProfile } from '../api/auth';
import { fetchUnreadCount } from '../api/notifications';
import { getApiErrorMessage } from '../api/client';
import { AppButton, ErrorBanner, LoadingView } from '../components/common';
import { colors } from '../config/theme';
import type { RootStackParamList } from '../navigation/types';
import type { Address, ReferralSummary } from '../types/auth';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function ProfileScreen() {
  const navigation = useNavigation<Nav>();
  const { customer, isLoggedIn, logout, refreshCustomer } = useAuth();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [referral, setReferral] = useState<ReferralSummary | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(customer?.name ?? '');
  const [email, setEmail] = useState(customer?.email ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [referralInput, setReferralInput] = useState('');
  const [applyingReferral, setApplyingReferral] = useState(false);
  const [referralMsg, setReferralMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadAddresses = useCallback(async () => {
    setLoadingAddresses(true);
    try {
      setAddresses(await fetchAddresses());
    } catch {
      // non-fatal
    } finally {
      setLoadingAddresses(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (isLoggedIn) {
        loadAddresses();
        fetchMe()
          .then(res => setReferral(res.referral))
          .catch(() => {});
        fetchUnreadCount()
          .then(setUnreadCount)
          .catch(() => {});
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isLoggedIn]),
  );

  async function handleSaveProfile() {
    setProfileError(null);
    setSavingProfile(true);
    try {
      await updateProfile({ name: name.trim(), email: email.trim() || undefined });
      await refreshCustomer();
      setEditing(false);
    } catch (err) {
      setProfileError(getApiErrorMessage(err, 'Could not update your profile.'));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleDeleteAddress(id: number) {
    setAddresses(prev => prev.filter(a => a.id !== id));
    await deleteAddress(id).catch(() => loadAddresses());
  }

  async function handleShareReferral() {
    if (!referral) return;
    await Share.share({
      message: `Shop with Adams — use my referral code ${referral.referral_code} to get a discount on your first order!`,
    });
  }

  async function handleApplyReferral() {
    const code = referralInput.trim().toUpperCase();
    if (!code) {
      setReferralMsg({ ok: false, text: 'Please enter a referral code.' });
      return;
    }
    setApplyingReferral(true);
    setReferralMsg(null);
    try {
      const res = await applyReferralCode(code);
      setReferralMsg({
        ok: true,
        text: `Referral applied! You get ${res.referred_discount_percent ?? 10}% off your first order.`,
      });
      setReferralInput('');
    } catch (err) {
      setReferralMsg({ ok: false, text: getApiErrorMessage(err, 'Could not apply referral code.') });
    } finally {
      setApplyingReferral(false);
    }
  }

  function toggleEdit() {
    setName(customer?.name ?? '');
    setEmail(customer?.email ?? '');
    setEditing(prev => !prev);
  }

  if (!isLoggedIn) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <View style={styles.guestWrap}>
          <View style={styles.guestCard}>
            <View style={styles.guestIcon}>
              <Icon name="user" size={28} color={colors.primary} />
            </View>
            <Text style={styles.guestTitle}>Welcome to Shop with Adams</Text>
            <Text style={styles.guestSub}>Log in to track orders, manage addresses, and save your wishlist.</Text>
            <AppButton label="Log In" onPress={() => navigation.navigate('Login', { redirectTo: 'Main' })} style={styles.guestBtn} />
            <AppButton label="Create Account" variant="outline" onPress={() => navigation.navigate('Register')} style={styles.guestBtn} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.heroBanner}>
          <View style={styles.heroTopBar}>
            <View style={styles.heroBrandRow}>
              <Icon name="shopping-cart" size={24} color="#FACC15" />
              <View>
                <Text style={styles.heroBrandTitle}>Adams</Text>
                <Text style={styles.heroBrandSub}>Super Market</Text>
              </View>
            </View>
            <View style={styles.heroActionIcons}>
              <Pressable style={styles.heroIconBtn} onPress={() => navigation.navigate('Notifications')}>
                <Icon name="bell" size={20} color="#FFFFFF" />
                {unreadCount > 0 ? (
                  <View style={styles.heroBadge}>
                    <Text style={styles.heroBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                  </View>
                ) : null}
              </Pressable>
              <Pressable style={styles.heroIconBtn} onPress={toggleEdit}>
                <Icon name="settings" size={20} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          <Pressable style={styles.heroUserRow} onPress={toggleEdit}>
            <View style={styles.avatarRing}>
              <View style={styles.avatarInner}>
                <Icon name="user" size={30} color="#FFFFFF" />
              </View>
            </View>
            <View style={styles.heroUserMeta}>
              <Text style={styles.welcomeText}>Welcome Back!</Text>
              <View style={styles.nameRow}>
                <Text style={styles.heroName} numberOfLines={1}>
                  {customer?.name || 'Customer'}
                </Text>
                <Icon name="chevron-right" size={18} color="#FFFFFF" />
              </View>
              <View style={styles.happyPill}>
                <Text style={styles.happyPillText}>Happy Shopping!</Text>
                <Icon name="shopping-bag" size={12} color="#FACC15" />
              </View>
            </View>
          </Pressable>
        </View>

        <View style={styles.contentWrap}>
          {editing ? (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.sectionTitle}>Edit Profile</Text>
                <Pressable onPress={() => setEditing(false)}>
                  <Text style={styles.editLink}>Cancel</Text>
                </Pressable>
              </View>
              {profileError ? <ErrorBanner message={profileError} /> : null}
              <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Full name" placeholderTextColor={colors.textMuted} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="Email (optional)"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <AppButton label="Save Changes" onPress={handleSaveProfile} loading={savingProfile} />
            </View>
          ) : null}

          <View style={styles.quickGrid}>
            <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Main', { screen: 'Orders' })}>
              <View style={styles.quickLeft}>
                <View style={[styles.quickIconBox, { backgroundColor: '#F3E8FF' }]}>
                  <Icon name="package" size={20} color="#7E22CE" />
                </View>
                <Text style={styles.quickTitle}>My Orders</Text>
                <Text style={styles.quickSub}>Track & manage</Text>
              </View>
              <Icon name="chevron-right" size={17} color="#64748B" />
            </Pressable>

            <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Wishlist')}>
              <View style={styles.quickLeft}>
                <View style={[styles.quickIconBox, { backgroundColor: '#FFE4E6' }]}>
                  <Icon name="heart" size={20} color="#E11D48" />
                </View>
                <Text style={styles.quickTitle}>Wishlist</Text>
                <Text style={styles.quickSub}>Saved items</Text>
              </View>
              <Icon name="chevron-right" size={17} color="#64748B" />
            </Pressable>

            <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Notifications')}>
              <View style={styles.quickLeft}>
                <View style={[styles.quickIconBox, { backgroundColor: '#DBEAFE' }]}>
                  <Icon name="bell" size={20} color="#2563EB" />
                </View>
                <Text style={styles.quickTitle}>Notifications</Text>
                <Text style={styles.quickSub}>Order updates</Text>
              </View>
              <Icon name="chevron-right" size={17} color="#64748B" />
            </Pressable>

            <Pressable style={styles.quickCard} onPress={() => navigation.navigate('AddressForm', {})}>
              <View style={styles.quickLeft}>
                <View style={[styles.quickIconBox, { backgroundColor: '#DCFCE7' }]}>
                  <Icon name="map-pin" size={20} color="#16A34A" />
                </View>
                <Text style={styles.quickTitle}>Addresses</Text>
                <Text style={styles.quickSub}>{addresses.length} saved</Text>
              </View>
              <Icon name="chevron-right" size={17} color="#64748B" />
            </Pressable>
          </View>

          <View style={styles.referralHeroCard}>
            <View style={styles.referralGiftWrap}>
              <Icon name="gift" size={44} color="#7E22CE" />
            </View>
            <View style={styles.referralBody}>
              <Text style={styles.referralTitle}>Referral Program</Text>
              <Pressable style={styles.referralCodePill} onPress={handleShareReferral} disabled={!referral}>
                <Text style={styles.referralCode}>{referral?.referral_code || 'LOADING...'}</Text>
                <Icon name="copy" size={15} color="#1E1B4B" />
              </Pressable>
              <Text style={styles.referralHint}>Share this code with friends and both of you get a discount.</Text>
              <Pressable style={[styles.shareBtn, !referral && styles.shareBtnDisabled]} onPress={handleShareReferral} disabled={!referral}>
                <Icon name="share-2" size={15} color="#FFFFFF" />
                <Text style={styles.shareBtnText}>Share Referral</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.applyReferralCard}>
            <View style={styles.couponBadge}>
              <Icon name="percent" size={18} color="#9333EA" />
            </View>
            <View style={styles.applyInputWrap}>
              <TextInput
                style={styles.applyInput}
                placeholder="Have a friend's referral code?"
                placeholderTextColor="#1E293B"
                value={referralInput}
                onChangeText={setReferralInput}
                autoCapitalize="characters"
              />
              <Text style={styles.applySubText}>Apply and get special discount</Text>
            </View>
            <Pressable style={styles.applyBtn} onPress={handleApplyReferral} disabled={applyingReferral}>
              <Text style={styles.applyBtnText}>{applyingReferral ? '...' : 'Apply'}</Text>
            </Pressable>
          </View>
          {referralMsg ? (
            <Text style={[styles.referralStatus, referralMsg.ok ? styles.referralOk : styles.referralErr]}>{referralMsg.text}</Text>
          ) : null}

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.sectionTitleRow}>
                <Icon name="map-pin" size={16} color={colors.primary} />
                <Text style={styles.sectionTitle}>Saved Addresses</Text>
              </View>
              <Pressable style={styles.addAddrBtn} onPress={() => navigation.navigate('AddressForm', {})}>
                <Icon name="plus" size={14} color={colors.primary} />
                <Text style={styles.editLink}>Add New</Text>
              </Pressable>
            </View>
            {loadingAddresses ? (
              <LoadingView />
            ) : addresses.length === 0 ? (
              <Text style={styles.infoText}>No saved addresses yet.</Text>
            ) : (
              addresses.map(addr => (
                <View key={addr.id} style={styles.addressRow}>
                  <View style={styles.addrInfo}>
                    <Text style={styles.addressName}>
                      {addr.name} · {addr.phone}
                    </Text>
                    <Text style={styles.addressLine}>
                      {addr.line1}, {addr.city_district}, {addr.state} - {addr.pincode}
                    </Text>
                  </View>
                  <View style={styles.addressActions}>
                    <Pressable onPress={() => navigation.navigate('AddressForm', { addressId: addr.id })} hitSlop={8}>
                      <Icon name="edit-2" size={15} color={colors.primary} />
                    </Pressable>
                    <Pressable onPress={() => handleDeleteAddress(addr.id)} hitSlop={8}>
                      <Icon name="trash-2" size={15} color="#DC2626" />
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </View>

          <View style={styles.menuCard}>
            <Pressable style={styles.menuRow} onPress={() => navigation.navigate('Policy', { slug: 'privacy-policy', title: 'Privacy Policy' })}>
              <View style={styles.menuLeft}>
                <Icon name="shield" size={17} color="#1E293B" />
                <Text style={styles.menuText}>Privacy Policy</Text>
              </View>
              <Icon name="chevron-right" size={17} color="#64748B" />
            </Pressable>
            <Pressable style={styles.menuRow} onPress={() => navigation.navigate('Policy', { slug: 'refund-policy', title: 'Refund Policy' })}>
              <View style={styles.menuLeft}>
                <Icon name="rotate-ccw" size={17} color="#1E293B" />
                <Text style={styles.menuText}>Refund Policy</Text>
              </View>
              <Icon name="chevron-right" size={17} color="#64748B" />
            </Pressable>
            <Pressable
              style={[styles.menuRow, styles.menuRowLast]}
              onPress={() => navigation.navigate('Policy', { slug: 'terms-and-conditions', title: 'Terms & Conditions' })}
            >
              <View style={styles.menuLeft}>
                <Icon name="file-text" size={17} color="#1E293B" />
                <Text style={styles.menuText}>Terms & Conditions</Text>
              </View>
              <Icon name="chevron-right" size={17} color="#64748B" />
            </Pressable>
          </View>

          <Pressable style={styles.logoutPillBtn} onPress={logout}>
            <Icon name="log-out" size={17} color="#FFFFFF" />
            <Text style={styles.logoutPillText}>Log Out</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F2F8' },
  scroll: { paddingBottom: 28 },
  guestWrap: { flex: 1, justifyContent: 'center', padding: 20 },
  guestCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  guestIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  guestTitle: { fontSize: 19, fontWeight: '800', color: colors.text, textAlign: 'center' },
  guestSub: { fontSize: 13, color: colors.textMuted, textAlign: 'center', marginTop: 6, marginBottom: 20, lineHeight: 19 },
  guestBtn: { width: '100%', marginTop: 10 },
  heroBanner: {
    backgroundColor: '#0C2165',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroTopBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  heroBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroBrandTitle: { fontSize: 19, fontWeight: '900', color: '#FFFFFF', lineHeight: 21 },
  heroBrandSub: { fontSize: 11.5, fontWeight: '700', color: '#FACC15' },
  heroActionIcons: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroIconBtn: { padding: 4 },
  heroBadge: {
    position: 'absolute',
    top: -3,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  heroBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  heroUserRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2.5,
    borderColor: '#FACC15',
    padding: 3,
    backgroundColor: '#1E3A8A',
  },
  avatarInner: {
    flex: 1,
    borderRadius: 30,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroUserMeta: { flex: 1 },
  welcomeText: { fontSize: 12.5, color: '#CBD5E1', fontWeight: '500' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  heroName: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  happyPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 6,
  },
  happyPillText: { fontSize: 11.5, fontWeight: '600', color: '#F8FAFC' },
  contentWrap: { paddingHorizontal: 14, paddingTop: 14 },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  quickCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 1,
  },
  quickLeft: { flex: 1 },
  quickIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  quickSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  referralHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#F3EEFA',
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5DCF6',
  },
  referralGiftWrap: {
    width: 82,
    height: 92,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  referralBody: { flex: 1 },
  referralTitle: { fontSize: 15.5, fontWeight: '800', color: '#1E1B4B', marginBottom: 6 },
  referralCodePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDD6FE',
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 6,
  },
  referralCode: { fontSize: 15.5, fontWeight: '900', color: '#5B21B6', letterSpacing: 0.8 },
  referralHint: { fontSize: 11.5, color: '#475569', lineHeight: 16, marginBottom: 8 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#6D0068',
    borderRadius: 999,
    paddingVertical: 9,
  },
  shareBtnDisabled: { opacity: 0.5 },
  shareBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  applyReferralCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  couponBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F3E8FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyInputWrap: { flex: 1 },
  applyInput: { fontSize: 13, fontWeight: '700', color: '#0F172A', paddingVertical: 0 },
  applySubText: { fontSize: 11, color: '#64748B', marginTop: 2 },
  applyBtn: {
    backgroundColor: '#6D0068',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  applyBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  referralStatus: { fontSize: 12, fontWeight: '600', marginBottom: 10, marginLeft: 4 },
  referralOk: { color: colors.success },
  referralErr: { color: '#DC2626' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  addAddrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.primaryTint,
  },
  editLink: { fontSize: 12.5, fontWeight: '700', color: colors.primary },
  infoText: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    fontSize: 14,
    color: colors.text,
    backgroundColor: colors.background,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  addrInfo: { flex: 1 },
  addressName: { fontSize: 13.5, fontWeight: '700', color: colors.text },
  addressLine: { fontSize: 12.5, color: colors.textMuted, marginTop: 3, lineHeight: 17 },
  addressActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuRowLast: { borderBottomWidth: 0 },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuText: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  logoutPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 999,
    backgroundColor: '#EF4444',
  },
  logoutPillText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
});
