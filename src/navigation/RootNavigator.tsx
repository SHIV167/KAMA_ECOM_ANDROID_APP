import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { Animated, Easing, Text, View, Linking } from 'react-native';
import { useURL } from 'expo-linking';
import { LinearGradient } from 'expo-linear-gradient';
import type { AppDispatch, RootState } from '../store';
import { clearJustLoggedIn, clearDiscountModal, fetchCurrentUser } from '../store/slices/authSlice';
import Toast from 'react-native-toast-message';
import DiscountModal from '../components/DiscountModal';
import LoginScreen from '../screens/LoginScreen';
import AppointmentsScreen from '../screens/AppointmentsScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/ResetPasswordScreen';
import FacebookAuthScreen from '../screens/FacebookAuthScreen';
import MainTabs from './MainTabs';
import CategoryProductsScreen from '../screens/CategoryProductsScreen';
import CollectionProductsScreen from '../screens/CollectionProductsScreen';
import ProductDetailsScreen from '../screens/ProductDetailsScreen';
import BlogDetailsScreen from '../screens/BlogDetailsScreen';
import BlogsScreen from '../screens/BlogsScreen';
import SearchScreen from '../screens/SearchScreen';
import CheckoutScreen from '../screens/CheckoutScreen';
import RazorpayPaymentScreen from '../screens/RazorpayPaymentScreen';
import ThankYouScreen from '../screens/ThankYouScreen';
import NotFoundScreen from '../screens/NotFoundScreen';
import SpinWebScreen from '../screens/SpinWebScreen';
import CartScreen from '../screens/CartScreen';
import ContactScreen from '../screens/ContactScreen';
import CareersScreen from '../screens/CareersScreen';
import StoreLocatorScreen from '../screens/StoreLocatorScreen';
import OrderDetailsScreen from '../screens/OrderDetailsScreen';
import TrackOrderScreen from '../screens/TrackOrderScreen';
import BookAppointmentScreen from '../screens/BookAppointmentScreen';
import EGiftCardsScreen from '../screens/EGiftCardsScreen';
import GiftCardCheckoutScreen from '../screens/GiftCardCheckoutScreen';
import GiftCardRazorpayPaymentScreen from '../screens/GiftCardRazorpayPaymentScreen';
import GiftCardThankYouScreen from '../screens/GiftCardThankYouScreen';
import LiveChatScreen from '../screens/LiveChatScreen';

export type RootStackParamList = {
  Login: undefined;
  ForgotPassword: undefined;
  ResetPassword: undefined;
  FacebookAuth: undefined;
  Main: undefined;
  Cart: undefined;
  Contact: undefined;
  Careers: undefined;
  StoreLocator: undefined;
  Blogs: undefined;
  LiveChat: undefined;
  CategoryProducts: { slug: string };
  CollectionProducts: { slug: string };
  ProductDetails: { idOrSlug: string };
  BlogDetails: { slug: string };
  Search: undefined;
  Checkout: undefined;
  SpinWeb: { campaignId: string };
  RazorpayPayment: {
    keyId: string;
    orderId: string;
    amount: number;
    currency: string;
    pendingOrderPayload: any;
  };
  EGiftCards: undefined;
  GiftCardCheckout: undefined;
  GiftCardRazorpayPayment: {
    keyId: string;
    orderId: string;
    amount: number;
    currency: string;
    preferredPaymentMethod?: 'upi' | 'card' | 'prepaid';
    dbOrderId?: string;
  };
  GiftCardThankYou: { id: string };
  ThankYou: { orderId: string };
  OrderDetails: { orderId: string };
  TrackOrder: { orderId: string };
  Appointments: undefined;
  BookAppointment: undefined;
  NotFound: undefined;
  [key: string]: undefined | object; // Allow any other route names
};

const Stack = createNativeStackNavigator<RootStackParamList>();

