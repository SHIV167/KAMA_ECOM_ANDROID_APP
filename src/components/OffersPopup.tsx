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

export interface AppliedCouponInfo {
  code: string;
  discountAmount: number;
  type: 'percentage' | 'fixed';
  value: number;
  message?: string;
}

export default function OffersPopup({
  open,
  onClose,
  cartTotal = 0,
  appliedCoupon,
  onApplyCoupon,
  onRemoveCoupon,
  onApplyVoucher,
  onLogin,
}: {
  open: boolean;
  onClose: () => void;
  cartTotal?: number;
  appliedCoupon?: AppliedCouponInfo | null;
  onApplyCoupon?: (info: AppliedCouponInfo) => void;
  onRemoveCoupon?: () => void;
  onApplyVoucher?: (code: string) => void;
  onLogin?: () => void;
}) {
  const isAuthenticated = useSelector((s: RootState) => Boolean((s as any).auth?.isAuthenticated));
  const [couponCode, setCouponCode] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeCouponIndex, setActiveCouponIndex] = useState(0);
  const [validatingCode, setValidatingCode] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [justApplied, setJustApplied] = useState(false);

  // Fetch active coupons when popup opens
  useEffect(() => {
    if (open) {
      fetchCoupons();
    }
  }, [open]);

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<any[]>('GET', '/api/coupons/active', undefined, { auth: false });
      setCoupons(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching coupons:', error);
      setCoupons([]);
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

  const validateAndApply = async (code: string) => {
    if (!code) return;
    setValidatingCode(code);
    setValidationError(null);
    setJustApplied(false);
    try {
      const resp = await apiRequest<{
        valid?: boolean;
        discountValue?: number;
        coupon?: { type: 'percentage' | 'fixed'; value: string };
        message?: string;
      }>('POST', '/api/coupons/validate', { code, cartValue: cartTotal }, { auth: false });

      if (!resp?.valid) {
        throw new Error(resp?.message || 'Invalid coupon');
      }

      const discountAmount = Number(resp.discountValue || 0);
      const couponType = resp.coupon?.type || 'fixed';
      const couponValue = parseFloat(resp.coupon?.value || '0');

      const info: AppliedCouponInfo = {
        code: code.toUpperCase(),
        discountAmount,
        type: couponType,
        value: couponValue,
        message: resp.message || `You saved ₹${discountAmount.toFixed(0)}`,
      };

      if (onApplyCoupon) {
        onApplyCoupon(info);
      }
      setJustApplied(true);
      setCouponCode('');
      // Auto-close after a short delay so user sees the confirmation
      setTimeout(() => {
        setJustApplied(false);
        onClose();
      }, 1200);
    } catch (e: any) {
      setValidationError(e instanceof Error ? e.message : 'Failed to apply coupon');
    } finally {
      setValidatingCode(null);
    }
  };

  const applyCoupon = () => {
    validateAndApply(couponCode);
  };

  const applyVoucher = () => {
    const code = voucherCode.trim().toUpperCase();
    if (!code) return;
    (onApplyVoucher || ((c) => Alert.alert('Voucher', `Applied voucher: ${c}`)))(code);
  };

  const isCouponApplied = Boolean(appliedCoupon?.code);
  const appliedCode = appliedCoupon?.code?.toUpperCase();

  return (
    <SlideOver open={open} onClose={onClose} width={360}>
      <View className="flex-1 bg-white">
        <View className="flex-row items-center justify-between p-4 border-b border-zinc-200">
          <Pressable onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} className="w-9 h-9 items-center justify-center">
            <Ionicons name="arrow-back" size={20} color="#52525b" />
          </Pressable>
          <Text className="text-lg font-semibold text-zinc-900">Apply Offers</Text>
          <View className="w-9 h-9" />
        </View>

        <View className="flex-1 p-4">
          {/* Applied coupon banner */}
          {isCouponApplied && appliedCoupon ? (
            <View className="mb-4 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center flex-1">
                  <Ionicons name="checkmark-circle" size={20} color="#10b981" />
                  <View className="ml-2 flex-1">
                    <Text className="text-sm font-semibold text-emerald-800">
                      {appliedCoupon.code} applied
                    </Text>
                    <Text className="text-xs text-emerald-700 mt-0.5">
                      You saved ₹{Math.round(appliedCoupon.discountAmount)}
                    </Text>
                  </View>
                </View>
                <Pressable
                  onPress={() => {
                    setCouponCode('');
                    setValidationError(null);
                    if (onRemoveCoupon) onRemoveCoupon();
                  }}
                  className="px-3 py-1.5 rounded-lg border border-emerald-300"
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Text className="text-xs font-semibold text-emerald-800">Remove</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Success flash */}
          {justApplied && (
            <View className="mb-4 bg-emerald-50 border border-emerald-200 rounded-xl p-4 items-center">
              <Ionicons name="checkmark-circle" size={24} color="#10b981" />
              <Text className="text-sm font-semibold text-emerald-800 mt-1">Coupon applied successfully!</Text>
            </View>
          )}

          <View className="mb-5">
            <View className="flex-row">
              <TextInput
                value={couponCode}
                onChangeText={(t) => {
                  setCouponCode(t.toUpperCase());
                  setValidationError(null);
                }}
                placeholder={isCouponApplied ? 'Enter another coupon code' : 'Enter Coupon Code Here'}
                placeholderTextColor="#a1a1aa"
                editable={!validatingCode}
                className="flex-1 border border-zinc-200 rounded-l-xl px-4 py-3 text-zinc-900"
              />
              <Pressable
                onPress={applyCoupon}
                disabled={!couponCode.trim() || validatingCode !== null}
                className={
                  couponCode.trim() && validatingCode === null
                    ? 'border border-zinc-200 border-l-0 rounded-r-xl px-4 items-center justify-center bg-white'
                    : 'border border-zinc-200 border-l-0 rounded-r-xl px-4 items-center justify-center bg-zinc-100'
                }
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text className="text-zinc-900 font-semibold">
                  {validatingCode && couponCode.trim().toUpperCase() === validatingCode.toUpperCase() ? '...' : 'Apply'}
                </Text>
              </Pressable>
            </View>

            {validationError ? (
              <View className="flex-row items-center mt-2">
                <Ionicons name="alert-circle" size={14} color="#ef4444" />
                <Text className="text-xs text-red-600 ml-1 flex-1">{validationError}</Text>
              </View>
            ) : null}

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
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text className="text-zinc-900 font-semibold">Apply</Text>
              </Pressable>
            </View>

            {!isAuthenticated ? (
              <Pressable
                onPress={onLogin || (() => Alert.alert('Login', 'Login flow will be wired here.'))}
                className="w-full mt-4 bg-zinc-100 rounded-xl py-4 items-center"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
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
                        <View className="flex-row items-center mb-2">
                          <Ionicons name="ticket" size={18} color="#ad3132" style={{ marginRight: 8 }} />
                          <Text className="font-bold text-rose-700 text-lg">{coupon.code}</Text>
                          <View className="bg-rose-100 px-2 py-1 rounded">
                            <Text className="text-xs text-rose-700 font-semibold">{formatDiscount(coupon)}</Text>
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
                        {appliedCode === coupon.code.toUpperCase() ? (
                          <View className="bg-emerald-100 rounded-xl py-3 items-center mt-2 flex-row justify-center">
                            <Ionicons name="checkmark" size={16} color="#10b981" style={{ marginRight: 6 }} />
                            <Text className="text-emerald-800 font-semibold">Applied — You saved ₹{Math.round(appliedCoupon?.discountAmount || 0)}</Text>
                          </View>
                        ) : (
                          <Pressable
                            onPress={() => {
                              setCouponCode(coupon.code);
                              validateAndApply(coupon.code);
                            }}
                            disabled={validatingCode !== null}
                            className={
                              validatingCode !== null
                                ? 'bg-zinc-400 rounded-xl py-3 items-center mt-2'
                                : 'bg-zinc-900 rounded-xl py-3 items-center mt-2'
                            }
                          >
                            <Text className="text-white font-semibold">
                              {validatingCode === coupon.code ? 'Applying...' : 'Apply Offer'}
                            </Text>
                          </Pressable>
                        )}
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
            <View>
              {offers.map((msg: string, idx: number) => (
                <View key={idx} className="flex-row items-start mb-4">
                  <View className="pt-0.5">
                    <View className="w-5 h-5 items-center justify-center mr-3">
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
