import Config from 'react-native-config';

/** The only file allowed to read react-native-config directly. */
export const env = {
  API_BASE_URL: (Config.API_BASE_URL ?? 'https://shopadams.in/api').replace(/\/+$/, ''),
  RAZORPAY_KEY_ID: Config.RAZORPAY_KEY_ID || 'rzp_test_Tu4wKsZYsSCs4f',
  GOOGLE_WEB_CLIENT_ID: Config.GOOGLE_WEB_CLIENT_ID || '1071658443475-pigle4gt253g7i6stffedg14e6tv2ru3.apps.googleusercontent.com',
};
