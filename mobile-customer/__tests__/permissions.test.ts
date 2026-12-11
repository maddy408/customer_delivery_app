import { Alert, Platform } from 'react-native';
import {
  check,
  checkNotifications,
  openSettings,
  request,
  requestNotifications,
  RESULTS,
} from 'react-native-permissions';
import {
  checkAppPermission,
  ensureCameraPermission,
  ensureLocationPermission,
  ensureNotificationPermission,
  requestAppPermission,
} from '../src/utils/permissions';
import { permissionStorage } from '../src/utils/storage';

const mockStorageMap = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStorageMap.get(key) ?? null)),
  setItem: jest.fn((key: string, value: string) => {
    mockStorageMap.set(key, value);
    return Promise.resolve();
  }),
  removeItem: jest.fn((key: string) => {
    mockStorageMap.delete(key);
    return Promise.resolve();
  }),
}));

jest.mock('react-native-permissions', () => ({
  PERMISSIONS: {
    ANDROID: {
      CAMERA: 'android.permission.CAMERA',
      ACCESS_FINE_LOCATION: 'android.permission.ACCESS_FINE_LOCATION',
      ACCESS_COARSE_LOCATION: 'android.permission.ACCESS_COARSE_LOCATION',
    },
    IOS: {
      CAMERA: 'ios.permission.CAMERA',
      LOCATION_WHEN_IN_USE: 'ios.permission.LOCATION_WHEN_IN_USE',
    },
  },
  RESULTS: {
    UNAVAILABLE: 'unavailable',
    DENIED: 'denied',
    LIMITED: 'limited',
    GRANTED: 'granted',
    BLOCKED: 'blocked',
  },
  check: jest.fn(),
  request: jest.fn(),
  checkNotifications: jest.fn(),
  requestNotifications: jest.fn(),
  openSettings: jest.fn(() => Promise.resolve()),
}));

describe('permissions utility', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStorageMap.clear();
    Platform.OS = 'android';
  });

  it('persists onboarding completion and asked flags', async () => {
    expect(await permissionStorage.isOnboardingCompleted()).toBe(false);
    await permissionStorage.setOnboardingCompleted(true);
    expect(await permissionStorage.isOnboardingCompleted()).toBe(true);

    expect(await permissionStorage.hasAsked('notifications')).toBe(false);
    await permissionStorage.markAsked('notifications');
    expect(await permissionStorage.hasAsked('notifications')).toBe(true);
  });

  it('treats Android approximate (coarse) location as granted', async () => {
    (check as jest.Mock).mockImplementation((perm: string) => {
      if (perm === 'android.permission.ACCESS_FINE_LOCATION') return Promise.resolve(RESULTS.DENIED);
      if (perm === 'android.permission.ACCESS_COARSE_LOCATION') return Promise.resolve(RESULTS.GRANTED);
      return Promise.resolve(RESULTS.DENIED);
    });

    expect(await checkAppPermission('location')).toBe('granted');
  });

  it('deduplicates concurrent permission requests', async () => {
    (check as jest.Mock).mockResolvedValue(RESULTS.DENIED);
    let resolveRequest!: (val: string) => void;
    (request as jest.Mock).mockImplementation(
      () =>
        new Promise(res => {
          resolveRequest = res;
        }),
    );

    const p1 = requestAppPermission('camera');
    const p2 = requestAppPermission('camera');

    // Allow async check() and markAsked() microtasks to settle before native request() is invoked.
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    expect(request).toHaveBeenCalledTimes(1);

    resolveRequest(RESULTS.GRANTED);
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBe('granted');
    expect(r2).toBe('granted');
    expect(await permissionStorage.hasAsked('camera')).toBe(true);
  });

  it('does not re-prompt when permission is already blocked and opens settings on alert action', async () => {
    (check as jest.Mock).mockResolvedValue(RESULTS.BLOCKED);
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    const allowed = await ensureCameraPermission();

    expect(allowed).toBe(false);
    expect(request).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledTimes(1);

    const buttons = alertSpy.mock.calls[0][2] as Array<{ text: string; onPress?: () => void }>;
    const settingsBtn = buttons.find(b => b.text === 'Open Settings');
    expect(settingsBtn).toBeDefined();
    settingsBtn?.onPress?.();
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it('requests notification permission and handles granted/denied', async () => {
    (checkNotifications as jest.Mock).mockResolvedValue({ status: RESULTS.DENIED, settings: {} });
    (requestNotifications as jest.Mock).mockResolvedValue({ status: RESULTS.GRANTED, settings: {} });

    expect(await ensureNotificationPermission()).toBe(true);
    expect(requestNotifications).toHaveBeenCalledTimes(1);
  });

  it('handles location request granted via coarse fallback', async () => {
    (check as jest.Mock)
      .mockResolvedValueOnce(RESULTS.DENIED)
      .mockResolvedValueOnce(RESULTS.DENIED)
      .mockResolvedValueOnce(RESULTS.DENIED)
      .mockResolvedValueOnce(RESULTS.DENIED)
      .mockResolvedValueOnce(RESULTS.GRANTED);
    (request as jest.Mock).mockResolvedValueOnce(RESULTS.DENIED);

    expect(await ensureLocationPermission()).toBe(true);
  });
});
