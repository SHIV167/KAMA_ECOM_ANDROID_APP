import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View, ActivityIndicator, Image } from 'react-native';
import { ScrollView } from '../components/UniversalScrollView';
import { useResponsive } from '../hooks/useResponsive';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import MobileHeader from '../components/MobileHeader';
import OffersPopup from '../components/OffersPopup';
import SafeBottomBar from '../components/SafeBottomBar';
import { apiRequest } from '../lib/api';
import type { RootState } from '../store';
import { clearCart, setCoupon, removeCoupon as removeCouponAction } from '../store/slices/cartSlice';
import { trackCheckout } from '../lib/crashlyticsHelper';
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

type PromoMessage = { message: string };

type ShipmentProvidersResponse = {
  shiprocket?: {
    enabled: boolean;
    isDefault: boolean;
    sourcePincode: string | null;
  };
  default?: string;
};

type PaymentMethod = 'cod' | 'upi' | 'card';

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
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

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

const THEME_RED = '#ad3132';

export default function CheckoutScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch();
  const isFocused = useIsFocused();
  const { isTablet, formWidth } = useResponsive();

  const orderCompletionRef = useRef(false);

  const user = useSelector((s: RootState) => s.auth.user);
  const cartItems = useSelector((s: RootState) => s.cart.items);
  const reduxCoupon = useSelector((s: RootState) => s.cart.appliedCoupon);

  // Auto-apply coupon from Redux cart state when checkout mounts or regains focus
  useEffect(() => {
    if (!isFocused) return;
    if (reduxCoupon && !appliedCoupon) {
      setAppliedCoupon(reduxCoupon.code);
      setDiscountAmount(reduxCoupon.discountAmount);
      setCouponMessage(reduxCoupon.message || `Coupon ${reduxCoupon.code} applied`);
    } else if (!reduxCoupon && appliedCoupon) {
      // Coupon was removed elsewhere (e.g., cart screen) — clear local state
      setAppliedCoupon(null);
      setDiscountAmount(0);
      setCouponMessage(null);
      setCouponCode('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFocused, reduxCoupon]);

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
  const [codAvailability, setCodAvailability] = useState<{ available: boolean; reason?: string; code?: string } | null>(null);

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  const [giftCardCode, setGiftCardCode] = useState('');
  const [appliedGiftCard, setAppliedGiftCard] = useState<{ code: string; balance: number; appliedAmount: number } | null>(null);
  const [giftCardMessage, setGiftCardMessage] = useState<string | null>(null);
  const [isApplyingGiftCard, setIsApplyingGiftCard] = useState(false);

  const [focusedField, setFocusedField] = useState<string | null>(null);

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

  const roundedCartTotal = useMemo(() => Math.round(subtotal), [subtotal]);
  const { data: promoMessages = [] } = useQuery<PromoMessage[]>({
    queryKey: ['promomessages', roundedCartTotal],
    queryFn: async () =>
      apiRequest<PromoMessage[]>('GET', `/api/promomessages?cartTotal=${encodeURIComponent(String(roundedCartTotal))}`),
    enabled: cartItems.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  // Shipping and tax based on ORIGINAL subtotal (discounts can cover them too)
  const shippingFee = useMemo(() => {
    return subtotal > 500 ? 0 : 50;
  }, [subtotal]);
  const taxAmount = useMemo(() => {
    if (!cfg?.taxEnabled) return 0;
    const pct = Number(cfg?.taxPercentage || 0);
    if (!Number.isFinite(pct) || pct <= 0) return 0;
    return subtotal * (pct / 100);
  }, [cfg, subtotal]);

  const giftCardDiscount = useMemo(() => appliedGiftCard?.appliedAmount || 0, [appliedGiftCard]);

  // Apply all discounts (coupon, gift card) to full order total (subtotal + shipping + tax)
  const totalAmount = useMemo(() => {
    const totalBeforeDiscounts = subtotal + shippingFee + taxAmount;
    const totalDiscounts = (discountAmount || 0) + giftCardDiscount;
    return Math.max(0, totalBeforeDiscounts - totalDiscounts);
  }, [subtotal, shippingFee, taxAmount, discountAmount, giftCardDiscount]);
  const isZeroTotal = totalAmount <= 0;

  useEffect(() => {
    if (paymentGateways?.cod?.enabled === false) {
      setCodAvailability({ available: false, reason: 'Cash on Delivery is currently unavailable.', code: 'COD_DISABLED' });
      return;
    }

    if (cartItems.length === 0) {
      setCodAvailability(null);
      return;
    }

    const pincode = zipCode.trim();
    const has6DigitPin = /^\d{6}$/.test(pincode);

    const t = setTimeout(() => {
      (async () => {
        try {
          const items = cartItems.map((it: any) => ({
            productId: it?.productId ?? it?.id ?? null,
            groupedProductId: it?.groupedProductId ?? null,
            sku: it?.sku ?? it?.productSku ?? null,
          }));

          const resp = await apiRequest<{ cod: { available: boolean; reason?: string; code?: string } }>(
            'POST',
            '/api/payment-gateways/availability',
            {
              items,
              totalAmount,
              pincode: has6DigitPin ? pincode : undefined,
            },
            { auth: false }
          );

          if (resp?.cod) {
            setCodAvailability({
              available: Boolean(resp.cod.available),
              reason: resp.cod.reason,
              code: resp.cod.code,
            });
          } else {
            setCodAvailability(null);
          }
        } catch {
          setCodAvailability(null);
        }
      })();
    }, 250) as unknown as number;

    return () => {
      clearTimeout(t);
    };
  }, [cartItems, totalAmount, zipCode, paymentGateways?.cod?.enabled]);

  useEffect(() => {
    if (paymentMethod === 'cod' && codAvailability && !codAvailability.available) {
      setPaymentMethod('upi');
    }
  }, [paymentMethod, codAvailability]);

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
      phone: true,
      zipCode: true,
      city: true,
      state: true,
      country: true,
    }));

    if (addressError || phoneError || cityError || stateError || zipError || countryError) {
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

  const getInputStyle = (field: string, err: string | null) => {
    const isFocused = focusedField === field;
    const isTouched = Boolean(touched[field]);
    return {
      height: 54,
      borderWidth: 2,
      borderRadius: 16,
      paddingHorizontal: 16,
      backgroundColor: '#fff',
      color: '#0f172a',
      fontSize: 15,
      fontWeight: '600',
      shadowColor: isFocused ? THEME_RED : '#000',
      shadowOffset: { width: 0, height: isFocused ? 4 : 1 },
      shadowOpacity: isFocused ? 0.12 : 0.02,
      shadowRadius: isFocused ? 12 : 4,
      elevation: isFocused ? 4 : 1,
      borderColor: isFocused
        ? THEME_RED
        : !isTouched
          ? '#e2e8f0'
          : err
            ? '#ef4444'
            : '#10b981',
    } as any;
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
    if (appliedGiftCard) {
      setCouponMessage('Promo code and gift card cannot be used together. Remove the gift card first.');
      return;
    }
    setIsApplyingCoupon(true);
    setCouponMessage(null);
    try {
      const resp = await apiRequest<{
        valid: boolean;
        discountValue: number;
        coupon?: { type: 'percentage' | 'fixed'; value: string };
        message?: string;
      }>(
        'POST',
        '/api/coupons/validate',
        { code, cartValue: subtotal },
        { auth: false }
      );

      if (!resp?.valid) {
        throw new Error(resp?.message || 'Invalid coupon');
      }

      const discount = Number(resp.discountValue || 0);
      setAppliedCoupon(code.toUpperCase());
      setDiscountAmount(discount);
      setCouponMessage(resp.message || 'Coupon applied');

      // Sync to Redux so cart/minicart also reflect the applied coupon
      dispatch(
        setCoupon({
          code: code.toUpperCase(),
          discountAmount: discount,
          type: resp.coupon?.type || 'fixed',
          value: parseFloat(resp.coupon?.value || '0'),
          message: resp.message || `Coupon ${code.toUpperCase()} applied`,
        })
      );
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
    dispatch(removeCouponAction());
  };

  const applyGiftCard = async () => {
    const code = giftCardCode.trim();
    if (!code) return;
    if (appliedCoupon) {
      setGiftCardMessage('Gift card and promo code cannot be used together. Remove the coupon first.');
      return;
    }
    setIsApplyingGiftCard(true);
    setGiftCardMessage(null);
    try {
      const resp = await apiRequest<{ valid: boolean; code: string; balance: number; message?: string }>(
        'POST',
        '/api/giftcards/validate',
        { code },
        { auth: false }
      );

      if (!resp?.valid) {
        throw new Error(resp?.message || 'Invalid gift card');
      }

      const balance = Number(resp.balance || 0);
      const totalAfterCoupon = Math.max(0, subtotal + shippingFee + taxAmount - (discountAmount || 0));
      const applicable = Math.min(balance, totalAfterCoupon);

      if (applicable <= 0) {
        throw new Error('Gift card balance is insufficient for this order');
      }

      setAppliedGiftCard({
        code: resp.code,
        balance,
        appliedAmount: applicable,
      });
      setGiftCardMessage(`Gift card applied. Balance: ${formatINR(balance)}`);
    } catch (e) {
      setAppliedGiftCard(null);
      setGiftCardMessage(e instanceof Error ? e.message : 'Failed to apply gift card');
    } finally {
      setIsApplyingGiftCard(false);
    }
  };

  const removeGiftCard = () => {
    setAppliedGiftCard(null);
    setGiftCardMessage(null);
    setGiftCardCode('');
  };

  const submitOrder = async () => {
    if (!canSubmit || isSubmitting) return;
    if (orderCompletionRef.current) return;

    setIsSubmitting(true);
    setSubmitError(null);

    trackCheckout.started((cartItems || []).length, totalAmount);

    try {
      const paidCartItems = (cartItems || []).filter((i: any) => !i?.isFree && !i?.isGift);
      if (paidCartItems.length === 0) {
        throw new Error('Your cart is empty. Please add products to place an order.');
      }

      // Zero-total orders require login to prevent abuse
      if (totalAmount <= 0 && !user?.id) {
        throw new Error('Please log in to place a free order.');
      }

      const orderItemsForApi = (cartItems || []).map((i: any) => {
        const isFree = Boolean(i?.isFree);
        const isGift = Boolean(i?.isGift);
        return {
          productId: i.id,
          quantity: i.qty,
          price: isFree || isGift ? 0 : i.price,
          unitPrice: isFree || isGift ? 0 : i.price,
          isFree,
          isGift,
          productName: i?.name,
          productSku: i?.sku,
        };
      });

      const isZeroTotalOrder = totalAmount <= 0;
      const payload = {
        order: {
          userId: user?.id || '',
          status: isZeroTotalOrder ? 'confirmed' : (paymentMethod === 'cod' ? 'pending' : 'processing'),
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
          paymentMethod: isZeroTotalOrder ? 'free' : paymentMethod,
          paymentStatus: isZeroTotalOrder ? 'paid' : (paymentMethod === 'cod' ? 'unpaid' : 'pending'),
          couponCode: appliedCoupon || null,
          discountAmount: discountAmount || 0,
          giftCardCode: appliedGiftCard?.code || null,
          giftCardAmount: giftCardDiscount || 0,
          taxAmount,
          shippingAmount: shippingFee,
          currency: 'INR',
        },
        items: orderItemsForApi,
      };

      // Zero-total orders (fully covered by discounts) bypass payment entirely
      if (isZeroTotalOrder) {
        const resp = await apiRequest<any>('POST', '/api/orders', payload, { auth: false });
        const createdOrderId =
          resp?.order?.id || resp?.order?._id || resp?.id || resp?._id || resp?.orderId;
        const createdOrderIdStr = createdOrderId === null || createdOrderId === undefined ? '' : String(createdOrderId);
        const isValidCreatedOrderId = Boolean(createdOrderIdStr && createdOrderIdStr !== 'undefined' && createdOrderIdStr !== 'null' && createdOrderIdStr.trim());
        if (!isValidCreatedOrderId) {
          console.error('[Checkout] Zero-total order creation response missing order.id:', JSON.stringify(resp));
          throw new Error('Order created but ID not received. Please check your orders.');
        }
        orderCompletionRef.current = true;
        trackCheckout.orderPlaced(createdOrderIdStr, (cartItems || []).length);
        trackCheckout.paymentSuccess(createdOrderIdStr, 0);
        if (user?.id) {
          apiRequest('POST', '/api/track-activity', {
            activityType: 'order',
            userId: user.id,
            cartValue: 0,
            metadata: { orderId: createdOrderId },
          }).catch(err => console.error('Failed to track order activity:', err));
        }
        navigation.reset({
          index: 1,
          routes: [{ name: 'Main' }, { name: 'ThankYou', params: { orderId: createdOrderIdStr } }],
        });
        setTimeout(() => {
          dispatch(clearCart());
          orderCompletionRef.current = false;
        }, 800);
        return;
      }

      if (paymentMethod === 'cod') {
        trackCheckout.paymentAttempt('cod', totalAmount);
        const resp = await apiRequest<any>('POST', '/api/orders', payload, { auth: false });

        // Validate response has order ID (support multiple shapes)
        const createdOrderId =
          resp?.order?.id ||
          resp?.order?._id ||
          resp?.id ||
          resp?._id ||
          resp?.orderId;

        const createdOrderIdStr = createdOrderId === null || createdOrderId === undefined ? '' : String(createdOrderId);
        const isValidCreatedOrderId = Boolean(createdOrderIdStr && createdOrderIdStr !== 'undefined' && createdOrderIdStr !== 'null' && createdOrderIdStr.trim());
        if (!isValidCreatedOrderId) {
          console.error('[Checkout] Order creation response missing order.id:', JSON.stringify(resp));
          throw new Error('Order created but ID not received. Please check your orders.');
        }
        
        console.log('[Checkout] Order created successfully with ID:', createdOrderId);
        orderCompletionRef.current = true;

        trackCheckout.orderPlaced(createdOrderIdStr, (cartItems || []).length);
        trackCheckout.paymentSuccess(createdOrderIdStr, totalAmount);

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
          routes: [{ name: 'Main' }, { name: 'ThankYou', params: { orderId: createdOrderIdStr } }],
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

      trackCheckout.paymentAttempt(paymentMethod, totalAmount);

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
      const msg = e instanceof Error ? e.message : 'Checkout failed';
      setSubmitError(msg);
      trackCheckout.checkoutError('submitOrder', e);
      Alert.alert('Checkout failed', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-white">
      <MobileHeader title="Checkout" showBack hideRightActions onBack={() => navigation.goBack()} />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: 140,
          ...(isTablet ? { maxWidth: formWidth, alignSelf: 'center', width: '100%' } : {}),
        }}
      >
        <View className="px-4 pt-6">
          {promoMessages?.length > 0 ? (
            <View className="mb-4">
              <View className="bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 flex-row items-center">
                <Ionicons name="gift-outline" size={16} color="#d97706" />
                <Text className="text-xs text-zinc-800 font-semibold ml-2 flex-1" numberOfLines={1}>
                  {promoMessages[0]?.message}
                </Text>
              </View>
            </View>
          ) : null}

          <Text className="text-lg font-semibold text-zinc-900">Contact</Text>

          <View className="mt-3" style={{ gap: 12 }}>
            <View>
              <TextInput
                value={name}
                editable={false}
                placeholder="Full name"
                placeholderTextColor="#94a3b8"
                className="rounded-xl text-zinc-900"
                style={{
                  height: 54,
                  borderWidth: 2,
                  borderRadius: 16,
                  paddingHorizontal: 16,
                  backgroundColor: '#f8fafc',
                  color: '#0f172a',
                  fontSize: 15,
                  fontWeight: '600',
                  borderColor: '#e2e8f0',
                } as any}
              />
            </View>
            <View>
              <TextInput
                value={email}
                editable={false}
                placeholder="Email"
                keyboardType="email-address"
                autoCapitalize="none"
                placeholderTextColor="#94a3b8"
                className="rounded-xl text-zinc-900"
                style={{
                  height: 54,
                  borderWidth: 2,
                  borderRadius: 16,
                  paddingHorizontal: 16,
                  backgroundColor: '#f8fafc',
                  color: '#0f172a',
                  fontSize: 15,
                  fontWeight: '600',
                  borderColor: '#e2e8f0',
                } as any}
              />
            </View>
            <View>
              <TextInput
                value={phone}
                editable={false}
                placeholder="Phone"
                keyboardType="phone-pad"
                placeholderTextColor="#94a3b8"
                className="rounded-xl text-zinc-900"
                style={{
                  height: 54,
                  borderWidth: 2,
                  borderRadius: 16,
                  paddingHorizontal: 16,
                  backgroundColor: '#f8fafc',
                  color: '#0f172a',
                  fontSize: 15,
                  fontWeight: '600',
                  borderColor: '#e2e8f0',
                } as any}
              />
            </View>
          </View>

          <View className="rounded-2xl border border-zinc-200 bg-white overflow-hidden mt-7">
            <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200 flex-row items-center">
              <View className="w-8 h-8 rounded-lg items-center justify-center mr-3" style={{ backgroundColor: THEME_RED }}>
                <Ionicons name="location-outline" size={16} color="#fff" />
              </View>
              <View>
                <Text className="text-zinc-900 font-semibold">Delivery Address</Text>
                <Text className="text-zinc-500 text-xs mt-0.5">Where should we deliver your order?</Text>
              </View>
            </View>

            {!isEditingAddress && hasSavedAddress ? (
              <View className="p-4">
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-3" style={{ gap: 4 }}>
                    <View className="flex-row items-center">
                      <Ionicons name="home-outline" size={14} color="#ad3132" />
                      <Text className="text-sm font-semibold text-zinc-900 ml-2">Saved address</Text>
                    </View>
                    <Text className="text-sm text-zinc-700">{address}</Text>
                    <Text className="text-sm text-zinc-700">
                      {city}, {state} {zipCode}
                    </Text>
                    <Text className="text-sm text-zinc-700">{country}</Text>
                    <View className="flex-row items-center mt-1">
                      <Ionicons name="call-outline" size={13} color="#ad3132" />
                      <Text className="text-sm text-zinc-700 ml-1.5">{phone || '—'}</Text>
                    </View>
                    {shippingCheck?.serviceable === true ? (
                      <View className="flex-row items-center mt-1">
                        <Ionicons name="checkmark-circle" size={14} color="#10b981" />
                        <Text className="text-xs text-emerald-700 ml-1">Delivery available • {shippingCheck.deliveryDays} day(s)</Text>
                      </View>
                    ) : shippingCheck?.serviceable === false ? (
                      <View className="flex-row items-center mt-1">
                        <Ionicons name="close-circle" size={14} color="#ef4444" />
                        <Text className="text-xs text-red-600 ml-1">Delivery not available for this pincode</Text>
                      </View>
                    ) : null}
                  </View>

                  <Pressable
                    onPress={() => {
                      setIsEditingAddress(true);
                      setTouched({});
                    }}
                    className="px-4 py-2 rounded-xl items-center overflow-hidden"
                    style={{
                      backgroundColor: '#fef2f2',
                      borderWidth: 1.5,
                      borderColor: THEME_RED,
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Text className="text-sm font-extrabold" style={{ color: THEME_RED }}>Edit</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View className="p-5" style={{ gap: 16 }}>
                {/* Address */}
                <View>
                  <Text className="text-xs font-semibold text-zinc-500 mb-1.5 ml-1">Street Address</Text>
                  <View
                    className="flex-row items-center rounded-2xl border bg-white overflow-hidden"
                    style={{
                      borderColor: focusedField === 'address' ? '#ad3132' : touched.address && addressError ? '#ef4444' : '#e2e8f0',
                      borderWidth: 1.5,
                      height: 54,
                      shadowColor: focusedField === 'address' ? '#ad3132' : '#000',
                      shadowOffset: { width: 0, height: focusedField === 'address' ? 3 : 1 },
                      shadowOpacity: focusedField === 'address' ? 0.1 : 0.02,
                      shadowRadius: focusedField === 'address' ? 10 : 3,
                      elevation: focusedField === 'address' ? 3 : 1,
                    }}
                  >
                    <View className="pl-4 pr-2">
                      <Ionicons name="home-outline" size={18} color={focusedField === 'address' ? '#ad3132' : '#94a3b8'} />
                    </View>
                    <TextInput
                      value={address}
                      onChangeText={setAddress}
                      onFocus={() => setFocusedField('address')}
                      onBlur={() => { setFocusedField(null); setTouched((p) => ({ ...p, address: true })); }}
                      placeholder="Enter your street address"
                      placeholderTextColor="#94a3b8"
                      className="flex-1 text-zinc-900 text-[15px] font-semibold"
                      style={{ height: 54 }}
                    />
                  </View>
                  {touched.address && addressError ? (
                    <View className="flex-row items-center mt-1 ml-1">
                      <Ionicons name="alert-circle" size={12} color="#ef4444" />
                      <Text className="text-xs text-red-600 ml-1">{addressError}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Phone */}
                <View>
                  <Text className="text-xs font-semibold text-zinc-500 mb-1.5 ml-1">Mobile Number</Text>
                  <View
                    className="flex-row items-center rounded-2xl border bg-white overflow-hidden"
                    style={{
                      borderColor: focusedField === 'phone' ? '#ad3132' : touched.phone && phoneError ? '#ef4444' : '#e2e8f0',
                      borderWidth: 1.5,
                      height: 54,
                      shadowColor: focusedField === 'phone' ? '#ad3132' : '#000',
                      shadowOffset: { width: 0, height: focusedField === 'phone' ? 3 : 1 },
                      shadowOpacity: focusedField === 'phone' ? 0.1 : 0.02,
                      shadowRadius: focusedField === 'phone' ? 10 : 3,
                      elevation: focusedField === 'phone' ? 3 : 1,
                    }}
                  >
                    <View className="pl-4 pr-2">
                      <Ionicons name="call-outline" size={18} color={focusedField === 'phone' ? '#ad3132' : '#94a3b8'} />
                    </View>
                    <TextInput
                      value={phone}
                      onChangeText={(t) => { const digits = t.replace(/\D/g, '').slice(0, 10); setPhone(digits); }}
                      onFocus={() => setFocusedField('phone')}
                      onBlur={() => { setFocusedField(null); setTouched((p) => ({ ...p, phone: true })); }}
                      placeholder="Enter 10-digit mobile number"
                      keyboardType="phone-pad"
                      placeholderTextColor="#94a3b8"
                      className="flex-1 text-zinc-900 text-[15px] font-semibold"
                      style={{ height: 54 }}
                    />
                  </View>
                  {touched.phone && phoneError ? (
                    <View className="flex-row items-center mt-1 ml-1">
                      <Ionicons name="alert-circle" size={12} color="#ef4444" />
                      <Text className="text-xs text-red-600 ml-1">{phoneError}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Pincode */}
                <View>
                  <Text className="text-xs font-semibold text-zinc-500 mb-1.5 ml-1">Pincode</Text>
                  <View
                    className="flex-row items-center rounded-2xl border bg-white overflow-hidden"
                    style={{
                      borderColor: focusedField === 'zipCode' ? '#ad3132' : touched.zipCode && zipError ? '#ef4444' : '#e2e8f0',
                      borderWidth: 1.5,
                      height: 54,
                      shadowColor: focusedField === 'zipCode' ? '#ad3132' : '#000',
                      shadowOffset: { width: 0, height: focusedField === 'zipCode' ? 3 : 1 },
                      shadowOpacity: focusedField === 'zipCode' ? 0.1 : 0.02,
                      shadowRadius: focusedField === 'zipCode' ? 10 : 3,
                      elevation: focusedField === 'zipCode' ? 3 : 1,
                    }}
                  >
                    <View className="pl-4 pr-2">
                      <Ionicons name="locate-outline" size={18} color={focusedField === 'zipCode' ? '#ad3132' : '#94a3b8'} />
                    </View>
                    <TextInput
                      value={zipCode}
                      onChangeText={(t) => { const digits = t.replace(/\D/g, '').slice(0, 6); setZipCode(digits); validateZip(digits); }}
                      onFocus={() => setFocusedField('zipCode')}
                      onBlur={() => { setFocusedField(null); setTouched((p) => ({ ...p, zipCode: true })); }}
                      placeholder="6-digit pincode"
                      keyboardType="number-pad"
                      placeholderTextColor="#94a3b8"
                      className="flex-1 text-zinc-900 text-[15px] font-semibold"
                      style={{ height: 54 }}
                    />
                  </View>
                  {touched.zipCode && zipError ? (
                    <View className="flex-row items-center mt-1 ml-1">
                      <Ionicons name="alert-circle" size={12} color="#ef4444" />
                      <Text className="text-xs text-red-600 ml-1">{zipError}</Text>
                    </View>
                  ) : null}
                  {shippingCheck?.serviceable === true ? (
                    <View className="flex-row items-center mt-1 ml-1">
                      <Ionicons name="checkmark-circle" size={12} color="#10b981" />
                      <Text className="text-xs text-emerald-700 ml-1">Delivery available • {shippingCheck.deliveryDays} day(s)</Text>
                    </View>
                  ) : null}
                </View>

                {/* City + State Row */}
                <View className="flex-row" style={{ gap: 12 }}>
                  <View className="flex-1">
                    <Text className="text-xs font-semibold text-zinc-500 mb-1.5 ml-1">City</Text>
                    <View
                      className="flex-row items-center rounded-2xl border bg-white overflow-hidden"
                      style={{
                        borderColor: focusedField === 'city' ? '#ad3132' : touched.city && cityError ? '#ef4444' : '#e2e8f0',
                        borderWidth: 1.5,
                        height: 54,
                        shadowColor: focusedField === 'city' ? '#ad3132' : '#000',
                        shadowOffset: { width: 0, height: focusedField === 'city' ? 3 : 1 },
                        shadowOpacity: focusedField === 'city' ? 0.1 : 0.02,
                        shadowRadius: focusedField === 'city' ? 10 : 3,
                        elevation: focusedField === 'city' ? 3 : 1,
                      }}
                    >
                      <View className="pl-4 pr-2">
                        <Ionicons name="business-outline" size={18} color={focusedField === 'city' ? '#ad3132' : '#94a3b8'} />
                      </View>
                      <TextInput
                        value={city}
                        onChangeText={setCity}
                        onFocus={() => setFocusedField('city')}
                        onBlur={() => { setFocusedField(null); setTouched((p) => ({ ...p, city: true })); }}
                        placeholder="City"
                        placeholderTextColor="#94a3b8"
                        className="flex-1 text-zinc-900 text-[15px] font-semibold"
                        style={{ height: 54 }}
                      />
                    </View>
                    {touched.city && cityError ? (
                      <View className="flex-row items-center mt-1 ml-1">
                        <Ionicons name="alert-circle" size={12} color="#ef4444" />
                        <Text className="text-xs text-red-600 ml-1">{cityError}</Text>
                      </View>
                    ) : null}
                  </View>
                  <View className="flex-1">
                    <Text className="text-xs font-semibold text-zinc-500 mb-1.5 ml-1">State</Text>
                    <View
                      className="flex-row items-center rounded-2xl border bg-white overflow-hidden"
                      style={{
                        borderColor: focusedField === 'state' ? '#ad3132' : touched.state && stateError ? '#ef4444' : '#e2e8f0',
                        borderWidth: 1.5,
                        height: 54,
                        shadowColor: focusedField === 'state' ? '#ad3132' : '#000',
                        shadowOffset: { width: 0, height: focusedField === 'state' ? 3 : 1 },
                        shadowOpacity: focusedField === 'state' ? 0.1 : 0.02,
                        shadowRadius: focusedField === 'state' ? 10 : 3,
                        elevation: focusedField === 'state' ? 3 : 1,
                      }}
                    >
                      <View className="pl-4 pr-2">
                        <Ionicons name="map-outline" size={18} color={focusedField === 'state' ? '#ad3132' : '#94a3b8'} />
                      </View>
                      <TextInput
                        value={state}
                        onChangeText={setState}
                        onFocus={() => setFocusedField('state')}
                        onBlur={() => { setFocusedField(null); setTouched((p) => ({ ...p, state: true })); }}
                        placeholder="State"
                        placeholderTextColor="#94a3b8"
                        className="flex-1 text-zinc-900 text-[15px] font-semibold"
                        style={{ height: 54 }}
                      />
                    </View>
                    {touched.state && stateError ? (
                      <View className="flex-row items-center mt-1 ml-1">
                        <Ionicons name="alert-circle" size={12} color="#ef4444" />
                        <Text className="text-xs text-red-600 ml-1">{stateError}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                {/* Country */}
                <View>
                  <Text className="text-xs font-semibold text-zinc-500 mb-1.5 ml-1">Country</Text>
                  <View
                    className="flex-row items-center rounded-2xl border bg-white overflow-hidden"
                    style={{
                      borderColor: focusedField === 'country' ? '#ad3132' : touched.country && countryError ? '#ef4444' : '#e2e8f0',
                      borderWidth: 1.5,
                      height: 54,
                      shadowColor: focusedField === 'country' ? '#ad3132' : '#000',
                      shadowOffset: { width: 0, height: focusedField === 'country' ? 3 : 1 },
                      shadowOpacity: focusedField === 'country' ? 0.1 : 0.02,
                      shadowRadius: focusedField === 'country' ? 10 : 3,
                      elevation: focusedField === 'country' ? 3 : 1,
                    }}
                  >
                    <View className="pl-4 pr-2">
                      <Ionicons name="globe-outline" size={18} color={focusedField === 'country' ? '#ad3132' : '#94a3b8'} />
                    </View>
                    <TextInput
                      value={country}
                      onChangeText={setCountry}
                      onFocus={() => setFocusedField('country')}
                      onBlur={() => { setFocusedField(null); setTouched((p) => ({ ...p, country: true })); }}
                      placeholder="Country"
                      placeholderTextColor="#94a3b8"
                      className="flex-1 text-zinc-900 text-[15px] font-semibold"
                      style={{ height: 54 }}
                    />
                  </View>
                  {touched.country && countryError ? (
                    <View className="flex-row items-center mt-1 ml-1">
                      <Ionicons name="alert-circle" size={12} color="#ef4444" />
                      <Text className="text-xs text-red-600 ml-1">{countryError}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Action Buttons */}
                <View className="flex-row mt-2" style={{ gap: 12 }}>
                  <Pressable
                    onPress={() => {
                      if (hasSavedAddress) {
                        setIsEditingAddress(false);
                        setTouched({});
                        return;
                      }
                      saveAddress();
                    }}
                    className="flex-1 rounded-2xl border-2 items-center justify-center overflow-hidden"
                    style={{
                      height: 52,
                      borderColor: '#e2e8f0',
                      backgroundColor: '#f8fafc',
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Text className="text-sm font-bold text-zinc-700">Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={saveAddress}
                    disabled={isSavingAddress}
                    className="flex-1 rounded-2xl items-center justify-center overflow-hidden"
                    style={{
                      height: 52,
                      backgroundColor: isSavingAddress ? '#d1d5db' : '#ad3132',
                      shadowColor: isSavingAddress ? 'transparent' : '#ad3132',
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: isSavingAddress ? 0 : 0.3,
                      shadowRadius: 12,
                      elevation: isSavingAddress ? 0 : 5,
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    {isSavingAddress ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <View className="flex-row items-center">
                        <Ionicons name="save-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
                        <Text className="text-sm font-extrabold text-white">Save Address</Text>
                      </View>
                    )}
                  </Pressable>
                </View>
              </View>
            )}
          </View>

          <Text className="text-lg font-semibold text-zinc-900 mt-7">Coupon</Text>
          <View className="mt-3 rounded-2xl border border-zinc-200 bg-white p-4">
            {appliedCoupon ? (
              <View className="flex-row items-center justify-between">
                <View className="flex-1 mr-3">
                  <Text className="text-zinc-900 font-semibold" numberOfLines={1}>{appliedCoupon}</Text>
                  <Text className="text-xs text-emerald-700 mt-1">Discount: {formatINR(discountAmount)}</Text>
                </View>
                <Pressable onPress={removeCoupon} className="px-4 py-2 rounded-xl border border-zinc-200 shrink-0" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <Text className="text-zinc-900 font-semibold">Remove</Text>
                </Pressable>
              </View>
            ) : (
              <View>
                <View className="flex-row items-center">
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
                    className="px-5 py-3 rounded-xl items-center overflow-hidden"
                    style={{
                      backgroundColor: isApplyingCoupon || !couponCode.trim() ? '#d1d5db' : THEME_RED,
                      shadowColor: isApplyingCoupon || !couponCode.trim() ? 'transparent' : THEME_RED,
                      shadowOffset: { width: 0, height: 3 },
                      shadowOpacity: isApplyingCoupon || !couponCode.trim() ? 0 : 0.2,
                      shadowRadius: 8,
                      elevation: isApplyingCoupon || !couponCode.trim() ? 0 : 3,
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Text className={`${isApplyingCoupon || !couponCode.trim() ? 'text-zinc-700' : 'text-white'} font-extrabold`}>
                      {isApplyingCoupon ? 'Applying' : 'Apply'}
                    </Text>
                  </Pressable>
                </View>
                {couponMessage ? <Text className="text-xs text-zinc-600 mt-2">{couponMessage}</Text> : null}
              </View>
            )}
          </View>

          <Text className="text-lg font-semibold text-zinc-900 mt-7">E-Gift Card</Text>
          <View className="mt-3 rounded-2xl border border-zinc-200 bg-white p-4">
            {appliedGiftCard ? (
              <View className="flex-row items-start justify-between">
                <View className="flex-1 mr-3">
                  <Text className="text-zinc-900 font-semibold" numberOfLines={1}>{appliedGiftCard.code}</Text>
                  <Text className="text-xs text-amber-700 mt-1">Redeemed: {formatINR(appliedGiftCard.appliedAmount)}</Text>
                  {appliedGiftCard.balance > appliedGiftCard.appliedAmount ? (
                    <Text className="text-xs text-zinc-500 mt-0.5">Remaining: {formatINR(appliedGiftCard.balance - appliedGiftCard.appliedAmount)}</Text>
                  ) : null}
                </View>
                <Pressable onPress={removeGiftCard} className="px-4 py-2 rounded-xl border border-zinc-200 shrink-0 mt-0.5" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <Text className="text-zinc-900 font-semibold">Remove</Text>
                </Pressable>
              </View>
            ) : (
              <View>
                <View className="flex-row items-center">
                  <TextInput
                    value={giftCardCode}
                    onChangeText={setGiftCardCode}
                    placeholder="Enter e-gift card code"
                    autoCapitalize="characters"
                    className="flex-1 border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                  />
                  <Pressable
                    onPress={applyGiftCard}
                    disabled={isApplyingGiftCard || !giftCardCode.trim()}
                    className="px-5 py-3 rounded-xl items-center overflow-hidden"
                    style={{
                      backgroundColor: isApplyingGiftCard || !giftCardCode.trim() ? '#d1d5db' : THEME_RED,
                      shadowColor: isApplyingGiftCard || !giftCardCode.trim() ? 'transparent' : THEME_RED,
                      shadowOffset: { width: 0, height: 3 },
                      shadowOpacity: isApplyingGiftCard || !giftCardCode.trim() ? 0 : 0.2,
                      shadowRadius: 8,
                      elevation: isApplyingGiftCard || !giftCardCode.trim() ? 0 : 3,
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Text className={`${isApplyingGiftCard || !giftCardCode.trim() ? 'text-zinc-700' : 'text-white'} font-extrabold`}>
                      {isApplyingGiftCard ? 'Applying' : 'Apply'}
                    </Text>
                  </Pressable>
                </View>
                {giftCardMessage ? <Text className={`text-xs mt-2 ${giftCardMessage.includes('applied') ? 'text-amber-700' : 'text-red-600'}`}>{giftCardMessage}</Text> : null}
              </View>
            )}
          </View>

          {!isZeroTotal ? (
            <>
              <Text className="text-lg font-semibold text-zinc-900 mt-7">Payment</Text>
              <View className="mt-3 flex-row">
                <Pressable
                  onPress={() => paymentGateways?.cod?.enabled !== false && (!codAvailability || codAvailability.available) && setPaymentMethod('cod')}
                  disabled={paymentGateways?.cod?.enabled === false || (codAvailability ? !codAvailability.available : false)}
                  className={`flex-1 border rounded-xl py-3 items-center mr-3 ${paymentMethod === 'cod' ? '' : paymentGateways?.cod?.enabled === false || (codAvailability ? !codAvailability.available : false) ? 'bg-zinc-100 border-zinc-200' : 'bg-white border-zinc-200'}`}
                  style={paymentMethod === 'cod' ? { backgroundColor: THEME_RED, borderColor: THEME_RED, shadowColor: THEME_RED, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 3 } : undefined}
                >
                  <Text className={`${paymentMethod === 'cod' ? 'text-white' : paymentGateways?.cod?.enabled === false || (codAvailability ? !codAvailability.available : false) ? 'text-zinc-400' : 'text-zinc-900'} font-semibold`}>COD</Text>
                  {(paymentGateways?.cod?.enabled === false || (codAvailability ? !codAvailability.available : false)) && (
                    <Text className="text-xs text-zinc-400">(Disabled)</Text>
                  )}
                </Pressable>
                <Pressable
                  onPress={() => paymentGateways?.razorpay?.enabled !== false && setPaymentMethod('upi')}
                  disabled={paymentGateways?.razorpay?.enabled === false}
                  className={`flex-1 border rounded-xl py-3 items-center mr-3 ${paymentMethod === 'upi' ? '' : paymentGateways?.razorpay?.enabled === false ? 'bg-zinc-100 border-zinc-200' : 'bg-white border-zinc-200'}`}
                  style={paymentMethod === 'upi' ? { backgroundColor: THEME_RED, borderColor: THEME_RED, shadowColor: THEME_RED, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 3 } : undefined}
                >
                  <Text className={`${paymentMethod === 'upi' ? 'text-white' : paymentGateways?.razorpay?.enabled === false ? 'text-zinc-400' : 'text-zinc-900'} font-semibold`}>UPI</Text>
                  {paymentGateways?.razorpay?.enabled === false && <Text className="text-xs text-zinc-400">(Disabled)</Text>}
                </Pressable>
                <Pressable
                  onPress={() => paymentGateways?.razorpay?.enabled !== false && setPaymentMethod('card')}
                  disabled={paymentGateways?.razorpay?.enabled === false}
                  className={`flex-1 border rounded-xl py-3 items-center ${paymentMethod === 'card' ? '' : paymentGateways?.razorpay?.enabled === false ? 'bg-zinc-100 border-zinc-200' : 'bg-white border-zinc-200'}`}
                  style={paymentMethod === 'card' ? { backgroundColor: THEME_RED, borderColor: THEME_RED, shadowColor: THEME_RED, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 3 } : undefined}
                >
                  <Text className={`${paymentMethod === 'card' ? 'text-white' : paymentGateways?.razorpay?.enabled === false ? 'text-zinc-400' : 'text-zinc-900'} font-semibold`}>Card</Text>
                  {paymentGateways?.razorpay?.enabled === false && <Text className="text-xs text-zinc-400">(Disabled)</Text>}
                </Pressable>
              </View>

              {paymentGateways?.cod?.enabled !== false && codAvailability && !codAvailability.available ? (
                <View className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <Text className="text-sm text-amber-800">{codAvailability.reason || 'Cash on Delivery is not available for this order.'}</Text>
                </View>
              ) : null}
            </>
          ) : (
            <View className="mt-7 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <View className="flex-row items-center gap-3">
                <View className="h-8 w-8 rounded-full bg-emerald-100 items-center justify-center">
                  <Ionicons name="checkmark-circle" size={20} color="#059669" />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-semibold text-emerald-900">No Payment Required</Text>
                  <Text className="text-xs text-emerald-700 mt-0.5">
                    Your order total is fully covered by discounts. Proceed to place your free order.
                  </Text>
                </View>
              </View>
            </View>
          )}

          <Text className="text-lg font-semibold text-zinc-900 mt-7">Order summary</Text>

          <View className="mt-3 rounded-2xl border border-zinc-200 bg-white p-4">
            <Text className="text-zinc-900 font-semibold">Items</Text>
            <View className="mt-3">
              {cartItems.map((it) => {
                const isFree = Boolean((it as any).isFree);
                const isGift = Boolean((it as any).isGift);
                const original = typeof (it as any).originalPrice === 'number' ? (it as any).originalPrice : undefined;
                const discounted = (it as any).discountedPrice as number | null | undefined;
                const pct = isFree || isGift ? null : discountPctFrom(original, discounted);
                const effectiveUnit = isFree || isGift ? 0 : Number(it.price || 0);
                const qty = Number(it.qty || 0);
                const lineTotal = effectiveUnit * qty;
                const originalLineTotal = original !== undefined ? Number(original) * qty : null;
                const img = toAbsoluteUrl(it.imageUrl);

                // Debug logging for free/gift products
                if (isFree || isGift) {
                  console.log('[CheckoutScreen] Free/Gift item:', { name: it.name, imageUrl: it.imageUrl, img, isFree, isGift });
                }

                const rowKey = `${it.id}-${isFree ? 'free' : 'paid'}-${isGift ? 'gift' : 'nogift'}`;
                return (
                  <View key={rowKey} className="py-3 border-b border-zinc-100">
                    <View className="flex-row items-start">
                      {img ? (
                        <View className="mr-3">
                          <Image source={{ uri: img }} style={{ width: 52, height: 52, borderRadius: 12 }} resizeMode="cover" />
                        </View>
                      ) : null}
                      <View className="flex-1">
                        <View className="flex-row items-start justify-between">
                          <View className="flex-1 pr-2">
                            <Text className="text-sm font-semibold text-zinc-900" numberOfLines={2}>
                              {it.name}
                            </Text>
                            <Text className="text-xs text-zinc-500 mt-1">
                              Qty: {qty}
                            </Text>
                          </View>
                          <View className="items-end shrink-0" style={{ minWidth: 70 }}>
                            {pct !== null && !(isFree || isGift) ? (
                              <View className="items-end">
                                <Text className="text-sm font-extrabold text-zinc-900">{formatINR(lineTotal)}</Text>
                                {originalLineTotal !== null ? (
                                  <Text className="text-xs text-zinc-500 line-through mt-0.5">{formatINR(originalLineTotal)}</Text>
                                ) : null}
                              </View>
                            ) : (
                              <Text className="text-sm font-extrabold text-zinc-900">{isFree || isGift ? 'Free' : formatINR(lineTotal)}</Text>
                            )}
                          </View>
                        </View>

                        <View className="flex-row items-center flex-wrap mt-2">
                          {isFree || isGift ? (
                            <View className={isFree ? 'px-2 py-0.5 rounded-full bg-emerald-100 mr-2' : 'px-2 py-0.5 rounded-full bg-violet-100 mr-2'}>
                              <Text className={isFree ? 'text-[10px] font-extrabold text-emerald-800' : 'text-[10px] font-extrabold text-violet-800'}>
                                {isFree ? 'Free Product' : 'Gift Product'}
                              </Text>
                            </View>
                          ) : null}
                          {pct !== null && !(isFree || isGift) ? (
                            <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: 'rgba(173,49,50,0.9)' }}>
                              <Text className="text-white text-[10px] font-extrabold">{pct}% OFF</Text>
                            </View>
                          ) : null}
                          {!isFree && !isGift ? (
                            <Text className="text-xs text-zinc-500 ml-2">{formatINR(effectiveUnit)} each</Text>
                          ) : null}
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          <View className="mt-3 rounded-2xl border border-zinc-200 bg-white p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-zinc-700" numberOfLines={1}>Subtotal</Text>
              <Text className="text-zinc-900 font-semibold shrink-0 ml-3">{formatINR(subtotal)}</Text>
            </View>
            {discountAmount > 0 ? (
              <View className="flex-row items-center justify-between mt-2.5">
                <Text className="text-zinc-700" numberOfLines={1}>Discount</Text>
                <Text className="text-emerald-700 font-semibold shrink-0 ml-3">- {formatINR(discountAmount)}</Text>
              </View>
            ) : null}
            {giftCardDiscount > 0 ? (
              <View className="flex-row items-center justify-between mt-2.5">
                <View className="flex-1 mr-3">
                  <Text className="text-zinc-700" numberOfLines={1}>Gift Card</Text>
                  {appliedGiftCard?.code ? (
                    <Text className="text-[11px] text-zinc-500" numberOfLines={1}>{appliedGiftCard.code}</Text>
                  ) : null}
                </View>
                <Text className="text-amber-700 font-semibold shrink-0">- {formatINR(giftCardDiscount)}</Text>
              </View>
            ) : null}
            <View className="flex-row items-center justify-between mt-2.5">
              <Text className="text-zinc-700" numberOfLines={1}>Shipping</Text>
              <Text className="text-zinc-900 font-semibold shrink-0 ml-3">{shippingFee === 0 ? 'Free' : formatINR(shippingFee)}</Text>
            </View>
            <View className="flex-row items-center justify-between mt-2.5">
              <Text className="text-zinc-700" numberOfLines={1}>Tax</Text>
              <Text className="text-zinc-900 font-semibold shrink-0 ml-3">{formatINR(taxAmount)}</Text>
            </View>
            <View className="h-px bg-zinc-200 my-3" />
            <View className="flex-row items-center justify-between">
              <Text className="text-zinc-900 font-semibold">Total</Text>
              <Text className="text-zinc-900 font-extrabold text-lg shrink-0 ml-3">{formatINR(totalAmount)}</Text>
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
          className="rounded-2xl overflow-hidden"
          style={{
            backgroundColor: !canSubmit || isSubmitting ? '#d1d5db' : THEME_RED,
            shadowColor: !canSubmit || isSubmitting ? 'transparent' : THEME_RED,
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: !canSubmit || isSubmitting ? 0 : 0.25,
            shadowRadius: 12,
            elevation: !canSubmit || isSubmitting ? 0 : 6,
          }}
        >
          <View className="py-4 items-center justify-center flex-row">
            {isSubmitting ? <ActivityIndicator size="small" color="#fff" /> : null}
            <Text className={`font-extrabold ml-2 ${!canSubmit || isSubmitting ? 'text-zinc-700' : 'text-white'}`}>
              {isSubmitting ? 'Proceeding order...' : (isZeroTotal ? 'Place Free Order' : `Place order ${formatINR(totalAmount)}`)}
            </Text>
          </View>
        </Pressable>
      </SafeBottomBar>
    </SafeAreaView>
  );
}
