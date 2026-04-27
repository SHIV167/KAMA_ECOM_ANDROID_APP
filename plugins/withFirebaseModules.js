const { withProjectBuildGradle } = require('@expo/config-plugins');

/**
 * Config plugin to ensure Firebase modules are properly linked
 */
const withFirebaseModules = (config) => {
  // Ensure the Google Services plugin is applied
  return withProjectBuildGradle(config, (config) => {
    const buildGradle = config.modResults.contents;
    
    // Check if google-services plugin is already applied
    if (!buildGradle.includes('com.google.gms:google-services')) {
      // Add the classpath for google-services plugin
      const updated = buildGradle.replace(
        /(dependencies\s*\{)/,
        `$1\n        classpath 'com.google.gms:google-services:4.4.1'`
      );
      config.modResults.contents = updated;
    }
    
    return config;
  });
};

module.exports = withFirebaseModules;
