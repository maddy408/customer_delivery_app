import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Feather';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../store/AuthContext';
import { applyReferralCode, deleteAddress, fetchAddresses, fetchMe, updateProfile } from '../api/auth';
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

  if (!isLoggedIn) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.guestBox}>
          <Text style={styles.guestTitle}>You're browsing as a guest</Text>
          <AppButton label="Log In" onPress={() => navigation.navigate('Login', { redirectTo: 'Main' })} style={styles.guestBtn} />
          <AppButton label="Create Account" variant="outline" onPress={() => navigation.navigate('Register')} style={styles.guestBtn} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.avatarSection}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(customer?.name ?? '?').charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.name}>{customer?.name}</Text>
          <Text style={styles.phone}>{customer?.phone}</Text>
        </View>

        <View style={styles.quickGrid}>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Main', { screen: 'Orders' })}>
            <Icon name="package" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>My Orders</Text>
            <Text style={styles.quickSub}>Track & manage</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Wishlist')}>
            <Icon name="heart" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>Wishlist</Text>
            <Text style={styles.quickSub}>Saved items</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Notifications')}>
            <Icon name="bell" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>Notifications</Text>
            <Text style={styles.quickSub}>Order updates</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('AddressForm', {})}>
            <Icon name="map-pin" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>Addresses</Text>
            <Text style={styles.quickSub}>{addresses.length} saved</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.sectionTitle}>Profile</Text>
            <Text style={styles.editLink} onPress={() => setEditing(prev => !prev)}>
              {editing ? 'Cancel' : 'Edit'}
            </Text>
          </View>
          {profileError ? <ErrorBanner message={profileError} /> : null}
          {editing ? (
            <>
              <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Full name" placeholderTextColor={colors.textMuted} />
              <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Email (optional)" placeholderTextColor={colors.textMuted} keyboardType="email-address" />
              <AppButton label="Save Changes" onPress={handleSaveProfile} loading={savingProfile} />
            </>
          ) : (
            <Text style={styles.infoText}>{customer?.email ?? 'No email on file'}</Text>
          )}
        </View>

        <View style={styles.quickGrid}>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Main', { screen: 'Orders' })}>
            <Icon name="package" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>My Orders</Text>
            <Text style={styles.quickSub}>Track & manage</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Wishlist')}>
            <Icon name="heart" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>Wishlist</Text>
            <Text style={styles.quickSub}>Saved items</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Notifications')}>
            <Icon name="bell" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>Notifications</Text>
            <Text style={styles.quickSub}>Order updates</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('AddressForm', {})}>
            <Icon name="map-pin" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>Addresses</Text>
            <Text style={styles.quickSub}>{addresses.length} saved</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Referral Program</Text>
          {referral ? (
            <>
              <Text style={styles.referralCode}>{referral.referral_code}</Text>
              <Text style={styles.infoText}>Share this code with friends and both of you get a discount.</Text>
            </>
          ) : (
            <Text style={styles.infoText}>Share your referral code with friends and both of you get a discount.</Text>
          )}
          <AppButton label="Share Referral" variant="outline" onPress={handleShareReferral} disabled={!referral} style={{ marginTop: 10 }} />
          <View style={styles.referralApplyRow}>
            <TextInput
              style={styles.referralApplyInput}
              placeholder="Have a friend's referral code?"
              placeholderTextColor={colors.textMuted}
              value={referralInput}
              onChangeText={setReferralInput}
              autoCapitalize="characters"
            />
            <AppButton label="Apply" loading={applyingReferral} onPress={handleApplyReferral} style={styles.referralApplyBtn} />
          </View>
          {referralMsg ? (
            <Text style={[styles.referralStatus, referralMsg.ok ? styles.referralOk : styles.referralErr]}>{referralMsg.text}</Text>
          ) : null}
        </View>

        <View style={styles.quickGrid}>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Main', { screen: 'Orders' })}>
            <Icon name="package" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>My Orders</Text>
            <Text style={styles.quickSub}>Track & manage</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Wishlist')}>
            <Icon name="heart" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>Wishlist</Text>
            <Text style={styles.quickSub}>Saved items</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Notifications')}>
            <Icon name="bell" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>Notifications</Text>
            <Text style={styles.quickSub}>Order updates</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('AddressForm', {})}>
            <Icon name="map-pin" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>Addresses</Text>
            <Text style={styles.quickSub}>{addresses.length} saved</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.sectionTitle}>Saved Addresses</Text>
            <Text style={styles.editLink} onPress={() => navigation.navigate('AddressForm', {})}>
              + Add
            </Text>
          </View>
          {loadingAddresses ? (
            <LoadingView />
          ) : addresses.length === 0 ? (
            <Text style={styles.infoText}>No saved addresses yet.</Text>
          ) : (
            addresses.map(addr => (
              <View key={addr.id} style={styles.addressRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.addressName}>
                    {addr.name} · {addr.phone}
                  </Text>
                  <Text style={styles.addressLine}>
                    {addr.line1}, {addr.city_district}, {addr.state} - {addr.pincode}
                  </Text>
                </View>
                <View style={styles.addressActions}>
                  <Text style={styles.actionLink} onPress={() => navigation.navigate('AddressForm', { addressId: addr.id })}>
                    Edit
                  </Text>
                  <Text style={[styles.actionLink, styles.deleteLink]} onPress={() => handleDeleteAddress(addr.id)}>
                    Delete
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        <View style={styles.quickGrid}>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Main', { screen: 'Orders' })}>
            <Icon name="package" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>My Orders</Text>
            <Text style={styles.quickSub}>Track & manage</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Wishlist')}>
            <Icon name="heart" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>Wishlist</Text>
            <Text style={styles.quickSub}>Saved items</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('Notifications')}>
            <Icon name="bell" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>Notifications</Text>
            <Text style={styles.quickSub}>Order updates</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => navigation.navigate('AddressForm', {})}>
            <Icon name="map-pin" size={20} color={colors.primary} />
            <Text style={styles.quickTitle}>Addresses</Text>
            <Text style={styles.quickSub}>{addresses.length} saved</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Pressable onPress={() => navigation.navigate('Policy', { slug: 'privacy-policy', title: 'Privacy Policy' })}>
            <Text style={styles.linkRow}>Privacy Policy</Text>
          </Pressable>
          <Pressable onPress={() => navigation.navigate('Policy', { slug: 'refund-policy', title: 'Refund Policy' })}>
            <Text style={styles.linkRow}>Refund Policy</Text>
          </Pressable>
          <Pressable onPress={() => navigation.navigate('Policy', { slug: 'terms-and-conditions', title: 'Terms & Conditions' })}>
            <Text style={styles.linkRow}>Terms & Conditions</Text>
          </Pressable>
        </View>

        <AppButton label="Log Out" variant="danger" onPress={logout} style={styles.logoutBtn} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 16, paddingBottom: 32 },
  guestBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  guestTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 20 },
  guestBtn: { width: '100%', marginBottom: 10 },
  avatarSection: { alignItems: 'center', marginBottom: 20 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  avatarText: { fontSize: 28, fontWeight: '800', color: '#fff' },
  name: { fontSize: 18, fontWeight: '800', color: colors.text },
  phone: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  editLink: { fontSize: 12, fontWeight: '700', color: colors.primary },
  infoText: { fontSize: 13, color: colors.textMuted },
  referralCode: { fontSize: 18, fontWeight: '800', color: colors.primary, letterSpacing: 1, marginBottom: 4 },
  referralApplyRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  referralApplyInput: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, fontSize: 13, color: colors.text, backgroundColor: colors.primarySubtle },
  referralApplyBtn: { paddingHorizontal: 16 },
  referralStatus: { marginTop: 8, fontSize: 12, fontWeight: '600' },
  referralOk: { color: colors.success },
  referralErr: { color: colors.danger },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: colors.text, marginBottom: 10 },
  addressRow: { flexDirection: 'row', paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  addressName: { fontSize: 13, fontWeight: '700', color: colors.text },
  addressLine: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  addressActions: { justifyContent: 'center', gap: 6 },
  actionLink: { fontSize: 12, fontWeight: '700', color: colors.primary, textAlign: 'right' },
  deleteLink: { color: colors.danger },
  linkRow: { fontSize: 13, color: colors.text, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  logoutBtn: { marginTop: 4 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginBottom: 14 },
  quickCard: {
    width: '48.5%',
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  quickTitle: { fontSize: 13.5, fontWeight: '800', color: colors.text, marginTop: 4 },
  quickSub: { fontSize: 11.5, color: colors.textMuted },
});
