import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  TOKEN: 'adams_customer_token',
  USER: 'adams_customer_user',
  SESSION_ID: 'adams_guest_session_id',
  APPLIED_COUPON: 'adams_applied_coupon_code',
  RECENTLY_VIEWED: 'adams_recently_viewed_ids',
  PERMISSION_ONBOARDING_COMPLETED: 'adams_permission_onboarding_completed',
  PERMISSION_ASKED_FLAGS: 'adams_permission_asked_flags',
  DELIVERY_LOCATION: 'adams_delivery_location',
  LOCATION_PROMPT_DISMISSED: 'adams_location_prompt_dismissed',
  WISHLIST_IDS: 'adams_wishlist_ids',
} as const;

export const authStorage = {
  async getToken(): Promise<string | null> {
    return AsyncStorage.getItem(KEYS.TOKEN);
  },
  async setToken(token: string): Promise<void> {
    await AsyncStorage.setItem(KEYS.TOKEN, token);
  },
  async getUserRaw(): Promise<string | null> {
    return AsyncStorage.getItem(KEYS.USER);
  },
  async setUserRaw(json: string): Promise<void> {
    await AsyncStorage.setItem(KEYS.USER, json);
  },
  async clear(): Promise<void> {
    await Promise.all([AsyncStorage.removeItem(KEYS.TOKEN), AsyncStorage.removeItem(KEYS.USER)]);
  },
};

function randomHex(bytes: number): string {
  let out = '';
  for (let i = 0; i < bytes; i++) {
    out += Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0');
  }
  return out;
}

/** A guest cart/wishlist identity, persisted across app restarts until the guest logs in (mirrors storefront's X-Session-ID). */
export async function getOrCreateSessionId(): Promise<string> {
  const existing = await AsyncStorage.getItem(KEYS.SESSION_ID);
  if (existing) return existing;
  const id = randomHex(16);
  await AsyncStorage.setItem(KEYS.SESSION_ID, id);
  return id;
}

export const couponStorage = {
  async get(): Promise<string | null> {
    return AsyncStorage.getItem(KEYS.APPLIED_COUPON);
  },
  async set(code: string): Promise<void> {
    await AsyncStorage.setItem(KEYS.APPLIED_COUPON, code);
  },
  async clear(): Promise<void> {
    await AsyncStorage.removeItem(KEYS.APPLIED_COUPON);
  },
};

export const recentlyViewedStorage = {
  async getIds(): Promise<number[]> {
    const raw = await AsyncStorage.getItem(KEYS.RECENTLY_VIEWED);
    if (!raw) return [];
    try {
      return JSON.parse(raw) as number[];
    } catch {
      return [];
    }
  },
  async addId(id: number, max = 10): Promise<void> {
    const ids = await recentlyViewedStorage.getIds();
    const next = [id, ...ids.filter(existing => existing !== id)].slice(0, max);
    await AsyncStorage.setItem(KEYS.RECENTLY_VIEWED, JSON.stringify(next));
  },
};

export const permissionStorage = {
  async isOnboardingCompleted(): Promise<boolean> {
    const value = await AsyncStorage.getItem(KEYS.PERMISSION_ONBOARDING_COMPLETED);
    return value === 'true';
  },
  async setOnboardingCompleted(completed = true): Promise<void> {
    await AsyncStorage.setItem(KEYS.PERMISSION_ONBOARDING_COMPLETED, completed ? 'true' : 'false');
  },
  async getAskedFlags(): Promise<Record<string, boolean>> {
    const raw = await AsyncStorage.getItem(KEYS.PERMISSION_ASKED_FLAGS);
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, boolean>;
    } catch {
      return {};
    }
  },
  async hasAsked(permissionKey: string): Promise<boolean> {
    const flags = await permissionStorage.getAskedFlags();
    return Boolean(flags[permissionKey]);
  },
  async markAsked(permissionKey: string): Promise<void> {
    const flags = await permissionStorage.getAskedFlags();
    if (flags[permissionKey]) return;
    await AsyncStorage.setItem(
      KEYS.PERMISSION_ASKED_FLAGS,
      JSON.stringify({ ...flags, [permissionKey]: true }),
    );
  },
};

export interface StoredDeliveryLocation {
  serviceable: boolean;
  pincode?: string;
  location?: string;
  area?: string;
  district?: string;
  state?: string;
  message: string;
  estimated_delivery?: string;
  delivery_charge?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  formattedAddress?: string;
}

export const deliveryLocationStorage = {
  async get(): Promise<StoredDeliveryLocation | null> {
    const raw = await AsyncStorage.getItem(KEYS.DELIVERY_LOCATION);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as StoredDeliveryLocation;
    } catch {
      return null;
    }
  },
  async set(loc: StoredDeliveryLocation): Promise<void> {
    await AsyncStorage.setItem(KEYS.DELIVERY_LOCATION, JSON.stringify(loc));
  },
  async clear(): Promise<void> {
    await AsyncStorage.removeItem(KEYS.DELIVERY_LOCATION);
  },
};

export const locationPromptStorage = {
  async isDismissed(): Promise<boolean> {
    const val = await AsyncStorage.getItem(KEYS.LOCATION_PROMPT_DISMISSED);
    return val === 'true';
  },
  async setDismissed(dismissed = true): Promise<void> {
    await AsyncStorage.setItem(KEYS.LOCATION_PROMPT_DISMISSED, dismissed ? 'true' : 'false');
  },
};

export const wishlistStorage = {
  async getIds(): Promise<number[]> {
    const raw = await AsyncStorage.getItem(KEYS.WISHLIST_IDS);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(Number).filter(n => Number.isFinite(n) && n > 0) : [];
    } catch {
      return [];
    }
  },
  async setIds(ids: number[]): Promise<void> {
    await AsyncStorage.setItem(KEYS.WISHLIST_IDS, JSON.stringify(ids));
  },
};
