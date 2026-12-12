import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Audio } from 'expo-av';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, LayoutChangeEvent, Linking, Pressable, Share, TextInput } from 'react-native';
import { ActivityIndicator, Alert, Image, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import MobileHeader from '../components/MobileHeader';
import SlideOver from '../components/SlideOver';
import Gallery3DViewer, { Gallery3DThumbnail } from '../components/Gallery3DViewer';
import { ScrollView } from '../components/UniversalScrollView';
import { apiRequest } from '../lib/api';
import { isValidPincode, getDeliveryDays, checkPincodeAvailability } from '../lib/pincode';
import { addToCart, setCoupon, removeCoupon } from '../store/slices/cartSlice';
import type { RootState } from '../store';
import OffersPopup, { type AppliedCouponInfo } from '../components/OffersPopup';
import SafeBottomBar from '../components/SafeBottomBar';
import { getRecentlyAddedToCart, getRecentlyViewed, pushRecentlyAddedToCart, pushRecentlyViewed } from '../lib/recent';
import { useResponsive } from '../hooks/useResponsive';
type VariantOption = {
  label: string;
  sku?: string;
  url?: string;
  price?: number;
  discountedPrice?: number | null;
  stock?: number;
  images?: string[];
  isDefault?: boolean;
};

type VariantGroup = {
  heading: string;
  type?: 'link' | 'inline';
  options: VariantOption[];
};

type Product = {
  id: number;
  _id?: string;
  name: string;
  slug: string;
  description?: string;
  shortDescription?: string;
  imageUrl?: string;
  images?: string[];
  price: number;
  discountedPrice?: number | null;
  stock?: number;
  sku?: string;
  rating?: number;
  totalReviews?: number;
  faqs?: { question: string; answer: string }[];
  structuredIngredients?: { name: string; description: string; benefits?: string; imageUrl?: string }[];
  howToUse?: string;
  howToUseSteps?: { stepNumber: number; title: string; description: string }[];
  ingredients?: string;
  benefits?: string;
  variants?: VariantGroup[];
};

type Blog = {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  imageUrl?: string;
  publishedAt?: string;
};

type MiniProduct = {
  _id: string;
  id?: string;
  name: string;
  slug: string;
  imageUrl?: string;
  images?: string[];
  price: number;
  discountedPrice?: number | null;
};

type Review = {
  id?: number;
  _id?: string;
  userId?: number | string | null;
  productId?: number | string;
  rating?: number;
  content?: string | null;
  comment?: string | null;
  createdAt?: string;
  userName?: string;
};

type RouteParams = {
  idOrSlug: string;
};

function getProductKey(p?: { slug?: unknown; _id?: unknown; id?: unknown } | null, fallback?: string): string {
  const slug = String((p as any)?.slug || '').trim();
  if (slug) return slug;
  const mongoId = String((p as any)?._id || '').trim();
  if (mongoId) return mongoId;
  const numericId = String((p as any)?.id ?? '').trim();
  if (numericId) return numericId;
  return String(fallback || '').trim();
}

function toAbsoluteUrl(url?: string | any): string | undefined {
  if (!url) return undefined;
  if (typeof url !== 'string') return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

function formatINR(amount?: number | null): string {
  if (amount === undefined || amount === null) return '';
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function clampRating(r?: number): number {
  if (!r || Number.isNaN(r)) return 0;
  return Math.max(0, Math.min(5, r));
}

function BlogCard({ blog, onPress }: { blog: Blog; onPress: () => void }) {
  const img = toAbsoluteUrl(blog.imageUrl);
  return (
    <Pressable onPress={onPress} className="mr-4 w-72" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
      <View className="rounded-2xl overflow-hidden border border-zinc-200 bg-white">
        <View className="bg-zinc-100">
          {img ? (
            <Image source={{ uri: img }} style={{ width: '100%', height: 160 }} resizeMode="cover" />
          ) : (
            <View style={{ width: '100%', height: 160 }} />
          )}
        </View>
        <View className="p-4">
          <Text className="text-base font-semibold text-zinc-900" numberOfLines={2}>
            {blog.title}
          </Text>
          <Text className="text-sm text-zinc-600 mt-2" numberOfLines={2}>
            {blog.summary}
          </Text>
          <Text className="text-sm text-[#558076] font-semibold mt-3">Read More</Text>
        </View>
      </View>
    </Pressable>
  );
}

function MiniProductCard({ p, onPress }: { p: MiniProduct; onPress: () => void }) {
  const img = toAbsoluteUrl(p.imageUrl || p.images?.[0]);
  const priceText = formatINR(p.discountedPrice ?? p.price);
  return (
    <Pressable onPress={onPress} className="mr-4 w-48" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
      <View className="rounded-2xl overflow-hidden border border-zinc-200 bg-white">
        <View className="bg-zinc-100">
          {img ? (
            <Image source={{ uri: img }} style={{ width: '100%', height: 150 }} resizeMode="cover" />
          ) : (
            <View style={{ width: '100%', height: 150 }} />
          )}
        </View>
        <View className="p-3">
          <Text className="text-sm font-semibold text-zinc-900" numberOfLines={2}>
            {p.name}
          </Text>
          <Text className="text-sm font-extrabold text-zinc-900 mt-2">{priceText}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function RatingStars({ rating }: { rating: number }) {
  const r = clampRating(rating);
  const full = Math.floor(r);
  const half = r - full >= 0.5;
  const empty = 5 - full - (half ? 1 : 0);

  return (
    <View className="flex-row items-center">
      {Array.from({ length: full }).map((_, i) => (
        <Ionicons key={`f-${i}`} name="star" size={16} color="#f59e0b" />
      ))}
      {half ? <Ionicons name="star-half" size={16} color="#f59e0b" /> : null}
      {Array.from({ length: empty }).map((_, i) => (
        <Ionicons key={`e-${i}`} name="star-outline" size={16} color="#f59e0b" />
      ))}
    </View>
  );
}

import Toast from 'react-native-toast-message';

export default function ProductDetailsScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { idOrSlug } = (route.params || {}) as RouteParams;
  const { isTablet, contentWidth } = useResponsive();

  // Debug log for navigation params
  useEffect(() => {
    console.log('[ProductDetailsScreen] route.params:', route.params);
    console.log('[ProductDetailsScreen] idOrSlug:', idOrSlug);
  }, [route.params, idOrSlug]);

  const qc = useQueryClient();

  const dispatch = useDispatch();
  const userId = useSelector((s: RootState) => (s as any).auth?.user?.id as string | undefined);
  const isAuthenticated = useSelector((s: RootState) => Boolean((s as any).auth?.isAuthenticated));
  const cartItems = useSelector((s: RootState) => (s as any).cart?.items as Array<{ id: string; qty?: number }>);
  const [qty, setQty] = useState(1);
  const [pincode, setPincode] = useState('');
  const [pincodeMessage, setPincodeMessage] = useState<string | null>(null);
  const [pincodeError, setPincodeError] = useState<string | null>(null);
  const [pincodeDeliveryDays, setPincodeDeliveryDays] = useState<number | null>(null);
  const [isCheckingPincode, setIsCheckingPincode] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [offersOpen, setOffersOpen] = useState(false);
  const [coupons, setCoupons] = useState<Array<{ id: number; code: string; name: string; description: string | null; type: 'percentage' | 'fixed'; value: string; minOrderValue: number | null }>>([]);
  const [couponsLoading, setCouponsLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [is3dGalleryOpen, setIs3dGalleryOpen] = useState(false);
  const [selectedInlineVariants, setSelectedInlineVariants] = useState<Record<number, number>>({});

  // Reset variant selection when product changes
  useEffect(() => {
    setSelectedInlineVariants({});
  }, [idOrSlug]);

  const [addingToCart, setAddingToCart] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);
  const addTimersRef = useRef<number[]>([]);

  const addToCartSoundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          allowsRecordingIOS: false,
          shouldDuckAndroid: true,
        });

        const { sound } = await Audio.Sound.createAsync(
          require('../../assets/sounds/add-to-cart.wav'),
          { volume: 0.35 }
        );

        if (!active) {
          await sound.unloadAsync();
          return;
        }

        addToCartSoundRef.current = sound;
      } catch {
        // ignore
      }
    })();

    return () => {
      active = false;
      const s = addToCartSoundRef.current;
      addToCartSoundRef.current = null;
      if (s) {
        s.unloadAsync().catch(() => undefined);
      }
    };
  }, []);

  const playAddToCartSound = async () => {
    const s = addToCartSoundRef.current;
    if (!s) return;
    try {
      await s.replayAsync();
    } catch {
      // ignore
    }
  };

  const [recentAddedKeys, setRecentAddedKeys] = useState<string[]>([]);
  const [recentViewedKeys, setRecentViewedKeys] = useState<string[]>([]);
  const lastViewedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      addTimersRef.current.forEach((t) => clearTimeout(t));
      addTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    let active = true;
    getRecentlyAddedToCart(userId)
      .then((keys) => {
        if (!active) return;
        setRecentAddedKeys(keys);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    let active = true;
    getRecentlyViewed(userId)
      .then((keys) => {
        if (!active) return;
        setRecentViewedKeys(keys);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [userId]);

  const { data: product, isLoading, error } = useQuery<Product>({
    queryKey: [`/api/products/${idOrSlug}`],
    queryFn: async () => apiRequest<Product>('GET', `/api/products/${idOrSlug}`, undefined, { auth: false }),
    enabled: Boolean(idOrSlug),
  });

  useEffect(() => {
    const key = getProductKey(product as any, idOrSlug);
    if (!key) return;
    if (lastViewedKeyRef.current === key) return;
    lastViewedKeyRef.current = key;
    pushRecentlyViewed(key, userId)
      .then((keys) => setRecentViewedKeys(keys))
      .catch(() => undefined);
  }, [idOrSlug, product?.slug, product?.id, product?._id, userId]);

  const { data: bestsellers = [] } = useQuery<MiniProduct[]>({
    queryKey: ['/api/products/bestsellers?limit=8'],
    queryFn: async () => apiRequest<MiniProduct[]>('GET', '/api/products/bestsellers?limit=8', undefined, { auth: false }),
  });

  const { data: blogs = [] } = useQuery<Blog[]>({
    queryKey: ['/api/blogs'],
    queryFn: async () => apiRequest<Blog[]>('GET', '/api/blogs', undefined, { auth: false }),
  });

  const { data: recentAddedProducts = [] } = useQuery<MiniProduct[]>({
    queryKey: ['recent-added-to-cart', recentAddedKeys.join('|')],
    queryFn: async () => {
      if (recentAddedKeys.length === 0) return [];
      const results = await Promise.all(
        recentAddedKeys.map(async (k) => {
          try {
            return await apiRequest<MiniProduct>('GET', `/api/products/${encodeURIComponent(String(k))}`, undefined, { auth: false });
          } catch {
            return null;
          }
        })
      );
      const currentKey = getProductKey(product as any, idOrSlug);
      return results
        .filter((p): p is MiniProduct => Boolean(p))
        .filter((p) => {
          const k = String(p.slug || p._id || p.id || '');
          return !currentKey || k !== currentKey;
        });
    },
    enabled: recentAddedKeys.length > 0,
  });

  const { data: recentViewedProducts = [] } = useQuery<MiniProduct[]>({
    queryKey: ['recent-viewed', recentViewedKeys.join('|')],
    queryFn: async () => {
      if (recentViewedKeys.length === 0) return [];
      const results = await Promise.all(
        recentViewedKeys.map(async (k) => {
          try {
            return await apiRequest<MiniProduct>('GET', `/api/products/${encodeURIComponent(String(k))}`, undefined, { auth: false });
          } catch {
            return null;
          }
        })
      );
      const currentKey = getProductKey(product as any, idOrSlug);
      return results
        .filter((p): p is MiniProduct => Boolean(p))
        .filter((p) => {
          const k = String(p.slug || p._id || p.id || '');
          return !currentKey || k !== currentKey;
        });
    },
    enabled: recentViewedKeys.length > 0,
  });

  // Compute active inline selection based on selected state and defaults
  const activeInlineSelection = useMemo(() => {
    if (!product?.variants) return null;
    const groups = product?.variants;
    if (!Array.isArray(groups) || groups.length === 0) return null;

    const selectedByGroup: Record<number, { option: VariantOption; index: number }> = {};
    for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
      const group = groups[groupIndex];
      if (!group || group.type !== 'inline' || !Array.isArray(group.options)) continue;
      const explicitIndex = selectedInlineVariants[groupIndex];
      const defaultIndex = group.options.findIndex((o) => o?.isDefault);
      const resolvedIndex = typeof explicitIndex === 'number'
        ? explicitIndex
        : (defaultIndex >= 0 ? defaultIndex : 0);
      selectedByGroup[groupIndex] = {
        option: group.options[resolvedIndex],
        index: resolvedIndex,
      };
    }
    return selectedByGroup;
  }, [product?.variants, selectedInlineVariants]);

  // Display price based on active variant
  const displayPrice = useMemo(() => {
    if (!product) return { price: 0, discountedPrice: null as number | null };
    const base = { price: Number(product?.price || 0), discountedPrice: product?.discountedPrice ?? null };
    if (!activeInlineSelection) return base;

    const groups = product?.variants || [];
    for (const [groupIndexStr, sel] of Object.entries(activeInlineSelection)) {
      const groupIndex = Number(groupIndexStr);
      const group = groups[groupIndex];
      if (!group || group.type !== 'inline') continue;
      const opt = sel?.option;
      if (!opt) continue;
      if (typeof opt.price === 'number') {
        return {
          price: opt.price,
          discountedPrice: typeof opt.discountedPrice === 'number' ? opt.discountedPrice : null,
        };
      }
    }
    return base;
  }, [product, activeInlineSelection]);

  // Display stock based on active variant
  const displayStock = useMemo(() => {
    if (!product) return 0;
    const baseStock = Number(product?.stock || 0);
    if (!activeInlineSelection) return baseStock;

    const groups = product?.variants || [];
    for (const [groupIndexStr, sel] of Object.entries(activeInlineSelection)) {
      const groupIndex = Number(groupIndexStr);
      const group = groups[groupIndex];
      if (!group || group.type !== 'inline') continue;
      const opt = sel?.option;
      if (!opt) continue;
      if (typeof opt.stock === 'number') return opt.stock;
    }
    return baseStock;
  }, [product, activeInlineSelection]);

  // Display SKU based on active variant
  const displaySku = useMemo(() => {
    if (!product) return '';
    const baseSku = String(product?.sku || '');
    if (!activeInlineSelection) return baseSku;

    const groups = product?.variants || [];
    for (const [groupIndexStr, sel] of Object.entries(activeInlineSelection)) {
      const groupIndex = Number(groupIndexStr);
      const group = groups[groupIndex];
      if (!group || group.type !== 'inline') continue;
      const opt = sel?.option;
      if (!opt) continue;
      if (typeof opt.sku === 'string' && opt.sku.trim()) return opt.sku.trim();
    }
    return baseSku;
  }, [product, activeInlineSelection]);

  // Display images based on active variant
  const displayImages = useMemo(() => {
    if (!product) return [] as string[];
    const groups = product?.variants || [];
    if (Array.isArray(groups) && activeInlineSelection) {
      for (const [groupIndexStr, sel] of Object.entries(activeInlineSelection)) {
        const groupIndex = Number(groupIndexStr);
        const group = groups[groupIndex];
        if (!group || group.type !== 'inline') continue;
        const opt = sel?.option;
        if (opt && Array.isArray(opt.images) && opt.images.length > 0) {
          return opt.images;
        }
      }
    }
    return product?.images || [];
  }, [product, activeInlineSelection]);

  const imageUrls = useMemo(() => {
    const raw: Array<string | undefined> = [];
    if (Array.isArray(displayImages) && displayImages.length > 0) {
      raw.push(...displayImages);
    }
    // Only add imageUrl if it's different from the first image in the array
    if (product?.imageUrl && !raw.includes(product?.imageUrl)) {
      raw.push(product?.imageUrl);
    }

    console.log('[ProductDetails] raw images:', raw);

    const abs = raw
      .map((u) => toAbsoluteUrl(u))
      .filter((u): u is string => Boolean(u));

    console.log('[ProductDetails] absolute imageUrls:', abs);

    // de-dup while preserving order
    const seen = new Set<string>();
    const uniq: string[] = [];
    for (const u of abs) {
      if (seen.has(u)) continue;
      seen.add(u);
      uniq.push(u);
    }
    return uniq;
  }, [displayImages, product?.imageUrl]);

  const mainImage = useMemo(() => {
    // First try to get from imageUrls array, then fallback to product?.imageUrl
    const url = imageUrls.length > 0 ? imageUrls[0] : product?.imageUrl;
    const absoluteUrl = toAbsoluteUrl(url);
    console.log('[ProductDetails] mainImage url:', url, '-> absolute:', absoluteUrl);
    return absoluteUrl;
  }, [imageUrls, product?.imageUrl]);

  const [imageSliderWidth, setImageSliderWidth] = useState<number>(0);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const onImageSliderLayout = (e: LayoutChangeEvent) => {
    const w = e?.nativeEvent?.layout?.width;
    if (typeof w === 'number' && w > 0) setImageSliderWidth(w);
  };

  const productNumericId = useMemo(() => {
    const rawId = (product as any)?.id;
    const n1 = Number(rawId);
    if (Number.isFinite(n1) && n1 > 0) return n1;
    const rawFallback = (product as any)?._id;
    const n2 = Number(rawFallback);
    return Number.isFinite(n2) && n2 > 0 ? n2 : null;
  }, [product]);

  const { data: reviews = [] } = useQuery<Review[]>({
    queryKey: ['product-reviews', productNumericId],
    queryFn: async () => apiRequest<Review[]>('GET', `/api/products/${productNumericId}/reviews`, undefined, { auth: false }),
    enabled: Boolean(productNumericId),
  });

  const ratingCounts = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const r of reviews) {
      const v = Number(r.rating || 0);
      if (v >= 1 && v <= 5) counts[v] += 1;
    }
    return counts;
  }, [reviews]);

  const averageRating = useMemo(() => {
    const total = reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0);
    return reviews.length > 0 ? total / reviews.length : 0;
  }, [reviews]);

  const shareUrl = useMemo(() => {
    const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
    const slug = product?.slug || idOrSlug;
    if (!slug) return '';
    if (!base) return '';
    return `${base}/products/${encodeURIComponent(String(slug))}.html`;
  }, [product?.slug, idOrSlug]);

  const shareLinks = useMemo(() => {
    const url = encodeURIComponent(shareUrl);
    const title = encodeURIComponent(product?.name || '');
    const desc = encodeURIComponent(product?.shortDescription || product?.description || '');
    return [
      {
        name: 'Facebook',
        icon: 'logo-facebook' as const,
        url: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      },
      {
        name: 'Twitter',
        icon: 'logo-twitter' as const,
        url: `https://twitter.com/intent/tweet?url=${url}&text=${title}`,
      },
      {
        name: 'WhatsApp',
        icon: 'logo-whatsapp' as const,
        url: `https://api.whatsapp.com/send?text=${title}%20${url}`,
      },
      {
        name: 'LinkedIn',
        icon: 'logo-linkedin' as const,
        url: `https://www.linkedin.com/shareArticle?mini=true&url=${url}&title=${title}&summary=${desc}&source=${url}`,
      },
    ];
  }, [product?.name, product?.shortDescription, product?.description, shareUrl]);

  // Fetch active coupons for popup
  const fetchCoupons = async () => {
    setCouponsLoading(true);
    try {
      const data = await apiRequest<any[]>('GET', '/api/coupons/active', undefined, { auth: false });
      setCoupons(data || []);
    } catch (error) {
      console.error('Error fetching coupons:', error);
    } finally {
      setCouponsLoading(false);
    }
  };

  // Fetch coupons on mount so BEST OFFERS shows real data
  useEffect(() => {
    fetchCoupons();
  }, []);

  // Refetch coupons when screen regains focus (e.g. user navigates back)
  useFocusEffect(
    useCallback(() => {
      fetchCoupons();
    }, [])
  );

  const openOffersPopup = () => {
    fetchCoupons();
    setOffersOpen(true);
  };

  const appliedCoupon = useSelector((s: RootState) => s.cart.appliedCoupon);
  const cartTotal = useSelector((s: RootState) =>
    (s.cart.items || []).reduce((sum, i) => sum + (i.qty || 0) * (i.price || 0), 0)
  );

  const handleApplyCoupon = (info: AppliedCouponInfo) => {
    dispatch(setCoupon(info));
  };

  const handleRemoveCoupon = () => {
    dispatch(removeCoupon());
  };

  const formatDiscount = (coupon: { type: string; value: string }) => {
    if (coupon.type === 'percentage') {
      return `${coupon.value}% OFF`;
    }
    return `₹${coupon.value} OFF`;
  };

  const copyCouponCode = (code: string) => {
    Share.share({ message: code });
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const isLoadingState = !!isLoading;
  const isErrorState = !isLoadingState && (!product || error);
  const hasContent = !isLoadingState && !isErrorState;

  const numericPrice = hasContent ? (displayPrice.discountedPrice ?? displayPrice.price) : 0;
  const baseNumericPrice = hasContent ? displayPrice.price : 0;
  const priceText = hasContent ? formatINR(numericPrice * qty) : '';
  const originalText = hasContent && displayPrice.discountedPrice ? formatINR(baseNumericPrice * qty) : '';
  const discountPct = (() => {
    const discounted = displayPrice.discountedPrice;
    if (discounted === null || discounted === undefined) return null;
    const original = Number(displayPrice.price);
    const current = Number(discounted);
    if (!Number.isFinite(original) || !Number.isFinite(current) || original <= 0) return null;
    if (current >= original) return null;
    const pct = Math.round(((original - current) / original) * 100);
    return pct > 0 ? pct : null;
  })();

  const showMaxQtyAlert = () => {
    Alert.alert('Limit reached', 'Maximum 10 units per product allowed');
  };

  const onAddToCart = () => {
    if (addingToCart) return;

    playAddToCartSound();

    const cartKey = getProductKey(product as any, idOrSlug);
    if (!cartKey) {
      Alert.alert('Error', 'Unable to identify product');
      return;
    }
    const existingQty = (cartItems || [])
      .filter((it) => String(it.id) === cartKey)
      .reduce((sum, it) => sum + Number(it.qty || 0), 0);
    if (existingQty >= 10 || existingQty + qty > 10) {
      showMaxQtyAlert();
      return;
    }

    setAddingToCart(true);
    const cartItem = {
      id: cartKey,
      name: product!.name,
      price: numericPrice,
      originalPrice: baseNumericPrice,
      discountedPrice: displayPrice.discountedPrice ?? null,
      imageUrl: mainImage || '',
      sku: displaySku,
      qty,
      variantInfo: activeInlineSelection
        ? Object.entries(activeInlineSelection).map(([groupIndex, sel]) => ({
            groupIndex: Number(groupIndex),
            label: sel.option.label,
          }))
        : undefined,
    };
    dispatch(addToCart(cartItem));

    pushRecentlyAddedToCart(cartKey, userId)
      .then((keys) => setRecentAddedKeys(keys))
      .catch(() => undefined);

    // Modern two-stop animation/toast
    Toast.show({
      type: 'success',
      text1: 'Added to Bag',
      text2: `${product?.name} has been added to your cart.`,
      position: 'bottom',
      visibilityTime: 3000,
      autoHide: true,
      bottomOffset: 100,
    });

    const t1 = setTimeout(() => {
      setAddingToCart(false);
      setAddedToCart(true);
    }, 450) as unknown as number;
    const t2 = setTimeout(() => {
      setAddedToCart(false);
    }, 1600) as unknown as number;
    addTimersRef.current.push(t1, t2);
  };

  const onCopyOfferCode = async (code: string) => {
    await Share.share({ message: code });
  };

  const submitReview = async () => {
    if (!productNumericId) return;
    if (!isAuthenticated) {
      setReviewOpen(false);
      navigation.navigate('Login');
      return;
    }
    const rating = Math.max(1, Math.min(5, Math.round(Number(reviewRating) || 5)));
    const comment = reviewComment.trim();
    if (!comment) return;

    try {
      setReviewSubmitting(true);
      await apiRequest('POST', `/api/products/${productNumericId}/reviews`, { rating, comment });
      setReviewOpen(false);
      setReviewComment('');
      setReviewRating(5);
      await qc.invalidateQueries({ queryKey: ['product-reviews', productNumericId] });
    } finally {
      setReviewSubmitting(false);
    }
  };

  const onBuyNow = () => {
    onAddToCart();
    navigation.navigate('Checkout');
  };

  const handlePincodeChange = (text: string) => {
    // Only allow numeric input, max 6 digits
    const numericValue = text.replace(/\D/g, '').slice(0, 6);
    setPincode(numericValue);
    setPincodeMessage(null);
    setPincodeError(null);
    setPincodeDeliveryDays(null);
  };

  const checkPincode = () => {
    const trimmed = pincode.trim();
    
    // Clear previous messages
    setPincodeMessage(null);
    setPincodeError(null);
    setPincodeDeliveryDays(null);
    
    // Validation
    if (!trimmed) {
      setPincodeError('Please enter a pincode');
      return;
    }
    
    if (!/^\d{6}$/.test(trimmed)) {
      setPincodeError('Please enter a valid 6-digit pincode');
      return;
    }
    
    setIsCheckingPincode(true);
    
    // Check availability
    const result = checkPincodeAvailability(trimmed);
    
    if (result.available) {
      setPincodeMessage(result.message || 'Delivery available in your area!');
      setPincodeDeliveryDays(result.deliveryDays || null);
    } else {
      setPincodeError(result.message || 'Sorry, we don\'t deliver to this pincode yet.');
    }
    
    setIsCheckingPincode(false);
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-white">
      {isLoadingState ? (
        <React.Fragment>
          <MobileHeader title="Product" showBack onBack={() => navigation.goBack()} />
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator />
          </View>
        </React.Fragment>
      ) : isErrorState ? (
        <React.Fragment>
          <MobileHeader title="Product" showBack onBack={() => navigation.goBack()} />
          <View className="px-6 pt-6">
            <Text className="text-xl font-semibold text-zinc-900">Product not found</Text>
            <Text className="text-zinc-600 mt-2">{String((error as any)?.message || '')}</Text>
          </View>
        </React.Fragment>
      ) : (
      <React.Fragment>
      <SlideOver open={reviewOpen} onClose={() => setReviewOpen(false)} width={360}>
        <View className="flex-1 bg-white">
          <View className="flex-row items-center justify-between p-4 border-b border-zinc-200">
            <Pressable onPress={() => setReviewOpen(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} className="w-9 h-9 items-center justify-center">
              <Ionicons name="arrow-back" size={20} color="#52525b" />
            </Pressable>
            <Text className="text-lg font-semibold text-zinc-900">Write a review</Text>
            <View className="w-9 h-9" />
          </View>

          <View className="p-4">
            <Text className="text-sm font-semibold text-zinc-900">Rating</Text>
            <View className="flex-row items-center mt-3">
              {[1, 2, 3, 4, 5].map((s) => (
                <Pressable key={s} onPress={() => setReviewRating(s)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} className="mr-2">
                  <Ionicons name={s <= reviewRating ? 'star' : 'star-outline'} size={22} color="#f59e0b" />
                </Pressable>
              ))}
            </View>

            <Text className="text-sm font-semibold text-zinc-900 mt-6">Comment</Text>
            <TextInput
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Write your review here"
              placeholderTextColor="#9ca3af"
              multiline
              className="mt-3 border border-zinc-200 rounded-2xl px-4 py-3 bg-zinc-50 text-zinc-900"
              style={{ minHeight: 120, textAlignVertical: 'top' }}
            />

            <Pressable
              onPress={submitReview}
              disabled={reviewSubmitting || !reviewComment.trim()}
              className={
                reviewSubmitting || !reviewComment.trim()
                  ? 'mt-6 bg-zinc-300 rounded-2xl py-4 items-center'
                  : 'mt-6 bg-teal-500 rounded-2xl py-4 items-center'
              }
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text className={reviewSubmitting || !reviewComment.trim() ? 'text-zinc-700 font-semibold' : 'text-white font-semibold'}>
                {reviewSubmitting ? 'Submitting...' : 'Submit Review'}
              </Text>
            </Pressable>

        </View>
      </View>
      </SlideOver>

      <MobileHeader title={product?.name} showBack onBack={() => navigation.goBack()} />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: 176,
          ...(isTablet ? { maxWidth: contentWidth, alignSelf: 'center', width: '100%' } : {}),
        }}
      >
        {/* 3D Gallery Thumbnail - appears first if enabled */}
        {(product as any)?.has3dGallery && (product as any)?.gallery3dImages?.length > 0 && (
          <View className="px-4 pt-4">
            <Gallery3DThumbnail
              images={(product as any).gallery3dImages.map((img: any) => ({
                url: typeof img === 'string' ? img : img.url || img.cloud || '',
                alt: typeof img === 'string' ? '' : img.alt,
              }))}
              onPress={() => setIs3dGalleryOpen(true)}
              has3dGallery={true}
            />
          </View>
        )}

        <View className="px-4 pt-4">
          <View className="rounded-2xl overflow-hidden bg-zinc-100" onLayout={onImageSliderLayout}>
            {imageUrls.length > 1 && imageSliderWidth > 0 ? (
              <View>
                <FlatList
                  data={imageUrls}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(uri, idx) => `${uri}-${idx}`}
                  renderItem={({ item }) => (
                    <Image
                      source={{ uri: item }}
                      style={{ width: imageSliderWidth, height: 360 }}
                      resizeMode="cover"
                    />
                  )}
                  onMomentumScrollEnd={(e) => {
                    const w = imageSliderWidth || 1;
                    const x = e.nativeEvent.contentOffset?.x ?? 0;
                    const idx = Math.round(x / w);
                    setActiveImageIndex(Math.max(0, Math.min(imageUrls.length - 1, idx)));
                  }}
                />

                <View className="absolute bottom-3 left-0 right-0 flex-row justify-center">
                  {imageUrls.map((_, i) => (
                    <View
                      key={`dot-${i}`}
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 999,
                        marginHorizontal: 4,
                        backgroundColor: i === activeImageIndex ? 'rgba(0,0,0,0.75)' : 'rgba(0,0,0,0.25)',
                      }}
                    />
                  ))}
                </View>
              </View>
            ) : mainImage ? (
              <Image source={{ uri: mainImage }} style={{ width: '100%', height: 360 }} resizeMode="cover" />
            ) : (
              <View style={{ width: '100%', height: 360 }} />
            )}
          </View>
        </View>

        <View className="px-4 mt-5">
          <Text className="text-2xl font-bold text-zinc-900">{product?.name}</Text>

          <View className="flex-row items-center mt-2">
            <RatingStars rating={product?.rating || 0} />
            <Text className="text-sm text-zinc-600 ml-2">
              ({product?.totalReviews || 0} reviews)
            </Text>
          </View>

          <View className="flex-row items-end mt-3">
            <Text className="text-2xl font-extrabold text-zinc-900">{priceText}</Text>
            {originalText ? <Text className="text-sm text-zinc-500 ml-3 line-through mb-1">{originalText}</Text> : null}
            {discountPct !== null ? (
              <View className="ml-3 mb-1 rounded-full px-3 py-1" style={{ backgroundColor: 'rgba(173,49,50,0.9)' }}>
                <Text className="text-white text-xs font-extrabold">{discountPct}% OFF</Text>
              </View>
            ) : null}
          </View>

          <Text className="text-xs text-zinc-500 mt-1">(Included all taxes)</Text>

          <Text className="text-sm mt-2">
            {displayStock === 0 ? (
              <Text className="text-red-600 font-semibold">Out of Stock</Text>
            ) : (
              <Text className="text-green-700 font-semibold">In Stock</Text>
            )}
          </Text>

          {displaySku ? (
            <Text className="text-xs text-zinc-500 mt-1">SKU: {displaySku}</Text>
          ) : null}

          {/* Variant Selection */}
          {product?.variants && product?.variants.length > 0 && (
            <View className="mt-5">
              {product?.variants.map((variant, groupIndex) => (
                <View key={`${variant.heading}-${groupIndex}`} className="mb-4">
                  <Text className="text-base font-semibold text-zinc-900 mb-2">
                    {variant.heading}
                  </Text>
                  <View className="flex-row flex-wrap">
                    {variant.options.map((option, optIndex) => {
                      if (variant.type === 'inline') {
                        const sel = activeInlineSelection?.[groupIndex];
                        const isSelected = sel?.index === optIndex;
                        const bgClass = isSelected ? 'bg-zinc-900' : 'bg-white';
                        const textClass = isSelected ? 'text-white' : 'text-zinc-900';
                        const borderClass = isSelected ? 'border-zinc-900' : 'border-zinc-300';
                        return (
                          <Pressable
                            key={`${variant.heading}-${optIndex}`}
                            onPress={() => {
                              setSelectedInlineVariants(prev => ({ ...prev, [groupIndex]: optIndex }));
                            }}
                            className={`px-4 py-2 border rounded-lg ${bgClass} ${borderClass}`}
                            hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
                          >
                            <Text className={`text-sm font-medium ${textClass}`}>
                              {option.label}
                            </Text>
                          </Pressable>
                        );
                      }

                      // Link variant - navigate to different product
                      const slugFromOption = option.url?.split('/').pop()?.replace('.html', '');
                      const isSelected = idOrSlug === slugFromOption;
                      const bgClass = isSelected ? 'bg-zinc-900' : 'bg-white';
                      const textClass = isSelected ? 'text-white' : 'text-zinc-900';
                      const borderClass = isSelected ? 'border-zinc-900' : 'border-zinc-300';
                      return (
                        <Pressable
                          key={option.url}
                          onPress={() => {
                            if (slugFromOption && slugFromOption !== idOrSlug) {
                              navigation.navigate('ProductDetails', { idOrSlug: slugFromOption });
                            }
                          }}
                          className={`px-4 py-2 border rounded-lg ${bgClass} ${borderClass}`}
                          hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
                        >
                          <Text className={`text-sm font-medium ${textClass}`}>
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          )}

          <View className="mt-5 flex-row items-center justify-between">
            <Text className="text-sm font-semibold text-zinc-900">Quantity</Text>
            <View className="flex-row items-center">
              <Pressable
                onPress={() => setQty((q) => Math.max(1, q - 1))}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                className="w-10 h-10 rounded-xl border border-zinc-200 items-center justify-center bg-white"
              >
                <Ionicons name="remove" size={18} color="#111" />
              </Pressable>
              <View className="w-12 items-center">
                <Text className="text-base font-semibold text-zinc-900">{qty}</Text>
              </View>
              <Pressable
                onPress={() =>
                  setQty((q) => {
                    const next = q + 1;
                    if (next > 10) {
                      showMaxQtyAlert();
                      return q;
                    }
                    return next;
                  })
                }
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                className="w-10 h-10 rounded-xl border border-zinc-200 items-center justify-center bg-white"
              >
                <Ionicons name="add" size={18} color="#111" />
              </Pressable>
            </View>
          </View>
        </View>

        <View className="mt-6 px-4">
          <View className="h-px bg-zinc-100" />
        </View>

        <View className="mt-5 px-4">
          <View className="flex-row items-center">
            {shareLinks.map((l) => (
              <Pressable
                key={l.name}
                onPress={() => {
                  if (!l.url) return;
                  Linking.openURL(l.url);
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                className="mr-5"
              >
                <Ionicons name={l.icon} size={20} color="#111" />
              </Pressable>
            ))}
            <View className="flex-1" />
            <Pressable
              onPress={() => {
                if (!shareUrl) return;
                Share.share({ message: shareUrl });
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              className="flex-row items-center"
            >
              <Ionicons name="share-social-outline" size={18} color="#111" />
              <Text className="text-sm text-zinc-700 font-semibold ml-2">Share</Text>
            </Pressable>
          </View>
        </View>

        <View className="mt-6">
          <View className="px-4 flex-row items-center justify-between">
            <Text className="text-base font-extrabold text-zinc-900" style={{ letterSpacing: 1 }}>
              BEST OFFERS
            </Text>
            <Pressable onPress={openOffersPopup} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text className="text-sm font-semibold text-rose-700">View All</Text>
            </Pressable>
          </View>

          <View className="mt-4">
            {couponsLoading ? (
              <View className="px-4">
                <View className="flex-row">
                  <View className="mr-4 w-80 h-28 rounded-2xl bg-zinc-100 border border-zinc-200" />
                  <View className="mr-4 w-80 h-28 rounded-2xl bg-zinc-100 border border-zinc-200" />
                </View>
              </View>
            ) : coupons.length === 0 ? (
              <View className="mx-4 rounded-2xl bg-zinc-50 border border-zinc-200 p-6 items-center">
                <Text className="text-sm text-zinc-500">No coupons available right now</Text>
              </View>
            ) : (
              <FlatList
                data={coupons}
                keyExtractor={(o) => String(o.id)}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16 }}
                renderItem={({ item }) => (
                  <View className="mr-4 w-80 rounded-2xl overflow-hidden border border-zinc-200 bg-white">
                    <View className="flex-row">
                      <View className="flex-1 p-4">
                        <View className="flex-row items-center mb-1">
                          <Ionicons name="ticket" size={16} color="#ad3132" />
                          <View className="ml-2 bg-rose-100 px-2 py-0.5 rounded">
                            <Text className="text-[10px] text-rose-700 font-extrabold">{formatDiscount(item)}</Text>
                          </View>
                        </View>
                        <Text className="text-base font-extrabold text-zinc-900" style={{ lineHeight: 22 }}>
                          {item.name}
                        </Text>
                        {item.description ? (
                          <Text className="text-sm text-zinc-600 mt-1.5">{item.description}</Text>
                        ) : null}
                        <Text className="text-xs text-zinc-700 mt-2">
                          Use Code: <Text className="font-extrabold">{item.code}</Text>
                        </Text>
                        {item.minOrderValue && item.minOrderValue > 0 ? (
                          <Text className="text-[11px] text-zinc-500 mt-1">Min. order: ₹{item.minOrderValue}</Text>
                        ) : null}
                      </View>
                      <View className="w-20 border-l border-zinc-200 items-center justify-center">
                        <Text className="text-[10px] text-zinc-500 font-semibold" style={{ letterSpacing: 1 }}>
                          COPY
                        </Text>
                        <Pressable onPress={() => onCopyOfferCode(item.code)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} className="mt-2">
                          <Ionicons name="copy-outline" size={18} color="#111" />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                )}
              />
            )}
          </View>
        </View>

        <View className="mt-5 px-4">
          <Text className="text-base font-semibold text-zinc-900">Product Details</Text>
          <Text className="text-zinc-600 mt-2 leading-6">
            {product?.shortDescription || product?.description || 'No description available.'}
          </Text>

          {imageUrls.length > 0 ? (
            <View className="mt-4">
              <FlatList
                data={imageUrls}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(uri, idx) => `${uri}-details-${idx}`}
                renderItem={({ item }) => (
                  <View className="mr-3 rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-100">
                    <Image source={{ uri: item }} style={{ width: 120, height: 120 }} resizeMode="cover" />
                  </View>
                )}
              />
            </View>
          ) : null}
        </View>

        <View className="mt-6 px-4">
          <View className="h-px bg-zinc-100" />
        </View>

        <View className="mt-5 px-4">
          <View className="border border-zinc-200 rounded-2xl p-4 bg-white">
            <Text className="text-lg font-semibold text-zinc-900 text-center">Offers</Text>
            <View className="mt-4">
              {[
                'Choose any 1 complimentary gift worth upto Rs.2298 on orders above Rs.4000',
                'Choose any 2 complimentary gifts worth upto Rs.3998 on orders above Rs.6000',
                'Add Complementary NEW Premium Sample on every order!',
                '10% off on first order above Rs.1500 (Use Code: KAMA10)',
                'Upto Rs.768 cashback on "Exclusive Offer"',
                'Enjoy 30% "Premium Rewards" points on purchases with American Express®',
              ].map((t) => (
                <View key={t} className="flex-row items-start mb-3">
                  <View className="mt-[2px] mr-2">
                    <Ionicons name="pricetag" size={14} color="#6b7280" />
                  </View>
                  <Text className="text-sm text-zinc-700 flex-1 leading-5">{t}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View className="mt-5 px-4">
          <View className="border border-zinc-200 rounded-2xl p-4 bg-white">
            <Text className="text-lg font-semibold text-zinc-900 text-center">Check Pincode Availability</Text>

            <View className="flex-row mt-4">
              <TextInput
                value={pincode}
                onChangeText={handlePincodeChange}
                placeholder="Enter your pincode"
                keyboardType="number-pad"
                maxLength={6}
                placeholderTextColor="#9ca3af"
                editable={!isCheckingPincode}
                className={`flex-1 border rounded-l-xl px-4 py-3 bg-zinc-50 ${pincodeError ? 'border-red-500 bg-red-50' : 'border-zinc-200'}`}
              />
              <Pressable 
                onPress={checkPincode} 
                disabled={isCheckingPincode}
                className={`px-4 rounded-r-xl items-center justify-center ${isCheckingPincode ? 'bg-zinc-400' : 'bg-zinc-900'}`}
              >
                <Text className="text-white font-semibold">{isCheckingPincode ? 'Checking...' : 'Check'}</Text>
              </Pressable>
            </View>

            {pincodeError ? (
              <View className="mt-3 px-3 py-2 rounded-xl bg-red-50">
                <Text className="text-sm text-red-700 font-medium text-center">{pincodeError}</Text>
              </View>
            ) : null}

            {pincodeMessage ? (
              <View className="mt-3 px-3 py-2 rounded-xl bg-green-50">
                <Text className="text-sm text-green-700 font-medium text-center">{pincodeMessage}</Text>
                {pincodeDeliveryDays ? (
                  <Text className="text-xs text-green-600 text-center mt-1">
                    Estimated delivery in {pincodeDeliveryDays} business {pincodeDeliveryDays === 1 ? 'day' : 'days'}
                  </Text>
                ) : null}
              </View>
            ) : null}

            <Text className="text-xs text-zinc-500 text-center mt-3">
              Guaranteed Shipping Within 24 hours for eligible areas
            </Text>
          </View>
        </View>

        {product?.structuredIngredients && product?.structuredIngredients.length > 0 ? (
          <View className="mt-5 px-4">
            <View className="bg-zinc-50 rounded-2xl px-4 py-5">
              <Text className="text-lg font-semibold text-zinc-900 text-center">Ingredients</Text>
              <View className="mt-5">
                {product?.structuredIngredients.slice(0, 12).map((ing, idx) => (
                  <View key={`${ing.name}-${idx}`} className="flex-row items-center mb-4">
                    <View className="w-12 h-12 rounded-full bg-white border border-zinc-200 overflow-hidden items-center justify-center">
                      {ing.imageUrl ? (
                        <Image
                          source={{ uri: toAbsoluteUrl(ing.imageUrl) || ing.imageUrl }}
                          style={{ width: 48, height: 48 }}
                          resizeMode="cover"
                        />
                      ) : (
                        <Ionicons name="leaf" size={20} color="#16a34a" />
                      )}
                    </View>
                    <View className="ml-3 flex-1">
                      <Text className="text-sm font-semibold text-zinc-900">{ing.name}</Text>
                      <Text className="text-xs text-zinc-600 mt-1" numberOfLines={2}>
                        {ing.benefits || ing.description}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          </View>
        ) : null}

        {product?.howToUse || (product?.howToUseSteps && product?.howToUseSteps.length > 0) ? (
          <View className="mt-5 px-4">
            <View className="border border-zinc-200 rounded-2xl px-4 py-5 bg-white">
              <Text className="text-2xl font-extrabold text-center">
                <Text className="text-green-600">HOW TO </Text>
                <Text className="text-zinc-900">USE</Text>
              </Text>

              {product?.howToUse ? (
                <Text className="text-sm text-zinc-700 mt-4 leading-6">{product?.howToUse}</Text>
              ) : null}

              {product?.howToUseSteps && product?.howToUseSteps.length > 0 ? (
                <View className="mt-4">
                  {[...product?.howToUseSteps]
                    .sort((a, b) => (a.stepNumber || 0) - (b.stepNumber || 0))
                    .slice(0, 8)
                    .map((s, idx) => (
                      <View key={`${s.title}-${idx}`} className="border-t border-zinc-100 pt-4 mt-4">
                        <Text className="text-sm font-semibold text-zinc-900">
                          {s.stepNumber ? `Step ${s.stepNumber}: ` : ''}
                          {s.title}
                        </Text>
                        <Text className="text-sm text-zinc-600 mt-2 leading-6">{s.description}</Text>
                      </View>
                    ))}
                </View>
              ) : null}
            </View>
          </View>
        ) : null}

        {product?.faqs && product?.faqs.length > 0 ? (
          <View className="mt-8 px-4">
            <View className="border border-zinc-200 rounded-2xl px-4 py-5 bg-white">
              <Text className="text-xl font-semibold text-zinc-900 text-center">Frequently Asked Questions</Text>
              <View className="mt-4">
                {product?.faqs.slice(0, 12).map((f, idx) => {
                  const open = openFaqIndex === idx;
                  return (
                    <View key={`${f.question}-${idx}`} className="border-t border-zinc-100">
                      <Pressable
                        onPress={() => setOpenFaqIndex((cur) => (cur === idx ? null : idx))}
                        className="py-4 flex-row items-center justify-between"
                      >
                        <Text className="text-sm font-semibold text-zinc-900 flex-1 pr-3">{f.question}</Text>
                        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color="#111" />
                      </Pressable>
                      {open ? <Text className="text-sm text-zinc-600 pb-4 leading-6">{f.answer}</Text> : null}
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        ) : null}

        <View className="mt-10 px-4">
          <Text className="text-2xl font-semibold text-zinc-900">Customer Reviews</Text>
          <View className="flex-row items-center mt-2">
            <RatingStars rating={averageRating} />
            <Text className="text-sm text-zinc-600 ml-2">{averageRating.toFixed(2)} out of 5</Text>
          </View>
          <Text className="text-sm text-zinc-500 mt-1">Based on {reviews.length} reviews</Text>

          <View className="mt-4">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = ratingCounts[star] || 0;
              const pct = reviews.length > 0 ? (count / reviews.length) * 100 : 0;
              return (
                <View key={star} className="flex-row items-center">
                  <Text className="text-sm text-zinc-600 w-14">{star} star</Text>
                  <View className="flex-1 h-2 bg-zinc-200 rounded-full mx-2">
                    <View className="h-2 bg-yellow-400 rounded-full" style={{ width: `${pct}%` }} />
                  </View>
                  <Text className="text-sm text-zinc-600 w-8 text-right">{count}</Text>
                </View>
              );
            })}
          </View>

          <Pressable
            onPress={() => {
              if (!isAuthenticated) {
                navigation.navigate('Login');
                return;
              }
              setReviewOpen(true);
            }}
            className="mt-6 bg-teal-500 rounded-xl py-3 items-center"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text className="text-white font-semibold">Write a review</Text>
          </Pressable>

          {reviews.length > 0 ? (
            <View className="mt-8">
              {reviews.slice(0, 8).map((r, idx) => (
                <View key={String(r.id || r._id || idx)} className="border-t border-zinc-200 pt-6">
                  <View className="flex-row items-start">
                    <Ionicons name="person-circle-outline" size={34} color="#a1a1aa" />
                    <View className="ml-3 flex-1">
                      <View className="flex-row items-center justify-between">
                        <Text className="text-sm font-semibold text-zinc-900" numberOfLines={1}>
                          {r.userName || 'Anonymous Customer'}
                        </Text>
                        {r.createdAt ? (
                          <Text className="text-xs text-zinc-500">{new Date(r.createdAt).toLocaleDateString()}</Text>
                        ) : null}
                      </View>
                      <View className="mt-1">
                        <RatingStars rating={Number(r.rating || 0)} />
                      </View>
                      <Text className="text-sm text-zinc-600 mt-2 leading-6">
                        {String(r.content ?? r.comment ?? 'No comment provided.')}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text className="text-center text-zinc-500 mt-6">No reviews available</Text>
          )}
        </View>

        <View className="mt-10">
          {recentViewedProducts.length > 0 ? (
            <>
              <View className="px-4 flex-row items-center justify-between">
                <Text className="text-2xl font-semibold text-zinc-900">Recently Viewed</Text>
              </View>
              <View className="mt-4">
                <FlatList
                  data={recentViewedProducts.slice(0, 10)}
                  keyExtractor={(p) => String(p._id || p.id || p.slug)}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: 16 }}
                  renderItem={({ item }) => (
                    <MiniProductCard
                      p={item}
                      onPress={() => {
                        const navId = item.slug || item._id || item.id;
                        if (navId) {
                          navigation.navigate('ProductDetails', { idOrSlug: String(navId) });
                        }
                      }}
                    />
                  )}
                />
              </View>
            </>
          ) : null}

          {recentAddedProducts.length > 0 ? (
            <>
              <View className="px-4 flex-row items-center justify-between">
                <Text className="text-2xl font-semibold text-zinc-900">Recently Added To Cart</Text>
              </View>
              <View className="mt-4">
                <FlatList
                  data={recentAddedProducts.slice(0, 10)}
                  keyExtractor={(p) => String(p._id || p.id || p.slug)}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: 16 }}
                  renderItem={({ item }) => (
                    <MiniProductCard
                      p={item}
                      onPress={() => {
                        const navId = item.slug || item._id || item.id;
                        if (navId) {
                          navigation.navigate('ProductDetails', { idOrSlug: String(navId) });
                        }
                      }}
                    />
                  )}
                />
              </View>
            </>
          ) : null}

          <View className="px-4 flex-row items-center justify-between">
            <Text className="text-2xl font-semibold text-zinc-900">You May Also Like</Text>
            <Pressable onPress={() => navigation.navigate('CategoryProducts', { slug: 'bestsellers' })} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text className="text-sm font-semibold text-zinc-600">VIEW ALL</Text>
            </Pressable>
          </View>
          <View className="mt-4">
            <FlatList
              data={bestsellers.slice(0, 10)}
              keyExtractor={(p) => String(p._id || p.id || p.slug)}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16 }}
              renderItem={({ item }) => (
                <MiniProductCard p={item} onPress={() => {
                  const navId = item.slug || item._id || item.id;
                  if (navId) {
                    navigation.navigate('ProductDetails', { idOrSlug: String(navId) });
                  }
                }} />
              )}
            />
          </View>
        </View>

        <View className="mt-10">
          <View className="px-4 flex-row items-center justify-between">
            <Text className="text-2xl font-semibold text-zinc-900">Kama Blog</Text>
            <Pressable onPress={() => navigation.navigate('Main', { screen: 'Blogs' })} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text className="text-sm font-semibold text-zinc-600">Explore All Blogs</Text>
            </Pressable>
          </View>
          <View className="mt-4">
            <FlatList
              data={blogs.slice(0, 8)}
              keyExtractor={(b) => String(b._id || b.slug)}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16 }}
              renderItem={({ item }) => <BlogCard blog={item} onPress={() => navigation.navigate('BlogDetails', { slug: item.slug })} />}
            />
          </View>
        </View>
      </ScrollView>

      <OffersPopup
        open={offersOpen}
        onClose={() => setOffersOpen(false)}
        cartTotal={cartTotal}
        appliedCoupon={appliedCoupon}
        onApplyCoupon={handleApplyCoupon}
        onRemoveCoupon={handleRemoveCoupon}
      />

      <SafeBottomBar absolute className="border-t border-zinc-100 bg-white px-5 py-4">
        <View className="flex-row items-center mb-4">
          <View className="flex-1">
            <Text className="text-xs text-zinc-500">Total</Text>
            {discountPct !== null ? (
              <View className="flex-row items-center flex-wrap">
                <View className="rounded-full px-2 py-1 mr-2 mt-1" style={{ backgroundColor: 'rgba(173,49,50,0.9)' }}>
                  <Text className="text-white text-[10px] font-extrabold">{discountPct}% OFF</Text>
                </View>
                <Text className="text-lg font-extrabold text-zinc-900">{formatINR(numericPrice * qty)}</Text>
                <Text className="text-sm text-zinc-500 line-through ml-2 mt-1">{formatINR(baseNumericPrice * qty)}</Text>
              </View>
            ) : (
              <Text className="text-lg font-extrabold text-zinc-900">{formatINR(numericPrice * qty)}</Text>
            )}
          </View>
          {displayStock === 0 ? (
            <View className="px-4 py-3 rounded-xl bg-zinc-300">
              <Text className="text-zinc-700 font-semibold">Out of stock</Text>
            </View>
          ) : null}
        </View>

        {displayStock === 0 ? null : (
          <View className="flex-row items-center" style={{ gap: 12 }}>
            <Pressable
              onPress={onAddToCart}
              disabled={addingToCart}
              className="flex-1 rounded-2xl py-4 items-center justify-center flex-row overflow-hidden"
              style={{
                backgroundColor: addingToCart ? '#d1d5db' : '#ffffff',
                borderWidth: 2,
                borderColor: addingToCart ? '#d1d5db' : '#ad3132',
                shadowColor: addingToCart ? 'transparent' : '#ad3132',
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: addingToCart ? 0 : 0.15,
                shadowRadius: 8,
                elevation: addingToCart ? 0 : 2,
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              {addingToCart ? (
                <ActivityIndicator color="#ad3132" />
              ) : (
                <View className="flex-row items-center">
                  <Ionicons name="cart-outline" size={18} color="#ad3132" />
                  <Text className="font-extrabold uppercase ml-2" style={{ color: '#ad3132' }}>
                    {addedToCart ? 'Added' : 'Add To Cart'}
                  </Text>
                </View>
              )}
            </Pressable>
            <Pressable
              onPress={onBuyNow}
              className="flex-1 rounded-2xl py-4 items-center justify-center overflow-hidden"
              style={{
                backgroundColor: '#ad3132',
                shadowColor: '#ad3132',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.25,
                shadowRadius: 12,
                elevation: 6,
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text className="text-white font-extrabold uppercase">Buy Now</Text>
            </Pressable>
          </View>
        )}
      </SafeBottomBar>

      {/* 3D Gallery Viewer Modal */}
      {(product as any)?.has3dGallery && (product as any)?.gallery3dImages?.length > 0 && (
        <Gallery3DViewer
          images={(product as any).gallery3dImages.map((img: any) => ({
            url: typeof img === 'string' ? img : img.url || img.cloud || '',
            alt: typeof img === 'string' ? '' : img.alt,
          }))}
          settings={{
            autoplay: (product as any)?.gallery3dSettings?.autoplay ?? false,
            speed: (product as any)?.gallery3dSettings?.speed ?? 5,
            effect: (product as any)?.gallery3dSettings?.effect ?? 'rotate360',
            showThumbnails: (product as any)?.gallery3dSettings?.showThumbnails ?? true,
          }}
          isOpen={is3dGalleryOpen}
          onClose={() => setIs3dGalleryOpen(false)}
        />
      )}

      </React.Fragment>
      )}
    </SafeAreaView>
  );
}
