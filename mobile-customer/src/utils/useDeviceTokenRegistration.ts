import { useEffect } from 'react';
import { Platform } from 'react-native';
import { getApps } from '@react-native-firebase/app';
import { AuthorizationStatus, getMessaging, getToken, onTokenRefresh, requestPermission } from '@react-native-firebase/messaging';
import { registerDeviceToken } from '../api/deviceToken';
import { useAuth } from '../store/AuthContext';
import { checkAppPermission, isPermissionGranted, requestAppPermission } from './permissions';
import { permissionStorage } from './storage';

/**
 * Registers this device's FCM token with the backend whenever the customer
 * is logged in — mirrors the storefront's web-push flow but using
 * @react-native-firebase/messaging's native token instead of a VAPID key.
 * Requires google-services.json / GoogleService-Info.plist to be added by
 * the integrator (see README) — without them this silently no-ops.
 */
export function useDeviceTokenRegistration() {
  const { isLoggedIn } = useAuth();

  useEffect(() => {
    if (!isLoggedIn) return;
    if (getApps().length === 0) return;

    let cancelled = false;
    let unsubscribeTokenRefresh: (() => void) | undefined;

    try {
      const messaging = getMessaging();

      (async () => {
        try {
          if (Platform.OS === 'android') {
            let status = await checkAppPermission('notifications');
            if (!isPermissionGranted(status)) {
              const alreadyAsked = await permissionStorage.hasAsked('notifications');
              if (!alreadyAsked && status === 'denied') {
                status = await requestAppPermission('notifications');
              }
            }
            if (!isPermissionGranted(status) || cancelled) return;
          } else {
            const authStatus = await requestPermission(messaging);
            const enabled = authStatus === AuthorizationStatus.AUTHORIZED || authStatus === AuthorizationStatus.PROVISIONAL;
            if (!enabled || cancelled) return;
          }

          const token = await getToken(messaging);
          if (token && !cancelled) {
            await registerDeviceToken(token);
          }
        } catch {
          // Firebase not configured yet (no google-services.json) — non-fatal, app still works without push.
        }
      })();

      unsubscribeTokenRefresh = onTokenRefresh(messaging, (token: string) => {
        registerDeviceToken(token).catch(() => {});
      });
    } catch {
      // Non-fatal: missing default Firebase app must never crash on login or reopen.
    }

    return () => {
      cancelled = true;
      unsubscribeTokenRefresh?.();
    };
  }, [isLoggedIn]);
}
