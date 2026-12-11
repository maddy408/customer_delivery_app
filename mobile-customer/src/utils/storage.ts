import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  TOKEN: 'adams_customer_token',
  USER: 'adams_customer_user',
  SESSION_ID: 'adams_guest_session_id',
  APPLIED_COUPON: 'adams_applied_coupon_code',
  RECENTLY_VIEWED: 'adams_recently_viewed_ids',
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
