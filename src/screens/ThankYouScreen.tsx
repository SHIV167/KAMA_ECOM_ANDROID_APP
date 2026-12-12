import { useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Image,
  Pressable,
  Text,
  View,
} from 'react-native';
import { ScrollView } from '../components/UniversalScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';
import SafeBottomBar from '../components/SafeBottomBar';
import { recordError, trackThankYou } from '../lib/crashlyticsHelper';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

type Address = {
  fullName?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
};

type OrderItem = {
  id: string;
  productId: string;
  quantity: number;
  price: number;
  product?: {
    _id: string;
    name: string;
    images?: string[];
  };
};

type Order = {
  id: string;
  orderNumber?: string;
  userId?: string;
  status?: string;
  totalAmount?: number;
  shippingAddress?: Address | string;
  billingAddress?: Address | string;
  paymentMethod?: string;
  paymentStatus?: string;
  createdAt?: string;
  discountAmount?: number;
  taxAmount?: number;
  shippingAmount?: number;
  couponCode?: string | null;
};

type OrderResponse = {
  order?: Order & { items?: OrderItem[] };
  items?: OrderItem[];
};

function toAbsoluteUrl(input?: any): string | undefined {
  if (!input) return undefined;

  const url = (() => {
    if (typeof input === 'string') return input;
    if (Array.isArray(input)) return input.length ? input[0] : undefined;
    if (typeof input === 'object') {
      if (typeof input.cloud === 'string' && input.cloud) return input.cloud;
      if (typeof input.local === 'string' && input.local) return input.local;
    }
    return undefined;
  })();

  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

function formatINR(amount?: number | string | null): string {
  if (amount === undefined || amount === null) return '';
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(num)) return '';
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

function normalizeAddress(addr: any): Address {
  const empty: Address = {
    fullName: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: '',
  };
  if (!addr) return empty;
  if (typeof addr === 'string') return { ...empty, addressLine1: addr };
  if (typeof addr !== 'object') return empty;

  const fullNameRaw = addr.fullName ?? [addr.name, addr.lastName].filter(Boolean).join(' ');
  const addressLine1Raw = addr.addressLine1 ?? addr.address ?? '';
  const postalCodeRaw = addr.postalCode ?? addr.postal_code ?? addr.pincode ?? addr.zipCode ?? '';

  return {
    fullName: typeof fullNameRaw === 'string' ? fullNameRaw : '',
    addressLine1: typeof addressLine1Raw === 'string' ? addressLine1Raw : '',
    addressLine2: typeof addr.addressLine2 === 'string' ? addr.addressLine2 : '',
    city: typeof addr.city === 'string' ? addr.city : '',
    state: typeof addr.state === 'string' ? addr.state : '',
    postalCode: typeof postalCodeRaw === 'string' || typeof postalCodeRaw === 'number' ? String(postalCodeRaw) : '',
    country: typeof addr.country === 'string' ? addr.country : '',
  };
}

type RouteParams = {
  orderId: string;
};

const GOLD_GRADIENT_COLORS = [
  '#E0C294',
  '#E2C599',
  '#E6CFA7',
  '#EDE0BF',
  '#F7F9E0',
  '#F2EED2',
  '#E1CD9F',
  '#DAC18D',
  '#DBC391',
  '#DDC695',
  '#EBDFBA',
  '#F4EFD2',
  '#F8F7DD',
  '#EEE4C2',
  '#E7D6AE',
  '#E1CB9E',
  '#DDC494',
  '#DBC08F',
  '#DABF8D',
] as const;

// Confetti particle component
const ConfettiParticle = ({ delay, color, startX }: { delay: number; color: string; startX: number }) => {
  const translateY = useRef(new Animated.Value(-20)).current;
  const translateX = useRef(new Animated.Value(startX)).current;
  const rotate = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const duration = 3000 + Math.random() * 2000;
    
    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: SCREEN_HEIGHT + 100,
          duration,
          useNativeDriver: true,
        }),
        Animated.timing(translateX, {
          toValue: startX + (Math.random() - 0.5) * 200,
          duration,
          useNativeDriver: true,
        }),
        Animated.loop(
          Animated.timing(rotate, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          })
        ),
        Animated.sequence([
          Animated.timing(scale, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.delay(duration - 500),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();
  }, []);

  const rotateInterpolate = rotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: -20,
        left: 0,
        width: 10,
        height: 10,
        backgroundColor: color,
        borderRadius: Math.random() > 0.5 ? 5 : 2,
        transform: [
          { translateY },
          { translateX },
          { rotate: rotateInterpolate },
          { scale },
        ],
        opacity,
      }}
    />
  );
};