function InitializingScreen() {
  const pulse = useRef(new Animated.Value(0)).current;
  const rotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 900,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );

    const rotateAnim = Animated.loop(
      Animated.timing(rotate, {
        toValue: 1,
        duration: 1400,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    pulseAnim.start();
    rotateAnim.start();

    return () => {
      pulseAnim.stop();
      rotateAnim.stop();
    };
  }, [pulse, rotate]);

  const ringScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 1.2],
  });

  const ringOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.25, 0.7],
  });

  const spinnerRotation = useMemo(
    () =>
      rotate.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
      }),
    [rotate]
  );

  return (
    <LinearGradient
      colors={['#fff7ed', '#ffffff', '#f5f3ff']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          style={{
            position: 'absolute',
            width: 148,
            height: 148,
            borderRadius: 74,
            borderWidth: 2,
            borderColor: 'rgba(173, 49, 50, 0.18)',
            transform: [{ scale: ringScale }],
            opacity: ringOpacity,
          }}
        />

        <View
          style={{
            width: 120,
            height: 120,
            borderRadius: 60,
            backgroundColor: '#ffffff',
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000000',
            shadowOpacity: 0.08,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 8 },
            elevation: 6,
          }}
        >
          <Animated.View
            style={{
              width: 74,
              height: 74,
              borderRadius: 37,
              borderWidth: 3,
              borderTopColor: '#ad3132',
              borderRightColor: 'rgba(173, 49, 50, 0.35)',
              borderBottomColor: 'rgba(173, 49, 50, 0.18)',
              borderLeftColor: 'rgba(173, 49, 50, 0.35)',
              transform: [{ rotate: spinnerRotation }],
            }}
          />
          <View
            style={{
              position: 'absolute',
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: '#ad3132',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#ffffff', fontWeight: '800', letterSpacing: 1 }}>KA</Text>
          </View>
        </View>
      </View>

      <View style={{ marginTop: 28, alignItems: 'center', paddingHorizontal: 22 }}>
        <Text style={{ color: '#18181b', fontSize: 16, fontWeight: '800' }}>Getting things ready</Text>
        <Text style={{ marginTop: 6, color: '#52525b', fontSize: 13, fontWeight: '600', textAlign: 'center' }}>
          Please wait....
        </Text>
      </View>
    </LinearGradient>
  );
}

export default function RootNavigator() {
  const dispatch = useDispatch<AppDispatch>();
  const navigation = useNavigation<any>();
  const { isAuthenticated, user, justLoggedIn, showDiscountModal } = useSelector((s: RootState) => s.auth);
  const [isInitializingSession, setIsInitializingSession] = useState(true);

  // Get the initial URL that opened the app
  const initialUrl = useURL();

  // Handle deep links
  useEffect(() => {
    const handleDeepLink = (url: string | null) => {
      if (!url) return;
      
      console.log('[DeepLink] Received URL:', url);
      
      // Parse the URL
      try {
        const urlObj = new URL(url);
        const scheme = urlObj.protocol.replace(':', '');
        const host = urlObj.hostname;
        const path = urlObj.pathname;
        const params = urlObj.searchParams;

        // Handle shivayurveda://reset-password?token=xxx
        if (scheme === 'shivayurveda' && host === 'reset-password') {
          const token = params.get('token');
          if (token) {
            // Navigate to ResetPassword screen with token
            setTimeout(() => {
              navigation.navigate('ResetPassword', { token });
            }, 500);
          }
        }
        // Handle shivayurveda://reset-password/token (alternative format)
        else if (scheme === 'shivayurveda' && path.startsWith('/reset-password')) {
          const token = params.get('token');
          if (token) {
            setTimeout(() => {
              navigation.navigate('ResetPassword', { token });
            }, 500);
          }
        }
        // Handle https deep links (for App Links)
        else if (scheme === 'https' && path.includes('/reset-password')) {
          const token = params.get('token');
          if (token) {
            setTimeout(() => {
              navigation.navigate('ResetPassword', { token });
            }, 500);
          }
        }
      } catch (e) {
        console.warn('[DeepLink] Failed to parse URL:', url, e);
      }
    };

    // Handle initial URL
    handleDeepLink(initialUrl);

    // Listen for incoming URLs while app is running
    const subscription = Linking.addEventListener('url', (event) => {
      handleDeepLink(event.url);
    });

    return () => {
      subscription.remove();
    };
  }, [initialUrl, navigation]);

  useEffect(() => {
    dispatch(fetchCurrentUser())
      .unwrap()
      .catch(() => undefined)
      .finally(() => setIsInitializingSession(false));
  }, [dispatch]);

  useEffect(() => {
    if (isAuthenticated && justLoggedIn) {
      Toast.show({
        type: 'success',
        text1: 'Welcome to our store!',
        text2: `Hello ${user?.name || 'there'}! Happy shopping.`,
        position: 'bottom',
        visibilityTime: 4000,
        autoHide: true,
        bottomOffset: 100,
      });

      dispatch(clearJustLoggedIn());
    }
  }, [dispatch, isAuthenticated, justLoggedIn, user]);

  if (isInitializingSession) {
    return <InitializingScreen />;
  }

  return (
    <>
      <Stack.Navigator
        initialRouteName={isAuthenticated ? 'Main' : 'Login'}
        screenOptions={{
          headerShown: false,
        }}
      >
        {isAuthenticated ? (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen name="Cart" component={CartScreen} />
            <Stack.Screen name="Contact" component={ContactScreen} />
            <Stack.Screen name="Careers" component={CareersScreen} />
            <Stack.Screen name="StoreLocator" component={StoreLocatorScreen} />
            <Stack.Screen name="Blogs" component={BlogsScreen} />
            <Stack.Screen name="LiveChat" component={LiveChatScreen} />
            <Stack.Screen name="CategoryProducts" component={CategoryProductsScreen} options={{ headerShown: true }} />
            <Stack.Screen name="CollectionProducts" component={CollectionProductsScreen} options={{ headerShown: true }} />
            <Stack.Screen name="ProductDetails" component={ProductDetailsScreen} />
            <Stack.Screen name="BlogDetails" component={BlogDetailsScreen} />
            <Stack.Screen name="Search" component={SearchScreen} />
            <Stack.Screen name="Checkout" component={CheckoutScreen} />
            <Stack.Screen name="SpinWeb" component={SpinWebScreen} />
            <Stack.Screen name="RazorpayPayment" component={RazorpayPaymentScreen} />
            <Stack.Screen name="EGiftCards" component={EGiftCardsScreen} />
            <Stack.Screen name="GiftCardCheckout" component={GiftCardCheckoutScreen} />
            <Stack.Screen name="GiftCardRazorpayPayment" component={GiftCardRazorpayPaymentScreen} />
            <Stack.Screen name="GiftCardThankYou" component={GiftCardThankYouScreen} />
            <Stack.Screen name="ThankYou" component={ThankYouScreen} />
            <Stack.Screen name="OrderDetails" component={OrderDetailsScreen} />
            <Stack.Screen name="TrackOrder" component={TrackOrderScreen} />
            <Stack.Screen name="Appointments" component={AppointmentsScreen} />
            <Stack.Screen name="BookAppointment" component={BookAppointmentScreen} />
            <Stack.Screen name="NotFound" component={NotFoundScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
            <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
            <Stack.Screen name="FacebookAuth" component={FacebookAuthScreen} />
            <Stack.Screen name="Blogs" component={BlogsScreen} />
            <Stack.Screen name="LiveChat" component={LiveChatScreen} />
            <Stack.Screen name="Appointments" component={AppointmentsScreen} />
            <Stack.Screen name="BookAppointment" component={BookAppointmentScreen} />
            <Stack.Screen name="NotFound" component={NotFoundScreen} />
          </>
        )}
      </Stack.Navigator>
      
      {/* Discount Modal for new user registration */}
      <DiscountModal
        visible={showDiscountModal}
        onClose={() => dispatch(clearDiscountModal())}
        couponCode="WELCOME10"
      />
    </>
  );
}
