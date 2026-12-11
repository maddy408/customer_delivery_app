import { Alert, Linking, Platform } from 'react-native';
import {
  check,
  checkNotifications,
  openSettings,
  PERMISSIONS,
  request,
  requestNotifications,
  RESULTS,
  type Permission,
  type PermissionStatus,
} from 'react-native-permissions';
import { permissionStorage } from './storage';

export type AppPermissionType = 'camera' | 'location' | 'notifications';

export type PermissionState = 'granted' | 'denied' | 'blocked' | 'unavailable' | 'limited';

export interface PermissionCopy {
  title: string;
  rationaleTitle: string;
  rationaleMessage: string;
  blockedMessage: string;
}

const PERMISSION_COPY: Record<AppPermissionType, PermissionCopy> = {
  camera: {
    title: 'Camera',
    rationaleTitle: 'Camera Permission Needed',
    rationaleMessage:
      'Adams needs camera access so you can take profile photos or capture product and return images.',
    blockedMessage:
      'Camera permission is currently disabled in your device settings. Open App Settings to enable Camera access.',
  },
  location: {
    title: 'Location',
    rationaleTitle: 'Location Permission Needed',
    rationaleMessage:
      'Adams uses your location to detect your delivery pincode and help pre-fill your delivery address faster.',
    blockedMessage:
      'Location permission is currently disabled in your device settings. Open App Settings to enable Location access.',
  },
  notifications: {
    title: 'Notifications',
    rationaleTitle: 'Notification Permission Needed',
    rationaleMessage:
      'Enable notifications to receive real-time order confirmations, delivery tracking updates, and special offers.',
    blockedMessage:
      'Notifications are currently turned off in your device settings. Open App Settings to enable Notifications.',
  },
};

const inFlightRequests = new Map<AppPermissionType, Promise<PermissionState>>();

function mapStatus(status: PermissionStatus): PermissionState {
  switch (status) {
    case RESULTS.GRANTED:
      return 'granted';
    case RESULTS.LIMITED:
      return 'limited';
    case RESULTS.BLOCKED:
      return 'blocked';
    case RESULTS.UNAVAILABLE:
      return 'unavailable';
    case RESULTS.DENIED:
    default:
      return 'denied';
  }
}

export function isPermissionGranted(state: PermissionState): boolean {
  return state === 'granted' || state === 'limited';
}

function getPlatformPermission(type: Exclude<AppPermissionType, 'notifications'>): Permission | null {
  if (type === 'camera') {
    return Platform.select({
      android: PERMISSIONS.ANDROID.CAMERA,
      ios: PERMISSIONS.IOS.CAMERA,
      default: null,
    }) ?? null;
  }
  return (
    Platform.select({
      android: PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
      ios: PERMISSIONS.IOS.LOCATION_WHEN_IN_USE,
      default: null,
    }) ?? null
  );
}

/**
 * Safely checks the current runtime permission state without prompting the user.
 * Handles Android 12/13/14+ approximate location and Android 13+ POST_NOTIFICATIONS.
 */
export async function checkAppPermission(type: AppPermissionType): Promise<PermissionState> {
  try {
    if (type === 'notifications') {
      const { status } = await checkNotifications();
      return mapStatus(status);
    }

    if (type === 'location' && Platform.OS === 'android') {
      const [fineStatus, coarseStatus] = await Promise.all([
        check(PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION),
        check(PERMISSIONS.ANDROID.ACCESS_COARSE_LOCATION),
      ]);
      if (fineStatus === RESULTS.GRANTED || coarseStatus === RESULTS.GRANTED) {
        return 'granted';
      }
      if (fineStatus === RESULTS.BLOCKED && coarseStatus === RESULTS.BLOCKED) {
        return 'blocked';
      }
      return mapStatus(fineStatus);
    }

    const permission = getPlatformPermission(type);
    if (!permission) return 'unavailable';
    const status = await check(permission);
    return mapStatus(status);
  } catch {
    return 'unavailable';
  }
}

