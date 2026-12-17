import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { createAddress, fetchAddresses, updateAddress } from '../api/auth';
import { fetchPincodeServiceability } from '../api/catalog';
import { getApiErrorMessage } from '../api/client';
import { AppButton, ErrorBanner, LoadingView } from '../components/common';
import { colors } from '../config/theme';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'AddressForm'>;
type FormRoute = RouteProp<RootStackParamList, 'AddressForm'>;

export function AddressFormScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<FormRoute>();
  const isEdit = params.addressId !== undefined;

  const [loading, setLoading] = useState(isEdit);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [cityDistrict, setCityDistrict] = useState('');
  const [state, setState] = useState('Tamil Nadu');
  const [pincode, setPincode] = useState('');
  const [addressType, setAddressType] = useState('HOME');
  const [isDefault, setIsDefault] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [postOffices, setPostOffices] = useState<string[]>([]);
  const [pincodeDistrict, setPincodeDistrict] = useState('');
  const [showCityDropdown, setShowCityDropdown] = useState(false);

  useEffect(() => {
    const clean = pincode.trim();
    if (!/^[1-9]\d{5}$/.test(clean)) {
      setPostOffices([]);
      return;
    }
    let alive = true;
    fetchPincodeServiceability(clean)
      .then(res => {
        if (!alive || !res?.serviceable) return;
        const offices: string[] =
          Array.isArray(res.post_offices) && res.post_offices.length > 0
            ? res.post_offices
            : res.area
              ? [String(res.area)]
              : [];
        setPostOffices(offices);
        setPincodeDistrict(String(res.district || ''));
        if (res.district || res.area) setCityDistrict(prev => prev || res.district || res.area || '');
        if (res.state) setState(prev => prev || res.state || '');
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pincode]);

  useEffect(() => {
    if (!isEdit) return;
    fetchAddresses().then(addresses => {
      const addr = addresses.find(a => a.id === params.addressId);
      if (addr) {
        setName(addr.name);
        setPhone(addr.phone);
        setLine1(addr.line1);
        setLine2(addr.line2 ?? '');
        setLandmark(addr.landmark ?? '');
        setCityDistrict(addr.city_district);
        setState(addr.state);
        setPincode(addr.pincode);
        setAddressType(addr.address_type);
        setIsDefault(Boolean(Number(addr.is_default)));
      }
      setLoading(false);
    });
  }, [isEdit, params.addressId]);

  function validate(): string | null {
    if (!name.trim()) return 'Name is required.';
    if (!/^[6-9]\d{9}$/.test(phone)) return 'Enter a valid 10-digit phone number.';
    if (!line1.trim()) return 'Address line 1 is required.';
    if (!cityDistrict.trim()) return 'City/District is required.';
    if (!/^\d{6}$/.test(pincode)) return 'Enter a valid 6-digit pincode.';
    return null;
  }

  async function handleSave() {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSubmitting(true);
    const input = {
      name: name.trim(),
      phone,
      line1: line1.trim(),
      line2: line2.trim() || undefined,
      landmark: landmark.trim() || undefined,
      city_district: cityDistrict.trim(),
      state: state.trim(),
      pincode,
      address_type: addressType,
      is_default: isDefault,
    };
    try {
      if (isEdit && params.addressId) {
        await updateAddress(params.addressId, input);
      } else {
        await createAddress(input);
      }
      navigation.goBack();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save this address.'));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll}>
          {error ? <ErrorBanner message={error} /> : null}

          <Field label="Full Name" value={name} onChangeText={setName} placeholder="Recipient name" />
          <Field label="Phone" value={phone} onChangeText={setPhone} placeholder="10-digit mobile number" keyboardType="phone-pad" maxLength={10} />
          <Field label="Address Line 1" value={line1} onChangeText={setLine1} placeholder="House/Flat no., Street" />
          <Field label="Address Line 2 (optional)" value={line2} onChangeText={setLine2} placeholder="Area, Colony" />
          <Field label="Landmark (optional)" value={landmark} onChangeText={setLandmark} placeholder="Nearby landmark" />
          <Field label="Pincode" value={pincode} onChangeText={setPincode} placeholder="6-digit pincode" keyboardType="number-pad" maxLength={6} />
          <Field
            label="City / Area"
            value={cityDistrict}
            onChangeText={val => {
              setCityDistrict(val);
              if (postOffices.length > 0) setShowCityDropdown(true);
            }}
            onFocus={() => {
              if (postOffices.length > 0) setShowCityDropdown(true);
            }}
            placeholder="Type area or city"
          />
          {showCityDropdown && postOffices.length > 0 ? (() => {
            const q = cityDistrict.trim().toLowerCase();
            const filtered = q ? postOffices.filter(po => po.toLowerCase().includes(q)) : postOffices;
            const listToShow = filtered.length > 0 ? filtered : postOffices;
            return (
              <View style={styles.dropdownBox}>
                <Text style={styles.dropdownHint}>Select locality ({listToShow.length} for {pincode})</Text>
                <ScrollView style={styles.dropdownScroll} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                  {listToShow.map(po => (
                    <Pressable
                      key={po}
                      style={styles.dropdownItem}
                      onPress={() => {
                        setCityDistrict(pincodeDistrict ? `${po}, ${pincodeDistrict}` : po);
                        setShowCityDropdown(false);
                      }}
                    >
                      <Text style={styles.dropdownItemText}>{po}</Text>
                      {pincodeDistrict ? <Text style={styles.dropdownItemSub}>{pincodeDistrict}</Text> : null}
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            );
          })() : null}
          <Field label="State" value={state} onChangeText={setState} placeholder="State" />

          <View style={styles.row}>
            <Text style={styles.label}>Set as default address</Text>
            <Switch value={isDefault} onValueChange={setIsDefault} trackColor={{ true: colors.primary }} />
          </View>

          <AppButton label={isEdit ? 'Update Address' : 'Save Address'} onPress={handleSave} loading={submitting} style={styles.submit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  onFocus?: () => void;
  placeholder: string;
  keyboardType?: 'default' | 'phone-pad' | 'number-pad';
  maxLength?: number;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        style={styles.input}
        value={props.value}
        onChangeText={props.onChangeText}
        onFocus={props.onFocus}
        placeholder={props.placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardType={props.keyboardType ?? 'default'}
        maxLength={props.maxLength}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 40 },
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.text, backgroundColor: colors.surface },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 20 },
  submit: { marginTop: 4 },
  dropdownBox: {
    borderWidth: 1,
    borderColor: '#D6E0FA',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 14,
    marginTop: -6,
    overflow: 'hidden',
  },
  dropdownHint: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    backgroundColor: colors.primaryTint,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  dropdownScroll: { maxHeight: 170 },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  dropdownItemText: { fontSize: 13, fontWeight: '700', color: colors.navy },
  dropdownItemSub: { fontSize: 11.5, color: colors.textMuted },
});
