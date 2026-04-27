const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// NativeWind 2.x doesn't need metro plugin - it works via babel
module.exports = config;
