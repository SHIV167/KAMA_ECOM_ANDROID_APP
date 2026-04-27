import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View, ActivityIndicator, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ScrollView } from '../components/UniversalScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import MobileHeader from '../components/MobileHeader';
import SafeBottomBar from '../components/SafeBottomBar';
import { apiRequest } from '../lib/api';
import type { RootState } from '../store';
import { clearCart } from '../store/slices/cartSlice';
import { updateProfile } from '../store/slices/authSlice';
import { useIsFocused } from '@react-navigation/native';

type ConfigResponse = {
  taxEnabled?: boolean;
  taxPercentage?: number;
  razorpayKeyId?: string;
};

type PaymentGatewaysResponse = {
  razorpay?: {
    enabled: boolean;
    isDefault: boolean;
    keyId: string | null;
  };
  payu?: {
    enabled: boolean;
    isDefault: boolean;
    merchantKey: string | null;
  };
  gokwik?: {
    enabled: boolean;
    isDefault: boolean;
    merchantId: string | null;
  };
  cod?: {
    enabled: boolean;
    isDefault: boolean;
  };
  default?: string;
};

type ShipmentProvidersResponse = {
  shiprocket?: {
    enabled: boolean;
    isDefault: boolean;
    sourcePincode: string | null;
  };
  default?: string;
};

type PaymentMethod = 'cod' | 'upi' | 'card';

type PostalApiResponse = Array<{
  Status?: string;
  PostOffice?: Array<{
    District?: string;
    State?: string;
    Country?: string;
  }>;
}>;

const VALID_PINCODES = [
  '110030',
  '400002',
  '400003',
  '400004',
  '400005',
  '400006',
  '400007',
  '400008',
  '400009',
  '400010',
  '500001',
  '500002',
  '500003',
  '500004',
  '500005',
  '500006',
  '500007',
  '500008',
  '500009',
  '500010',
  '600001',
  '600002',
  '600003',
  '600004',
  '600005',
  '600006',
  '600007',
  '600008',
  '600009',
  '600010',
  '700001',
  '700002',
  '700003',
  '700004',
  '700005',
  '700006',
  '700007',
  '700008',
  '700009',
  '700010',
];

