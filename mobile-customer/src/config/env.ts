import Config from 'react-native-config';

/** The only file allowed to read react-native-config directly. */
export const env = {
  API_BASE_URL: (Config.API_BASE_URL ?? 'http://10.0.2.2:8080/api').replace(/\/+$/, ''),
  RAZORPAY_KEY_ID: Config.RAZORPAY_KEY_ID ?? '',
  GOOGLE_WEB_CLIENT_ID: Config.GOOGLE_WEB_CLIENT_ID ?? '',
};
