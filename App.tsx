import './src/styles/global.css';
import React, { useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, NavigationState } from '@react-navigation/native';
import { QueryClientProvider } from '@tanstack/react-query';
import { Provider, useSelector } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as NavigationBar from 'expo-navigation-bar';
import { Platform, View, ActivityIndicator } from 'react-native';
import Toast from 'react-native-toast-message';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import RootNavigator from './src/navigation/RootNavigator';
import { queryClient, prefetchHelpers } from './src/lib/queryClient';
import { store } from './src/store';
import { registerForPushNotificationsAsync, setupNotificationHandlers } from './src/utils/pushNotifications';
import type { RootState } from './src/store';
import { initializeAnalytics } from './src/utils/analytics';
import { loadPersistedCart, savePersistedCart } from './src/lib/cartPersistence';
import { setItems } from './src/store/slices/cartSlice';
import FreeProductAutoManager from './src/components/FreeProductAutoManager';

// Safe Crashlytics init — skip if native module isn't linked
(() => {
  try {
    const crashlytics = require('@react-native-firebase/crashlytics').default;
    if (crashlytics && typeof crashlytics === 'function') {
      crashlytics().setCrashlyticsCollectionEnabled(true);
      console.log('[Crashlytics] Initialized');
    }
  } catch {
    console.warn('[Crashlytics] Native module not available, skipping');
  }
})();

// Navigation state persistence key
const NAVIGATION_STATE_KEY = 'navigation_state_v1';

// Load navigation state from storage
async function loadNavigationState(): Promise<NavigationState | undefined> {
  try {
    const savedState = await SecureStore.getItemAsync(NAVIGATION_STATE_KEY);
    if (savedState) {
      return JSON.parse(savedState);
    }
  } catch (error) {
    console.warn('[Navigation] Failed to load state:', error);
  }
  return undefined;
}

// Save navigation state to storage
async function saveNavigationState(state: NavigationState | undefined): Promise<void> {
  if (!state) return;
  try {
    await SecureStore.setItemAsync(NAVIGATION_STATE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('[Navigation] Failed to save state:', error);
  }
}

// Inner component that uses useSelector - must be inside Provider
function InnerApp() {
  const navigationRef = useRef<any>(null);
  const user = useSelector((s: RootState) => s.auth.user);
  const cartItems = useSelector((s: RootState) => s.cart.items);
  const [isReady, setIsReady] = useState(false);
  const [initialState, setInitialState] = useState<NavigationState | undefined>();

  // Initialize Analytics on app start
  useEffect(() => {
    initializeAnalytics();
  }, []);

  // Prefetch home data on app start for super speed
  useEffect(() => {
    const prefetch = async () => {
      try {
        // Prefetch critical data in parallel
        await prefetchHelpers.prefetchHomeData();
        console.log('[App] Home data prefetched');
      } catch (error) {
        console.warn('[App] Prefetch failed:', error);
      }
    };
    prefetch();
  }, []);

  // Load navigation state on mount
  useEffect(() => {
    const init = async () => {
      try {
        const state = await loadNavigationState();
        setInitialState(state);

        const persistedCart = await loadPersistedCart();
        store.dispatch(setItems({ items: persistedCart }));
      } catch (error) {
        console.warn('[App] Failed to load navigation state:', error);
      } finally {
        setIsReady(true);
      }
    };
    init();
  }, []);

  // Setup push notifications
  useEffect(() => {
    const setupPush = async () => {
      if (!user) return;
      
      const token = await registerForPushNotificationsAsync();
      if (token) {
        console.log('[Push] Registered successfully:', token);
      }
    };
    
    setupPush();
  }, [user]);

  // Persist cart for guest + logged-in users (prevents cart disappearing between sessions)
  useEffect(() => {
    savePersistedCart(cartItems);
  }, [cartItems]);

  // Handle incoming notifications
  useEffect(() => {
    const cleanup = setupNotificationHandlers(
      (notification) => {
        console.log('[Push] Notification received:', notification.request.content);
        Toast.show({
          type: 'info',
          text1: notification.request.content.title || 'Notification',
          text2: notification.request.content.body || '',
        });
      },
      (response) => {
        console.log('[Push] Notification tapped:', response.notification.request.content.data);
        // Handle navigation based on notification data
        const data = response.notification.request.content.data;
        if (data?.orderId) {
          // Navigate to order details
          navigationRef.current?.navigate('OrderDetails', { orderId: data.orderId });
        } else if (data?.productId) {
          navigationRef.current?.navigate('ProductDetails', { productId: data.productId });
        }
      }
    );
    
    return cleanup;
  }, []);

  useEffect(() => {
    if (Platform.OS === 'android') {
      NavigationBar.setButtonStyleAsync('light');

      // These APIs are not supported when edge-to-edge is enabled in app.json.
      // Guard them to avoid noisy runtime warnings.
      try {
        NavigationBar.setBackgroundColorAsync('#ad3132');
      } catch {}

      try {
        NavigationBar.setBehaviorAsync('inset-swipe');
      } catch {}
    }
  }, []);

  // Show loading while restoring navigation state
  if (!isReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#faf8f5' }}>
        <ActivityIndicator size="large" color="#8B4513" />
      </View>
    );
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      initialState={initialState}
      onStateChange={saveNavigationState}
      linking={{
        prefixes: [
          Linking.createURL('/'),
          'shivayurveda://',
          process.env.EXPO_PUBLIC_API_URL || 'https://mern-native-ecom-2026-reduxtoolkit-vjqd.onrender.com',
        ],
        config: {
          screens: {
            ResetPassword: {
              path: 'reset-password',
              parse: {
                token: (token: string) => String(token),
              },
            },
          },
        },
      }}
    >
      <RootNavigator />
      <StatusBar style="light" backgroundColor="#ad3132" translucent={false} />
    </NavigationContainer>
  );
}


export default function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <SafeAreaProvider>
          <InnerApp />
          <FreeProductAutoManager />
          <View
            pointerEvents="box-none"
            style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 99999, elevation: 99999 }}
          >
            <Toast topOffset={64} bottomOffset={140} />
          </View>
        </SafeAreaProvider>
      </QueryClientProvider>
    </Provider>
  );
}