export async function checkAllAppPermissions(): Promise<Record<AppPermissionType, PermissionState>> {
  const [notifications, location, camera] = await Promise.all([
    checkAppPermission('notifications'),
    checkAppPermission('location'),
    checkAppPermission('camera'),
  ]);
  return { notifications, location, camera };
}

/**
 * Requests a runtime permission safely.
 * - Deduplicates concurrent requests for the same permission.
 * - Skips native dialog if already granted or permanently blocked.
 * - Records that the permission was requested in persistent storage.
 */
export async function requestAppPermission(type: AppPermissionType): Promise<PermissionState> {
  const existing = inFlightRequests.get(type);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<PermissionState> => {
    try {
      const current = await checkAppPermission(type);
      if (isPermissionGranted(current) || current === 'blocked' || current === 'unavailable') {
        return current;
      }

      await permissionStorage.markAsked(type).catch(() => {});

      if (type === 'notifications') {
        const { status } = await requestNotifications(['alert', 'sound', 'badge']);
        return mapStatus(status);
      }

      const permission = getPlatformPermission(type);
      if (!permission) return 'unavailable';

      const status = await request(permission);
      if (type === 'location' && Platform.OS === 'android' && status !== RESULTS.GRANTED) {
        // On Android 12+, the user may grant Approximate (coarse) instead of Precise (fine) location.
        const coarseStatus = await check(PERMISSIONS.ANDROID.ACCESS_COARSE_LOCATION);
        if (coarseStatus === RESULTS.GRANTED) {
          return 'granted';
        }
      }
      return mapStatus(status);
    } catch {
      return 'unavailable';
    } finally {
      inFlightRequests.delete(type);
    }
  })();

  inFlightRequests.set(type, task);
  return task;
}

export async function openAppPermissionSettings(): Promise<void> {
  try {
    await openSettings();
  } catch {
    await Linking.openSettings().catch(() => {});
  }
}

export function showPermissionRationaleAlert(
  type: AppPermissionType,
  status: PermissionState,
  onRetry?: () => void,
): void {
  const copy = PERMISSION_COPY[type];
  const isBlocked = status === 'blocked';

  if (isBlocked) {
    Alert.alert(copy.rationaleTitle, copy.blockedMessage, [
      { text: 'Not Now', style: 'cancel' },
      {
        text: 'Open Settings',
        onPress: () => {
          openAppPermissionSettings().catch(() => {});
        },
      },
    ]);
    return;
  }

  const buttons = [
    { text: 'Not Now', style: 'cancel' as const },
    {
      text: 'Open Settings',
      onPress: () => {
        openAppPermissionSettings().catch(() => {});
      },
    },
  ];

  if (onRetry) {
    buttons.push({
      text: 'Allow',
      onPress: onRetry,
    });
  }

  Alert.alert(copy.rationaleTitle, copy.rationaleMessage, buttons);
}

/**
 * Just-in-time permission guard for Camera, Location, or Notification actions.
 * Requests the native dialog when needed and shows a friendly explanation +
 * Open Settings option if denied or permanently denied.
 */
export async function ensurePermissionWithRationale(
  type: AppPermissionType,
  options?: { showAlertOnDeny?: boolean },
): Promise<boolean> {
  const showAlert = options?.showAlertOnDeny ?? true;
  const current = await checkAppPermission(type);

  if (isPermissionGranted(current)) {
    return true;
  }

  if (current === 'blocked') {
    if (showAlert) {
      showPermissionRationaleAlert(type, 'blocked');
    }
    return false;
  }

  if (current === 'unavailable') {
    return false;
  }

  const next = await requestAppPermission(type);
  if (isPermissionGranted(next)) {
    return true;
  }

  if (showAlert) {
    showPermissionRationaleAlert(type, next);
  }
  return false;
}

export function ensureCameraPermission(options?: { showAlertOnDeny?: boolean }): Promise<boolean> {
  return ensurePermissionWithRationale('camera', options);
}

export function ensureLocationPermission(options?: { showAlertOnDeny?: boolean }): Promise<boolean> {
  return ensurePermissionWithRationale('location', options);
}

export function ensureNotificationPermission(options?: { showAlertOnDeny?: boolean }): Promise<boolean> {
  return ensurePermissionWithRationale('notifications', options);
}
