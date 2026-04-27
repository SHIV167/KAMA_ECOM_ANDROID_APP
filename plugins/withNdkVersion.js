const { withAppBuildGradle, withGradleProperties } = require('@expo/config-plugins');

const NDK_VERSION = '26.1.10909125';

/**
 * Config plugin to set NDK version for local Windows builds.
 * Fixes C++ STL incompatibility with React Native New Architecture.
 */
module.exports = function withNdkVersion(config) {
  // Modify app/build.gradle to override ndkVersion
  config = withAppBuildGradle(config, (config) => {
    if (config.modResults.contents.includes('ndkVersion rootProject.ext.ndkVersion')) {
      config.modResults.contents = config.modResults.contents.replace(
        /ndkVersion rootProject\.ext\.ndkVersion/g,
        `ndkVersion "${NDK_VERSION}"`
      );
    } else if (!config.modResults.contents.includes(`ndkVersion "${NDK_VERSION}"`)) {
      // If no ndkVersion line exists, add it in the android block
      config.modResults.contents = config.modResults.contents.replace(
        /android\s*{/,
        `android {\n    ndkVersion "${NDK_VERSION}"`
      );
    }
    return config;
  });

  // Also set in gradle.properties for native modules
  config = withGradleProperties(config, (config) => {
    // Remove existing ndkVersion property if present
    config.modResults = config.modResults.filter(
      (item) => !(item.type === 'property' && item.key === 'android.ndkVersion')
    );
    config.modResults.push({
      type: 'property',
      key: 'android.ndkVersion',
      value: NDK_VERSION,
    });
    return config;
  });

  return config;
};
