module.exports = ({ config }) => {
  const existingPlugins = Array.isArray(config.plugins) ? config.plugins : [];
  const withVideo = existingPlugins.includes('expo-video') ? existingPlugins : [...existingPlugins, 'expo-video'];
  const withWebBrowser = withVideo.includes('expo-web-browser') ? withVideo : [...withVideo, 'expo-web-browser'];
  const withFirebase = withWebBrowser.includes('@react-native-firebase/app') ? withWebBrowser : [...withWebBrowser, '@react-native-firebase/app'];

  return {
    ...config,
    plugins: withFirebase,
    extra: {
      ...(config.extra || {}),
      eas: {
        ...((config.extra && config.extra.eas) || {}),
        projectId: 'b8293c7d-d529-4943-a6e9-da7d3e16b3e9',
      },
      EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
    },
  };
};
