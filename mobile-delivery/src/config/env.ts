import Config from 'react-native-config';

/**
 * The only file allowed to read react-native-config directly — everything
 * else should import `env` from here so there's one place to change if the
 * env-loading mechanism ever changes.
 */
export const env = {
  API_BASE_URL: (Config.API_BASE_URL ?? 'http://10.0.2.2:8080/api').replace(/\/+$/, ''),
};
