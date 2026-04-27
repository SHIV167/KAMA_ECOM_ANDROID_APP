import { useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useMemo } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import { ScrollView as UniversalScrollView } from '../components/UniversalScrollView';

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

type Address = {
  fullName?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
};

type OrderDetails = {
  id: string;
  userId?: string;
  orderNumber?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  status?: string;
  createdAt?: string;
  subtotal?: number | string;
  taxAmount?: number | string;
  shippingAmount?: number | string;
  discountAmount?: number | string;
  totalAmount?: number | string;
  shippingCost?: number | string;
  shippingAddress?: Address;
  billingAddress?: Address;
  items?: OrderItem[];
  user?: {
    name?: string;
    email?: string;
    phone?: string;
  };
};

function formatINR(amount?: number | string | null): string {
  if (amount === undefined || amount === null) return '₹0';
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(num)) return '₹0';
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusColor(status?: string): string {
  const s = (status || '').toLowerCase();
  if (s === 'delivered') return '#059669';
  if (s === 'shipped' || s === 'in transit') return '#2563eb';
  if (s === 'processing' || s === 'confirmed') return '#d97706';
  if (s === 'cancelled' || s === 'refunded') return '#dc2626';
  return '#71717a';
}

function toAbsoluteUrl(url?: string | any): string | undefined {
  if (!url) return undefined;
  // Handle object with cloud/local properties
  if (typeof url === 'object' && url !== null) {
    const cloudUrl = url.cloud || url.url;
    if (cloudUrl) {
      if (cloudUrl.startsWith('http://') || cloudUrl.startsWith('https://')) return cloudUrl;
      const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
      if (!base) return cloudUrl;
      return `${base}${cloudUrl.startsWith('/') ? '' : '/'}${cloudUrl}`;
    }
    return undefined;
  }
  if (typeof url !== 'string') return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

export default function OrderDetailsScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const orderId = route.params?.orderId;

  // Debug log for navigation params
  useEffect(() => {
    console.log('[OrderDetailsScreen] route.params:', route.params);
    console.log('[OrderDetailsScreen] orderId:', orderId);
  }, [route.params, orderId]);

  const { data: order, isLoading, error } = useQuery<OrderDetails>({
    queryKey: ['order', orderId],
    queryFn: async () => apiRequest<OrderDetails>('GET', `/api/orders/${orderId}`, undefined, { auth: false }),
    enabled: !!orderId,
  });

  const handleTrackOrder = () => {
    navigation.navigate('TrackOrder', { orderId });
  };

  const handleDownloadInvoice = async () => {
    try {
      const invoiceUrl = `${process.env.EXPO_PUBLIC_API_URL}/api/orders/${orderId}/invoice`;
      const supported = await Linking.canOpenURL(invoiceUrl);
      if (supported) {
        await Linking.openURL(invoiceUrl);
      } else {
        await Share.share({
          message: `Download your invoice: ${invoiceUrl}`,
          title: 'Order Invoice',
        });
      }
    } catch (err) {
      Alert.alert('Error', 'Could not open invoice');
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-white" edges={['top']}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#ad3132" />
          <Text className="text-zinc-600 mt-4">Loading order details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !order) {
    return (
      <SafeAreaView className="flex-1 bg-white" edges={['top']}>
        <View className="flex-1 items-center justify-center p-6">
          <Ionicons name="alert-circle-outline" size={64} color="#dc2626" />
          <Text className="text-lg font-semibold text-zinc-900 mt-4">Order Not Found</Text>
          <Text className="text-zinc-600 mt-2 text-center">
            We couldn't find the order you're looking for.
          </Text>
          <Pressable
            onPress={() => navigation.goBack()}
            className="mt-6 bg-zinc-900 rounded-xl px-6 py-3"
          >
            <Text className="text-white font-semibold">Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const statusColor = getStatusColor(order.status);

  return (
    <SafeAreaView className="flex-1 bg-zinc-50" edges={['top']}>
      <View className="bg-white border-b border-zinc-200">
        <View className="flex-row items-center px-4 py-3">
          <Pressable onPress={() => navigation.goBack()} hitSlop={10} className="w-10 h-10 items-center justify-center -ml-2">
            <Ionicons name="chevron-back" size={24} color="#18181b" />
          </Pressable>
          <View className="flex-1 ml-2">
            <Text className="text-lg font-semibold text-zinc-900">Order #{order.orderNumber || order.id}</Text>
            <Text className="text-xs text-zinc-500">{formatDate(order.createdAt)}</Text>
          </View>
          <View
            className="px-3 py-1.5 rounded-full"
            style={{ backgroundColor: statusColor + '20' }}
          >
            <Text className="text-xs font-semibold" style={{ color: statusColor }}>
              {(order.status || 'Pending').toUpperCase()}
            </Text>
          </View>
        </View>
      </View>

      <UniversalScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Order Status Timeline */}
        <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 p-4">
          <Text className="text-base font-semibold text-zinc-900 mb-3">Order Status</Text>
          <View className="flex-row items-center justify-between">
            <View className="items-center flex-1">
              <View
                className="w-8 h-8 rounded-full items-center justify-center"
                style={{ backgroundColor: '#059669' }}
              >
                <Ionicons name="checkmark" size={16} color="white" />
              </View>
              <Text className="text-xs text-zinc-600 mt-1">Confirmed</Text>
            </View>
            <View className="flex-1 h-0.5 bg-zinc-200" />
            <View className="items-center flex-1">
              <View
                className="w-8 h-8 rounded-full items-center justify-center"
                style={{ backgroundColor: order.status === 'pending' ? '#d1d5db' : '#d97706' }}
              >
                <Ionicons name="cube-outline" size={16} color="white" />
              </View>
              <Text className="text-xs text-zinc-600 mt-1">Processing</Text>
            </View>
            <View className="flex-1 h-0.5 bg-zinc-200" />
            <View className="items-center flex-1">
              <View
                className="w-8 h-8 rounded-full items-center justify-center"
                style={{ backgroundColor: ['shipped', 'in transit', 'delivered'].includes((order.status || '').toLowerCase()) ? '#2563eb' : '#d1d5db' }}
              >
                <Ionicons name="car-sport-outline" size={16} color="white" />
              </View>
              <Text className="text-xs text-zinc-600 mt-1">Shipped</Text>
            </View>
            <View className="flex-1 h-0.5 bg-zinc-200" />
            <View className="items-center flex-1">
              <View
                className="w-8 h-8 rounded-full items-center justify-center"
                style={{ backgroundColor: order.status === 'delivered' ? '#059669' : '#d1d5db' }}
              >
                <Ionicons name="checkmark-done" size={16} color="white" />
              </View>
              <Text className="text-xs text-zinc-600 mt-1">Delivered</Text>
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View className="flex-row gap-3 mx-4 mt-4">
          <Pressable
            onPress={handleTrackOrder}
            className="flex-1 bg-zinc-900 rounded-xl py-3.5 flex-row items-center justify-center"
          >
            <Ionicons name="location-outline" size={18} color="white" />
            <Text className="text-white font-semibold ml-2">Track Order</Text>
          </Pressable>
          <Pressable
            onPress={handleDownloadInvoice}
            className="flex-1 bg-white border border-zinc-300 rounded-xl py-3.5 flex-row items-center justify-center"
          >
            <Ionicons name="document-text-outline" size={18} color="#18181b" />
            <Text className="text-zinc-900 font-semibold ml-2">Invoice</Text>
          </Pressable>
        </View>

        {/* Order Items */}
        <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 overflow-hidden">
          <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
            <Text className="text-base font-semibold text-zinc-900">Items ({order.items?.length || 0})</Text>
          </View>
          <View className="p-4">
            {order.items?.map((item, index) => {
              const imageUrl = toAbsoluteUrl(item.product?.images?.[0]);
              return (
                <View
                  key={item.id || index}
                  className={`flex-row gap-3 ${index > 0 ? 'mt-4 pt-4 border-t border-zinc-100' : ''}`}
                >
                  <View className="w-16 h-16 rounded-xl bg-zinc-100 overflow-hidden">
                    {imageUrl ? (
                      <Image source={{ uri: imageUrl }} className="w-full h-full" resizeMode="cover" />
                    ) : (
                      <View className="w-full h-full items-center justify-center">
                        <Ionicons name="image-outline" size={24} color="#a1a1aa" />
                      </View>
                    )}
                  </View>
                  <View className="flex-1">
                    <Text className="text-sm font-semibold text-zinc-900" numberOfLines={2}>
                      {item.product?.name || 'Product'}
                    </Text>
                    <Text className="text-xs text-zinc-500 mt-0.5">Qty: {item.quantity}</Text>
                    <Text className="text-sm font-semibold text-zinc-900 mt-1">
                      {formatINR(item.price * item.quantity)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Order Summary */}
        <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 overflow-hidden">
          <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
            <Text className="text-base font-semibold text-zinc-900">Order Summary</Text>
          </View>
          <View className="p-4">
            <View className="flex-row justify-between mb-2">
              <Text className="text-zinc-600">Subtotal</Text>
              <Text className="text-zinc-900">{formatINR(order.subtotal || order.totalAmount)}</Text>
            </View>
            {(Number(order.taxAmount || 0)) > 0 && (
              <View className="flex-row justify-between mb-2">
                <Text className="text-zinc-600">Tax</Text>
                <Text className="text-zinc-900">{formatINR(order.taxAmount)}</Text>
              </View>
            )}
            <View className="flex-row justify-between mb-2">
              <Text className="text-zinc-600">Shipping</Text>
              <Text className="text-zinc-900">
                {(order.shippingAmount || order.shippingCost) ? formatINR(order.shippingAmount || order.shippingCost) : 'Free'}
              </Text>
            </View>
            {(Number(order.discountAmount || 0)) > 0 && (
              <View className="flex-row justify-between mb-2">
                <Text className="text-zinc-600">Discount</Text>
                <Text className="text-green-600">-{formatINR(order.discountAmount)}</Text>
              </View>
            )}
            <View className="h-px bg-zinc-200 my-3" />
            <View className="flex-row justify-between">
              <Text className="text-base font-semibold text-zinc-900">Total</Text>
              <Text className="text-base font-extrabold text-zinc-900">{formatINR(order.totalAmount)}</Text>
            </View>
          </View>
        </View>

        {/* Payment Info */}
        <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 overflow-hidden">
          <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
            <Text className="text-base font-semibold text-zinc-900">Payment</Text>
          </View>
          <View className="p-4">
            <View className="flex-row justify-between mb-2">
              <Text className="text-zinc-600">Method</Text>
              <Text className="text-zinc-900 font-medium">{order.paymentMethod?.toUpperCase() || 'N/A'}</Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-zinc-600">Status</Text>
              <View className="flex-row items-center">
                <View
                  className="w-2 h-2 rounded-full mr-2"
                  style={{ backgroundColor: order.paymentStatus === 'paid' ? '#059669' : '#d97706' }}
                />
                <Text className="text-zinc-900 font-medium capitalize">{order.paymentStatus || 'Pending'}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Shipping Address */}
        <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 overflow-hidden">
          <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
            <Text className="text-base font-semibold text-zinc-900">Shipping Address</Text>
          </View>
          <View className="p-4">
            {order.shippingAddress?.fullName ? (
              <Text className="text-zinc-900 font-medium">{order.shippingAddress.fullName}</Text>
            ) : order.user?.name ? (
              <Text className="text-zinc-900 font-medium">{order.user.name}</Text>
            ) : null}
            {order.shippingAddress?.addressLine1 || order.shippingAddress?.city ? (
              <>
                <Text className="text-zinc-600 mt-1">
                  {order.shippingAddress?.addressLine1 || ''}
                  {order.shippingAddress?.addressLine2 ? `, ${order.shippingAddress.addressLine2}` : ''}
                </Text>
                <Text className="text-zinc-600">
                  {[
                    order.shippingAddress?.city,
                    order.shippingAddress?.state,
                    order.shippingAddress?.postalCode
                  ].filter(Boolean).join(', ')}
                </Text>
                {order.shippingAddress?.country && (
                  <Text className="text-zinc-600">{order.shippingAddress.country}</Text>
                )}
              </>
            ) : (
              <Text className="text-zinc-500 italic">Address details not available</Text>
            )}
            {order.user?.phone && (
              <Text className="text-zinc-600 mt-2">Phone: {order.user.phone}</Text>
            )}
          </View>
        </View>

        {/* Need Help */}
        <View className="mx-4 mt-4 mb-4">
          <Pressable
            onPress={() => navigation.navigate('Contact')}
            className="bg-white border border-zinc-200 rounded-2xl p-4 flex-row items-center"
          >
            <View className="w-10 h-10 rounded-full bg-zinc-100 items-center justify-center">
              <Ionicons name="headset-outline" size={20} color="#18181b" />
            </View>
            <View className="flex-1 ml-3">
              <Text className="text-sm font-semibold text-zinc-900">Need Help?</Text>
              <Text className="text-xs text-zinc-500">Contact our support team</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#a1a1aa" />
          </Pressable>
        </View>
      </UniversalScrollView>
    </SafeAreaView>
  );
}
