import React, { useRef, useState } from 'react';
import { View, Text, ActivityIndicator, Pressable, Alert } from 'react-native';
import { WebView } from 'react-native-webview';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { facebookLoginUser } from '../store/slices/authSlice';
import type { AppDispatch } from '../store';

export default function FacebookAuthScreen() {
  const navigation = useNavigation();
  const dispatch = useDispatch<AppDispatch>();
  const webViewRef = useRef<WebView>(null);
  const [isLoading, setIsLoading] = useState(true);

  const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL;
  
  // Facebook OAuth URL - starts the OAuth flow
  const facebookAuthUrl = `${apiBaseUrl}/api/auth/facebook`;

  // Handle navigation state changes to detect callback
  const onNavigationStateChange = (navState: any) => {
    const { url } = navState;
    
    // Check if this is a callback URL with auth token
    if (url && url.includes('auth_success=true')) {
      // Extract token from URL
      const urlObj = new URL(url);
      const token = urlObj.searchParams.get('token');
      
      if (token) {
        // Dispatch login with token
        dispatch(facebookLoginUser({ token }) as any);
        navigation.goBack();
      }
    }
    
    // Check for auth error
    if (url && url.includes('auth_error=')) {
      const urlObj = new URL(url);
      const error = urlObj.searchParams.get('auth_error') || 'Facebook login failed';
      Alert.alert('Login Failed', decodeURIComponent(error));
      navigation.goBack();
    }
  };

  // Handle messages from WebView
  const onMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'auth_success' && data.token) {
        dispatch(facebookLoginUser({ token: data.token }) as any);
        navigation.goBack();
      } else if (data.type === 'auth_error') {
        Alert.alert('Login Failed', data.error || 'Facebook login failed');
        navigation.goBack();
      }
    } catch (e) {
      // Not JSON, ignore
    }
  };

  const injectedJavaScript = `
    // Monitor for token in localStorage or cookies
    (function() {
      const checkAuth = setInterval(() => {
        // Check URL for success parameters
        if (window.location.href.includes('auth_success=true')) {
          const url = new URL(window.location.href);
          const token = url.searchParams.get('token');
          if (token) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'auth_success', token }));
            clearInterval(checkAuth);
          }
        }
        
        // Check for error
        if (window.location.href.includes('auth_error=')) {
          const url = new URL(window.location.href);
          const error = url.searchParams.get('auth_error');
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'auth_error', error }));
          clearInterval(checkAuth);
        }
      }, 500);
    })();
    true;
  `;

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="flex-row items-center px-4 py-3 border-b border-zinc-200">
        <Pressable onPress={() => navigation.goBack()} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Ionicons name="close" size={24} color="#3f3f46" />
        </Pressable>
        <Text className="flex-1 text-center text-lg font-semibold text-zinc-900 mr-8">
          Facebook Login
        </Text>
      </View>

      {isLoading && (
        <View className="absolute top-16 left-0 right-0 items-center py-4 bg-zinc-100 z-10">
          <ActivityIndicator color="#1877f2" />
          <Text className="text-zinc-600 mt-2">Connecting to Facebook...</Text>
        </View>
      )}

      <WebView
        ref={webViewRef}
        source={{ uri: facebookAuthUrl }}
        onNavigationStateChange={onNavigationStateChange}
        onMessage={onMessage}
        injectedJavaScript={injectedJavaScript}
        onLoadStart={() => setIsLoading(true)}
        onLoadEnd={() => setIsLoading(false)}
        startInLoadingState={true}
        renderLoading={() => (
          <View className="flex-1 items-center justify-center bg-white">
            <ActivityIndicator size="large" color="#1877f2" />
          </View>
        )}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        sharedCookiesEnabled={true}
        thirdPartyCookiesEnabled={true}
      />
    </SafeAreaView>
  );
}
