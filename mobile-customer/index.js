/**
 * @format
 */

import 'react-native-gesture-handler';
import { AppRegistry } from 'react-native';
import { getApps } from '@react-native-firebase/app';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import App from './App';
import { name as appName } from './app.json';

// Must be registered outside component tree so background/killed-app FCM pushes are handled.
try {
  if (getApps().length > 0) {
    setBackgroundMessageHandler(getMessaging(), async (_remoteMessage) => {});
  }
} catch {
  // Ignore when google-services.json is not yet present.
}

AppRegistry.registerComponent(appName, () => App);
