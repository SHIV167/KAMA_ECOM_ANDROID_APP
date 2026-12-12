import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ScrollView } from '../components/UniversalScrollView';
import { useQuery } from '@tanstack/react-query';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import MobileHeader from '../components/MobileHeader';
import ToastNotification, { useNotifications } from '../components/NotificationToast';
import {
  SkeletonBanner,
  SkeletonCategoryGrid,
  SkeletonFeaturedProduct,
  SkeletonProductMini,
  SkeletonVideoCard,
  SkeletonTestimonial,
  SkeletonBlogCard,
  SkeletonExploreCard,
  SkeletonSectionHeader,
  SkeletonHomeScreen,
} from '../components/SkeletonLoader';
import { useDispatch, useSelector } from 'react-redux';
import { addToCart } from '../store/slices/cartSlice';
import Constants from 'expo-constants';
import { WebView } from 'react-native-webview';
import { LinearGradient } from 'expo-linear-gradient';
import { Audio } from 'expo-av';
import Toast from 'react-native-toast-message';
import * as SecureStore from 'expo-secure-store';
import type { RootState } from '../store';

type Banner = {
  id?: string;
  _id?: string;
  title: string;
  subtitle?: string;
  desktopImageUrl?: string;
  mobileImageUrl?: string;
  imageUrl?: string;
  alt?: string;
  linkUrl?: string;
  enabled?: boolean;
  position?: number;
};

type Category = {
  _id: string;
  id?: string;
  name: string;
  slug: string;
  imageUrl?: string;
  mobileImageUrl?: string;
  desktopImageUrl?: string;
};

type Product = {
  _id: string;
  id?: string;
  name: string;
  slug: string;
  imageUrl?: string;
  images?: string[];
  price: number;
  discountedPrice?: number | null;
  isNew?: boolean;
  videoUrl?: string;
  textSliderItems?: { text: string; duration?: number }[];
  stock?: number;
};

type PromoTimer = {
  id?: string;
  productId?: string;
  productIds?: string[];
  endTime: string;
  enabled?: boolean;
  isActive?: boolean;
};

type PromoMessage = { message: string };

type HomeVideo = {
  id: string;
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  discount?: string;
};

type ExploreItem = {
  id: string;
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  description?: string;
  startingFrom?: string;
};

// Gumlet video type from server
type GumletVideo = {
  id: number;
  _id?: string;
  title: string;
  description?: string;
  gumletId?: string;
  videoUrl: string;
  thumbnailUrl?: string;
  posterUrl?: string;
  position?: 'carousel' | 'gallery' | 'explore' | 'shop' | 'both';
  isActive?: boolean;
  displayOrder?: number;
  discount?: string;
  metadata?: { views?: number; lastViewedAt?: string };
};

type Collection = {
  _id?: string;
  id?: string;
  name?: string;
  slug?: string;
};

type Testimonial = {
  id?: string;
  _id?: string;
  name: string;
  content: string;
  rating: number;
};

type Blog = {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  imageUrl?: string;
  publishedAt: string;
};

type SpinCampaign = {
  _id: string;
  name: string;
  title?: string;
  description?: string | null;
  maxSpinsPerUser?: number;
};

type PopupSettings = {
  enabled: boolean;
  startDate: string;
  endDate: string;
  bgImage?: string;
};

function toAbsoluteUrl(url?: unknown): string | undefined {
  if (url === undefined || url === null) return undefined;

  if (typeof url === 'string') {
    const trimmed = url.trim();
    if (!trimmed) return undefined;
    if (trimmed.startsWith('https://')) return trimmed;
    if (trimmed.startsWith('http://')) return trimmed.replace(/^http:\/\//, 'https://');
    if (trimmed.startsWith('//')) return `https:${trimmed}`;

    // Handle scheme-less absolute URLs (common for CDN links stored without protocol)
    // e.g. "video.gumlet.io/..." or "res.cloudinary.com/..."
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/|$)/.test(trimmed)) {
      return `https://${trimmed}`;
    }

    const envBase = process.env.EXPO_PUBLIC_API_URL;
    const extraBase =
      (Constants.expoConfig as any)?.extra?.EXPO_PUBLIC_API_URL ||
      (Constants.expoConfig as any)?.extra?.apiUrl ||
      (Constants.manifest as any)?.extra?.EXPO_PUBLIC_API_URL ||
      (Constants.manifest as any)?.extra?.apiUrl;
    const rawBase = envBase || extraBase;
    if (!rawBase) return trimmed;
    const base = String(rawBase).replace(/\/+$/, '');
    return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
  }

  if (typeof url === 'object') {
    const input = url as any;
    const candidates = [
      input.cloud,
      input.url,
      input.secure_url,
      input.secureUrl,
      input.path,
      input.src,
      input.uri,
      input.thumbnailUrl,
      input.posterUrl,
      input.imageUrl,
    ];

    for (const c of candidates) {
      if (typeof c === 'string' && c.trim()) return toAbsoluteUrl(c);
      if (typeof c === 'object' && c !== null) {
        const nested = (c as any).url || (c as any).secure_url || (c as any).path || (c as any).src || (c as any).uri;
        if (typeof nested === 'string' && nested.trim()) return toAbsoluteUrl(nested);
      }
    }
  }

  // Don't fallback to String(url) - it can produce "[object Object]" and break Image/URI
  return undefined;
}

function toProductPages(items: Product[]) {
  const pages: { left: Product; right?: Product }[] = [];
  for (let i = 0; i < items.length; i += 2) {
    pages.push({ left: items[i], right: items[i + 1] });
  }
  return pages;
}

