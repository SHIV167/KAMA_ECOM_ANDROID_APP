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
import MobileHeader from '../components/MobileHeader';
import { ScrollView as UniversalScrollView } from '../components/UniversalScrollView';
import { recordError, trackOrderDetails } from '../lib/crashlyticsHelper';

type OrderItem = {
  id: string;
  productId: string;
  quantity: number;
  price: number;
  unitPrice?: number;
  productName?: string;
  product?: {
    _id: string;
    name: string;
    images?: string[];
    imageUrl?: string;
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

type GiftCardItem = {
  receiverName?: string;
  receiverEmail?: string;
  senderName?: string;
  senderEmail?: string;
  message?: string;
  amount?: number;
  themeImageUrl?: string;
  themeLabel?: string;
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
  isGiftCardOrder?: boolean;
  giftCards?: GiftCardItem[];
  giftCardCount?: number;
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
  if (s === 'delivered') return '#ad3132';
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

  useEffect(() => {
    if (orderId !== null && orderId !== undefined && String(orderId).trim()) {
      trackOrderDetails.viewOrder(String(orderId));
    }
  }, [orderId]);

  const { data, isLoading, error } = useQuery<any>({
    queryKey: ['order', orderId],
    queryFn: async () => {
      // Try gift card order first (web client does same — avoids ID collision with orders table)
      try {
        const gcData = await apiRequest<any>('GET', `/api/giftcard-orders/${orderId}`, undefined, { auth: false });
        if (gcData?.id) {
          const parsedGiftCards = Array.isArray(gcData.giftCards) ? gcData.giftCards : [];
          const gcItems = parsedGiftCards.map((gc: any, idx: number) => ({
            id: `gc-${idx}`,
            productId: `gc-template-${gc.themeId || idx}`,
            quantity: 1,
            unitPrice: gc.amount,
            price: gc.amount,
            productName: gc.themeLabel ? `${gc.themeLabel} Gift Card` : 'Gift Card',
            isGiftCard: true,
            giftCardDetails: gc,
          }));
          return {
            order: {
              id: String(gcData.id),
              orderNumber: gcData.orderNumber,
              paymentMethod: gcData.paymentMethod || 'razorpay',
              paymentStatus: gcData.status === 'completed' || gcData.status === 'paid' ? 'paid' : gcData.status,
              status: gcData.status === 'completed' ? 'delivered' : gcData.status,
              createdAt: gcData.createdAt,
              subtotal: gcData.amount,
              taxAmount: 0,
              shippingAmount: 0,
              discountAmount: 0,
              totalAmount: gcData.amount,
              shippingCost: 0,
              shippingAddress: {
                fullName: gcData.billingAddress?.name || '',
                addressLine1: gcData.billingAddress?.address || '',
                city: gcData.billingAddress?.city || '',
                state: gcData.billingAddress?.state || '',
                postalCode: gcData.billingAddress?.zipCode || '',
                country: 'India',
              },
              billingAddress: {
                fullName: gcData.billingAddress?.name || '',
                addressLine1: gcData.billingAddress?.address || '',
                city: gcData.billingAddress?.city || '',
                state: gcData.billingAddress?.state || '',
                postalCode: gcData.billingAddress?.zipCode || '',
                country: 'India',
              },
              items: gcItems,
              user: {
                name: gcData.billingAddress?.name,
                email: gcData.billingAddress?.email,
                phone: gcData.billingAddress?.phone,
              },
              customer_email: gcData.billingAddress?.email,
              customer_phone: gcData.billingAddress?.phone,
              isGiftCardOrder: true,
              giftCards: parsedGiftCards,
              giftCardCount: parsedGiftCards.length,
            },
            items: gcItems,
          };
        }
      } catch {
        // Not a gift card order, fall through to regular order endpoint
      }
      return apiRequest<any>('GET', `/api/orders/${orderId}`, undefined, { auth: false });
    },
    enabled: !!orderId,
  });

  useEffect(() => {
    if (error) {
      recordError(error, 'OrderDetailsScreen:orderFetch');
      if (orderId !== null && orderId !== undefined) {
        trackOrderDetails.orderError(String(orderId), error);
      }
    }
  }, [error, orderId]);

  const order: OrderDetails | undefined = (data as any)?.order ? (data as any).order : (data as any);
  const orderItems = ((data as any)?.items || (order as any)?.items || []) as any[];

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

  const isLoadingState = !!isLoading;
  const isErrorState = !isLoadingState && (error || !order);
  const hasContent = !isLoadingState && !isErrorState;
  const isGiftCardOrder = hasContent ? Boolean(order?.isGiftCardOrder) : false;
  const statusColor = hasContent ? getStatusColor(order!.status) : '#6b7280';

  return (
    <SafeAreaView className={hasContent ? 'flex-1 bg-zinc-50' : 'flex-1 bg-white'} edges={['bottom']}>
      <MobileHeader title="Order Details" showBack onBack={() => navigation.goBack()} />
      {isLoadingState ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#ad3132" />
          <Text className="text-zinc-600 mt-4">Loading order details...</Text>
        </View>
      ) : isErrorState ? (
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
      ) : (
      <React.Fragment>
      <UniversalScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32 }}>
        {!isGiftCardOrder && (
          <>
            {/* Order Status Timeline */}
            <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 p-4">
              <Text className="text-base font-semibold text-zinc-900 mb-3">Order Status</Text>
              <View className="flex-row items-center justify-between">
                <View className="items-center flex-1">
                  <View
                    className="w-8 h-8 rounded-full items-center justify-center"
                    style={{ backgroundColor: '#ad3132' }}
                  >
                    <Ionicons name="checkmark" size={16} color="white" />
                  </View>
                  <Text className="text-xs text-zinc-600 mt-1">Confirmed</Text>
                </View>
                <View className="flex-1 h-0.5 bg-zinc-200" />
                <View className="items-center flex-1">
                  <View
                    className="w-8 h-8 rounded-full items-center justify-center"
                    style={{ backgroundColor: order!.status === 'pending' ? '#d1d5db' : '#d97706' }}
                  >
                    <Ionicons name="cube-outline" size={16} color="white" />
                  </View>
                  <Text className="text-xs text-zinc-600 mt-1">Processing</Text>
                </View>
                <View className="flex-1 h-0.5 bg-zinc-200" />
                <View className="items-center flex-1">
                  <View
                    className="w-8 h-8 rounded-full items-center justify-center"
                    style={{ backgroundColor: ['shipped', 'in transit', 'delivered'].includes((order!.status || '').toLowerCase()) ? '#2563eb' : '#d1d5db' }}
                  >
                    <Ionicons name="car-sport-outline" size={16} color="white" />
                  </View>
                  <Text className="text-xs text-zinc-600 mt-1">Shipped</Text>
                </View>
                <View className="flex-1 h-0.5 bg-zinc-200" />
                <View className="items-center flex-1">
                  <View
                    className="w-8 h-8 rounded-full items-center justify-center"
                    style={{ backgroundColor: order!.status === 'delivered' ? '#ad3132' : '#d1d5db' }}
                  >
                    <Ionicons name="checkmark-done" size={16} color="white" />
                  </View>
                  <Text className="text-xs text-zinc-600 mt-1">Delivered</Text>
                </View>
              </View>
            </View>

            {/* Action Buttons */}
            <View className="flex-row mx-4 mt-4">
              <Pressable
                onPress={handleTrackOrder}
                className="flex-1 bg-zinc-900 rounded-xl py-3.5 flex-row items-center justify-center mr-2"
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
          </>
        )}

        {isGiftCardOrder && (
          <View className="mx-4 mt-4">
            <Pressable
              onPress={handleDownloadInvoice}
              className="bg-white border border-zinc-300 rounded-xl py-3.5 flex-row items-center justify-center"
            >
              <Ionicons name="document-text-outline" size={18} color="#18181b" />
              <Text className="text-zinc-900 font-semibold ml-2">Download Invoice</Text>
            </Pressable>
          </View>
        )}

        {/* Order Items / Gift Cards */}
        <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 overflow-hidden">
          <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200 flex-row items-center">
            <Ionicons name={isGiftCardOrder ? 'gift-outline' : 'cube-outline'} size={16} color="#52525b" />
            <Text className="text-base font-semibold text-zinc-900 ml-2">
              {isGiftCardOrder ? `Gift Cards (${order?.giftCardCount || orderItems?.length || 0})` : `Items (${orderItems?.length || 0})`}
            </Text>
          </View>
          <View className="p-4">
            {isGiftCardOrder && order?.giftCards ? (
              order.giftCards.map((gc, index) => {
                const img = toAbsoluteUrl(gc?.themeImageUrl);
                return (
                  <View
                    key={index}
                    className={`${index > 0 ? 'mt-4 pt-4 border-t border-zinc-100' : ''}`}
                  >
                    <View className="flex-row">
                      <View
                        className="w-20 h-20 rounded-xl items-center justify-center overflow-hidden mr-3"
                        style={{ backgroundColor: '#ad3132' }}
                      >
                        {img ? (
                          <Image source={{ uri: img }} style={{ width: 80, height: 80 }} resizeMode="cover" />
                        ) : (
                          <Ionicons name="gift-outline" size={32} color="#fff" />
                        )}
                      </View>
                      <View className="flex-1 justify-center">
                        <Text className="text-sm font-bold text-zinc-900" numberOfLines={1}>
                          {gc?.themeLabel ? `${gc.themeLabel} Gift Card` : 'Gift Card'}
                        </Text>
                        <Text className="text-sm font-extrabold mt-1" style={{ color: '#ad3132' }}>
                          {formatINR(gc?.amount)}
                        </Text>
                      </View>
                    </View>
                    <View className="mt-3 bg-zinc-50 rounded-xl p-3">
                      <View className="flex-row items-center mb-1">
                        <Ionicons name="person-outline" size={14} color="#71717a" />
                        <Text className="text-xs text-zinc-600 ml-2">To: <Text className="font-semibold text-zinc-900">{gc?.receiverName}</Text></Text>
                      </View>
                      <View className="flex-row items-center mb-1">
                        <Ionicons name="mail-outline" size={14} color="#71717a" />
                        <Text className="text-xs text-zinc-600 ml-2">{gc?.receiverEmail}</Text>
                      </View>
                      {gc?.message ? (
                        <View className="mt-2 bg-white rounded-lg p-2 border border-zinc-100">
                          <Text className="text-xs text-zinc-500 italic">"{gc.message}"</Text>
                        </View>
                      ) : null}
                      <View className="flex-row items-center mt-2">
                        <Ionicons name="send-outline" size={14} color="#71717a" />
                        <Text className="text-xs text-zinc-500 ml-2">From: {gc?.senderName}</Text>
                      </View>
                    </View>
                  </View>
                );
              })
            ) : (
              orderItems?.map((item, index) => {
                const imageUrl = toAbsoluteUrl((item as any)?.product?.imageUrl || item?.product?.images?.[0]);
                const qty = Number((item as any)?.quantity || 0);
                const unitPrice = Number((item as any)?.unitPrice ?? (item as any)?.price ?? 0);
                const linePrice = Number((item as any)?.price ?? unitPrice);
                const isFree = unitPrice <= 0 || linePrice <= 0 || (item as any)?.isGift === true || (item as any)?.gift === true;
                const isGiftItem = Boolean((item as any)?.isGift) || Boolean((item as any)?.gift) || Boolean((item as any)?.giftProduct);
                const lineTotal = isFree || isGiftItem ? 'FREE' : formatINR(linePrice * qty);
                const name = (item as any)?.productName || item?.product?.name || (item as any)?.name || 'Product';

                return (
                  <View
                    key={item.id || index}
                    className={`flex-row ${index > 0 ? 'mt-4 pt-4 border-t border-zinc-100' : ''}`}
                  >
                    <View className="w-16 h-16 rounded-xl bg-zinc-100 overflow-hidden mr-3">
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
                        {name}
                      </Text>
                      <View className="flex-row items-center mt-1">
                        <Text className="text-xs text-zinc-500">Qty: {qty}</Text>
                        {isFree ? (
                          <View className="ml-2 px-2 py-0.5 rounded-full bg-red-100">
                            <Text className="text-[10px] font-extrabold text-red-800">FREE</Text>
                          </View>
                        ) : null}
                        {isGiftItem ? (
                          <View className="ml-2 px-2 py-0.5 rounded-full bg-amber-100">
                            <Text className="text-[10px] font-extrabold text-amber-800">GIFT</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text className={isFree ? 'text-sm font-semibold text-red-700 mt-1' : 'text-sm font-semibold text-zinc-900 mt-1'}>
                        {lineTotal}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </View>

        {/* Order Summary */}
        <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 overflow-hidden">
          <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200 flex-row items-center">
            <Ionicons name="calculator-outline" size={16} color="#52525b" />
            <Text className="text-base font-semibold text-zinc-900 ml-2">Order Summary</Text>
          </View>
          <View className="p-4">
            <View className="flex-row justify-between mb-2">
              <Text className="text-zinc-600">Subtotal</Text>
              <Text className="text-zinc-900">{formatINR(order!.subtotal || order!.totalAmount)}</Text>
            </View>
            {(Number(order!.taxAmount || 0)) > 0 && (
              <View className="flex-row justify-between mb-2">
                <Text className="text-zinc-600">Tax</Text>
                <Text className="text-zinc-900">{formatINR(order!.taxAmount)}</Text>
              </View>
            )}
            <View className="flex-row justify-between mb-2">
              <Text className="text-zinc-600">Shipping</Text>
              <Text className="text-zinc-900">
                {(order!.shippingAmount || order!.shippingCost) ? formatINR(order!.shippingAmount || order!.shippingCost) : 'Free'}
              </Text>
            </View>
            {(Number(order!.discountAmount || 0)) > 0 && (
              <View className="flex-row justify-between mb-2">
                <Text className="text-zinc-600">Discount</Text>
                <Text className="text-green-600">-{formatINR(order!.discountAmount)}</Text>
              </View>
            )}
            <View className="h-px bg-zinc-200 my-3" />
            <View className="flex-row justify-between">
              <Text className="text-base font-semibold text-zinc-900">Total</Text>
              <Text className="text-base font-extrabold text-zinc-900">{formatINR(order!.totalAmount)}</Text>
            </View>
          </View>
        </View>

        {/* Payment Info */}
        <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 overflow-hidden">
          <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200 flex-row items-center">
            <Ionicons name="card-outline" size={16} color="#52525b" />
            <Text className="text-base font-semibold text-zinc-900 ml-2">Payment</Text>
          </View>
          <View className="p-4">
            <View className="flex-row justify-between mb-2">
              <Text className="text-zinc-600">Method</Text>
              <Text className="text-zinc-900 font-medium">{order!.paymentMethod?.toUpperCase() || 'N/A'}</Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-zinc-600">Status</Text>
              <View className="flex-row items-center">
                <View
                  className="w-2 h-2 rounded-full mr-2"
                  style={{ backgroundColor: order!.paymentStatus === 'paid' ? '#ad3132' : '#d97706' }}
                />
                <Text className="text-zinc-900 font-medium capitalize">{order!.paymentStatus || 'Pending'}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Shipping / Billing Address */}
        <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 overflow-hidden">
          <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200 flex-row items-center">
            <Ionicons name="location-outline" size={16} color="#52525b" />
            <Text className="text-base font-semibold text-zinc-900 ml-2">
              {isGiftCardOrder ? 'Billing Address' : 'Shipping Address'}
            </Text>
          </View>
          <View className="p-4">
            {isGiftCardOrder ? (
              <>
                {order!.billingAddress?.fullName ? (
                  <Text className="text-zinc-900 font-medium">{order!.billingAddress.fullName}</Text>
                ) : order!.user?.name ? (
                  <Text className="text-zinc-900 font-medium">{order!.user.name}</Text>
                ) : null}
                {order!.billingAddress?.addressLine1 || order!.billingAddress?.city ? (
                  <>
                    <Text className="text-zinc-600 mt-1">
                      {order!.billingAddress?.addressLine1 || ''}
                      {order!.billingAddress?.addressLine2 ? `, ${order!.billingAddress.addressLine2}` : ''}
                    </Text>
                    <Text className="text-zinc-600">
                      {[
                        order!.billingAddress?.city,
                        order!.billingAddress?.state,
                        order!.billingAddress?.postalCode
                      ].filter(Boolean).join(', ')}
                    </Text>
                    {order!.billingAddress?.country && (
                      <Text className="text-zinc-600">{order!.billingAddress.country}</Text>
                    )}
                  </>
                ) : (
                  <Text className="text-zinc-500 italic">Address details not available</Text>
                )}
                {order!.user?.email && (
                  <Text className="text-zinc-600 mt-2">Email: {order!.user.email}</Text>
                )}
                {order!.user?.phone && (
                  <Text className="text-zinc-600 mt-1">Phone: {order!.user.phone}</Text>
                )}
              </>
            ) : (
              <>
                {order!.shippingAddress?.fullName ? (
                  <Text className="text-zinc-900 font-medium">{order!.shippingAddress.fullName}</Text>
                ) : order!.user?.name ? (
                  <Text className="text-zinc-900 font-medium">{order!.user.name}</Text>
                ) : null}
                {order!.shippingAddress?.addressLine1 || order!.shippingAddress?.city ? (
                  <>
                    <Text className="text-zinc-600 mt-1">
                      {order!.shippingAddress?.addressLine1 || ''}
                      {order!.shippingAddress?.addressLine2 ? `, ${order!.shippingAddress.addressLine2}` : ''}
                    </Text>
                    <Text className="text-zinc-600">
                      {[
                        order!.shippingAddress?.city,
                        order!.shippingAddress?.state,
                        order!.shippingAddress?.postalCode
                      ].filter(Boolean).join(', ')}
                    </Text>
                    {order!.shippingAddress?.country && (
                      <Text className="text-zinc-600">{order!.shippingAddress.country}</Text>
                    )}
                  </>
                ) : (
                  <Text className="text-zinc-500 italic">Address details not available</Text>
                )}
                {order!.user?.phone && (
                  <Text className="text-zinc-600 mt-2">Phone: {order!.user.phone}</Text>
                )}
              </>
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
    </React.Fragment>
      )}
    </SafeAreaView>
  );
}