const DELIVERY_ESTIMATION_DAYS = {
  STANDARD_DAYS: 3,
  FAST_DAYS: 1,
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

function formatINR(amount?: number | null): string {
  if (amount === undefined || amount === null) return '';
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function discountPctFrom(original?: number, discounted?: number | null): number | null {
  const o = Number(original);
  const d = discounted === null || discounted === undefined ? NaN : Number(discounted);
  if (!Number.isFinite(o) || !Number.isFinite(d) || o <= 0) return null;
  if (d >= o) return null;
  const pct = Math.round(((o - d) / o) * 100);
  return pct > 0 ? pct : null;
}

export default function CheckoutScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch();
  const isFocused = useIsFocused();

  const orderCompletionRef = useRef(false);

  const user = useSelector((s: RootState) => s.auth.user);
  const cartItems = useSelector((s: RootState) => s.cart.items);

  // Track abandoned cart - log when user enters checkout with items
  const cartActivityLoggedRef = useRef(false);
  const cartValueRef = useRef(0);

  useEffect(() => {
    if (isFocused && cartItems.length > 0 && user?.id && !cartActivityLoggedRef.current) {
      const cartValue = cartItems.reduce((sum, it) => sum + (it.qty || 0) * (it.price || 0), 0);
      cartValueRef.current = cartValue;
      
      // Log cart activity for abandoned cart tracking
      apiRequest('POST', '/api/track-activity', {
        activityType: 'cart',
        cartValue,
        userId: user.id,
        metadata: {
          cartItems: cartItems.map(it => ({
            productId: it.id,
            productName: it.name,
            quantity: it.qty,
            price: it.price,
          })),
          itemCount: cartItems.length,
        },
      }).catch(err => console.error('Failed to track cart activity:', err));
      
      cartActivityLoggedRef.current = true;
    }
  }, [isFocused, cartItems, user?.id]);

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || '');
  const [state, setState] = useState(user?.state || '');
  const [zipCode, setZipCode] = useState(user?.zipCode || '');
  const [country, setCountry] = useState('India');

  const hasSavedAddress = Boolean(
    user?.address?.trim() && user?.city?.trim() && user?.state?.trim() && user?.zipCode?.trim()
  );
  const [isEditingAddress, setIsEditingAddress] = useState(!hasSavedAddress);
  const [isSavingAddress, setIsSavingAddress] = useState(false);

  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const postalLookupTimer = useRef<number | null>(null);
  const lastPostalLookupRef = useRef<string>('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  const [isZipValid, setIsZipValid] = useState<boolean | null>(null);
  const [shippingCheck, setShippingCheck] = useState<{ serviceable: boolean; deliveryDays?: number } | null>(null);

  const { data: cfg } = useQuery<ConfigResponse>({
    queryKey: ['config'],
    queryFn: async () => apiRequest<ConfigResponse>('GET', '/api/config', undefined, { auth: false }),
  });

  // Fetch payment gateways from new separate endpoint
  const { data: paymentGateways } = useQuery<PaymentGatewaysResponse>({
    queryKey: ['payment-gateways'],
    queryFn: async () => apiRequest<PaymentGatewaysResponse>('GET', '/api/payment-gateways/public', undefined, { auth: false }),
  });

  // Fetch shipment providers from new separate endpoint
  const { data: shipmentProviders } = useQuery<ShipmentProvidersResponse>({
    queryKey: ['shipment-providers'],
    queryFn: async () => apiRequest<ShipmentProvidersResponse>('GET', '/api/shipment-providers/public', undefined, { auth: false }),
  });

  const subtotal = useMemo(
    () =>
      cartItems.reduce((sum, it) => {
        if ((it as any).isFree || (it as any).isGift) return sum;
        return sum + (it.qty || 0) * (it.price || 0);
      }, 0),
    [cartItems]
  );

  const discountedSubtotal = useMemo(() => Math.max(0, subtotal - (discountAmount || 0)), [subtotal, discountAmount]);

  const shippingFee = useMemo(() => (discountedSubtotal > 500 ? 0 : 50), [discountedSubtotal]);
  const taxAmount = useMemo(() => {
    if (!cfg?.taxEnabled) return 0;
    const pct = Number(cfg?.taxPercentage || 0);
    if (!Number.isFinite(pct) || pct <= 0) return 0;
    return discountedSubtotal * (pct / 100);
  }, [cfg, discountedSubtotal]);

  const totalAmount = useMemo(() => discountedSubtotal + shippingFee + taxAmount, [discountedSubtotal, shippingFee, taxAmount]);

  const canSubmit = useMemo(() => {
    if (cartItems.length === 0) return false;
    if (!name.trim()) return false;
    if (!email.trim() || !email.includes('@')) return false;
    if (!phone.trim() || phone.replace(/\D/g, '').trim().length < 10) return false;
    if (!address.trim()) return false;
    if (!city.trim()) return false;
    if (!state.trim()) return false;
    if (!zipCode.trim() || zipCode.trim().length !== 6) return false;
    if (!country.trim()) return false;
    if (isZipValid === false) return false;
    if (shippingCheck && shippingCheck.serviceable === false) return false;
    return true;
  }, [cartItems.length, name, email, phone, address, city, state, zipCode, country, isZipValid, shippingCheck]);

  const validateZip = (value: string) => {
    const v = value.trim();
    if (!v) {
      setIsZipValid(null);
      setShippingCheck(null);
      return;
    }
    if (!/^\d{6}$/.test(v)) {
      setIsZipValid(false);
      setShippingCheck(null);
      return;
    }

    setIsZipValid(true);
    if (VALID_PINCODES.includes(v)) {
      const isFast = v.startsWith('400');
      setShippingCheck({ serviceable: true, deliveryDays: isFast ? DELIVERY_ESTIMATION_DAYS.FAST_DAYS : DELIVERY_ESTIMATION_DAYS.STANDARD_DAYS });
    } else {
      setShippingCheck({ serviceable: false });
    }
  };

  useEffect(() => {
    if (zipCode?.trim()) {
      validateZip(zipCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveAddress = async () => {
    if (isSavingAddress) return;

    setTouched((p) => ({
      ...p,
      address: true,
      zipCode: true,
      city: true,
      state: true,
      country: true,
    }));

    if (addressError || cityError || stateError || zipError || countryError) {
      return;
    }

    setIsSavingAddress(true);
    try {
      await (dispatch as any)(
        updateProfile({
          phone: phone || undefined,
          address,
          city,
          state,
          zipCode,
        })
      ).unwrap();
      setIsEditingAddress(false);
    } catch (e) {
      Alert.alert('Update failed', e instanceof Error ? e.message : 'Unable to save address');
    } finally {
      setIsSavingAddress(false);
    }
  };

  const emailError = useMemo(() => {
    const v = email.trim();
    if (!v) return 'Email is required';
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    return ok ? null : 'Enter a valid email address';
  }, [email]);

  const phoneError = useMemo(() => {
    const digits = phone.replace(/\D/g, '');
    if (!digits) return 'Phone number is required';
    if (digits.length < 10) return 'Enter a valid phone number';
    return null;
  }, [phone]);

  const nameError = useMemo(() => {
    const v = name.trim();
    if (!v) return 'Full name is required';
    if (v.length < 2) return 'Enter full name';
    return null;
  }, [name]);

  const addressError = useMemo(() => {
    const v = address.trim();
    if (!v) return 'Address is required';
    if (v.length < 6) return 'Enter a complete address';
    return null;
  }, [address]);

  const zipError = useMemo(() => {
    const v = zipCode.trim();
    if (!v) return 'Pincode is required';
    if (!/^\d{6}$/.test(v)) return 'Pincode must be 6 digits';
    if (shippingCheck?.serviceable === false) return 'Delivery is not available for this pincode';
    if (isZipValid === false) return 'Delivery is not available for this pincode';
    return null;
  }, [zipCode, isZipValid, shippingCheck?.serviceable]);

  const cityError = useMemo(() => {
    const v = city.trim();
    if (!v) return 'City is required';
    return null;
  }, [city]);

  const stateError = useMemo(() => {
    const v = state.trim();
    if (!v) return 'State is required';
    return null;
  }, [state]);

  const countryError = useMemo(() => {
    const v = country.trim();
    if (!v) return 'Country is required';
    return null;
  }, [country]);

  const inputBorderClass = (field: string, err: string | null) => {
    const isTouched = Boolean(touched[field]);
    if (!isTouched) return 'border-zinc-200';
    return err ? 'border-red-500' : 'border-emerald-500';
  };

  const maybeAutofillFromPincode = async (pin: string) => {
    const v = pin.trim();
    if (!/^\d{6}$/.test(v)) return;
    if (lastPostalLookupRef.current === v) return;
    lastPostalLookupRef.current = v;
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${v}`, {
        headers: { 'Accept': 'application/json' },
      });
      if (!res.ok) {
        console.warn('[Pincode] API request failed:', res.status);
        return;
      }
      const data = (await res.json()) as PostalApiResponse;
      const first = Array.isArray(data) ? data[0] : null;
      if (first?.Status === 'Error') {
        console.warn('[Pincode] Invalid pincode:', v);
        return;
      }
      const office = first?.PostOffice?.[0];
      if (!office) {
        console.warn('[Pincode] No post office found for:', v);
        return;
      }
      const nextCity = office?.District ? String(office.District) : '';
      const nextState = office?.State ? String(office.State) : '';
      const nextCountry = office?.Country ? String(office.Country) : 'India';
      if (nextCity) setCity(nextCity);
      if (nextState) setState(nextState);
      if (nextCountry) setCountry(nextCountry);
      console.log('[Pincode] Auto-filled:', { city: nextCity, state: nextState, country: nextCountry });
    } catch (err) {
      console.warn('[Pincode] Failed to fetch address data:', err);
    }
  };

  useEffect(() => {
    const v = zipCode.trim();
    if (postalLookupTimer.current) {
      clearTimeout(postalLookupTimer.current);
      postalLookupTimer.current = null;
    }

    if (!/^\d{6}$/.test(v)) return;

    postalLookupTimer.current = setTimeout(() => {
      maybeAutofillFromPincode(v);
    }, 450) as unknown as number;

    return () => {
      if (postalLookupTimer.current) {
        clearTimeout(postalLookupTimer.current);
        postalLookupTimer.current = null;
      }
    };
  }, [zipCode]);

  const applyCoupon = async () => {
    const code = couponCode.trim();
    if (!code) return;
    setIsApplyingCoupon(true);
    setCouponMessage(null);
    try {
      const resp = await apiRequest<{ valid: boolean; discountValue: number; message?: string }>(
        'POST',
        '/api/coupons/validate',
        { code, cartValue: subtotal },
        { auth: false }
      );

      if (!resp?.valid) {
        throw new Error(resp?.message || 'Invalid coupon');
      }

      setAppliedCoupon(code.toUpperCase());
      setDiscountAmount(Number(resp.discountValue || 0));
      setCouponMessage(resp.message || 'Coupon applied');
    } catch (e) {
      setAppliedCoupon(null);
      setDiscountAmount(0);
      setCouponMessage(e instanceof Error ? e.message : 'Failed to apply coupon');
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setDiscountAmount(0);
    setCouponMessage(null);
    setCouponCode('');
  };

  const submitOrder = async () => {
    if (!canSubmit || isSubmitting) return;
    if (orderCompletionRef.current) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const payload = {
        order: {
          userId: user?.id || '',
          status: paymentMethod === 'cod' ? 'pending' : 'processing',
          totalAmount,
          billingCustomerName: name,
          billingLastName: '',
          billingAddress: address,
          billingCity: city,
          billingState: state,
          billingPincode: zipCode,
          billingCountry: country,
          billingEmail: email,
          billingPhone: phone,
          shippingIsBilling: true,
          shippingAddress: address,
          shippingCity: city,
          shippingState: state,
          shippingPincode: zipCode,
          shippingCountry: country,
          paymentMethod,
          paymentStatus: paymentMethod === 'cod' ? 'unpaid' : 'pending',
          couponCode: appliedCoupon || null,
          discountAmount: discountAmount || 0,
          taxAmount,
          shippingAmount: shippingFee,
          currency: 'INR',
        },
        items: cartItems.map((i) => ({
          productId: i.id,
          quantity: i.qty,
          price: i.price,
        })),
      };

      if (paymentMethod === 'cod') {
        const resp = await apiRequest<any>('POST', '/api/orders', payload, { auth: false });

        // Validate response has order ID (support multiple shapes)
        const createdOrderId =
          resp?.order?.id ||
          resp?.order?._id ||
          resp?.id ||
          resp?._id ||
          resp?.orderId;
        if (!createdOrderId) {
          console.error('[Checkout] Order creation response missing order.id:', JSON.stringify(resp));
          throw new Error('Order created but ID not received. Please check your orders.');
        }
        
        console.log('[Checkout] Order created successfully with ID:', createdOrderId);
        orderCompletionRef.current = true;

        // Log order activity for abandoned cart tracking (marks cart as converted)
        if (user?.id) {
          apiRequest('POST', '/api/track-activity', {
            activityType: 'order',
            userId: user.id,
            cartValue: totalAmount,
            metadata: { orderId: createdOrderId },
          }).catch(err => console.error('Failed to track order activity:', err));
        }

        // Navigate first, then clear cart (prevents totals/UI flipping to 0 before transition)
        navigation.reset({
          index: 1,
          routes: [{ name: 'Main' }, { name: 'ThankYou', params: { orderId: String(createdOrderId) } }],
        });

        setTimeout(() => {
          dispatch(clearCart());
          orderCompletionRef.current = false;
        }, 800);
        return;
      }

      // Use Razorpay key from new payment gateways endpoint (preferred) or fallback to config
      const keyId = paymentGateways?.razorpay?.keyId || cfg?.razorpayKeyId;
      if (!keyId) {
        throw new Error('Razorpay key is not configured. Please check payment gateway settings.');
      }

      // Check if Razorpay is enabled
      if (paymentGateways?.razorpay?.enabled === false) {
        throw new Error('Razorpay payment is currently disabled. Please use COD or contact support.');
      }

      const rp = await apiRequest<{ orderId: string; amount: number; currency: string }>(
        'POST',
        '/api/razorpay/order',
        { amount: totalAmount, currency: 'INR' },
        { auth: false }
      );

      navigation.navigate('RazorpayPayment', {
        keyId,
        orderId: rp.orderId,
        amount: rp.amount,
        currency: rp.currency,
        pendingOrderPayload: payload,
        preferredPaymentMethod: paymentMethod, // 'upi' or 'card'
      });
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Checkout failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-white">
      <MobileHeader title="Checkout" showBack onBack={() => navigation.goBack()} />

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 112 }}>
        <View className="px-4 pt-4">
          <Text className="text-lg font-semibold text-zinc-900">Contact</Text>

          <View className="mt-3 gap-3">
            <View>
              <TextInput
                value={name}
                onChangeText={(t) => setName(t)}
                onBlur={() => setTouched((p) => ({ ...p, name: true }))}
                placeholder="Full name"
                className={`border ${inputBorderClass('name', nameError)} rounded-xl px-4 py-3 text-zinc-900`}
              />
              {touched.name && nameError ? <Text className="text-xs text-red-600 mt-1">{nameError}</Text> : null}
            </View>
            <TextInput
              value={email}
              onChangeText={setEmail}
              onBlur={() => setTouched((p) => ({ ...p, email: true }))}
              placeholder="Email"
              keyboardType="email-address"
              autoCapitalize="none"
              className={`border ${inputBorderClass('email', emailError)} rounded-xl px-4 py-3 text-zinc-900`}
            />
            {touched.email && emailError ? <Text className="text-xs text-red-600 -mt-1">{emailError}</Text> : null}
            <TextInput
              value={phone}
              onChangeText={(t) => {
                const digits = t.replace(/\D/g, '').slice(0, 10);
                setPhone(digits);
              }}
              onBlur={() => setTouched((p) => ({ ...p, phone: true }))}
              placeholder="Phone"
              keyboardType="phone-pad"
              className={`border ${inputBorderClass('phone', phoneError)} rounded-xl px-4 py-3 text-zinc-900`}
            />
            {touched.phone && phoneError ? <Text className="text-xs text-red-600 -mt-1">{phoneError}</Text> : null}
          </View>

          <Text className="text-lg font-semibold text-zinc-900 mt-7">Delivery address</Text>
          {!isEditingAddress && hasSavedAddress ? (
            <View className="mt-3 rounded-2xl border border-zinc-200 bg-white p-4">
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-3">
                  <Text className="text-sm font-semibold text-zinc-900">Saved address</Text>
                  <Text className="text-sm text-zinc-700 mt-2">{address}</Text>
                  <Text className="text-sm text-zinc-700 mt-1">
                    {city}, {state} {zipCode}
                  </Text>
                  <Text className="text-sm text-zinc-700 mt-1">{country}</Text>
                  {shippingCheck?.serviceable === true ? (
                    <Text className="text-xs text-emerald-700 mt-2">Delivery available • Estimated {shippingCheck.deliveryDays} day(s)</Text>
                  ) : shippingCheck?.serviceable === false ? (
                    <Text className="text-xs text-red-600 mt-2">Delivery is not available for this pincode</Text>
                  ) : null}
                </View>

                <Pressable
                  onPress={() => {
                    setIsEditingAddress(true);
                    setTouched({});
                  }}
                  className="px-3 py-2 rounded-xl border border-zinc-200"
                >
                  <Text className="text-sm font-semibold text-zinc-900">Edit</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View className="mt-3 gap-3">
              <View>
                <TextInput
                  value={address}
                  onChangeText={setAddress}
                  onBlur={() => setTouched((p) => ({ ...p, address: true }))}
                  placeholder="Address"
                  className={`border ${inputBorderClass('address', addressError)} rounded-xl px-4 py-3 text-zinc-900`}
                />
                {touched.address && addressError ? <Text className="text-xs text-red-600 mt-1">{addressError}</Text> : null}
              </View>
              <TextInput
                value={zipCode}
                onChangeText={(t) => {
                  const digits = t.replace(/\D/g, '').slice(0, 6);
                  setZipCode(digits);
                  validateZip(digits);
                }}
                onBlur={() => setTouched((p) => ({ ...p, zipCode: true }))}
                placeholder="Pincode"
                keyboardType="number-pad"
                className={`border ${inputBorderClass('zipCode', zipError)} rounded-xl px-4 py-3 text-zinc-900`}
              />

              {touched.zipCode && zipError ? <Text className="text-xs text-red-600 -mt-1">{zipError}</Text> : null}
              {shippingCheck?.serviceable === true ? (
                <Text className="text-xs text-emerald-700 -mt-1">Delivery available • Estimated {shippingCheck.deliveryDays} day(s)</Text>
              ) : null}
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <TextInput
                    value={city}
                    onChangeText={setCity}
                    onBlur={() => setTouched((p) => ({ ...p, city: true }))}
                    placeholder="City"
                    className={`border ${inputBorderClass('city', cityError)} rounded-xl px-4 py-3 text-zinc-900`}
                  />
                  {touched.city && cityError ? <Text className="text-xs text-red-600 mt-1">{cityError}</Text> : null}
                </View>
                <View className="flex-1">
                  <TextInput
                    value={state}
                    onChangeText={setState}
                    onBlur={() => setTouched((p) => ({ ...p, state: true }))}
                    placeholder="State"
                    className={`border ${inputBorderClass('state', stateError)} rounded-xl px-4 py-3 text-zinc-900`}
                  />
                  {touched.state && stateError ? <Text className="text-xs text-red-600 mt-1">{stateError}</Text> : null}
                </View>
              </View>
              <View>
                <TextInput
                  value={country}
                  onChangeText={setCountry}
                  onBlur={() => setTouched((p) => ({ ...p, country: true }))}
                  placeholder="Country"
                  className={`border ${inputBorderClass('country', countryError)} rounded-xl px-4 py-3 text-zinc-900`}
                />
                {touched.country && countryError ? <Text className="text-xs text-red-600 mt-1">{countryError}</Text> : null}
              </View>

              <View className="flex-row gap-3 mt-2">
                <Pressable
                  onPress={() => {
                    if (hasSavedAddress) {
                      setIsEditingAddress(false);
                      setTouched({});
                      return;
                    }
                    saveAddress();
                  }}
                  className="flex-1 rounded-xl border border-zinc-200 py-3 items-center"
                >
                  <Text className="text-sm font-semibold text-zinc-900">Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={saveAddress}
                  disabled={isSavingAddress}
                  style={{ backgroundColor: '#ad3132' }}
                  className="flex-1 rounded-xl py-3 items-center"
                >
                  {isSavingAddress ? <ActivityIndicator color="#fff" /> : <Text className="text-sm font-semibold text-white">Save</Text>}
                </Pressable>
              </View>
            </View>
          )}

          <Text className="text-lg font-semibold text-zinc-900 mt-7">Coupon</Text>
          <View className="mt-3 rounded-2xl border border-zinc-200 bg-white p-4">
            {appliedCoupon ? (
              <View className="flex-row items-center justify-between">
                <View>
                  <Text className="text-zinc-900 font-semibold">{appliedCoupon}</Text>
                  <Text className="text-xs text-emerald-700 mt-1">Discount: {formatINR(discountAmount)}</Text>
                </View>
                <Pressable onPress={removeCoupon} className="px-4 py-2 rounded-xl border border-zinc-200" hitSlop={10}>
                  <Text className="text-zinc-900 font-semibold">Remove</Text>
                </Pressable>
              </View>
            ) : (
              <View>
                <View className="flex-row items-center gap-3">
                  <TextInput
                    value={couponCode}
                    onChangeText={setCouponCode}
                    placeholder="Enter coupon code"
                    autoCapitalize="characters"
                    className="flex-1 border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                  />
                  <Pressable
                    onPress={applyCoupon}
                    disabled={isApplyingCoupon || !couponCode.trim()}
                    className={`px-4 py-3 rounded-xl ${isApplyingCoupon || !couponCode.trim() ? 'bg-zinc-300' : 'bg-black'}`}
                    hitSlop={10}
                  >
                    <Text className={`${isApplyingCoupon || !couponCode.trim() ? 'text-zinc-700' : 'text-white'} font-semibold`}>
                      {isApplyingCoupon ? 'Applying' : 'Apply'}
                    </Text>
                  </Pressable>
                </View>
                {couponMessage ? <Text className="text-xs text-zinc-600 mt-2">{couponMessage}</Text> : null}
              </View>
            )}
          </View>

          <Text className="text-lg font-semibold text-zinc-900 mt-7">Payment</Text>
          <View className="mt-3 flex-row gap-3">
            <Pressable
              onPress={() => paymentGateways?.cod?.enabled !== false && setPaymentMethod('cod')}
              disabled={paymentGateways?.cod?.enabled === false}
              className={`flex-1 border rounded-xl py-3 items-center ${paymentMethod === 'cod' ? 'bg-black border-black' : paymentGateways?.cod?.enabled === false ? 'bg-zinc-100 border-zinc-200' : 'bg-white border-zinc-200'}`}
            >
              <Text className={`${paymentMethod === 'cod' ? 'text-white' : paymentGateways?.cod?.enabled === false ? 'text-zinc-400' : 'text-zinc-900'} font-semibold`}>COD</Text>
              {paymentGateways?.cod?.enabled === false && <Text className="text-xs text-zinc-400">(Disabled)</Text>}
            </Pressable>
            <Pressable
              onPress={() => paymentGateways?.razorpay?.enabled !== false && setPaymentMethod('upi')}
              disabled={paymentGateways?.razorpay?.enabled === false}
              className={`flex-1 border rounded-xl py-3 items-center ${paymentMethod === 'upi' ? 'bg-black border-black' : paymentGateways?.razorpay?.enabled === false ? 'bg-zinc-100 border-zinc-200' : 'bg-white border-zinc-200'}`}
            >
              <Text className={`${paymentMethod === 'upi' ? 'text-white' : paymentGateways?.razorpay?.enabled === false ? 'text-zinc-400' : 'text-zinc-900'} font-semibold`}>UPI</Text>
              {paymentGateways?.razorpay?.enabled === false && <Text className="text-xs text-zinc-400">(Disabled)</Text>}
            </Pressable>
            <Pressable
              onPress={() => paymentGateways?.razorpay?.enabled !== false && setPaymentMethod('card')}
              disabled={paymentGateways?.razorpay?.enabled === false}
              className={`flex-1 border rounded-xl py-3 items-center ${paymentMethod === 'card' ? 'bg-black border-black' : paymentGateways?.razorpay?.enabled === false ? 'bg-zinc-100 border-zinc-200' : 'bg-white border-zinc-200'}`}
            >
              <Text className={`${paymentMethod === 'card' ? 'text-white' : paymentGateways?.razorpay?.enabled === false ? 'text-zinc-400' : 'text-zinc-900'} font-semibold`}>Card</Text>
              {paymentGateways?.razorpay?.enabled === false && <Text className="text-xs text-zinc-400">(Disabled)</Text>}
            </Pressable>
          </View>

          <Text className="text-lg font-semibold text-zinc-900 mt-7">Order summary</Text>

          <View className="mt-3 rounded-2xl border border-zinc-200 bg-white p-4">
            <Text className="text-zinc-900 font-semibold">Items</Text>
            <View className="mt-3">
              {cartItems.map((it) => {
                const original = typeof (it as any).originalPrice === 'number' ? (it as any).originalPrice : undefined;
                const discounted = (it as any).discountedPrice as number | null | undefined;
                const pct = discountPctFrom(original, discounted);
                const effectiveUnit = Number(it.price || 0);
                const qty = Number(it.qty || 0);
                const lineTotal = effectiveUnit * qty;
                const originalLineTotal = original !== undefined ? Number(original) * qty : null;

                return (
                  <View key={it.id} className="py-3 border-b border-zinc-100">
                    <View className="flex-row items-start justify-between">
                      {it.imageUrl ? (
                        <View className="mr-3">
                          <Image source={{ uri: it.imageUrl }} style={{ width: 52, height: 52, borderRadius: 12 }} resizeMode="cover" />
                        </View>
                      ) : null}
                      <View className="flex-1 pr-3">
                        <Text className="text-sm font-semibold text-zinc-900" numberOfLines={2}>
                          {it.name}
                        </Text>
                        <Text className="text-xs text-zinc-500 mt-1">
                          Qty: {qty}
                        </Text>

                        {pct !== null ? (
                          <View className="flex-row items-center flex-wrap mt-2">
                            <View className="bg-black/80 rounded-full px-2 py-1 mr-2">
                              <Text className="text-white text-[10px] font-extrabold">{pct}% OFF</Text>
                            </View>
                            <Text className="text-sm font-extrabold text-zinc-900">{formatINR(lineTotal)}</Text>
                            {originalLineTotal !== null ? (
                              <Text className="text-xs text-zinc-500 line-through ml-2">{formatINR(originalLineTotal)}</Text>
                            ) : null}
                          </View>
                        ) : (
                          <Text className="text-sm font-extrabold text-zinc-900 mt-2">{formatINR(lineTotal)}</Text>
                        )}
                      </View>

                      <View className="items-end">
                        <Text className="text-xs text-zinc-500">{formatINR(effectiveUnit)} each</Text>
                        {pct !== null && original !== undefined ? (
                          <Text className="text-xs text-zinc-500 line-through mt-1">{formatINR(original)} each</Text>
                        ) : null}
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          <View className="mt-3 rounded-2xl border border-zinc-200 bg-white p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-zinc-700">Subtotal</Text>
              <Text className="text-zinc-900 font-semibold">{formatINR(subtotal)}</Text>
            </View>
            {discountAmount > 0 ? (
              <View className="flex-row items-center justify-between mt-2">
                <Text className="text-zinc-700">Discount</Text>
                <Text className="text-emerald-700 font-semibold">- {formatINR(discountAmount)}</Text>
              </View>
            ) : null}
            <View className="flex-row items-center justify-between mt-2">
              <Text className="text-zinc-700">Shipping</Text>
              <Text className="text-zinc-900 font-semibold">{formatINR(shippingFee)}</Text>
            </View>
            <View className="flex-row items-center justify-between mt-2">
              <Text className="text-zinc-700">Tax</Text>
              <Text className="text-zinc-900 font-semibold">{formatINR(taxAmount)}</Text>
            </View>
            <View className="h-px bg-zinc-200 my-3" />
            <View className="flex-row items-center justify-between">
              <Text className="text-zinc-900 font-semibold">Total</Text>
              <Text className="text-zinc-900 font-extrabold text-lg">{formatINR(totalAmount)}</Text>
            </View>
          </View>

          <Text className="text-xs text-zinc-500 mt-3">UPI/Card uses Razorpay checkout.</Text>
        </View>
      </ScrollView>

      <SafeBottomBar absolute minBottomPadding={60} className="border-t border-zinc-100 bg-white px-4 py-3">
        {submitError ? <Text className="text-xs text-red-600 mb-2">{submitError}</Text> : null}
        <Pressable
          onPress={submitOrder}
          disabled={!canSubmit || isSubmitting}
          className={`rounded-2xl overflow-hidden ${!canSubmit || isSubmitting ? 'bg-zinc-300' : ''}`}
        >
          {!canSubmit || isSubmitting ? (
            <View className="py-4 items-center justify-center flex-row">
              {isSubmitting ? <ActivityIndicator size="small" color="#3f3f46" /> : null}
              <Text className="font-semibold text-zinc-700 ml-2">
                {isSubmitting ? 'Proceeding order...' : 'Place order'}
              </Text>
            </View>
          ) : (
            <LinearGradient
              colors={GOLD_GRADIENT_COLORS}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ paddingVertical: 16, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text className="font-semibold text-black">Place order</Text>
            </LinearGradient>
          )}
        </Pressable>
      </SafeBottomBar>
    </SafeAreaView>
  );
}