function FeaturedGridCard(props: {
  product: Product;
  onPress?: () => void;
  onAddToCart?: () => void;
  promoEndTime?: string;
}) {
  const p = props.product;
  const src = toAbsoluteUrl(p.imageUrl || p.images?.[0]);
  const priceText = formatINR(p.discountedPrice ?? p.price);
  const originalText = p.discountedPrice ? formatINR(p.price) : '';
  const isOutOfStock = p.stock !== undefined && p.stock <= 0;

  const discountPct = useMemo(() => {
    const discounted = p.discountedPrice;
    if (discounted === null || discounted === undefined) return null;
    const original = Number(p.price);
    const current = Number(discounted);
    if (!Number.isFinite(original) || !Number.isFinite(current) || original <= 0) return null;
    if (current >= original) return null;
    const pct = Math.round(((original - current) / original) * 100);
    return pct > 0 ? pct : null;
  }, [p.discountedPrice, p.price]);

  const textSliderItems = Array.isArray(p.textSliderItems) ? p.textSliderItems : [];
  const [sliderIndex, setSliderIndex] = useState(0);
  useEffect(() => {
    if (textSliderItems.length <= 1) return;
    const duration = Number(textSliderItems[sliderIndex]?.duration ?? 3);
    const t = setInterval(() => {
      setSliderIndex((prev) => (prev + 1) % textSliderItems.length);
    }, Math.max(1, duration) * 1000);
    return () => clearInterval(t);
  }, [sliderIndex, textSliderItems]);

  const [videoOpen, setVideoOpen] = useState(false);

  return (
    <View style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: '#fff', borderWidth: 1, borderColor: '#f3f4f6' }}>
      <Pressable onPress={props.onPress} disabled={!props.onPress}>
        <View style={{ backgroundColor: '#f9fafb', position: 'relative' }}>
          {src ? (
            <Image source={{ uri: src }} style={{ width: '100%', height: 400 }} resizeMode="cover" />
          ) : (
            <View style={{ width: '100%', height: 400, backgroundColor: '#f3f4f6' }} />
          )}

          {/* Badges container */}
          <View style={{ position: 'absolute', top: 12, left: 12, right: 12 }} pointerEvents="box-none">
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              {/* Left badges */}
              <View pointerEvents="none">
                {p.isNew ? (
                  <View style={{ backgroundColor: '#10b981', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, marginBottom: 8 }}>
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 0.5 }}>NEW</Text>
                  </View>
                ) : null}

                {discountPct !== null ? (
                  <View style={{ backgroundColor: '#dc2626', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}>
                    <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{discountPct}% OFF</Text>
                  </View>
                ) : null}

                {isOutOfStock ? (
                  <View style={{ backgroundColor: '#6b7280', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}>
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 0.5 }}>OUT OF STOCK</Text>
                  </View>
                ) : null}

                {props.promoEndTime ? (
                  <View style={{ marginTop: 8 }}>
                    <PromoTimerBadge endTime={props.promoEndTime} />
                  </View>
                ) : null}
              </View>

              {/* Right - Video play button */}
              {p.videoUrl ? (
                <Pressable
                  onPress={() => setVideoOpen(true)}
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.95)',
                    borderRadius: 24,
                    width: 48,
                    height: 48,
                    alignItems: 'center',
                    justifyContent: 'center',
                    shadowColor: '#000',
                    shadowOpacity: 0.2,
                    shadowRadius: 6,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: 4,
                  }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="play" size={22} color="#b91c1c" style={{ marginLeft: 2 }} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Text slider at bottom */}
          {textSliderItems.length > 0 ? (
            <View style={{ position: 'absolute', bottom: 12, left: 12, right: 12 }} pointerEvents="none">
              <LinearGradient
                colors={['#fbbf24', '#fcd34d']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}
              >
                <Text style={{ fontSize: 12, color: '#1f2937', fontWeight: '600' }} numberOfLines={1}>
                  {textSliderItems[sliderIndex]?.text}
                </Text>
              </LinearGradient>
            </View>
          ) : null}
        </View>

        {/* Product info */}
        <View style={{ padding: 16 }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }} numberOfLines={2}>
            {p.name}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: '#111827' }}>{priceText}</Text>
            {originalText ? <Text style={{ fontSize: 13, color: '#9ca3af', marginLeft: 10, textDecorationLine: 'line-through' }}>{originalText}</Text> : null}
          </View>
        </View>
      </Pressable>

      <Modal
        transparent
        visible={videoOpen}
        animationType="fade"
        onRequestClose={() => setVideoOpen(false)}
      >
        <Pressable
          onPress={() => setVideoOpen(false)}
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 16 }}
        >
          <Pressable
            onPress={() => undefined}
            style={{ height: 340, backgroundColor: '#000', borderRadius: 16, overflow: 'hidden' }}
          >
            {p.videoUrl ? (
              <WebView
                source={{ uri: p.videoUrl }}
                style={{ flex: 1, backgroundColor: '#000' }}
                allowsFullscreenVideo
              />
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function matchesPromoTimer(timer: PromoTimer, product: Product): boolean {
  if (!timer) return false;
  if (timer.enabled === false) return false;
  if (timer.isActive === false) return false;
  const pid = String(product._id || product.id || product.slug || '').trim();
  const slug = String(product.slug || '').trim();
  const legacy = String(timer.productId || '').trim();
  const list = Array.isArray(timer.productIds) ? timer.productIds.map((x) => String(x).trim()).filter(Boolean) : [];
  if (pid && (legacy === pid || list.includes(pid))) return true;
  if (slug && (legacy === slug || list.includes(slug))) return true;
  return false;
}

function ProductCardMini(props: {
  product: Product;
  onPress?: () => void;
  onAddToCart?: () => void;
  promoEndTime?: string;
  containerStyle?: any;
  containerClassName?: string;
}) {
  const p = props.product;
  const src = toAbsoluteUrl(p.imageUrl || p.images?.[0]);
  const priceText = formatINR(p.discountedPrice ?? p.price);
  const originalText = p.discountedPrice ? formatINR(p.price) : '';
  const isOutOfStock = p.stock !== undefined && p.stock <= 0;
  const discountPct = useMemo(() => {
    const discounted = p.discountedPrice;
    if (discounted === null || discounted === undefined) return null;
    const original = Number(p.price);
    const current = Number(discounted);
    if (!Number.isFinite(original) || !Number.isFinite(current) || original <= 0) return null;
    if (current >= original) return null;
    const pct = Math.round(((original - current) / original) * 100);
    return pct > 0 ? pct : null;
  }, [p.discountedPrice, p.price]);

  const textSliderItems = Array.isArray(p.textSliderItems) ? p.textSliderItems : [];
  const [sliderIndex, setSliderIndex] = useState(0);
  useEffect(() => {
    if (textSliderItems.length <= 1) return;
    const duration = Number(textSliderItems[sliderIndex]?.duration ?? 3);
    const t = setInterval(() => {
      setSliderIndex((prev) => (prev + 1) % textSliderItems.length);
    }, Math.max(1, duration) * 1000);
    return () => clearInterval(t);
  }, [sliderIndex, textSliderItems]);

  const [videoOpen, setVideoOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const resetTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      resetTimersRef.current.forEach((t) => clearTimeout(t));
      resetTimersRef.current = [];
    };
  }, []);

  return (
    <View className={props.containerClassName ?? 'mr-3 w-48'} style={props.containerStyle}>
      <View className="rounded-2xl overflow-hidden bg-white border border-gray-100" style={{ shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}>
        <Pressable onPress={props.onPress} disabled={!props.onPress}>
          <View className="bg-gray-50 relative">
            {src ? (
              <Image source={{ uri: src }} style={{ width: '100%', height: 440 }} resizeMode="cover" />
            ) : (
              <View style={{ width: '100%', height: 440, backgroundColor: '#f3f4f6' }} />
            )}

            {/* Badges container */}
            <View style={{ position: 'absolute', top: 10, left: 10, right: 10 }} pointerEvents="box-none">
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                {/* Left badges */}
                <View pointerEvents="none">
                  {p.isNew ? (
                    <View style={{ backgroundColor: '#10b981', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, marginBottom: 6 }}>
                      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700', letterSpacing: 0.5 }}>NEW</Text>
                    </View>
                  ) : null}

                  {discountPct !== null ? (
                    <View style={{ backgroundColor: '#dc2626', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}>
                      <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>{discountPct}% OFF</Text>
                    </View>
                  ) : null}

                  {props.promoEndTime ? (
                    <View style={{ marginTop: 6 }}>
                      <PromoTimerBadge endTime={props.promoEndTime} />
                    </View>
                  ) : null}
                </View>

                {/* Right - Video play button */}
                {p.videoUrl ? (
                  <Pressable
                    onPress={() => setVideoOpen(true)}
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.95)',
                      borderRadius: 20,
                      width: 40,
                      height: 40,
                      alignItems: 'center',
                      justifyContent: 'center',
                      shadowColor: '#000',
                      shadowOpacity: 0.15,
                      shadowRadius: 4,
                      shadowOffset: { width: 0, height: 2 },
                      elevation: 3,
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="play" size={18} color="#b91c1c" style={{ marginLeft: 2 }} />
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* Text slider at bottom */}
            {textSliderItems.length > 0 ? (
              <View style={{ position: 'absolute', bottom: 10, left: 10, right: 10 }} pointerEvents="none">
                <LinearGradient
                  colors={['#fbbf24', '#fcd34d']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 }}
                >
                  <Text style={{ fontSize: 11, color: '#1f2937', fontWeight: '600' }} numberOfLines={1}>
                    {textSliderItems[sliderIndex]?.text}
                  </Text>
                </LinearGradient>
              </View>
            ) : null}
          </View>
          
          {/* Product info */}
          <View className="p-4">
            <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827' }} numberOfLines={2}>
              {p.name}
            </Text>
            <View className="flex-row items-center mt-2">
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#111827' }}>{priceText}</Text>
              {originalText ? <Text style={{ fontSize: 12, color: '#9ca3af', marginLeft: 8, textDecorationLine: 'line-through' }}>{originalText}</Text> : null}
            </View>
          </View>
        </Pressable>

        {/* Add to cart button */}
        <View className="px-4 pb-4">
          <Pressable
            onPress={() => {
              if (isOutOfStock) return;
              if (props.onAddToCart) {
                if (adding) return;
                setAdding(true);
                props.onAddToCart();
                Toast.show({
                  type: 'success',
                  text1: 'Added to Bag',
                  text2: `${p.name} has been added to your cart.`,
                  position: 'bottom',
                  visibilityTime: 3000,
                  autoHide: true,
                  bottomOffset: 100,
                });

                const t1 = setTimeout(() => {
                  setAdding(false);
                  setAdded(true);
                }, 450) as unknown as number;
                const t2 = setTimeout(() => {
                  setAdded(false);
                }, 1600) as unknown as number;
                resetTimersRef.current.push(t1, t2);
              }
            }}
            disabled={isOutOfStock || !props.onAddToCart || adding}
            style={{
              backgroundColor: isOutOfStock ? '#9ca3af' : (added ? '#10b981' : '#b91c1c'),
              borderRadius: 12,
              paddingVertical: 12,
              alignItems: 'center',
              flexDirection: 'row',
              justifyContent: 'center',
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            {adding ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name={isOutOfStock ? 'close-circle' : (added ? 'checkmark-circle' : 'cart-outline')} size={16} color="#fff" />
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700', marginLeft: 8, letterSpacing: 0.5 }}>
                  {isOutOfStock ? 'OUT OF STOCK' : (added ? 'ADDED' : 'ADD TO CART')}
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </View>

      <Modal
        transparent
        visible={videoOpen}
        animationType="fade"
        onRequestClose={() => setVideoOpen(false)}
      >
        <Pressable
          onPress={() => setVideoOpen(false)}
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 16 }}
        >
          <Pressable
            onPress={() => undefined}
            style={{ height: 340, backgroundColor: '#000', borderRadius: 16, overflow: 'hidden' }}
          >
            {p.videoUrl ? (
              <WebView
                source={{ uri: p.videoUrl }}
                style={{ flex: 1, backgroundColor: '#000' }}
                allowsFullscreenVideo
              />
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function PromoTimerBadge({ endTime }: { endTime: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const ms = useMemo(() => {
    const dt = new Date(endTime);
    const target = dt.getTime();
    if (Number.isNaN(target)) return 0;
    return Math.max(0, target - now);
  }, [endTime, now]);

  if (ms <= 0) return null;
  const totalSeconds = Math.floor(ms / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const label = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

  return (
    <View className="bg-[#111]/80 rounded-full px-2 py-1">
      <Text className="text-white text-[10px] font-bold">{label}</Text>
    </View>
  );
}

function InlineVideo(props: { url: string; height: number }) {
  const player = useVideoPlayer(props.url, (p) => {
    p.loop = true;
    p.muted = true;
  });

  useEffect(() => {
    try {
      player.play();
    } catch {
      // ignore
    }
    return () => {
      try {
        player.pause();
      } catch {
        // ignore
      }
    };
  }, [player]);

  return (
    <VideoView
      player={player}
      style={{ width: '100%', height: props.height }}
      contentFit="cover"
      nativeControls={false}
    />
  );
}

async function probeVideoUrl(url: string): Promise<'ok' | 'blocked'> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Range: 'bytes=0-1',
      },
      signal: controller.signal,
    });
    return res.ok ? 'ok' : 'blocked';
  } catch {
    return 'blocked';
  } finally {
    clearTimeout(timeoutId);
  }
}

function VideoCarouselCard(props: { item: HomeVideo; cardWidth: number; horizontalPadding: number }) {
  const [playing, setPlaying] = useState(false);
  const [access, setAccess] = useState<'unknown' | 'ok' | 'blocked'>('unknown');
  const [imageLoadError, setImageLoadError] = useState(false);
  const poster = toAbsoluteUrl(props.item.thumbnailUrl);

  useEffect(() => {
    let active = true;
    setAccess('unknown');
    (async () => {
      const url = String(props.item.videoUrl || '').trim();
      if (!url) return;
      try {
        if (!active) return;
        const result = await probeVideoUrl(url);
        if (!active) return;
        setAccess(result);
      } catch {
        if (!active) return;
        setAccess('blocked');
      }
    })();
    return () => {
      active = false;
    };
  }, [props.item.videoUrl]);

  const handlePress = () => {
    setPlaying((prev) => !prev);
  };

  return (
    <View style={{ width: props.cardWidth, paddingHorizontal: props.horizontalPadding }}>
      <Pressable
        onPress={handlePress}
        style={{
          backgroundColor: '#000',
          position: 'relative',
        }}
      >
        {!playing ? (
          <View style={{ width: '100%', height: 480, backgroundColor: '#000' }} />
        ) : (
          <InlineVideo url={String(props.item.videoUrl || '')} height={480} />
        )}
        
        {/* Poster image when not playing */}
        {!playing && poster && !imageLoadError ? (
          <Image
            source={{ uri: poster }}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: 480 }}
            resizeMode="cover"
            onError={(e) => {
              console.log('[HomeScreen][VideoCarouselCard] poster load error:', poster, (e as any)?.nativeEvent);
              setImageLoadError(true);
            }}
          />
        ) : null}

        {/* Fallback placeholder when poster fails or missing */}
        {!playing && (!poster || imageLoadError) ? (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1a1a1a' }}>
            <Ionicons name="image-outline" size={48} color="#555" />
            <Text style={{ color: '#888', fontSize: 12, marginTop: 8 }}>Preview unavailable</Text>
          </View>
        ) : null}
        
        {/* Play button overlay when not playing */}
        {!playing ? (
          <View
            pointerEvents="none"
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}
          >
            <View style={{
              width: 80,
              height: 80,
              borderRadius: 40,
              backgroundColor: 'rgba(255,255,255,0.95)',
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#000',
              shadowOpacity: 0.3,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 6 },
              elevation: 8,
            }}>
              <Ionicons name="play" size={36} color="#b91c1c" style={{ marginLeft: 4 }} />
            </View>
          </View>
        ) : null}
        
        {/* Title badge at top */}
        <View style={{ position: 'absolute', top: 20, left: 20, right: 20 }}>
          <View style={{ 
            backgroundColor: 'rgba(255,255,255,0.95)', 
            borderRadius: 16, 
            paddingHorizontal: 16, 
            paddingVertical: 10,
            alignSelf: 'flex-start',
            shadowColor: '#000',
            shadowOpacity: 0.1,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 2 },
            elevation: 3,
          }}>
            <Text style={{ color: '#111827', fontWeight: '700', fontSize: 15 }} numberOfLines={2}>
              {props.item.title}
            </Text>
          </View>
        </View>
        
        {/* Discount badge at bottom */}
        <View style={{ position: 'absolute', bottom: 24, left: 20, right: 20 }}>
          <View style={{ backgroundColor: '#dc2626', borderRadius: 14, paddingHorizontal: 20, paddingVertical: 12, alignSelf: 'flex-start' }}>
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 18 }}>{props.item.discount}</Text>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

