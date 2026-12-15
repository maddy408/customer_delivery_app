import { NativeModules, Platform } from 'react-native';
import axios from 'axios';
import { fetchPincodeServiceability } from '../api/catalog';
import { ensureLocationPermission } from './permissions';
import { deliveryLocationStorage, locationPromptStorage, type StoredDeliveryLocation } from './storage';

interface NativeDeviceLocation {
  getCurrentPosition(): Promise<{ latitude: number; longitude: number; accuracy: number }>;
}

const DeviceLocation: NativeDeviceLocation | undefined = NativeModules.DeviceLocation;

function extractIndianPincode(text?: string | null): string | undefined {
  if (!text) return undefined;
  const match = text.match(/\b([1-9]\d{5})\b/);
  return match ? match[1] : undefined;
}

async function reverseGeocode(lat: number, lon: number): Promise<{
  pincode?: string;
  area?: string;
  city?: string;
  state?: string;
  formattedAddress?: string;
}> {
  // 1. Try OpenStreetMap Nominatim (includes postcode reliably for India)
  try {
    const nomRes = await axios.get<{
      display_name?: string;
      address?: {
        postcode?: string;
        suburb?: string;
        neighbourhood?: string;
        village?: string;
        town?: string;
        city?: string;
        state_district?: string;
        state?: string;
      };
    }>('https://nominatim.openstreetmap.org/reverse', {
      params: { format: 'json', lat, lon, addressdetails: 1 },
      headers: { 'User-Agent': 'AdamsEcommerceMobile/1.0' },
      timeout: 8000,
    });
    const addr = nomRes.data?.address;
    const pincode = extractIndianPincode(addr?.postcode) ?? extractIndianPincode(nomRes.data?.display_name);
    const area = addr?.suburb || addr?.neighbourhood || addr?.village || addr?.town;
    const city = addr?.city || addr?.town || addr?.state_district || area;
    if (pincode || city) {
      return {
        pincode,
        area,
        city,
        state: addr?.state,
        formattedAddress: nomRes.data?.display_name,
      };
    }
  } catch {
    // Fall through to BigDataCloud
  }

  // 2. Fallback to BigDataCloud free reverse geocode
  const bdcRes = await axios.get<{
    postcode?: string;
    locality?: string;
    city?: string;
    principalSubdivision?: string;
  }>('https://api.bigdatacloud.net/data/reverse-geocode-client', {
    params: { latitude: lat, longitude: lon, localityLanguage: 'en' },
    timeout: 8000,
  });
  const data = bdcRes.data;
  return {
    pincode: extractIndianPincode(data?.postcode),
    area: data?.locality,
    city: data?.city || data?.locality,
    state: data?.principalSubdivision,
    formattedAddress: [data?.locality, data?.city, data?.principalSubdivision, data?.postcode]
      .filter(Boolean)
      .join(', '),
  };
}

/**
 * Requests Android/iOS runtime location permission, fetches device GPS coordinates,
 * reverse-geocodes to an Indian pincode/area, checks backend serviceability,
 * and persists the detected location for HomeScreen & Checkout.
 */
export async function detectCurrentDeliveryLocation(): Promise<StoredDeliveryLocation> {
  const granted = await ensureLocationPermission({ showAlertOnDeny: true });
  if (!granted) {
    throw new Error('Location permission was not granted.');
  }

  if (Platform.OS !== 'android' || !DeviceLocation) {
    throw new Error('Automatic GPS detection is unavailable on this device. Please enter your pincode.');
  }

  const coords = await DeviceLocation.getCurrentPosition();
  const geo = await reverseGeocode(coords.latitude, coords.longitude).catch(() => ({
    pincode: undefined,
    area: undefined,
    city: undefined,
    state: undefined,
    formattedAddress: undefined,
  }));

  if (geo.pincode) {
    try {
      const serviceability = await fetchPincodeServiceability(geo.pincode);
      const resolved: StoredDeliveryLocation = {
        ...serviceability,
        pincode: geo.pincode,
        area: serviceability.area || geo.area,
        location: serviceability.location || geo.city || geo.area || geo.pincode,
        district: serviceability.district || geo.city,
        state: serviceability.state || geo.state,
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
        formattedAddress: geo.formattedAddress,
      };
      await deliveryLocationStorage.set(resolved);
      await locationPromptStorage.setDismissed(true);
      return resolved;
    } catch {
      // Fall through to coordinate-based location
    }
  }

  const fallbackLocation: StoredDeliveryLocation = {
    serviceable: true,
    pincode: geo.pincode,
    area: geo.area,
    location: geo.city || geo.area || 'Current Location',
    district: geo.city,
    state: geo.state,
    message: geo.formattedAddress || 'Location detected successfully.',
    latitude: coords.latitude,
    longitude: coords.longitude,
    accuracy: coords.accuracy,
    formattedAddress: geo.formattedAddress,
  };
  await deliveryLocationStorage.set(fallbackLocation);
  await locationPromptStorage.setDismissed(true);
  return fallbackLocation;
}
