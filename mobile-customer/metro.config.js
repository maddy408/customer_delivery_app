const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const defaultConfig = getDefaultConfig(__dirname);

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  resolver: {
    blockList: [
      ...(Array.isArray(defaultConfig.resolver?.blockList)
        ? defaultConfig.resolver.blockList
        : defaultConfig.resolver?.blockList
          ? [defaultConfig.resolver.blockList]
          : []),
      /[/\\]\.cxx[/\\].*/,
      /[/\\]CMakeFiles[/\\].*/,
      /[/\\]CMakeTmp[/\\].*/,
      /[/\\]android[/\\](?:\.gradle|build|app[/\\]build)[/\\].*/,
    ],
  },
};

module.exports = mergeConfig(defaultConfig, config);