// Success checkmark animation
const SuccessCheckmark = ({ visible }: { visible: boolean }) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const checkAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.sequence([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 4,
          tension: 100,
          useNativeDriver: true,
        }),
        Animated.timing(checkAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const checkInterpolate = checkAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '0deg'],
  });

  return (
    <Animated.View
      style={{
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#22c55e',
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: scaleAnim }],
        shadowColor: '#22c55e',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
        elevation: 8,
      }}
    >
      <Ionicons name="checkmark-circle" size={40} color="white" />
    </Animated.View>
  );
};

// Fade in animation wrapper
const FadeInView = ({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 500,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 500,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
};

export default function ThankYouScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { orderId } = (route.params || {}) as RouteParams;
  const [showConfetti, setShowConfetti] = useState(true);
  const [showOverlay, setShowOverlay] = useState(true);

  const goToHome = () => navigation.navigate('Main', { screen: 'Home' });

  // Validate orderId before making API call
  const orderIdStr = orderId === null || orderId === undefined ? '' : String(orderId);
  const isValidOrderId = Boolean(orderIdStr && orderIdStr !== 'undefined' && orderIdStr !== 'null' && orderIdStr.trim());

  useEffect(() => {
    if (isValidOrderId) {
      trackThankYou.pageViewed(orderIdStr);
    }
  }, [isValidOrderId, orderIdStr]);

  const { data, isLoading, isError, error, refetch } = useQuery<OrderResponse>({
    queryKey: ['order', orderIdStr],
    queryFn: async () => {
      if (!orderIdStr || orderIdStr === 'undefined' || orderIdStr === 'null') {
        throw new Error('Invalid order ID');
      }
      return apiRequest<OrderResponse>('GET', `/api/orders/${encodeURIComponent(orderIdStr)}`, undefined, { auth: false });
    },
    enabled: isValidOrderId,
    retry: 3,
    retryDelay: 1000,
    staleTime: 0,
  });

  useEffect(() => {
    if (isError && error) {
      recordError(error, 'ThankYouScreen:orderFetch');
    }
  }, [isError, error]);

  // Backend returns order directly (not nested in 'order' property), with items included
  const order = (data as any)?.order ? (data as any).order : (data as any);
  const items = useMemo(() => {
    const raw = (data as any)?.items ?? (order as any)?.items ?? [];
    return Array.isArray(raw) ? raw.filter(Boolean) : [];
  }, [data, order]);
  const shippingAddr = useMemo(() => normalizeAddress((order as any)?.shippingAddress), [order]);

  // Hide confetti and overlay after animation
  useEffect(() => {
    const timer1 = setTimeout(() => setShowConfetti(false), 4000);
    const timer2 = setTimeout(() => setShowOverlay(false), 2500);
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, []);

  // Confetti colors matching web theme
  const confettiColors = ['#8B4513', '#A0522D', '#D4A574', '#5C3D2E', '#D2B48C', '#22c55e', '#3b82f6'];

  const isLoadingState = !!isLoading;
  const isInvalidState = !isLoadingState && !isValidOrderId;
  const isErrorState = !isLoadingState && !isInvalidState && (!!isError || !order);
  const hasContent = !isLoadingState && !isInvalidState && !isErrorState;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#faf8f5]">
      <MobileHeader title="Thank You" showBack onBack={goToHome} />

      {isLoadingState ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#8B4513" />
          <Text className="text-zinc-600 mt-4">Loading your order details...</Text>
          <Text className="text-zinc-400 text-xs mt-2">Order ID: {orderIdStr || 'Loading...'}</Text>
        </View>
      ) : isInvalidState ? (
        <View className="flex-1 px-4 items-center justify-center">
          <Ionicons name="alert-circle-outline" size={64} color="#ca8a04" />
          <Text className="text-xl font-semibold text-zinc-900 mt-4">Order Processing</Text>
          <Text className="text-zinc-600 mt-2 text-center">
            Your order is being processed. Please check your email for confirmation.
          </Text>
          <Pressable onPress={goToHome} className="mt-6 bg-[#8B4513] rounded-2xl py-4 px-6">
            <Text className="text-white font-semibold">Return to Home</Text>
          </Pressable>
        </View>
      ) : isErrorState ? (
        <View className="flex-1 px-4 items-center justify-center">
          <Ionicons name="alert-circle-outline" size={64} color="#ef4444" />
          <Text className="text-xl font-semibold text-zinc-900 mt-4">Order Not Found</Text>
          <Text className="text-zinc-600 mt-2 text-center">
            {error?.message || `The order with ID ${orderIdStr || 'unknown'} could not be found.`}
          </Text>
          <View className="flex-row mt-6">
            <Pressable onPress={() => refetch()} className="bg-zinc-200 rounded-2xl py-4 px-6 mr-3">
              <Text className="text-zinc-900 font-semibold">Retry</Text>
            </Pressable>
            <Pressable onPress={goToHome} className="bg-[#8B4513] rounded-2xl py-4 px-6">
              <Text className="text-white font-semibold">Return to Home</Text>
            </Pressable>
          </View>
        </View>
      ) : (
      <React.Fragment>
      {/* Full page celebration overlay */}
      {showOverlay && (
        <View 
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(139, 69, 19, 0.95)',
            zIndex: 100,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <SuccessCheckmark visible={true} />
          <Text className="text-white text-3xl font-bold mt-6 text-center">Order Confirmed!</Text>
          <Text className="text-white/80 text-lg mt-2">Your order has been placed successfully</Text>
        </View>
      )}

      {/* Confetti particles */}
      {showConfetti && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, pointerEvents: 'none' }}>
          {Array.from({ length: 40 }).map((_, i) => (
            <ConfettiParticle
              key={i}
              delay={i * 50}
              color={confettiColors[i % confettiColors.length]}
              startX={Math.random() * SCREEN_WIDTH}
            />
          ))}
        </View>
      )}

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>
        <View className="px-4 pt-6">
          {/* Success Header */}
          <FadeInView>
            <View className="items-center mb-8">
              <View className="w-20 h-20 rounded-full bg-gradient-to-br from-green-400 to-green-600 items-center justify-center mb-4 shadow-lg">
                <Ionicons name="checkmark-circle" size={40} color="white" />
              </View>
              <Text className="text-2xl font-bold text-[#5C3D2E] text-center">
                Thank You for Your Order!
              </Text>
              <Text className="text-[#8B7355] text-center mt-2">
                We've received your order and will begin processing it soon
              </Text>
            </View>
          </FadeInView>

          {/* Order Info Card */}
          <FadeInView delay={100}>
            <View className="bg-white rounded-2xl shadow-xl overflow-hidden mb-6">
              {/* Order Number Banner */}
              <LinearGradient
                colors={['#8B4513', '#A0522D']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ paddingHorizontal: 20, paddingVertical: 16 }}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center">
                    <Ionicons name="cube-outline" size={24} color="white" />
                    <View className="ml-3">
                      <Text className="text-white/70 text-xs">Order Number</Text>
                      <Text className="text-white font-mono text-lg font-semibold">
                        #{order.orderNumber || (order as any)?._id || order.id || orderIdStr}
                      </Text>
                    </View>
                  </View>
                  <View className="flex-row items-center">
                    <Ionicons name="calendar-outline" size={16} color="rgba(255,255,255,0.7)" />
                    <Text className="text-white text-sm ml-1">
                      {order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      }) : ''}
                    </Text>
                  </View>
                </View>
              </LinearGradient>

              {/* Order Items */}
              <View className="p-5">
                <Text className="text-lg font-semibold text-[#5C3D2E] mb-4 flex items-center">
                  <Ionicons name="bag-outline" size={20} color="#5C3D2E" /> Items Ordered
                </Text>
                
                <View className="space-y-3">
                  {items.map((it: any, index: number) => {
                    const safeIt = it ?? {};
                    const img = toAbsoluteUrl(
                      safeIt?.product?.imageUrl ||
                        safeIt?.product?.images?.[0] ||
                        safeIt?.product?.images ||
                        ''
                    );
                    const lineTotal = (safeIt?.price || 0) * (safeIt?.quantity || 0);
                    return (
                      <FadeInView key={String(safeIt?.id || safeIt?._id || safeIt?.productId || index)} delay={150 + index * 50}>
                        <View className="flex-row items-center p-3 bg-[#faf8f5] rounded-xl">
                          <View className="w-14 h-14 rounded-lg bg-[#f5f0eb] overflow-hidden">
                            {img ? (
                              <Image source={{ uri: img }} style={{ width: 56, height: 56 }} resizeMode="cover" />
                            ) : (
                              <View className="flex-1 items-center justify-center">
                                <Ionicons name="gift-outline" size={24} color="#D4A574" />
                              </View>
                            )}
                          </View>
                          <View className="flex-1 ml-3">
                            <Text className="text-[#5C3D2E] font-medium" numberOfLines={2}>
                              {safeIt?.product?.name || safeIt?.productId || ''}
                            </Text>
                            <Text className="text-[#8B7355] text-sm">Qty: {safeIt?.quantity ?? ''}</Text>
                          </View>
                          <Text className="text-[#5C3D2E] font-semibold">{formatINR(lineTotal)}</Text>
                        </View>
                      </FadeInView>
                    );
                  })}
                </View>
              </View>
            </View>
          </FadeInView>

          {/* Order Details Grid */}
          <View className="flex-row mb-6">
            {/* Payment Details */}
            <View style={{ flex: 1 }} className="mr-4">
              <View className="bg-white rounded-2xl shadow-lg p-5">
                <Text className="text-base font-semibold text-[#5C3D2E] mb-3 flex items-center">
                  <Ionicons name="card-outline" size={18} color="#5C3D2E" /> Payment
                </Text>
                
                <View className="space-y-3">
                  <View className="flex-row justify-between items-center pb-2 border-b border-[#f5f0eb]">
                    <Text className="text-[#8B7355] text-sm">Total</Text>
                    <Text className="text-lg font-semibold text-[#5C3D2E]">{formatINR(Number(order.totalAmount || 0))}</Text>
                  </View>
                  
                  <View className="flex-row justify-between items-center pb-2 border-b border-[#f5f0eb]">
                    <Text className="text-[#8B7355] text-sm">Method</Text>
                    <Text className="text-[#5C3D2E] font-medium uppercase text-sm">{order.paymentMethod || 'N/A'}</Text>
                  </View>
                  
                  <View className="flex-row justify-between items-center">
                    <Text className="text-[#8B7355] text-sm">Status</Text>
                    <View className={`px-2 py-1 rounded-full flex-row items-center ${
                      order.paymentStatus === 'paid' ? 'bg-green-100' : 'bg-yellow-100'
                    }`}>
                      <Ionicons 
                        name={order.paymentStatus === 'paid' ? 'checkmark-circle' : 'time'} 
                        size={12} 
                        color={order.paymentStatus === 'paid' ? '#16a34a' : '#ca8a04'} 
                      />
                      <Text className={`text-xs font-medium ml-1 ${
                        order.paymentStatus === 'paid' ? 'text-green-700' : 'text-yellow-700'
                      }`}>
                        {order.paymentStatus || 'pending'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>

            {/* Order Status */}
            <View style={{ flex: 1 }}>
              <View className="bg-white rounded-2xl shadow-lg p-5">
                <Text className="text-base font-semibold text-[#5C3D2E] mb-3 flex items-center">
                  <Ionicons name="cube" size={18} color="#5C3D2E" /> Status
                </Text>
                
                <View className="items-center justify-center flex-1">
                  <View className="w-16 h-16 rounded-full bg-blue-100 items-center justify-center mb-2">
                    <Ionicons name="shirt-outline" size={28} color="#3b82f6" />
                  </View>
                  <Text className="text-blue-700 font-semibold capitalize">{order.status || 'processing'}</Text>
                  <Text className="text-[#8B7355] text-xs mt-1 text-center">Order is being prepared</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Shipping Address */}
          <FadeInView delay={300}>
            <View className="bg-white rounded-2xl shadow-lg p-5 mb-6">
              <Text className="text-base font-semibold text-[#5C3D2E] mb-3 flex items-center">
                <Ionicons name="location-outline" size={18} color="#5C3D2E" /> Shipping Address
              </Text>
              
              {(!shippingAddr.fullName && !shippingAddr.addressLine1 && !shippingAddr.city) ? (
                <Text className="text-[#8B7355] italic">No shipping address provided</Text>
              ) : (
                <View className="space-y-1">
                  {shippingAddr.fullName && (
                    <Text className="text-[#5C3D2E] font-semibold">{shippingAddr.fullName}</Text>
                  )}
                  {shippingAddr.addressLine1 && (
                    <Text className="text-[#8B7355]">{shippingAddr.addressLine1}</Text>
                  )}
                  {shippingAddr.addressLine2 && (
                    <Text className="text-[#8B7355]">{shippingAddr.addressLine2}</Text>
                  )}
                  <Text className="text-[#8B7355]">
                    {[shippingAddr.city, shippingAddr.state, shippingAddr.postalCode].filter(Boolean).join(', ')}
                  </Text>
                  {shippingAddr.country && (
                    <Text className="text-[#8B7355]">{shippingAddr.country}</Text>
                  )}
                </View>
              )}
            </View>
          </FadeInView>

          {/* Help Section */}
          <FadeInView delay={350}>
            <View className="bg-gradient-to-r from-[#8B4513]/10 to-[#A0522D]/10 rounded-2xl p-5 mb-6">
              <Text className="text-base font-semibold text-[#5C3D2E] mb-3">Need Help?</Text>
              <View className="flex-row">
                <Pressable className="flex-1 flex-row items-center bg-white p-3 rounded-xl mr-3">
                  <Ionicons name="mail-outline" size={20} color="#8B4513" />
                  <View className="ml-2">
                    <Text className="text-[#5C3D2E] font-medium text-sm">Email Support</Text>
                    <Text className="text-[#8B7355] text-xs">care@kamaayurveda.in</Text>
                  </View>
                </Pressable>
                <Pressable className="flex-1 flex-row items-center bg-white p-3 rounded-xl">
                  <Ionicons name="call-outline" size={20} color="#8B4513" />
                  <View className="ml-2">
                    <Text className="text-[#5C3D2E] font-medium text-sm">Call Us</Text>
                    <Text className="text-[#8B7355] text-xs">18001232031</Text>
                  </View>
                </Pressable>
              </View>
            </View>
          </FadeInView>
        </View>
      </ScrollView>

      <SafeBottomBar absolute className="border-t border-zinc-200 bg-white px-4 py-4">
        <Pressable onPress={goToHome} className="rounded-2xl overflow-hidden" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <LinearGradient
            colors={['#8B4513', '#A0522D']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ paddingVertical: 16, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' }}
          >
            <Text className="text-white font-semibold mr-2">Continue Shopping</Text>
            <Ionicons name="arrow-forward" size={18} color="white" />
          </LinearGradient>
        </Pressable>
      </SafeBottomBar>
    </React.Fragment>
      )}
    </SafeAreaView>
  );
}
