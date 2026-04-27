const { withAndroidManifest, withAppBuildGradle } = require('@expo/config-plugins');

/**
 * Config plugin to dynamically set the API URL for deep linking
 */
const withDynamicApiUrl = (config) => {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL || 'https://mern-native-ecom-2026-reduxtoolkit-ve2y.onrender.com';
  
  // Parse the URL to extract host
  let host = 'mern-native-ecom-2026-reduxtoolkit-ve2y.onrender.com';
  try {
    const url = new URL(apiUrl);
    host = url.host;
  } catch (e) {
    console.warn('Invalid EXPO_PUBLIC_API_URL, using default host');
  }

  // First, add manifest placeholder to build.gradle
  config = withAppBuildGradle(config, (config) => {
    const buildGradle = config.modResults.contents;
    
    // Check if manifestPlaceholders already exists
    if (buildGradle.includes('manifestPlaceholders')) {
      // Update existing manifestPlaceholders
      const updated = buildGradle.replace(
        /manifestPlaceholders\s*=\s*\[([^\]]*)\]/,
        (match, contents) => {
          if (contents.includes('EXPO_PUBLIC_API_URL_HOST')) {
            return match; // Already has it
          }
          return `manifestPlaceholders = [${contents.trim()}, EXPO_PUBLIC_API_URL_HOST: "${host}"]`;
        }
      );
      config.modResults.contents = updated;
    } else {
      // Add manifestPlaceholders after versionName
      const updated = buildGradle.replace(
        /(versionName\s+"[^"]*")/,
        `$1\n\n        // Manifest placeholder for deep linking\n        manifestPlaceholders = [EXPO_PUBLIC_API_URL_HOST: "${host}"]`
      );
      config.modResults.contents = updated;
    }
    
    return config;
  });

  // Then, update AndroidManifest to use the placeholder value directly
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults;
    
    // Find and update the intent filter for reset-password
    if (manifest.application && manifest.application[0]) {
      const activity = manifest.application[0].activity?.find(
        (a) => a.$['android:name'] === '.MainActivity'
      );
      
      if (activity && activity['intent-filter']) {
        const intentFilter = activity['intent-filter'].find(
          (filter) => filter.data && filter.data.some((d) => d.$['android:pathPrefix'] === '/reset-password')
        );
        
        if (intentFilter && intentFilter.data) {
          const dataElement = intentFilter.data.find(
            (d) => d.$['android:pathPrefix'] === '/reset-password'
          );
          if (dataElement) {
            // Set host directly to the value (not placeholder)
            dataElement.$['android:host'] = host;
          }
        }
      }
    }
    
    return config;
  });
};

module.exports = withDynamicApiUrl;
