import Config from 'react-native-config';

/** The only file allowed to read react-native-config directly. */
export const env = {
  API_BASE_URL: (Config.API_BASE_URL || 'https://dev.shopadams.in/api').replace(/\/+$/, ''),
  RAZORPAY_KEY_ID: Config.RAZORPAY_KEY_ID || 'rzp_test_Tu4wKsZYsSCs4f',
  GOOGLE_WEB_CLIENT_ID: Config.GOOGLE_WEB_CLIENT_ID || '139043764528-703jqi8ciil5p15vu61pn4ajlhsfvk8k.apps.googleusercontent.com',
};
