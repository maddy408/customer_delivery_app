import { Platform } from 'react-native';
import { api } from './client';

export async function registerDeviceToken(token: string): Promise<void> {
  await api.post('/device-tokens', { token, platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID' });
}

export async function unregisterDeviceToken(token: string): Promise<void> {
  await api.delete('/device-tokens', { data: { token } });
}