function ExploreVideoCard(props: { item: ExploreItem; cardWidth: number; horizontalPadding: number }) {
  const [playing, setPlaying] = useState(false);
  const [access, setAccess] = useState<'unknown' | 'ok' | 'blocked'>('unknown');
  const [imageLoadError, setImageLoadError] = useState(false);
  const poster = toAbsoluteUrl(props.item.thumbnailUrl);

  useEffect(() => {
    let active = true;
    setAccess('unknown');
    (async () => {
      const url = String(props.item.videoUrl || '').trim();
      if (!url) return;
      try {
        const result = await probeVideoUrl(url);
        if (!active) return;
        setAccess(result);
      } catch {
        if (!active) return;
        setAccess('blocked');
      }
    })();
    return () => {
      active = false;
    };
  }, [props.item.videoUrl]);

  const handlePress = () => {
    setPlaying((prev) => !prev);
  };

  return (
    <View style={{ width: props.cardWidth, paddingHorizontal: props.horizontalPadding }}>
      <Pressable
        onPress={handlePress}
        style={{
          backgroundColor: '#fff',
        }}
      >
        <View style={{ position: 'relative' }}>
          {!playing ? (
            <View style={{ width: '100%', height: 380, backgroundColor: '#000' }} />
          ) : (
            <InlineVideo url={String(props.item.videoUrl || '')} height={380} />
          )}
          {!playing && poster && !imageLoadError ? (
            <Image
              source={{ uri: poster }}
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: 380 }}
              resizeMode="cover"
              onError={(e) => {
                console.log('[HomeScreen][ExploreVideoCard] poster load error:', poster, (e as any)?.nativeEvent);
                setImageLoadError(true);
              }}
            />
          ) : null}

          {/* Fallback placeholder when poster fails or missing */}
          {!playing && (!poster || imageLoadError) ? (
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1a1a1a' }}>
              <Ionicons name="image-outline" size={40} color="#555" />
              <Text style={{ color: '#888', fontSize: 11, marginTop: 6 }}>Preview unavailable</Text>
            </View>
          ) : null}

          {/* Play button overlay */}
          {!playing ? (
            <View
              pointerEvents="none"
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: 'rgba(255,255,255,0.95)',
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: '#000',
                shadowOpacity: 0.25,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 4 },
                elevation: 6,
              }}>
                <Ionicons name="play" size={28} color="#b91c1c" style={{ marginLeft: 3 }} />
              </View>
            </View>
          ) : null}
        </View>

        {/* Card info section */}
        <View style={{ padding: 16, backgroundColor: '#fff' }}>
          <Text style={{ color: '#111827', fontWeight: '700', fontSize: 16 }} numberOfLines={1}>
            {props.item.title}
          </Text>
          <View style={{ marginTop: 6 }}>
            <Text style={{ color: '#6b7280', fontSize: 12, fontWeight: '500' }}>Starting from</Text>
            <Text style={{ color: '#b91c1c', fontWeight: '800', fontSize: 18, marginTop: 4 }}>{props.item.startingFrom}</Text>
          </View>
          
          <Pressable style={{ 
            marginTop: 12, 
            backgroundColor: '#b91c1c', 
            borderRadius: 12, 
            paddingVertical: 12, 
            paddingHorizontal: 16,
            flexDirection: 'row', 
            alignItems: 'center', 
            justifyContent: 'center' 
          }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Explore More</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" style={{ marginLeft: 8 }} />
          </Pressable>
        </View>
      </Pressable>
    </View>
  );
}

