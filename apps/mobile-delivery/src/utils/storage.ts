import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  TOKEN: 'adams_driver_token',
  REFRESH_TOKEN: 'adams_driver_refresh_token',
  USER: 'adams_driver_user',
} as const;

export const tokenStorage = {
  async getToken(): Promise<string | null> {
    return AsyncStorage.getItem(KEYS.TOKEN);
  },
  async getRefreshToken(): Promise<string | null> {
    return AsyncStorage.getItem(KEYS.REFRESH_TOKEN);
  },
  async setSession(token: string, refreshToken: string): Promise<void> {
    await AsyncStorage.setMany({
      [KEYS.TOKEN]: token,
      [KEYS.REFRESH_TOKEN]: refreshToken,
    });
  },
  async getUserRaw(): Promise<string | null> {
    return AsyncStorage.getItem(KEYS.USER);
  },
  async setUserRaw(json: string): Promise<void> {
    await AsyncStorage.setItem(KEYS.USER, json);
  },
  async clear(): Promise<void> {
    await AsyncStorage.removeMany([KEYS.TOKEN, KEYS.REFRESH_TOKEN, KEYS.USER]);
  },
};
