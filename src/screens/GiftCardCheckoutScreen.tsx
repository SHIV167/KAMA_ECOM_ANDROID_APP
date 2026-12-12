import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';
import { useResponsive } from '../hooks/useResponsive';
import type { RootState } from '../store';
import {
  clearGiftCardCart,
  removeGiftCardFromCart,
  selectGiftCardItems,
  selectGiftCardTotal,
} from '../store/slices/giftCardSlice';

function formatINR(amount: number) {
  return `₹${Math.round(Number(amount || 0)).toLocaleString('en-IN')}`;
}

type UserAddress = {
  id: string;
  name?: string | null;
  phone?: string | null;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  isDefault: boolean;
};

type AddressesResponse = { addresses: UserAddress[] };

const THEME_RED = '#ad3132';
const THEME_RED_DARK = '#8b2222';

export default function GiftCardCheckoutScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch();
  const { isTablet, formWidth } = useResponsive();
  const user = useSelector((s: RootState) => s.auth.user);
  const items = useSelector(selectGiftCardItems as any) as any[];
  const total = useSelector(selectGiftCardTotal as any) as number;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [activeMethod, setActiveMethod] = useState<'upi' | 'prepaid' | null>(null);

  const [billing, setBilling] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
  });

  // Fetch user profile for email fallback
  const { data: profileUser, isLoading: profileLoading } = useQuery({
    queryKey: ['users-me-checkout'],
    queryFn: async () => {
      try {
        return await apiRequest<any>('GET', '/api/users/me');
      } catch {
        return null;
      }
    },
    enabled: Boolean(user),
    staleTime: 5 * 60 * 1000,
  });

  // Fetch saved addresses for auto-fill
  const { data: addrResp, isLoading: addrLoading } = useQuery<AddressesResponse>({
    queryKey: ['addresses-checkout'],
    queryFn: async () => {
      try {
        return await apiRequest<AddressesResponse>('GET', '/api/addresses');
      } catch {
        return { addresses: [] };
      }
    },
    enabled: Boolean(user),
    staleTime: 5 * 60 * 1000,
  });

  // Auto-fill billing from saved addresses (prefer default) or user profile
  useEffect(() => {
    const addresses = addrResp?.addresses || [];
    const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];
    const profile = profileUser || user;

    if (defaultAddr) {
      setBilling({
        name: defaultAddr.name || profile?.name || '',
        email: profile?.email || '',
        phone: defaultAddr.phone || profile?.phone || '',
        address: defaultAddr.address || '',
        city: defaultAddr.city || '',
        state: defaultAddr.state || '',
        zipCode: defaultAddr.zipCode || '',
      });
    } else if (profile) {
      setBilling({
        name: profile?.name || '',
        email: profile?.email || '',
        phone: profile?.phone || '',
        address: profile?.address || '',
        city: profile?.city || '',
        state: profile?.state || '',
        zipCode: profile?.zipCode || '',
      });
    }
  }, [addrResp, profileUser, user]);

  const isLoadingData = profileLoading || addrLoading;

  useEffect(() => {
    if (items.length === 0) {
      navigation.goBack();
    }
  }, [items.length, navigation]);

  const canPay = useMemo(() => {
    if (!items.length) return false;
    if (!billing.name.trim()) return false;
    if (!billing.email.trim() || !billing.email.includes('@')) return false;
    if (billing.phone.replace(/\D/g, '').length < 10) return false;
    if (!billing.address.trim()) return false;
    if (!billing.city.trim()) return false;
    if (!billing.state.trim()) return false;
    if (!/^[0-9]{6}$/.test(billing.zipCode.trim())) return false;
    return true;
  }, [items.length, billing]);

  const handlePayment = async (method: 'upi' | 'prepaid') => {
    if (!canPay || isSubmitting) return;

    setActiveMethod(method);
    setIsSubmitting(true);
    try {
      const order = await apiRequest<any>('POST', '/api/razorpay/giftcard-order', {
        amount: total,
        currency: 'INR',
        giftCards: items.map((it) => ({
          templateId: it.templateId,
          themeId: it.themeId,
          themeName: it.themeName,
          themeLabel: it.themeLabel,
          themeImageUrl: it.themeImageUrl,
          amount: it.amount,
          senderName: it.senderName,
          senderEmail: it.senderEmail,
          receiverName: it.receiverName,
          receiverEmail: it.receiverEmail,
          message: it.message,
          scheduledDate: it.scheduledDate,
        })),
        billingAddress: billing,
        paymentMethod: method === 'upi' ? 'upi' : 'prepaid',
      }, { auth: false });

      const keyId = String(order?.razorpayKeyId || '');
      const orderId = String(order?.orderId || '');
      const amountPaise = Number(order?.amount || 0);
      const currency = String(order?.currency || 'INR');
      const dbOrderId = order?.dbOrderId !== undefined && order?.dbOrderId !== null ? String(order.dbOrderId) : undefined;

      if (!keyId || !orderId || !amountPaise) {
        throw new Error('Payment initialization failed. Missing payment details.');
      }

      navigation.navigate('GiftCardRazorpayPayment', {
        keyId,
        orderId,
        amount: amountPaise,
        currency,
        dbOrderId,
        preferredPaymentMethod: method,
      });
    } catch (e) {
      Alert.alert('Payment failed', e instanceof Error ? e.message : 'Unable to start payment');
    } finally {
      setIsSubmitting(false);
      setActiveMethod(null);
    }
  };

  const renderInput = ({
    field,
    placeholder,
    keyboardType = 'default',
    autoCapitalize = 'words',
    maxLength,
    multiline = false,
  }: {
    field: keyof typeof billing;
    placeholder: string;
    keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'number-pad';
    autoCapitalize?: 'none' | 'words' | 'sentences';
    maxLength?: number;
    multiline?: boolean;
  }) => {
    const isFocused = focusedField === field;
    const value = billing[field];

    const handleChange = (t: string) => {
      let clean = t;
      if (field === 'phone') clean = t.replace(/\D/g, '').slice(0, 10);
      if (field === 'zipCode') clean = t.replace(/\D/g, '').slice(0, 6);
      setBilling((p) => ({ ...p, [field]: clean }));
    };

    return (
      <View
        className="rounded-xl px-4"
        style={{
          backgroundColor: '#ffffff',
          borderWidth: 2,
          borderColor: isFocused ? THEME_RED : '#e2e8f0',
          shadowColor: isFocused ? THEME_RED : '#000',
          shadowOffset: { width: 0, height: isFocused ? 4 : 1 },
          shadowOpacity: isFocused ? 0.12 : 0.02,
          shadowRadius: isFocused ? 12 : 4,
          elevation: isFocused ? 4 : 1,
          height: multiline ? 80 : 52,
          justifyContent: 'center',
        }}
      >
        <TextInput
          value={value}
          onChangeText={handleChange}
          onFocus={() => setFocusedField(field)}
          onBlur={() => setFocusedField(null)}
          placeholder={placeholder}
          placeholderTextColor="#94a3b8"
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          maxLength={maxLength}
          multiline={multiline}
          numberOfLines={multiline ? 3 : 1}
          textAlignVertical={multiline ? 'top' : 'center'}
          selectionColor={THEME_RED}
          className="flex-1"
          style={{ fontSize: 15, color: '#0f172a', fontWeight: '600', paddingVertical: 0 }}
        />
      </View>
    );
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1" style={{ backgroundColor: '#fafaf9' }}>
      <MobileHeader title="Checkout" showBack onBack={() => navigation.goBack()} />

      {isLoadingData ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={THEME_RED} />
          <Text className="text-zinc-500 text-sm mt-3">Loading your details...</Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1"
        >
          <ScrollView
            className="flex-1"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: 16,
              gap: 14,
              ...(isTablet ? { maxWidth: formWidth, alignSelf: 'center', width: '100%' } : {}),
            }}
          >
            {/* Gift Card Items */}
            <View className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
              <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
                <Text className="text-zinc-900 font-semibold">Your Gift Cards ({items.length})</Text>
              </View>
              <View className="p-4" style={{ gap: 12 }}>
                {items.map((it) => (
                  <View key={it.id} className="border border-zinc-200 rounded-2xl p-3">
                    <View className="flex-row" style={{ gap: 12 }}>
                      <View
                        className="w-24 h-20 rounded-xl overflow-hidden items-center justify-center"
                        style={{ backgroundColor: THEME_RED }}
                      >
                        {it.themeImageUrl ? (
                          <Image source={{ uri: String(it.themeImageUrl) }} style={{ width: 96, height: 72 }} resizeMode="contain" />
                        ) : (
                          <Ionicons name="gift-outline" size={30} color="#fff" />
                        )}
                      </View>
                      <View className="flex-1">
                        <View className="flex-row items-start justify-between">
                          <View className="flex-1 pr-2">
                            <Text className="text-zinc-900 font-extrabold" numberOfLines={2}>
                              {String(it.themeLabel || 'Gift Card')}
                            </Text>
                            <Text className="text-zinc-600 text-xs mt-1">
                              ₹{Number(it.amount || 0).toLocaleString('en-IN')}
                            </Text>
                            <Text className="text-zinc-500 text-xs mt-1" numberOfLines={1}>
                              To: {it.receiverName}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => dispatch(removeGiftCardFromCart({ id: it.id }) as any)}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            className="w-8 h-8 rounded-full bg-red-50 items-center justify-center"
                          >
                            <Ionicons name="trash-outline" size={16} color="#ef4444" />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Billing Address */}
            <View className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
              <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
                <Text className="text-zinc-900 font-semibold">Billing Details</Text>
                <Text className="text-zinc-500 text-xs mt-1">Auto-filled from your profile. Edit if needed.</Text>
              </View>
              <View className="p-4" style={{ gap: 10 }}>
                {renderInput({ field: 'name', placeholder: 'Full Name' })}
                {renderInput({ field: 'email', placeholder: 'Email', keyboardType: 'email-address', autoCapitalize: 'none' })}
                {renderInput({ field: 'phone', placeholder: 'Phone Number', keyboardType: 'phone-pad' })}
                {renderInput({ field: 'address', placeholder: 'Street Address', multiline: true })}
                <View className="flex-row" style={{ gap: 10 }}>
                  <View className="flex-1">{renderInput({ field: 'city', placeholder: 'City' })}</View>
                  <View className="flex-1">{renderInput({ field: 'state', placeholder: 'State' })}</View>
                </View>
                {renderInput({ field: 'zipCode', placeholder: 'PIN Code', keyboardType: 'number-pad' })}
              </View>
            </View>

            {/* Payment Method */}
            <View className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
              <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
                <Text className="text-zinc-900 font-semibold">Payment Method</Text>
                <Text className="text-zinc-500 text-xs mt-1">Secured by Razorpay • Choose how you want to pay</Text>
              </View>
              <View className="p-4" style={{ gap: 10 }}>
                <View
                  className="rounded-2xl p-4 flex-row items-center"
                  style={{ borderWidth: 1.5, borderColor: '#e2e8f0', backgroundColor: '#ffffff' }}
                >
                  <View
                    className="w-10 h-10 rounded-xl items-center justify-center"
                    style={{ backgroundColor: '#0d9488' }}
                  >
                    <Ionicons name="phone-portrait-outline" size={20} color="#fff" />
                  </View>
                  <View className="ml-3 flex-1">
                    <Text className="text-zinc-900 font-extrabold">UPI</Text>
                    <Text className="text-zinc-500 text-xs mt-1">
                      Google Pay, PhonePe, Paytm, BHIM
                    </Text>
                  </View>
                </View>

                <View
                  className="rounded-2xl p-4 flex-row items-center"
                  style={{ borderWidth: 1.5, borderColor: '#e2e8f0', backgroundColor: '#ffffff' }}
                >
                  <View
                    className="w-10 h-10 rounded-xl items-center justify-center"
                    style={{ backgroundColor: THEME_RED }}
                  >
                    <Ionicons name="card-outline" size={20} color="#fff" />
                  </View>
                  <View className="ml-3 flex-1">
                    <Text className="text-zinc-900 font-extrabold">Card / Wallet / NetBanking</Text>
                    <Text className="text-zinc-500 text-xs mt-1">
                      Credit, Debit, Wallets, All Banks
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Order Summary */}
            <View className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
              <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
                <Text className="text-zinc-900 font-semibold">Order Summary</Text>
              </View>
              <View className="p-4" style={{ gap: 10 }}>
                <View className="flex-row items-center justify-between">
                  <Text className="text-zinc-600">Subtotal ({items.length} item{items.length !== 1 ? 's' : ''})</Text>
                  <Text className="text-zinc-900 font-semibold">{formatINR(total)}</Text>
                </View>
                <View className="flex-row items-center justify-between">
                  <Text className="text-zinc-600">Delivery</Text>
                  <Text className="font-semibold" style={{ color: THEME_RED }}>FREE</Text>
                </View>
                <View className="h-px bg-zinc-200" />
                <View className="flex-row items-center justify-between">
                  <Text className="text-zinc-900 font-extrabold text-base">Total Payable</Text>
                  <Text className="font-extrabold text-base" style={{ color: THEME_RED }}>
                    {formatINR(total)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Payment Buttons */}
            <View style={{ gap: 10 }}>
              <View className="flex-row" style={{ gap: 10 }}>
                <Pressable
                  onPress={() => handlePayment('upi')}
                  disabled={!canPay || isSubmitting}
                  className="flex-1 rounded-2xl py-4 items-center flex-row justify-center overflow-hidden"
                  style={{
                    backgroundColor: !canPay || isSubmitting ? '#d1d5db' : '#0d9488',
                    shadowColor: !canPay || isSubmitting ? 'transparent' : '#0d9488',
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: !canPay || isSubmitting ? 0 : 0.25,
                    shadowRadius: 12,
                    elevation: !canPay || isSubmitting ? 0 : 6,
                  }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  {isSubmitting && activeMethod === 'upi' ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="phone-portrait-outline" size={18} color="#fff" />
                      <Text className="text-white font-extrabold text-sm ml-2">
                        Pay with UPI
                      </Text>
                    </>
                  )}
                </Pressable>

                <Pressable
                  onPress={() => handlePayment('prepaid')}
                  disabled={!canPay || isSubmitting}
                  className="flex-1 rounded-2xl py-4 items-center flex-row justify-center overflow-hidden"
                  style={{
                    backgroundColor: !canPay || isSubmitting ? '#d1d5db' : THEME_RED,
                    shadowColor: !canPay || isSubmitting ? 'transparent' : THEME_RED,
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: !canPay || isSubmitting ? 0 : 0.25,
                    shadowRadius: 12,
                    elevation: !canPay || isSubmitting ? 0 : 6,
                  }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  {isSubmitting && activeMethod === 'prepaid' ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="card-outline" size={18} color="#fff" />
                      <Text className="text-white font-extrabold text-sm ml-2">
                        Pay with Card
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            </View>

            {/* Clear bag — subtle */}
            <Pressable
              onPress={() => {
                Alert.alert(
                  'Clear Gift Card Bag?',
                  'This will remove all gift cards from your bag.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Clear',
                      style: 'destructive',
                      onPress: () => {
                        dispatch(clearGiftCardCart());
                        navigation.goBack();
                      },
                    },
                  ]
                );
              }}
              className="py-3 items-center mb-4"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text className="text-zinc-400 text-sm font-medium">Clear Gift Card Bag</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}
