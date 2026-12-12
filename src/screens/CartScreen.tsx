import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { ScrollView } from '../components/UniversalScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import MobileHeader from '../components/MobileHeader';
import OffersPopup from '../components/OffersPopup';
import SafeBottomBar from '../components/SafeBottomBar';
import { apiRequest } from '../lib/api';
import { trackCart } from '../lib/crashlyticsHelper';
import type { RootState } from '../store';
import { removeFromCart, setQty, setCoupon, removeCoupon } from '../store/slices/cartSlice';
import type { AppliedCouponInfo } from '../components/OffersPopup';
import Toast from 'react-native-toast-message';
import Constants from 'expo-constants';

const GOLD_GRADIENT_COLORS = [
  '#E0C294',
  '#E2C599',
  '#E6CFA7',
  '#EDE0BF',
  '#F7F9E0',
  '#F2EED2',
  '#E1CD9F',
  '#DAC18D',
] as const;

function toAbsoluteUrl(url?: any): string | undefined {
  if (!url) return undefined;

  if (typeof url === 'object' && url !== null) {
    const cloudUrl = (url as any).cloud || (url as any).url;
    if (typeof cloudUrl === 'string' && cloudUrl.trim()) {
      return toAbsoluteUrl(cloudUrl);
    }
    return undefined;
  }

  if (typeof url !== 'string') return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;

  const envBase = process.env.EXPO_PUBLIC_API_URL;
  const extraBase =
    (Constants.expoConfig as any)?.extra?.EXPO_PUBLIC_API_URL ||
    (Constants.expoConfig as any)?.extra?.apiUrl ||
    (Constants.manifest as any)?.extra?.EXPO_PUBLIC_API_URL ||
    (Constants.manifest as any)?.extra?.apiUrl;
  const rawBase = envBase || extraBase;
  if (!rawBase) return url;

  const base = String(rawBase).replace(/\/+$/, '');
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

type PromoMessage = { message: string };

export default function CartScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch();
  const items = useSelector((s: RootState) => s.cart.items);
  const appliedCoupon = useSelector((s: RootState) => s.cart.appliedCoupon);

  const showMaxQtyAlert = () => {
    Alert.alert('Limit reached', 'Maximum 10 units per product allowed');
  };

  const [offersOpen, setOffersOpen] = React.useState(false);

  const totalItems = useMemo(() => items.reduce((sum, it) => sum + (it.qty || 0), 0), [items]);

  const subtotal = useMemo(
    () =>
      items.reduce((sum, it) => {
        if ((it as any).isFree || (it as any).isGift) return sum;
        return sum + (it.qty || 0) * (it.price || 0);
      }, 0),
    [items]
  );

  const discountAmount = appliedCoupon?.discountAmount || 0;
  const finalSubtotal = Math.max(0, subtotal - discountAmount);

  const roundedCartTotal = useMemo(() => Math.round(subtotal), [subtotal]);
  const { data: promoMessages = [] } = useQuery<PromoMessage[]>({
    queryKey: ['promomessages', roundedCartTotal],
    queryFn: async () =>
      apiRequest<PromoMessage[]>('GET', `/api/promomessages?cartTotal=${encodeURIComponent(String(roundedCartTotal))}`),
    enabled: items.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  const handleApplyCoupon = (info: AppliedCouponInfo) => {
    dispatch(setCoupon(info));
  };

  const handleRemoveCoupon = () => {
    dispatch(removeCoupon());
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-white">
      <OffersPopup
        open={offersOpen}
        onClose={() => setOffersOpen(false)}
        cartTotal={subtotal}
        appliedCoupon={appliedCoupon}
        onApplyCoupon={handleApplyCoupon}
        onRemoveCoupon={handleRemoveCoupon}
      />
      <MobileHeader title="Your Shopping Cart" showBack onBack={() => navigation.goBack()} />

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 112 }}>
        <View className="px-4 pt-6">
          {promoMessages.length > 0 ? (
            <View className="mb-4">
              <View className="bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 flex-row items-center">
                <Ionicons name="gift-outline" size={16} color="#d97706" />
                <Text className="text-xs text-zinc-800 font-semibold ml-2 flex-1" numberOfLines={1}>
                  {promoMessages[0]?.message}
                </Text>
              </View>
            </View>
          ) : null}

          {items.length === 0 ? (
            <View className="items-center justify-center py-16">
              <Ionicons name="cart-outline" size={64} color="#d4d4d8" />
              <Text className="text-xl font-semibold text-zinc-900 mt-6">Your cart is empty</Text>
              <Text className="text-zinc-600 mt-2 text-center">
                Looks like you haven't added any products to your cart yet.
              </Text>
              <Pressable
                onPress={() => navigation.navigate('Main', { screen: 'Collections' })}
                className="mt-8 bg-black rounded-full px-8 py-4"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text className="text-white font-semibold">Explore Products</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View className="border border-zinc-200 rounded-2xl overflow-hidden">
                <View className="bg-zinc-50 p-4 border-b border-zinc-200 flex-row items-center justify-between">
                  <Text className="text-base font-semibold text-zinc-900">Cart Items ({totalItems})</Text>
                  <Text className="text-xs text-zinc-500">Items are reserved for 60 minutes</Text>
                </View>

                <View>
                  {items.map((it) => {
                    const src = toAbsoluteUrl(it.imageUrl);
                    const lineTotal = Math.round((it.qty || 0) * (it.price || 0));
                    const canDec = (it.qty || 1) > 1;
                    const canInc = (it.qty || 1) < 10;
                    const isFree = Boolean((it as any).isFree);
                    const isGift = Boolean((it as any).isGift);
                    const rowKey = `${it.id}-${isFree ? 'free' : 'paid'}-${isGift ? 'gift' : 'nogift'}`;

                    // Debug logging for free/gift products
                    if (isFree || isGift) {
                      console.log('[CartScreen] Free/Gift item:', { name: it.name, imageUrl: it.imageUrl, src, isFree, isGift });
                    }

                    return (
                      <View key={rowKey} className="p-4 border-b border-zinc-200">
                        <View className="flex-row">
                          <View className="w-20 h-20 bg-zinc-100 rounded-xl overflow-hidden mr-4">
                            {src ? (
                              <Image source={{ uri: src }} style={{ width: 80, height: 80 }} resizeMode="cover" />
                            ) : (
                              <View style={{ width: 80, height: 80 }} />
                            )}
                          </View>

                          <View className="flex-1">
                            <View className="flex-row items-start justify-between">
                              <View className="flex-1 pr-2">
                                <Text className="text-sm font-semibold text-zinc-900" numberOfLines={2}>
                                  {it.name}
                                </Text>
                                {isFree || isGift ? (
                                  <View className={isFree ? 'mt-1 self-start px-2 py-0.5 rounded-full bg-emerald-100' : 'mt-1 self-start px-2 py-0.5 rounded-full bg-violet-100'}>
                                    <Text className={isFree ? 'text-[10px] font-extrabold text-emerald-800' : 'text-[10px] font-extrabold text-violet-800'}>
                                      {isFree ? 'Free Product' : 'Gift Product'}
                                    </Text>
                                  </View>
                                ) : null}
                              </View>
                              <Pressable
                                onPress={() => {
                                  trackCart.removeFromCart(String(it.id), it.name);
                                  dispatch(removeFromCart({ id: it.id, isFree, isGift }));
                                  Toast.show({
                                    type: 'error',
                                    text1: 'Removed from Bag',
                                    text2: `${it.name} removed from your cart.`,
                                  });
                                }}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                className="flex-row items-center"
                              >
                                <Ionicons name="close" size={16} color="#ef4444" />
                                <Text className="text-xs text-red-500 ml-1">Remove</Text>
                              </Pressable>
                            </View>

                            <View className="flex-row items-end justify-between mt-4">
                              {isFree || isGift ? (
                                <View className="px-3 py-2 rounded-xl border border-zinc-200 bg-zinc-50">
                                  <Text className="text-xs font-semibold text-zinc-700">Qty: {it.qty || 1}</Text>
                                </View>
                              ) : (
                                <View className="flex-row items-center border border-zinc-200 rounded-xl overflow-hidden">
                                  <Pressable
                                    onPress={() => {
                                      const oldQty = Number(it.qty || 1);
                                      const newQty = oldQty - 1;
                                      trackCart.updateQty(String(it.id), oldQty, newQty);
                                      dispatch(setQty({ id: it.id, qty: newQty, isFree, isGift }));
                                    }}
                                    disabled={!canDec}
                                    className={canDec ? 'px-3 py-2 bg-white' : 'px-3 py-2 bg-zinc-100'}
                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                  >
                                    <Ionicons name="remove" size={16} color={canDec ? '#18181b' : '#a1a1aa'} />
                                  </Pressable>
                                  <View className="px-4 py-2 bg-white">
                                    <Text className="text-sm font-semibold text-zinc-900">{it.qty}</Text>
                                  </View>
                                  <Pressable
                                    onPress={() => {
                                      if (!canInc) {
                                        showMaxQtyAlert();
                                        return;
                                      }
                                      const nextQty = (it.qty || 1) + 1;
                                      trackCart.updateQty(String(it.id), Number(it.qty || 1), Number(nextQty));
                                      dispatch(setQty({ id: it.id, qty: nextQty, isFree, isGift }));
                                    }}
                                    disabled={!canInc}
                                    className={canInc ? 'px-3 py-2 bg-white' : 'px-3 py-2 bg-zinc-100'}
                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                  >
                                    <Ionicons name="add" size={16} color={canInc ? '#18181b' : '#a1a1aa'} />
                                  </Pressable>
                                </View>
                              )}

                              <Text className="text-base font-extrabold text-zinc-900">
                                {isFree || isGift ? '₹0' : `₹${lineTotal}`}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>

              <View className="mt-6 flex-row items-center justify-between">
                <Pressable
                  onPress={() => navigation.navigate('Main', { screen: 'Collections' })}
                  className="border border-zinc-900 rounded-xl px-4 py-3"
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Text className="text-zinc-900 font-semibold">← Continue Shopping</Text>
                </Pressable>

                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={18} color="#16a34a" />
                  <Text className="text-xs text-zinc-600 ml-2">Secure checkout</Text>
                </View>
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {items.length > 0 ? (
        <SafeBottomBar className="border-t border-zinc-200 bg-white px-4 py-4">
          <Pressable
            onPress={() => setOffersOpen(true)}
            className="w-full mb-4 bg-[#4b3a33] rounded-md py-3 items-center"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text className="text-white font-semibold text-xs" style={{ letterSpacing: 1 }}>
              {appliedCoupon ? `OFFER APPLIED: ${appliedCoupon.code}` : 'APPLY OFFERS'}
            </Text>
          </Pressable>

          <View className="mb-4 py-3 border-y border-zinc-200">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-medium text-zinc-900">Subtotal</Text>
              <Text className="text-sm font-semibold text-zinc-900">₹{Math.round(subtotal)}</Text>
            </View>
            {discountAmount > 0 && (
              <View className="flex-row items-center justify-between mt-2">
                <Text className="text-sm font-medium text-emerald-700">Coupon Discount ({appliedCoupon?.code})</Text>
                <Text className="text-sm font-semibold text-emerald-700">-₹{Math.round(discountAmount)}</Text>
              </View>
            )}
            {discountAmount > 0 && (
              <View className="flex-row items-center justify-between mt-2">
                <Text className="text-sm font-semibold text-zinc-900">Total</Text>
                <Text className="text-sm font-extrabold text-zinc-900">₹{Math.round(finalSubtotal)}</Text>
              </View>
            )}
          </View>

          <Pressable onPress={() => navigation.navigate('Checkout')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <LinearGradient
              colors={GOLD_GRADIENT_COLORS}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text className="text-black font-semibold">Proceed to Checkout</Text>
            </LinearGradient>
          </Pressable>
        </SafeBottomBar>
      ) : null}
    </SafeAreaView>
  );
}