function formatINR(amount?: number | null): string {
  if (amount === undefined || amount === null) return '';
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function SectionHeader(props: { title: string; actionText?: string; onActionPress?: () => void }) {
  return (
    <View className="flex-row items-center justify-between px-4 mt-8 mb-4">
      <Text className="text-xl font-semibold text-zinc-900">{props.title}</Text>
      {props.actionText ? (
        <Pressable onPress={props.onActionPress} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text className="text-sm font-medium text-zinc-700">{props.actionText}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function useArrowSlider<T>(step: number) {
  const ref = useRef<FlatList<T>>(null);
  const offset = useRef(0);

  const onScroll = (e: any) => {
    offset.current = e?.nativeEvent?.contentOffset?.x ?? 0;
  };

  const scrollBy = (delta: number) => {
    const next = Math.max(0, offset.current + delta);
    ref.current?.scrollToOffset({ offset: next, animated: true });
  };

  return {
    ref,
    onScroll,
    scrollPrev: () => scrollBy(-step),
    scrollNext: () => scrollBy(step),
  };
}

function ArrowButton({
  direction,
  onPress,
  color = '#111',
}: {
  direction: 'left' | 'right';
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      style={{
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255,255,255,0.92)',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.08)',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
        elevation: 3,
      }}
    >
      <Ionicons name={direction === 'left' ? 'chevron-back' : 'chevron-forward'} size={22} color={color} />
    </Pressable>
  );
}

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch();
  const user = useSelector((s: RootState) => s.auth.user);

  // Notification toast integration
  const { currentToast, dismissToast, markRead, unreadCount } = useNotifications();
  const handleNotificationPress = useCallback(() => {
    if (currentToast) {
      markRead(currentToast.id);
      navigation.navigate('Account', { tab: 'notifications' });
    }
  }, [currentToast, markRead, navigation]);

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

  const [homePopupOpen, setHomePopupOpen] = useState(false);
  const [homePopupVisible, setHomePopupVisible] = useState(false);
  const hasAutoOpenedPopupRef = useRef(false);

  const HOME_POPUP_DISMISS_KEY = 'native_home_popup_dismiss_until';

  const [addStates, setAddStates] = useState<Record<string, { adding: boolean; added: boolean }>>({});
  const addTimersRef = useRef<Record<string, number[]>>({});

  useEffect(() => {
    return () => {
      Object.values(addTimersRef.current).forEach((list) => list.forEach((t) => clearTimeout(t)));
      addTimersRef.current = {};
    };
  }, []);

  const HERO_HEIGHT = 520;
  const CATEGORY_ITEM_SIZE = 112;
  const CATEGORY_ITEM_GAP = 12;
  const CATEGORY_ITEM_PITCH = CATEGORY_ITEM_SIZE + CATEGORY_ITEM_GAP;

  const categoryRef = useRef<FlatList<Category>>(null);
  const [categoryIndex, setCategoryIndex] = useState(0);

  const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
  const popupFold = useRef(new Animated.Value(0)).current;
  const isFocused = useIsFocused();

  // Responsive scaling factor based on screen width
  const isTablet = screenWidth >= 768;
  const isLargeTablet = screenWidth >= 1024;
  const scale = isTablet ? Math.min(screenWidth / 375, 1.3) : screenWidth / 375;

  // Max content width for tablets to prevent content from being too wide
  const maxContentWidth = isLargeTablet ? 1100 : isTablet ? 900 : screenWidth;
  const contentWidth = Math.min(screenWidth, maxContentWidth);
  const contentScale = contentWidth / screenWidth;

  // Responsive product card grid: 1 col phone, 2 col tablet, 3 col large tablet
  const productCardsPerView = isLargeTablet ? 3 : isTablet ? 2 : 1;
  const productCardGap = 12 * scale;
  const productCardWidth =
    productCardsPerView > 1
      ? (contentWidth - productCardGap * (productCardsPerView + 1)) / productCardsPerView
      : contentWidth;

  const closeHomePopup = useCallback(() => {
    Animated.timing(popupFold, {
      toValue: 0,
      duration: 260,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setHomePopupVisible(false);
      setHomePopupOpen(false);
    });
  }, [popupFold]);

  const dismissHomePopup = useCallback(() => {
    SecureStore.setItemAsync(HOME_POPUP_DISMISS_KEY, String(Date.now() + 24 * 60 * 60 * 1000)).catch(() => undefined);
    closeHomePopup();
  }, [closeHomePopup]);

  const sliderStep = contentWidth;
  const fullWidthStep = contentWidth;
  // Product card slider steps one card at a time so users can browse the responsive grid
  const productSliderStep = productCardsPerView > 1 ? productCardWidth + productCardGap : contentWidth;
  const kumkumadiSlider = useArrowSlider<Product>(productSliderStep);
  const newLaunchSlider = useArrowSlider<Product>(productSliderStep);
  const tabSlider = useArrowSlider<Product>(productSliderStep);
  const testimonialsSlider = useArrowSlider<Testimonial>(fullWidthStep);
  const blogsSlider = useArrowSlider<Blog>(fullWidthStep);
  const exploreSlider = useArrowSlider<ExploreItem>(fullWidthStep);

  const singleCardWidth = Math.max(280 * scale, contentWidth - 64 * scale);

  const fullWidthCardPitch = fullWidthStep;
  const largeCardOuterWidth = contentWidth;
  const largeCardInnerPadding = 16 * scale;
  const largeCardWidth = contentWidth - largeCardInnerPadding * 2;
  const twoUpPagePadding = 16 * scale;
  const twoUpCardGap = 12 * scale;
  const twoUpCardWidth = (contentWidth - twoUpPagePadding * 2 - twoUpCardGap) / 2;
  const arrowOverlayStyle = {
    position: 'absolute' as const,
    left: 12 * scale,
    right: 12 * scale,
    top: '50%' as const,
    marginTop: -18 * scale,
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
  };

  const [newsletterEmail, setNewsletterEmail] = useState('');

  const { data: banners = [], isLoading: isBannersLoading } = useQuery<Banner[]>({
    queryKey: ['banners'],
    queryFn: async () => {
      const data = await apiRequest<Banner[]>('GET', '/api/banners?enabled=true', undefined, { auth: false });
      return [...data].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    },
  });

  const { data: popupSettings } = useQuery<PopupSettings>({
    queryKey: ['/api/popup-settings'],
    queryFn: async () => apiRequest<PopupSettings>('GET', '/api/popup-settings', undefined, { auth: false }),
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (!isFocused) return;
    if (hasAutoOpenedPopupRef.current) return;
    if (!popupSettings?.enabled) return;

    let active = true;
    (async () => {
      try {
        const dismissUntilRaw = await SecureStore.getItemAsync(HOME_POPUP_DISMISS_KEY);
        const dismissUntilMs = dismissUntilRaw ? Number(dismissUntilRaw) : 0;
        if (!Number.isNaN(dismissUntilMs) && dismissUntilMs > Date.now()) {
          return;
        }
      } catch {
        // ignore
      }

      if (!active) return;

      const start = new Date(popupSettings.startDate);
      const end = new Date(popupSettings.endDate);
      const now = new Date();
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return;
      if (now < start || now > end) return;

      hasAutoOpenedPopupRef.current = true;
      setHomePopupOpen(true);
    })();

    return () => {
      active = false;
    };
  }, [popupSettings, isFocused]);

  useEffect(() => {
    if (isFocused) return;
    if (!homePopupOpen && !homePopupVisible) return;
    setHomePopupVisible(false);
    setHomePopupOpen(false);
    popupFold.setValue(0);
  }, [isFocused, homePopupOpen, homePopupVisible, popupFold]);

  useEffect(() => {
    if (!homePopupOpen) return;
    setHomePopupVisible(true);
    popupFold.setValue(0);
    Animated.timing(popupFold, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [homePopupOpen, popupFold]);

  const { data: categories = [], isLoading: isCategoriesLoading } = useQuery<Category[]>({
    queryKey: ['/api/categories/featured'],
    queryFn: async () => apiRequest<Category[]>('GET', '/api/categories/featured', undefined, { auth: false }),
  });

  const { data: featuredProducts = [], isLoading: isFeaturedLoading } = useQuery<Product[]>({
    queryKey: ['/api/products/featured?limit=4'],
    queryFn: async () => apiRequest<Product[]>('GET', '/api/products/featured?limit=4', undefined, { auth: false }),
  });

  const { data: kumkumadiCollection } = useQuery<Collection>({
    queryKey: ['/api/collections/kumkumadi'],
    queryFn: async () => apiRequest<Collection>('GET', '/api/collections/kumkumadi', undefined, { auth: false }),
  });

  const { data: kumkumadiProducts = [], isLoading: isKumkumadiLoading } = useQuery<Product[]>({
    queryKey: ['/api/collections/kumkumadi/products'],
    queryFn: async () => {
      const resp = await apiRequest<unknown>('GET', '/api/collections/kumkumadi/products', undefined, { auth: false });
      if (Array.isArray(resp)) return resp as Product[];
      const maybeProducts = (resp as any)?.products;
      return Array.isArray(maybeProducts) ? (maybeProducts as Product[]) : ([] as Product[]);
    },
  });

  const { data: newLaunches = [], isLoading: isNewLaunchesLoading } = useQuery<Product[]>({
    queryKey: ['/api/products/new?limit=5'],
    queryFn: async () => apiRequest<Product[]>('GET', '/api/products/new?limit=5', undefined, { auth: false }),
  });

  const { data: bestsellers = [], isLoading: isBestsellersLoading } = useQuery<Product[]>({
    queryKey: ['/api/products/bestsellers?limit=5'],
    queryFn: async () => apiRequest<Product[]>('GET', '/api/products/bestsellers?limit=5', undefined, { auth: false }),
  });

  const { data: testimonials = [], isLoading: isTestimonialsLoading } = useQuery<Testimonial[]>({
    queryKey: ['/api/testimonials/featured?limit=6'],
    queryFn: async () => apiRequest<Testimonial[]>('GET', '/api/testimonials/featured?limit=6', undefined, { auth: false }),
  });

  const { data: blogs = [], isLoading: isBlogsLoading } = useQuery<Blog[]>({
    queryKey: ['/api/blogs'],
    queryFn: async () => apiRequest<Blog[]>('GET', '/api/blogs', undefined, { auth: false }),
  });

  const { data: spinCampaigns = [] } = useQuery<SpinCampaign[]>({
    queryKey: ['/api/spin-campaigns'],
    queryFn: async () => apiRequest<SpinCampaign[]>('GET', '/api/spin-campaigns', undefined, { auth: false }),
  });

  const { data: promoTimers = [] } = useQuery<PromoTimer[]>({
    queryKey: ['/api/promotimers'],
    queryFn: async () => apiRequest<PromoTimer[]>('GET', '/api/promotimers', undefined, { auth: false }),
    staleTime: 60 * 1000,
  });

  const { data: promoMessages = [] } = useQuery<PromoMessage[]>({
    queryKey: ['/api/promomessages?cartTotal=0'],
    queryFn: async () => apiRequest<PromoMessage[]>('GET', '/api/promomessages?cartTotal=0', undefined, { auth: false }),
    staleTime: 5 * 60 * 1000,
  });

  // Fetch Gumlet carousel videos for Featured Videos section
  const { data: gumletCarouselVideos = [], isLoading: isCarouselLoading } = useQuery<GumletVideo[]>({
    queryKey: ['/api/gumlet/carousel'],
    queryFn: async () => apiRequest<GumletVideo[]>('GET', '/api/gumlet/carousel', undefined, { auth: false }),
    staleTime: 10 * 60 * 1000,
  });

  // Fetch Gumlet explore videos for Explore & Shop section
  const { data: gumletExploreVideos = [], isLoading: isExploreLoading } = useQuery<GumletVideo[]>({
    queryKey: ['/api/gumlet/explore'],
    queryFn: async () => apiRequest<GumletVideo[]>('GET', '/api/gumlet/explore', undefined, { auth: false }),
    staleTime: 10 * 60 * 1000,
  });

  const [promoMsgIndex, setPromoMsgIndex] = useState(0);
  useEffect(() => {
    if (!promoMessages || promoMessages.length <= 1) return;
    const t = setInterval(() => {
      setPromoMsgIndex((p) => (p + 1) % promoMessages.length);
    }, 4000);
    return () => clearInterval(t);
  }, [promoMessages]);

  const promoEndTimeByKey = useMemo(() => {
    const map: Record<string, string> = {};
    for (const timer of promoTimers || []) {
      if (timer?.enabled === false || timer?.isActive === false) continue;
      const keys = new Set<string>();
      if (timer.productId) keys.add(String(timer.productId));
      if (Array.isArray(timer.productIds)) timer.productIds.forEach((x) => keys.add(String(x)));
      const end = String(timer.endTime || '');
      keys.forEach((k) => {
        if (!k || map[k]) return;
        map[k] = end;
      });
    }
    return map;
  }, [promoTimers]);

  const activeCampaign = spinCampaigns?.[0];

  const [activeTab, setActiveTab] = useState<'bestsellers' | 'new' | 'featured'>('bestsellers');

  const tabItems = useMemo(() => {
    switch (activeTab) {
      case 'new':
        return newLaunches;
      case 'featured':
        return featuredProducts;
      case 'bestsellers':
      default:
        return bestsellers;
    }
  }, [activeTab, bestsellers, featuredProducts, newLaunches]);

  const newLaunchPages = useMemo(() => toProductPages(newLaunches), [newLaunches]);
  const tabPages = useMemo(() => toProductPages(tabItems), [tabItems]);

  const isTabLoading =
    activeTab === 'bestsellers'
      ? isBestsellersLoading
      : activeTab === 'new'
        ? isNewLaunchesLoading
        : isFeaturedLoading;

  // Convert Gumlet carousel videos to HomeVideo format
  const resolvedHomeVideos: HomeVideo[] = useMemo(() => {
    if (Array.isArray(gumletCarouselVideos) && gumletCarouselVideos.length > 0) {
      return gumletCarouselVideos.map((v) => ({
        id: String(v.id),
        title: v.title,
        videoUrl: v.videoUrl,
        thumbnailUrl: v.thumbnailUrl || v.posterUrl || '',
        discount: v.discount || '',
      }));
    }
    return [];
  }, [gumletCarouselVideos]);

  // Convert Gumlet explore videos to ExploreItem format
  const resolvedExploreItems: ExploreItem[] = useMemo(() => {
    if (Array.isArray(gumletExploreVideos) && gumletExploreVideos.length > 0) {
      return gumletExploreVideos.map((v) => ({
        id: String(v.id),
        title: v.title,
        videoUrl: v.videoUrl,
        thumbnailUrl: v.thumbnailUrl || v.posterUrl || '',
        description: v.description || '',
        startingFrom: v.discount || '',
      }));
    }
    return [];
  }, [gumletExploreVideos]);

  // Explore items are now dynamically loaded from Gumlet explore endpoint
  // See resolvedExploreItems above

  const bannerItems = useMemo(() => {
    return banners
      .map((b) => {
        const src = b.mobileImageUrl || b.imageUrl || b.desktopImageUrl;
        const absoluteUrl = toAbsoluteUrl(src);
        console.log('Banner image URL:', absoluteUrl);
        return {
          key: String(b.id || b._id || b.position || Math.random()),
          imageUrl: absoluteUrl,
          alt: b.alt || b.title,
        };
      })
      .filter((b) => Boolean(b.imageUrl));
  }, [banners]);

  const [bannerIndex, setBannerIndex] = useState(0);
  const bannerRef = useRef<FlatList<{ key: string; imageUrl?: string; alt?: string }>>(null);

  useEffect(() => {
    if (bannerItems.length <= 1) return;
    const t = setInterval(() => {
      setBannerIndex((prev) => {
        const next = (prev + 1) % bannerItems.length;
        bannerRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 5000);

    return () => clearInterval(t);
  }, [bannerItems.length]);

  const onBannerMomentumEnd = (e: any) => {
    const x = e?.nativeEvent?.contentOffset?.x ?? 0;
    const idx = Math.round(x / screenWidth);
    if (!Number.isNaN(idx)) setBannerIndex(idx);
  };

  const isHomeLoading = isBannersLoading || isCategoriesLoading || isFeaturedLoading;

  if (isHomeLoading) {
    return <SkeletonHomeScreen />;
  }

  return (
    <>
      {/* Notification Toast */}
      {user && (
        <ToastNotification
          visible={!!currentToast}
          notification={currentToast}
          onDismiss={dismissToast}
          onPress={handleNotificationPress}
        />
      )}

      <MobileHeader />

      <Modal
        visible={homePopupVisible}
        transparent
        animationType="none"
        onRequestClose={dismissHomePopup}
      >
        <Pressable
          onPress={dismissHomePopup}
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'flex-start', paddingTop: 70 }}
        >
          {(() => {
            const CARD_H = 460;
            const scaleY = popupFold.interpolate({ inputRange: [0, 1], outputRange: [0.01, 1] });
            const translateY = popupFold.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] });
            const opacity = popupFold.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
            const topOrigin = -(CARD_H / 2);
            return (
              <Animated.View
                style={{
                  opacity,
                  width: Math.min(screenWidth - 40, 360),
                  borderRadius: 18,
                  overflow: 'hidden',
                  transform: [
                    { translateY },
                    { translateY: topOrigin },
                    { scaleY },
                    { translateY: -topOrigin },
                  ],
                }}
              >
            <Pressable onPress={() => {}}>
              <View className="bg-white">
                <View className="absolute right-3 top-3 z-10">
                  <Pressable
                    onPress={dismissHomePopup}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Ionicons name="close" size={18} color="#fff" />
                  </Pressable>
                </View>

                {popupSettings?.bgImage ? (
                  <Image
                    source={{ uri: toAbsoluteUrl(popupSettings.bgImage) }}
                    style={{ width: '100%', height: 460 }}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={{ width: '100%', height: 360 }} />
                )}
              </View>
            </Pressable>
              </Animated.View>
            );
          })()}
        </Pressable>
      </Modal>

      <ScrollView className="flex-1 bg-white" contentContainerStyle={{ paddingBottom: 128 }}>
        {promoMessages.length > 0 ? (
          <View className="px-4 mt-3">
            <View className="bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 flex-row items-center">
              <Ionicons name="gift-outline" size={16} color="#d97706" />
              <Text className="text-xs text-zinc-800 font-semibold ml-2 flex-1" numberOfLines={1}>
                {promoMessages[promoMsgIndex]?.message}
              </Text>
            </View>
          </View>
        ) : null}

        <View className="mt-0">
        {isBannersLoading ? (
          <SkeletonBanner height={HERO_HEIGHT * scale} />
        ) : bannerItems.length > 0 ? (
          <View style={{ alignItems: 'center' }}>
            <FlatList
              ref={bannerRef}
              data={bannerItems}
              keyExtractor={(item) => item.key}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={onBannerMomentumEnd}
              onScrollToIndexFailed={() => {}}
              getItemLayout={(_, index) => ({ length: contentWidth, offset: contentWidth * index, index })}
              renderItem={({ item }) => (
                <View style={{ width: contentWidth }}>
                  <Image
                    source={{ uri: item.imageUrl! }}
                    style={{ width: contentWidth, height: HERO_HEIGHT * scale }}
                    resizeMode="cover"
                    onError={(e) => console.log('Image load error for banner:', item.imageUrl, e.nativeEvent.error)}
                  />
                </View>
              )}
            />
            <View className="flex-row justify-center mt-3">
              {bannerItems.map((_, idx) => (
                <View
                  key={idx}
                  style={{
                    width: 8 * scale,
                    height: 8 * scale,
                    borderRadius: 4 * scale,
                    backgroundColor: idx === bannerIndex ? '#A72B1D' : '#d4d4d8',
                    marginHorizontal: 4 * scale,
                  }}
                />
              ))}
            </View>
          </View>
        ) : null}
        </View>

      {activeCampaign ? (
        <View className="px-4 mt-8">
          <Pressable
            onPress={() => navigation.navigate('SpinWeb', { campaignId: String(activeCampaign._id) })}
            style={{
              borderRadius: 24,
              overflow: 'hidden',
              backgroundColor: '#7c3aed',
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <LinearGradient
              colors={['#7c3aed', '#4f46e5', '#6366f1']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ padding: 24 }}
            >
              {/* Decorative circles */}
              <View
                style={{
                  position: 'absolute',
                  top: -60,
                  right: -60,
                  width: 180,
                  height: 180,
                  borderRadius: 90,
                  backgroundColor: 'rgba(255,255,255,0.08)',
                }}
              />
              <View
                style={{
                  position: 'absolute',
                  bottom: -40,
                  left: -40,
                  width: 120,
                  height: 120,
                  borderRadius: 60,
                  backgroundColor: 'rgba(251,191,36,0.15)',
                }}
              />

              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {/* Left content */}
                <View style={{ flex: 1 }}>
                  <View 
                    style={{
                      alignSelf: 'flex-start',
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 20,
                      backgroundColor: 'rgba(251,191,36,0.25)',
                      marginBottom: 12,
                    }}
                  >
                    <Text style={{ color: '#fbbf24', fontWeight: '800', fontSize: 11, letterSpacing: 1 }}>
                      LIMITED OFFER
                    </Text>
                  </View>

                  <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900', lineHeight: 28 }} numberOfLines={2}>
                    {activeCampaign.name}
                  </Text>
                  
                  <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '500', marginTop: 8 }} numberOfLines={2}>
                    {activeCampaign.description || 'Spin the wheel & win exclusive Ayurvedic rewards!'}
                  </Text>

                  {/* SPIN NOW Button */}
                  <Pressable 
                    onPress={() => navigation.navigate('SpinWeb', { campaignId: String(activeCampaign._id) })}
                    style={{ marginTop: 16, alignSelf: 'flex-start' }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <LinearGradient
                      colors={['#fbbf24', '#f59e0b']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={{ 
                        borderRadius: 16, 
                        paddingHorizontal: 24, 
                        paddingVertical: 14, 
                        flexDirection: 'row', 
                        alignItems: 'center',
                        shadowColor: '#000',
                        shadowOpacity: 0.2,
                        shadowRadius: 8,
                        shadowOffset: { width: 0, height: 4 },
                        elevation: 4,
                      }}
                    >
                      <Ionicons name="refresh" size={18} color="#1f2937" style={{ marginRight: 8 }} />
                      <Text style={{ color: '#1f2937', fontWeight: '800', fontSize: 15, letterSpacing: 0.5 }}>
                        SPIN NOW
                      </Text>
                    </LinearGradient>
                  </Pressable>

                  <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 12, fontStyle: 'italic' }}>
                    Max {activeCampaign.maxSpinsPerUser ?? 1} spins per user
                  </Text>
                </View>

                {/* Right - Wheel icon */}
                <View style={{ width: 100, height: 100, marginLeft: 16 }}>
                  <View
                    style={{
                      width: 100,
                      height: 100,
                      borderRadius: 50,
                      borderWidth: 3,
                      borderStyle: 'dashed',
                      borderColor: 'rgba(255,255,255,0.3)',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <LinearGradient
                      colors={['#fbbf24', '#f59e0b', '#d97706']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{ width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Ionicons name="gift" size={32} color="#fff" />
                    </LinearGradient>
                  </View>
                </View>
              </View>
            </LinearGradient>
          </Pressable>
        </View>
      ) : null}

      <View className="mt-2">
        <SectionHeader title="Shop By Category" />
      </View>

      {isCategoriesLoading ? (
        <SkeletonCategoryGrid />
      ) : (
        <View className="px-4">
          <FlatList
            ref={categoryRef}
            data={categories}
            keyExtractor={(item) => item._id || item.id || item.slug}
            horizontal={false}
            numColumns={2}
            scrollEnabled={false}
            columnWrapperStyle={{ justifyContent: 'space-between', marginBottom: 16 }}
            renderItem={({ item }) => {
              const src = toAbsoluteUrl(item.mobileImageUrl || item.imageUrl || item.desktopImageUrl);
              console.log('[HomeScreen] Category:', item.name, 'mobileImageUrl:', item.mobileImageUrl, 'imageUrl:', item.imageUrl, '-> src:', src);
              return (
                <Pressable 
                  onPress={() => navigation.navigate('CategoryProducts', { slug: item.slug })}
                  style={{ 
                    width: (screenWidth - 48) / 2,
                    height: 140,
                  }}
                >
                  <View 
                    style={{
                      width: '100%',
                      height: '100%',
                      borderRadius: 16,
                      overflow: 'hidden',
                      backgroundColor: '#f4f4f5',
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.1,
                      shadowRadius: 4,
                      elevation: 3,
                    }}
                  >
                    {src ? (
                      <Image 
                        source={{ uri: src }} 
                        style={{ width: '100%', height: '100%', resizeMode: 'cover' }} 
                        resizeMode="cover" 
                      />
                    ) : (
                      <View style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: '#e4e4e7' }}>
                        <Ionicons name="image-outline" size={24} color="#a1a1aa" />
                      </View>
                    )}
                    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
                      <Text
                        style={{ color: '#fff', fontSize: 14, fontWeight: '700', textAlign: 'center' }}
                        numberOfLines={2}
                      >
                        {item.name}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              );
            }}
          />
        </View>
      )}

      <SectionHeader title="Featured Ayurvedic Products" />

      {isFeaturedLoading ? (
        <SkeletonFeaturedProduct />
      ) : (
        <View className="px-4">
          {featuredProducts.map((p) => {
            const idOrSlug = p.slug || p._id || p.id;
            const key = String(p._id || p.id || p.slug);
            const promoEndTime =
              promoEndTimeByKey[String(p._id || p.id || '')] || promoEndTimeByKey[String(p.slug || '')] || undefined;
            const isOutOfStock = p.stock !== undefined && p.stock <= 0;

            return (
              <View key={key} style={{ marginBottom: 20 }}>
                <FeaturedGridCard
                  product={p}
                  promoEndTime={promoEndTime}
                  onPress={() => {
                    const navId = p.slug || p._id || p.id;
                    console.log('[HomeScreen] FeaturedGridCard onPress - navId:', navId, 'p:', p);
                    if (navId) {
                      navigation.navigate('ProductDetails', { idOrSlug: String(navId) });
                    } else {
                      console.warn('[HomeScreen] No valid navId for product:', p);
                    }
                  }}
                />

                <Pressable
                  onPress={() => {
                    if (isOutOfStock) return;
                    if (addStates[key]?.adding) return;

                    playAddToCartSound();

                    setAddStates((prev) => ({
                      ...prev,
                      [key]: { adding: true, added: false },
                    }));

                    dispatch(
                      addToCart({
                        id: String(p._id || p.id || p.slug),
                        name: p.name,
                        price: p.discountedPrice ?? p.price,
                        originalPrice: p.price,
                        discountedPrice: p.discountedPrice ?? null,
                        imageUrl: toAbsoluteUrl(p.imageUrl || p.images?.[0]),
                        qty: 1,
                      })
                    );

                    const t1 = setTimeout(() => {
                      setAddStates((prev) => ({
                        ...prev,
                        [key]: { adding: false, added: true },
                      }));
                    }, 450) as unknown as number;
                    const t2 = setTimeout(() => {
                      setAddStates((prev) => ({
                        ...prev,
                        [key]: { adding: false, added: false },
                      }));
                    }, 1600) as unknown as number;
                    addTimersRef.current[key] = [t1, t2];
                  }}
                  disabled={isOutOfStock}
                  style={{
                    backgroundColor: isOutOfStock ? '#9ca3af' : (addStates[key]?.added ? '#10b981' : '#b91c1c'),
                    borderRadius: 14,
                    paddingVertical: 14,
                    alignItems: 'center',
                    flexDirection: 'row',
                    justifyContent: 'center',
                    marginTop: 12,
                  }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  {(() => {
                    const state = addStates[key];
                    if (state?.adding) return <ActivityIndicator color="#fff" />;
                    return (
                      <>
                        <Ionicons name={isOutOfStock ? 'close-circle' : (state?.added ? 'checkmark-circle' : 'cart-outline')} size={18} color="#fff" />
                        <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700', marginLeft: 8, letterSpacing: 0.5 }}>
                          {isOutOfStock ? 'OUT OF STOCK' : (state?.added ? 'ADDED' : 'ADD TO CART')}
                        </Text>
                      </>
                    );
                  })()}
                </Pressable>
              </View>
            );
          })}
        </View>
      )}

      <SectionHeader title={kumkumadiCollection?.name || 'Kumkumadi Collection'} actionText="VIEW ALL" />

      {isKumkumadiLoading ? (
        <SkeletonProductMini />
      ) : kumkumadiProducts.length === 0 ? (
        <View className="px-4">
          <View className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
            <Text className="text-sm font-semibold text-zinc-900">No products available right now.</Text>
            <Text className="text-xs text-zinc-600 mt-1">Please check back soon.</Text>
          </View>
        </View>
      ) : (
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: contentWidth }}>
            <FlatList
              ref={kumkumadiSlider.ref}
              data={kumkumadiProducts}
              keyExtractor={(item) => item._id || item.id || item.slug}
              horizontal
              showsHorizontalScrollIndicator={false}
              scrollEventThrottle={16}
              onScroll={kumkumadiSlider.onScroll}
              renderItem={({ item }) => (
                <View style={{ width: productCardWidth, marginLeft: productCardsPerView > 1 ? productCardGap : 0 }}>
                  <ProductCardMini
                    product={item}
                    containerClassName="w-full"
                    containerStyle={{ width: '100%', marginRight: 0 }}
                    onPress={() => {
                      const navId = item.slug || item._id || item.id;
                      if (navId) {
                        navigation.navigate('ProductDetails', { idOrSlug: String(navId) });
                      }
                    }}
                    promoEndTime={
                      promoEndTimeByKey[String(item._id || item.id || '')] ||
                      promoEndTimeByKey[String(item.slug || '')] ||
                      undefined
                    }
                    onAddToCart={item.stock !== undefined && item.stock <= 0 ? undefined : () => {
                      playAddToCartSound();
                      dispatch(
                        addToCart({
                          id: String(item._id || item.id || item.slug),
                          name: item.name,
                          price: item.discountedPrice ?? item.price,
                          originalPrice: item.price,
                          discountedPrice: item.discountedPrice ?? null,
                          imageUrl: toAbsoluteUrl(item.imageUrl || item.images?.[0]),
                          qty: 1,
                        })
                      );
                    }}
                  />
                </View>
              )}
            />
          </View>
          {kumkumadiProducts.length > 1 ? (
            <>
              <Pressable 
                onPress={kumkumadiSlider.scrollPrev} 
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={{ position: 'absolute', left: 8 * scale, top: 220 * scale - 20 * scale, zIndex: 10 }}
              >
                <View style={{ width: 36 * scale, height: 36 * scale, borderRadius: 18 * scale, backgroundColor: 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="chevron-back" size={22 * scale} color="#111" />
                </View>
              </Pressable>
              <Pressable 
                onPress={kumkumadiSlider.scrollNext} 
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={{ position: 'absolute', right: 8 * scale, top: 220 * scale - 20 * scale, zIndex: 10 }}
              >
                <View style={{ width: 36 * scale, height: 36 * scale, borderRadius: 18 * scale, backgroundColor: 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="chevron-forward" size={22 * scale} color="#111" />
                </View>
              </Pressable>
            </>
          ) : null}
        </View>
      )}

      <SectionHeader title="New Launches" actionText="VIEW ALL" />

      {isNewLaunchesLoading ? (
        <SkeletonProductMini />
      ) : (
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: contentWidth }}>
            <FlatList
              ref={newLaunchSlider.ref}
              data={newLaunches}
              keyExtractor={(item) => String(item._id || item.id || item.slug)}
              horizontal
              showsHorizontalScrollIndicator={false}
              scrollEventThrottle={16}
              onScroll={newLaunchSlider.onScroll}
              renderItem={({ item }) => {
                return (
                  <View style={{ width: productCardWidth, marginLeft: productCardsPerView > 1 ? productCardGap : 0 }}>
                    <ProductCardMini
                      product={item}
                      containerClassName="w-full"
                      containerStyle={{ width: '100%', marginRight: 0 }}
                      onPress={() => {
                        const navId = item.slug || item._id || item.id;
                        if (navId) {
                          navigation.navigate('ProductDetails', { idOrSlug: String(navId) });
                        }
                      }}
                      promoEndTime={
                        promoEndTimeByKey[String(item._id || item.id || '')] ||
                        promoEndTimeByKey[String(item.slug || '')] ||
                        undefined
                      }
                      onAddToCart={item.stock !== undefined && item.stock <= 0 ? undefined : () => {
                        playAddToCartSound();
                        dispatch(
                          addToCart({
                            id: String(item._id || item.id || item.slug),
                            name: item.name,
                            price: item.discountedPrice ?? item.price,
                            originalPrice: item.price,
                            discountedPrice: item.discountedPrice ?? null,
                            imageUrl: toAbsoluteUrl(item.imageUrl || item.images?.[0]),
                            qty: 1,
                          })
                        );
                      }}
                    />
                  </View>
                );
              }}
            />
          </View>
          {newLaunches.length > 1 ? (
            <>
              <Pressable 
                onPress={newLaunchSlider.scrollPrev} 
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={{ position: 'absolute', left: 8 * scale, top: 220 * scale - 20 * scale, zIndex: 10 }}
              >
                <View style={{ width: 36 * scale, height: 36 * scale, borderRadius: 18 * scale, backgroundColor: 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="chevron-back" size={22 * scale} color="#111" />
                </View>
              </Pressable>
              <Pressable 
                onPress={newLaunchSlider.scrollNext} 
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={{ position: 'absolute', right: 8 * scale, top: 220 * scale - 20 * scale, zIndex: 10 }}
              >
                <View style={{ width: 36 * scale, height: 36 * scale, borderRadius: 18 * scale, backgroundColor: 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="chevron-forward" size={22 * scale} color="#111" />
                </View>
              </Pressable>
            </>
          ) : null}
        </View>
      )}

      {/* Featured Videos Section - Full Width - Dynamic from Gumlet */}
      <View className="mt-10">
        <View className="px-4 mb-4">
          <Text className="text-xl font-semibold text-zinc-900">Featured Videos</Text>
          <Text className="text-sm text-zinc-500 mt-1">Tap to play</Text>
        </View>
        
        {isCarouselLoading ? (
          <SkeletonVideoCard />
        ) : resolvedHomeVideos.length === 0 ? (
          <View className="px-4">
            <View className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
              <Text className="text-sm font-semibold text-zinc-900">No featured videos available right now.</Text>
              <Text className="text-xs text-zinc-600 mt-1">Please check back soon.</Text>
            </View>
          </View>
        ) : (
          <View style={{ alignItems: 'center' }}>
            <FlatList
              data={resolvedHomeVideos}
              keyExtractor={(i) => i.id}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 0 }}
              renderItem={({ item }) => (
                <View style={{ width: contentWidth }}>
                  <VideoCarouselCard 
                    item={item} 
                    cardWidth={contentWidth} 
                    horizontalPadding={0} 
                  />
                </View>
              )}
            />
          </View>
        )}
        
        {/* Pagination dots for videos */}
        {resolvedHomeVideos.length > 1 && (
          <View className="flex-row justify-center mt-4">
            {resolvedHomeVideos.map((_, idx) => (
              <View
                key={`video-dot-${idx}`}
                className="w-2 h-2 rounded-full mx-1 bg-zinc-300"
              />
            ))}
          </View>
        )}
      </View>

      <SectionHeader title="Shop By Need" />

      <View className="px-0">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2 px-4">
          <Pressable
            onPress={() => setActiveTab('bestsellers')}
            className={
              activeTab === 'bestsellers'
                ? 'mr-3 px-4 py-2 rounded-full bg-[#558076]'
                : 'mr-3 px-4 py-2 rounded-full bg-zinc-200'
            }
          >
            <Text className={activeTab === 'bestsellers' ? 'text-white font-semibold' : 'text-zinc-600'}>
              Bestsellers
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setActiveTab('new')}
            className={activeTab === 'new' ? 'mr-3 px-4 py-2 rounded-full bg-[#558076]' : 'mr-3 px-4 py-2 rounded-full bg-zinc-200'}
          >
            <Text className={activeTab === 'new' ? 'text-white font-semibold' : 'text-zinc-600'}>
              New
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setActiveTab('featured')}
            className={activeTab === 'featured' ? 'mr-3 px-4 py-2 rounded-full bg-[#558076]' : 'mr-3 px-4 py-2 rounded-full bg-zinc-200'}
          >
            <Text className={activeTab === 'featured' ? 'text-white font-semibold' : 'text-zinc-600'}>
              Featured
            </Text>
          </Pressable>
        </ScrollView>

        {isTabLoading ? (
          <SkeletonProductMini />
        ) : (
          <View className="relative px-0">
            <FlatList
              ref={tabSlider.ref}
              data={tabItems}
              keyExtractor={(item) => String(item._id || item.id || item.slug)}
              horizontal
              showsHorizontalScrollIndicator={false}
              scrollEventThrottle={16}
              onScroll={tabSlider.onScroll}
              renderItem={({ item }) => (
                <View style={{ width: productCardWidth, marginLeft: productCardsPerView > 1 ? productCardGap : 0 }}>
                  <ProductCardMini
                    product={item}
                    containerClassName="w-full"
                    containerStyle={{ width: '100%', marginRight: 0 }}
                    onPress={() => {
                      const navId = item.slug || item._id || item.id;
                      if (navId) {
                        navigation.navigate('ProductDetails', { idOrSlug: String(navId) });
                      }
                    }}
                    promoEndTime={
                      promoEndTimeByKey[String(item._id || item.id || '')] ||
                      promoEndTimeByKey[String(item.slug || '')] ||
                      undefined
                    }
                    onAddToCart={item.stock !== undefined && item.stock <= 0 ? undefined : () => {
                      playAddToCartSound();
                      dispatch(
                        addToCart({
                          id: String(item._id || item.id || item.slug),
                          name: item.name,
                          price: item.discountedPrice ?? item.price,
                          originalPrice: item.price,
                          discountedPrice: item.discountedPrice ?? null,
                          imageUrl: toAbsoluteUrl(item.imageUrl || item.images?.[0]),
                          qty: 1,
                        })
                      );
                    }}
                  />
                </View>
              )}
            />
            {/* Arrows centered on image */}
            {tabItems.length > 1 ? (
              <>
                <Pressable 
                  onPress={tabSlider.scrollPrev} 
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={{ position: 'absolute', left: 8, top: 220 - 20, zIndex: 10 }}
                >
                  <View className="w-10 h-10 rounded-full bg-white items-center justify-center shadow-md">
                    <Ionicons name="chevron-back" size={22} color="#111" />
                  </View>
                </Pressable>
                <Pressable 
                  onPress={tabSlider.scrollNext} 
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={{ position: 'absolute', right: 8, top: 220 - 20, zIndex: 10 }}
                >
                  <View className="w-10 h-10 rounded-full bg-white items-center justify-center shadow-md">
                    <Ionicons name="chevron-forward" size={22} color="#111" />
                  </View>
                </Pressable>
              </>
            ) : null}
          </View>
        )}
      </View>

      {/* Our Homegrown Brands section removed - now using Gumlet video management */}

      <SectionHeader title="What Our Customers Say" />

      {isTestimonialsLoading ? (
        <SkeletonTestimonial />
      ) : (
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: contentWidth }}>
            <FlatList
              ref={testimonialsSlider.ref}
              data={testimonials}
              keyExtractor={(t) => String(t.id || t._id || t.name)}
              horizontal
              pagingEnabled
              snapToInterval={fullWidthCardPitch}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              scrollEventThrottle={16}
              onScroll={testimonialsSlider.onScroll}
              contentContainerStyle={{ paddingHorizontal: 0 }}
              renderItem={({ item }) => (
                <View style={{ width: largeCardOuterWidth, paddingHorizontal: largeCardInnerPadding }}>
                  <View 
                    className="rounded-3xl bg-zinc-50 p-6 border border-zinc-100" 
                    style={{ 
                      width: largeCardWidth,
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.05,
                      shadowRadius: 10,
                      elevation: 2,
                    }}
                  >
                    <View className="flex-row items-center mb-4">
                      <View className="w-12 h-12 rounded-full bg-rose-100 items-center justify-center mr-3">
                        <Text className="text-rose-700 font-bold text-lg">
                          {(item.name || 'U').charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View>
                        <Text className="text-zinc-900 font-bold text-base">{item.name}</Text>
                        <View className="flex-row mt-0.5">
                          {[...Array(5)].map((_, i) => (
                            <Ionicons 
                              key={i}
                              name={i < (item.rating || 5) ? "star" : "star-outline"} 
                              size={12} 
                              color="#ad3132" 
                              style={{ marginRight: 2 }}
                            />
                          ))}
                        </View>
                      </View>
                      <View className="ml-auto">
                        <Ionicons name="chatbox-ellipses" size={24} color="#ad3132" style={{ opacity: 0.1 }} />
                      </View>
                    </View>
                    
                    <Text className="text-zinc-600 leading-6 italic" numberOfLines={5}>
                      "{item.content}"
                    </Text>
                    
                    <View className="mt-4 pt-4 border-t border-zinc-100 flex-row items-center">
                      <Ionicons name="checkmark-circle" size={16} color="#059669" />
                      <Text className="text-emerald-600 text-xs font-semibold ml-1 uppercase tracking-tighter">
                        Verified Buyer
                      </Text>
                    </View>
                  </View>
                </View>
              )}
            />
          </View>
          {testimonials.length > 2 ? (
            <View style={arrowOverlayStyle} pointerEvents="box-none">
              <ArrowButton direction="left" onPress={testimonialsSlider.scrollPrev} />
              <ArrowButton direction="right" onPress={testimonialsSlider.scrollNext} />
            </View>
          ) : null}
        </View>
      )}

      <SectionHeader title="Kama Blog" actionText="Explore All" onActionPress={() => navigation.navigate('Blogs')} />

      {isBlogsLoading ? (
        <SkeletonBlogCard />
      ) : (
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: contentWidth }}>
            <FlatList
              ref={blogsSlider.ref}
              data={blogs}
              keyExtractor={(b) => b._id || b.slug}
              horizontal
              pagingEnabled
              snapToInterval={fullWidthCardPitch}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              scrollEventThrottle={16}
              onScroll={blogsSlider.onScroll}
              contentContainerStyle={{ paddingHorizontal: 0 }}
              renderItem={({ item }) => {
                const src = toAbsoluteUrl(item.imageUrl || '/uploads/blog-default-banner.jpg');
                return (
                  <View style={{ width: largeCardOuterWidth, paddingHorizontal: largeCardInnerPadding }}>
                    <Pressable
                      onPress={() => navigation.navigate('BlogDetails', { slug: item.slug })}
                      className="rounded-2xl overflow-hidden border border-zinc-200 bg-white"
                      style={{ width: largeCardWidth }}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      {src ? (
                        <Image source={{ uri: src }} style={{ width: '100%', height: 190 }} resizeMode="cover" />
                      ) : (
                        <View style={{ width: '100%', height: 190 }} />
                      )}
                      <View className="p-4">
                        <Text className="text-zinc-900 font-semibold" numberOfLines={2}>
                          {item.title}
                        </Text>
                        <Text className="text-zinc-600 text-sm mt-2" numberOfLines={2}>
                          {item.summary}
                        </Text>
                        <Text className="text-zinc-400 text-xs mt-2">
                          {new Date(item.publishedAt).toLocaleDateString()}
                        </Text>
                      </View>
                    </Pressable>
                  </View>
                );
              }}
            />
          </View>
          {blogs.length > 2 ? (
            <View style={arrowOverlayStyle} pointerEvents="box-none">
              <ArrowButton direction="left" onPress={blogsSlider.scrollPrev} />
              <ArrowButton direction="right" onPress={blogsSlider.scrollNext} />
            </View>
          ) : null}
        </View>
      )}

      <View style={{ alignItems: 'center', marginTop: 40 * scale, marginHorizontal: 16 * scale }}>
        <View style={{ 
          width: Math.min(contentWidth, 600), 
          borderRadius: 16 * scale, 
          backgroundColor: '#558076', 
          padding: 24 * scale 
        }}>
          <Text style={{ color: '#fff', fontSize: 20 * scale, fontWeight: '700', textAlign: 'center' }}>Join Our Newsletter</Text>
          <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14 * scale, textAlign: 'center', marginTop: 8 * scale }}>
            Subscribe to receive updates, access to exclusive deals, and more.
          </Text>
          <View style={{ marginTop: 20 * scale }}>
            <TextInput
              value={newsletterEmail}
              onChangeText={setNewsletterEmail}
              placeholder="Enter your email"
              placeholderTextColor="#e5e7eb"
              keyboardType="email-address"
              autoCapitalize="none"
              style={{ 
                backgroundColor: '#fff', 
                borderRadius: 12 * scale, 
                paddingHorizontal: 16 * scale, 
                paddingVertical: 12 * scale, 
                color: '#0f172a',
                fontSize: 16 * scale
              }}
            />
            <Pressable style={{ 
              marginTop: 12 * scale, 
              backgroundColor: '#000', 
              borderRadius: 12 * scale, 
              paddingVertical: 12 * scale, 
              alignItems: 'center' 
            }}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 * scale }}>Subscribe</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View className="mt-10 bg-[#f8f4ea] py-10">
        <View className="px-4">
          <Text className="text-2xl font-semibold text-zinc-900">Our Commitment to Sustainability</Text>
          <Text className="text-zinc-600 mt-3">
            We believe in the power of nature and are committed to preserving it with sustainably sourced ingredients and eco-friendly packaging.
          </Text>
          <View className="mt-6 rounded-2xl overflow-hidden bg-zinc-200">
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1592136957897-b2b6ca21e10d?ixlib=rb-4.0.3' }}
              style={{ width: '100%', height: 220 }}
              resizeMode="cover"
            />
          </View>
          <Pressable className="mt-5 bg-white border border-zinc-300 rounded-xl py-3 items-center">
            <Text className="text-zinc-900 font-semibold">Learn More</Text>
          </Pressable>
        </View>
      </View>

      <SectionHeader title="Explore & Shop" />

      {isExploreLoading ? (
        <SkeletonExploreCard />
      ) : resolvedExploreItems.length === 0 ? (
        <View className="px-4">
          <View className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
          </View>
          {testimonials.length > 2 ? (
            <View style={arrowOverlayStyle} pointerEvents="box-none">
              <ArrowButton direction="left" onPress={testimonialsSlider.scrollPrev} />
              <ArrowButton direction="right" onPress={testimonialsSlider.scrollNext} />
            </View>
          ) : null}
        </View>
      ) : (
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: contentWidth }}>
            <FlatList
              ref={exploreSlider.ref}
              data={resolvedExploreItems}
              keyExtractor={(i) => i.id}
              horizontal
              pagingEnabled
              snapToInterval={fullWidthCardPitch}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              scrollEventThrottle={16}
              onScroll={exploreSlider.onScroll}
              contentContainerStyle={{ paddingHorizontal: 0 }}
              renderItem={({ item }) => (
                <ExploreVideoCard item={item} cardWidth={largeCardOuterWidth} horizontalPadding={largeCardInnerPadding} />
              )}
            />
          </View>
          {resolvedExploreItems.length > 2 ? (
            <View style={arrowOverlayStyle} pointerEvents="box-none">
              <ArrowButton direction="left" onPress={exploreSlider.scrollPrev} />
              <ArrowButton direction="right" onPress={exploreSlider.scrollNext} />
            </View>
          ) : null}
        </View>
      )}
    </ScrollView>
    </>
  );
}
