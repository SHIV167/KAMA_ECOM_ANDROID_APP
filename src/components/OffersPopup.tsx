import { Ionicons } from '@expo/vector-icons';
import React, { useState, useEffect } from 'react';
import { Alert, Pressable, Text, TextInput, View, FlatList, Dimensions } from 'react-native';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import SlideOver from './SlideOver';
import { apiRequest } from '../lib/api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const COUPON_CARD_WIDTH = SCREEN_WIDTH - 32; // Full width minus padding

interface Coupon {
  id: number;
  code: string;
  name: string;
  description: string | null;
  type: 'percentage' | 'fixed';
  value: string;
  minOrderValue: number | null;
}

export default function OffersPopup({
  open,
  onClose,
  onApplyCoupon,
  onApplyVoucher,
  onLogin,
}: {
  open: boolean;
  onClose: () => void;
  onApplyCoupon?: (code: string) => void;
  onApplyVoucher?: (code: string) => void;
  onLogin?: () => void;
}) {
  const isAuthenticated = useSelector((s: RootState) => Boolean((s as any).auth?.isAuthenticated));
  const [couponCode, setCouponCode] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeCouponIndex, setActiveCouponIndex] = useState(0);

  // Fetch active coupons when popup opens
  useEffect(() => {
    if (open) {
      fetchCoupons();
    }
  }, [open]);

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const response = await apiRequest('GET', '/api/coupons/active', undefined, { auth: false }) as Response;
      const data = await response.json();
      setCoupons(data || []);
    } catch (error) {
      console.error('Error fetching coupons:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDiscount = (coupon: Coupon) => {
    if (coupon.type === 'percentage') {
      return `${coupon.value}% OFF`;
    }
    return `₹${coupon.value} OFF`;
  };

  const offers = [
    'Choose any 2 complimentary gifts worth up to Rs 3990 on orders above Rs 8000.',
    'Auto Complimentary NEW Premium Sample on every order!',
    "upto Rs 750 cashback on Freebie's Wallet*",
    'Enjoy 10X Membership Reward+ points on purchases with American Express*',
  ];

  const applyCoupon = () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) return;
    (onApplyCoupon || ((c) => Alert.alert('Coupon', `Applied coupon: ${c}`)))(code);
  };

  const applyVoucher = () => {
    const code = voucherCode.trim().toUpperCase();
    if (!code) return;
    (onApplyVoucher || ((c) => Alert.alert('Voucher', `Applied voucher: ${c}`)))(code);
  };

  return (
    <SlideOver open={open} onClose={onClose} width={360}>
      <View className="flex-1 bg-white">
        <View className="flex-row items-center justify-between p-4 border-b border-zinc-200">
          <Pressable onPress={onClose} hitSlop={10} className="w-9 h-9 items-center justify-center">
            <Ionicons name="arrow-back" size={20} color="#52525b" />
          </Pressable>
          <Text className="text-lg font-semibold text-zinc-900">Apply Offers</Text>
          <View className="w-9 h-9" />
        </View>

        <View className="flex-1 p-4">
          <View className="mb-5">
            <View className="flex-row">
              <TextInput
                value={couponCode}
                onChangeText={(t) => setCouponCode(t.toUpperCase())}
                placeholder="Enter Coupon Code Here"
                placeholderTextColor="#a1a1aa"
                className="flex-1 border border-zinc-200 rounded-l-xl px-4 py-3 text-zinc-900"
              />
              <Pressable
                onPress={applyCoupon}
                disabled={!couponCode.trim()}
                className={
                  couponCode.trim()
                    ? 'border border-zinc-200 border-l-0 rounded-r-xl px-4 items-center justify-center bg-white'
                    : 'border border-zinc-200 border-l-0 rounded-r-xl px-4 items-center justify-center bg-zinc-100'
                }
                hitSlop={10}
              >
                <Text className="text-zinc-900 font-semibold">Apply</Text>
              </Pressable>
            </View>

            <View className="flex-row mt-3">
              <TextInput
                value={voucherCode}
                onChangeText={(t) => setVoucherCode(t.toUpperCase())}
                placeholder="Enter Voucher Code ex KAMAXXXXXXXX"
                placeholderTextColor="#a1a1aa"
                className="flex-1 border border-zinc-200 rounded-l-xl px-4 py-3 text-zinc-900"
              />
              <Pressable
                onPress={applyVoucher}
                disabled={!voucherCode.trim()}
                className={
                  voucherCode.trim()
                    ? 'border border-zinc-200 border-l-0 rounded-r-xl px-4 items-center justify-center bg-white'
                    : 'border border-zinc-200 border-l-0 rounded-r-xl px-4 items-center justify-center bg-zinc-100'
                }
                hitSlop={10}
              >
                <Text className="text-zinc-900 font-semibold">Apply</Text>
              </Pressable>
            </View>

            {!isAuthenticated ? (
              <Pressable
                onPress={onLogin || (() => Alert.alert('Login', 'Login flow will be wired here.'))}
                className="w-full mt-4 bg-zinc-100 rounded-xl py-4 items-center"
                hitSlop={10}
              >
                <Text className="text-zinc-700 font-medium">Login to apply code</Text>
              </Pressable>
            ) : null}
          </View>

          <View className="mb-6">
            <Text className="text-base font-semibold text-zinc-900 mb-3">Available Coupons</Text>
            
            {loading ? (
              <View className="bg-zinc-50 border border-zinc-200 rounded-xl p-6 items-center">
                <Text className="text-zinc-600">Loading coupons...</Text>
              </View>
            ) : coupons.length === 0 ? (
              <View className="bg-zinc-50 border border-zinc-200 rounded-xl p-6 items-center">
                <Text className="text-zinc-600">No Coupon Available</Text>
              </View>
            ) : (
              <View>
                {/* Full-width coupon slider */}
                <FlatList
                  data={coupons}
                  keyExtractor={(item) => String(item.id)}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: 0 }}
                  onMomentumScrollEnd={(e) => {
                    const x = e.nativeEvent.contentOffset?.x ?? 0;
                    const idx = Math.round(x / COUPON_CARD_WIDTH);
                    setActiveCouponIndex(Math.max(0, Math.min(coupons.length - 1, idx)));
                  }}
                  renderItem={({ item: coupon }) => (
                    <View style={{ width: COUPON_CARD_WIDTH }} className="pr-4">
                      <View className="border border-zinc-200 rounded-xl p-4 bg-gradient-to-r from-amber-50 to-white">
                        <View className="flex-row items-center gap-2 mb-2">
                          <Ionicons name="ticket" size={18} color="#ad3132" />
                          <Text className="font-bold text-primary text-lg">{coupon.code}</Text>
                          <View className="bg-primary/10 px-2 py-1 rounded">
                            <Text className="text-xs text-primary font-semibold">{formatDiscount(coupon)}</Text>
                          </View>
                        </View>
                        <Text className="text-sm text-zinc-800 font-medium mb-1">{coupon.name}</Text>
                        {coupon.description && (
                          <Text className="text-xs text-zinc-500 mb-2">{coupon.description}</Text>
                        )}
                        {coupon.minOrderValue && coupon.minOrderValue > 0 && (
                          <Text className="text-xs text-zinc-500 mb-3">Min. order: ₹{coupon.minOrderValue}</Text>
                        )}
                        {/* Apply Button */}
                        <Pressable
                          onPress={() => {
                            setCouponCode(coupon.code);
                            applyCoupon();
                          }}
                          className="bg-zinc-900 rounded-xl py-3 items-center mt-2"
                        >
                          <Text className="text-white font-semibold">Apply Offer</Text>
                        </Pressable>
                      </View>
                    </View>
                  )}
                />
                
                {/* Pagination dots */}
                {coupons.length > 1 && (
                  <View className="flex-row justify-center mt-3">
                    {coupons.map((_, i) => (
                      <View
                        key={`dot-${i}`}
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          marginHorizontal: 4,
                          backgroundColor: i === activeCouponIndex ? '#ad3132' : '#d4d4d8',
                        }}
                      />
                    ))}
                  </View>
                )}
              </View>
            )}
          </View>

          <View>
            <Text className="text-base font-semibold text-zinc-900 mb-3">Offers</Text>
            <View className="gap-4">
              {offers.map((msg: string, idx: number) => (
                <View key={idx} className="flex-row items-start gap-3">
                  <View className="pt-0.5">
                    <View className="w-5 h-5 items-center justify-center">
                      <Ionicons name="gift-outline" size={16} color="#a1a1aa" />
                    </View>
                  </View>
                  <Text className="text-sm text-zinc-800 flex-1">{msg}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>
    </SlideOver>
  );
}
