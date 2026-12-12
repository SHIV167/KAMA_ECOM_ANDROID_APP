import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Image,
  LayoutAnimation,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  ScrollView,
  UIManager,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';
import Toast from 'react-native-toast-message';
import { addToCart } from '../store/slices/cartSlice';
import type { RootState } from '../store';
import { useVoiceSearch } from '../hooks/useVoiceSearch';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Enable LayoutAnimation for Android
if (
  Platform.OS === 'android' &&
  typeof (UIManager as any).setLayoutAnimationEnabledExperimental === 'function'
) {
  (UIManager as any).setLayoutAnimationEnabledExperimental(true);
}

// Trending searches
const TRENDING_SEARCHES = ['Kumkumadi', 'Face Oil', 'Hair Care', 'Body Oil', 'Gift Set'];

type Product = {
  _id: string;
  id?: string;
  name: string;
  slug: string;
  imageUrl?: string;
  images?: any[];
  price: number;
  discountedPrice?: number | null;
  stock?: number;
};

type ProductsResponse = {
  products?: Product[];
  total?: number;
  page?: number;
  totalPages?: number;
};

function toAbsoluteUrl(url?: any): string | undefined {
  if (!url) return undefined;
  // Handle object-type images (Cloudinary etc.)
  if (typeof url === 'object' && url !== null) {
    const candidates = [
      (url as any).secure_url,
      (url as any).url,
      (url as any).cloud,
      (url as any).src,
      (url as any).path,
      (url as any).uri,
    ];
    for (const c of candidates) {
      if (typeof c === 'string' && c.trim()) return toAbsoluteUrl(c);
      if (typeof c === 'object' && c !== null) {
        const nested = (c as any).secure_url || (c as any).url || (c as any).path || (c as any).src;
        if (typeof nested === 'string' && nested.trim()) return toAbsoluteUrl(nested);
      }
    }
    return undefined;
  }
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/|$)/.test(trimmed)) return `https://${trimmed}`;
  const rawBase = process.env.EXPO_PUBLIC_API_URL;
  const base = rawBase === undefined || rawBase === null ? undefined : String(rawBase).replace(/\/\/+$/, '');
  if (!base) return trimmed;
  return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

function getProductImage(product: Product): string | undefined {
  // Try images array first (may contain objects or strings)
  if (product.images && product.images.length > 0) {
    const first = product.images[0];
    const resolved = toAbsoluteUrl(first);
    if (resolved) return resolved;
  }
  // Fallback to imageUrl
  if (product.imageUrl) {
    const resolved = toAbsoluteUrl(product.imageUrl);
    if (resolved) return resolved;
  }
  return undefined;
}

function formatINR(amount?: number | null): string {
  if (amount === undefined || amount === null) return '';
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function calculateDiscount(price: number, discountedPrice?: number | null): number | null {
  if (!discountedPrice || discountedPrice >= price) return null;
  return Math.round(((price - discountedPrice) / price) * 100);
}

export default function SearchScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch();
  const cartItems = useSelector((s: RootState) => s.cart.items);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(['Kumkumadi Oil', 'Face Cream', 'Hair Oil']);
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const inputRef = React.useRef<TextInput>(null);
  const pulseAnim = React.useRef(new Animated.Value(1)).current;

  const {
    isListening,
    transcript,
    isAvailable,
    toggleListening,
    stopListening,
  } = useVoiceSearch();

  const trimmed = query.trim();

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
    }, 350);
    return () => clearTimeout(t);
  }, [query]);

  const debouncedTrimmed = debouncedQuery.trim();

  const clearSearch = () => {
    setQuery('');
    setDebouncedQuery('');
    inputRef.current?.focus();
  };

  // Auto-fill search box when voice transcript arrives and trigger search immediately
  useEffect(() => {
    if (transcript && transcript.trim()) {
      const trimmed = transcript.trim();
      setQuery(trimmed);
      setDebouncedQuery(trimmed);
      setRecentSearches(prev => {
        if (!prev.includes(trimmed)) {
          return [trimmed, ...prev.slice(0, 4)];
        }
        return prev;
      });
      inputRef.current?.focus();
    }
  }, [transcript]);

  // Stop voice listening when screen unmounts
  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  // Pulse animation while listening
  useEffect(() => {
    if (isListening) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.25,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isListening, pulseAnim]);

  const {
    data,
    isLoading,
    error: searchError,
  } = useQuery<ProductsResponse>({
    queryKey: ['products-search', debouncedTrimmed],
    queryFn: async () => {
      try {
        const res = await apiRequest<unknown>(
          'GET',
          `/api/products?search=${encodeURIComponent(debouncedTrimmed)}&page=1&limit=20`,
          undefined,
          { auth: false }
        );
        // Normalize response: handle both { products: [...] } and { data: { products: [...] } }
        if (res && typeof res === 'object') {
          const products =
            (res as ProductsResponse).products ??
            ((res as any)?.data as ProductsResponse)?.products ??
            (Array.isArray(res) ? res : null);
          return { products: Array.isArray(products) ? products : [] } as ProductsResponse;
        }
        return { products: [] } as ProductsResponse;
      } catch (e) {
        console.error('[SearchScreen] API error:', e);
        throw e;
      }
    },
    enabled: debouncedTrimmed.length > 2,
  });

  const results = useMemo(() => data?.products || [], [data]);

  // Fade in animation when results change
  useEffect(() => {
    if (results.length > 0) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [results]);

  const handleAddToCart = (product: Product) => {
    // Check if out of stock
    if (product.stock !== undefined && product.stock <= 0) {
      return;
    }

    const existingQty = cartItems
      .filter((it) => String(it.id) === String(product.slug || product._id || product.id))
      .reduce((sum, it) => sum + (it.qty || 0), 0);

    if (existingQty >= 10) {
      Alert.alert('Limit reached', 'Maximum 10 units per product allowed');
      return;
    }

    const img = getProductImage(product);
    const price = product.discountedPrice ?? product.price;
    
    dispatch(
      addToCart({
        id: String(product.slug || product._id || product.id),
        name: product.name,
        price: price,
        originalPrice: product.price,
        discountedPrice: product.discountedPrice ?? null,
        imageUrl: img,
        qty: 1,
      })
    );

    if (Toast && typeof (Toast as any).show === 'function') {
      (Toast as any).show({
        type: 'success',
        text1: 'Added to Bag',
        text2: product.name,
        position: 'bottom',
        visibilityTime: 2000,
        autoHide: true,
        bottomOffset: 100,
      });
    }
  };

  const handleSearch = (searchTerm: string) => {
    setQuery(searchTerm);
    if (searchTerm.trim() && !recentSearches.includes(searchTerm.trim())) {
      setRecentSearches(prev => [searchTerm.trim(), ...prev.slice(0, 4)]);
    }
  };

  const handleViewAll = () => {
    if (navigation && typeof (navigation as any).navigate === 'function') {
      (navigation as any).navigate('CategoryProducts', { slug: 'all' });
    }
  };

  const renderSearchInput = () => (
    <View
      className="flex-row items-center rounded-2xl px-4"
      style={{
        backgroundColor: '#ffffff',
        borderWidth: 2,
        borderColor: isFocused ? '#ad3132' : '#e2e8f0',
        shadowColor: isFocused ? '#ad3132' : '#000',
        shadowOffset: { width: 0, height: isFocused ? 6 : 2 },
        shadowOpacity: isFocused ? 0.18 : 0.04,
        shadowRadius: isFocused ? 16 : 6,
        elevation: isFocused ? 8 : 2,
        height: 58,
      }}
    >
      <View
        className="w-10 h-10 rounded-xl items-center justify-center mr-3"
        style={{
          backgroundColor: isFocused ? '#ad3132' : '#f1f5f9',
          shadowColor: isFocused ? '#ad3132' : 'transparent',
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: isFocused ? 0.35 : 0,
          shadowRadius: 8,
          elevation: isFocused ? 4 : 0,
        }}
      >
        <Ionicons name="search" size={18} color={isFocused ? '#fff' : '#64748b'} />
      </View>
      <TextInput
        ref={inputRef}
        value={query}
        onChangeText={setQuery}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onSubmitEditing={() => handleSearch(query)}
        placeholder={'Search skincare, hair care, wellness...'}
        placeholderTextColor={'#94a3b8'}
        autoCapitalize="none"
        autoCorrect={false}
        multiline={false}
        numberOfLines={1}
        className="flex-1"
        returnKeyType="search"
        selectionColor="#ad3132"
        style={{ fontSize: 16, color: '#0f172a', fontWeight: '600', paddingVertical: 0, includeFontPadding: false }}
      />
      <View className="flex-row items-center">
        <Pressable
          onPress={() => {
            if (isAvailable) {
              toggleListening();
            } else {
              // Native voice module unavailable (e.g. Expo Go) — fall back to keyboard voice input
              inputRef.current?.focus();
            }
          }}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          className="w-9 h-9 rounded-full items-center justify-center"
          style={{
            backgroundColor: isListening ? '#fef2f2' : isFocused ? '#fef2f2' : '#f1f5f9',
            marginRight: query.length > 0 ? 8 : 0,
            opacity: isAvailable ? 1 : 0.5,
          }}
        >
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <Ionicons
              name={isListening ? 'mic' : 'mic-outline'}
              size={18}
              color={isListening ? '#ad3132' : isFocused ? '#ad3132' : '#94a3b8'}
            />
          </Animated.View>
        </Pressable>
        {query.length > 0 ? (
          <Pressable
            onPress={clearSearch}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            className="w-9 h-9 rounded-full items-center justify-center"
            style={{ backgroundColor: isFocused ? '#fef2f2' : '#f1f5f9' }}
          >
            <Ionicons name="close" size={16} color={isFocused ? '#ad3132' : '#94a3b8'} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  const renderRecentSearches = () => (
    <View className="mt-6">
      <View className="flex-row items-center justify-between mb-3">
        <Text className="text-zinc-900 font-semibold text-base">Recent Searches</Text>
        {recentSearches.length > 0 && (
          <Pressable onPress={() => setRecentSearches([])}>
            <Text className="text-[#ad3132] text-sm font-medium">Clear</Text>
          </Pressable>
        )}
      </View>
      {recentSearches.length > 0 ? (
        <View className="flex-row flex-wrap">
          {recentSearches.map((term, idx) => (
            <Pressable
              key={idx}
              onPress={() => handleSearch(term)}
              className="flex-row items-center bg-zinc-100 rounded-full px-3 py-2 mr-2 mb-2"
            >
              <Ionicons name="time-outline" size={14} color="#71717a" />
              <Text className="text-zinc-700 text-sm ml-1">{term}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text className="text-zinc-400 text-sm">No recent searches</Text>
      )}
    </View>
  );

  const renderTrendingSearches = () => (
    <View className="mt-6">
      <Text className="text-zinc-900 font-semibold text-base mb-3">Trending Searches</Text>
      <View className="flex-row flex-wrap">
        {TRENDING_SEARCHES.map((term, idx) => (
          <Pressable
            key={idx}
            onPress={() => handleSearch(term)}
            className="rounded-full px-3 py-2 mr-2 mb-2"
            style={{ backgroundColor: 'rgba(173, 49, 50, 0.1)', borderWidth: 1, borderColor: 'rgba(173, 49, 50, 0.2)' }}
          >
            <View className="flex-row items-center">
              <Ionicons name="trending-up" size={14} color="#ad3132" />
              <Text className="text-[#ad3132] text-sm font-medium ml-1">{term}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View className="flex-1 items-center justify-center py-12">
      <View className="w-20 h-20 bg-zinc-100 rounded-full items-center justify-center mb-4">
        <Ionicons name="search" size={32} color="#d1d5db" />
      </View>
      <Text className="text-zinc-900 font-semibold text-lg mb-1">No products found</Text>
      <Text className="text-zinc-500 text-sm text-center px-8">
        Try different keywords or browse our categories
      </Text>
      <Pressable
        onPress={handleViewAll}
        className="mt-4 bg-[#ad3132] px-6 py-3 rounded-full"
      >
        <Text className="text-white font-semibold">Browse All Products</Text>
      </Pressable>
    </View>
  );

  const renderProductCard = (p: Product) => {
    const src = getProductImage(p);
    const discountPercent = calculateDiscount(p.price, p.discountedPrice);
    const hasDiscount = !!discountPercent;
    const isOutOfStock = p.stock !== undefined && p.stock <= 0;

    return (
      <Pressable
        key={p._id || p.id || p.slug}
        onPress={() => {
          const navId = p.slug || p._id || p.id;
          if (navId) {
            if (navigation && typeof (navigation as any).navigate === 'function') {
              (navigation as any).navigate('ProductDetails', { idOrSlug: String(navId) });
            }
          }
        }}
        className="bg-white rounded-2xl border border-zinc-100 overflow-hidden mb-3"
        style={{ shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 }}
      >
        <View className="flex-row">
          {/* Product Image */}
          <View className="w-24 h-24 bg-zinc-50">
            {src ? (
              <Image source={{ uri: src }} style={{ width: 96, height: 96 }} resizeMode="cover" />
            ) : (
              <View className="flex-1 items-center justify-center">
                <Ionicons name="image-outline" size={24} color="#d1d5db" />
              </View>
            )}
            {hasDiscount && (
              <View className="absolute top-1 left-1 bg-red-500 px-1.5 py-0.5 rounded">
                <Text className="text-white text-[10px] font-bold">{discountPercent}% OFF</Text>
              </View>
            )}
            {isOutOfStock && (
              <View className="absolute top-1 right-1 bg-gray-500 px-1.5 py-0.5 rounded">
                <Text className="text-white text-[10px] font-bold">OUT OF STOCK</Text>
              </View>
            )}
          </View>

          {/* Product Info */}
          <View className="flex-1 p-3 justify-between">
            <View>
              <Text className="text-zinc-900 font-semibold text-sm" numberOfLines={2}>
                {p.name}
              </Text>
              <View className="flex-row items-center mt-1">
                {hasDiscount ? (
                  <>
                    <Text className="text-zinc-900 font-bold">{formatINR(p.discountedPrice)}</Text>
                    <Text className="text-zinc-400 text-xs line-through ml-2">{formatINR(p.price)}</Text>
                  </>
                ) : (
                  <Text className="text-zinc-900 font-bold">{formatINR(p.price)}</Text>
                )}
              </View>
            </View>

            {/* Add Button */}
            <Pressable
              onPress={() => handleAddToCart(p)}
              className={`rounded-lg py-2 items-center flex-row justify-center ${isOutOfStock ? 'bg-gray-400' : 'bg-[#ad3132]'}`}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              disabled={isOutOfStock}
            >
              <Ionicons name={isOutOfStock ? 'close-circle' : 'add'} size={16} color="#fff" />
              <Text className="text-white text-xs font-semibold ml-1">{isOutOfStock ? 'Out of Stock' : 'Add to Bag'}</Text>
            </Pressable>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-zinc-50">
      <MobileHeader
        title="Search"
        showBack
        hideSearchIcon
        onBack={() => {
          if (navigation && typeof (navigation as any).goBack === 'function') {
            (navigation as any).goBack();
          }
        }}
      />

      <View className="px-4 pt-4 flex-1">
        {renderSearchInput()}

        {trimmed.length <= 2 ? (
          <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
            {renderRecentSearches()}
            {renderTrendingSearches()}
            
            {/* Popular Categories */}
            <View className="mt-6 mb-4">
              <Text className="text-zinc-900 font-semibold text-base mb-3">Popular Categories</Text>
              <View className="flex-row flex-wrap">
                {['Skincare', 'Hair Care', 'Body Care', 'Wellness', 'Gifts'].map((cat, idx) => (
                  <Pressable
                    key={idx}
                    onPress={() => {
                      if (navigation && typeof (navigation as any).navigate === 'function') {
                        (navigation as any).navigate('CategoryProducts', { slug: cat.toLowerCase().replace(' ', '-') });
                      }
                    }}
                    className="bg-white rounded-xl px-4 py-3 border border-zinc-200 mr-2 mb-2"
                  >
                    <Text className="text-zinc-700 text-sm font-medium">{cat}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </ScrollView>
        ) : isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#ad3132" />
            <Text className="text-zinc-500 text-sm mt-3">Searching...</Text>
          </View>
        ) : searchError ? (
          <View className="flex-1 items-center justify-center py-12">
            <Ionicons name="alert-circle-outline" size={40} color="#ef4444" />
            <Text className="text-zinc-900 font-semibold text-lg mt-4">Search failed</Text>
            <Text className="text-zinc-500 text-sm text-center px-8 mt-2">
              Something went wrong. Please try again with different keywords.
            </Text>
            <Pressable
              onPress={clearSearch}
              className="mt-4 bg-[#ad3132] px-6 py-3 rounded-full"
            >
              <Text className="text-white font-semibold">Clear Search</Text>
            </Pressable>
          </View>
        ) : results.length === 0 ? (
          renderEmptyState()
        ) : (
          <Animated.View style={{ opacity: fadeAnim, flex: 1 }}>
            <ScrollView className="mt-4 flex-1" showsVerticalScrollIndicator={false}>
              {/* Results count */}
              <Text className="text-zinc-500 text-sm mb-3">
                Found {results.length} product{results.length !== 1 ? 's' : ''} for "{trimmed}"
              </Text>
              
              {results.slice(0, 15).map(renderProductCard)}
              
              {results.length > 0 && (
                <Pressable
                  onPress={handleViewAll}
                  className="mt-4 mb-6 bg-[#ad3132] py-4 rounded-2xl items-center justify-center flex-row"
                >
                  <Text className="text-white font-semibold">View All Products</Text>
                  <Ionicons name="arrow-forward" size={16} color="#fff" style={{ marginLeft: 8 }} />
                </Pressable>
              )}
            </ScrollView>
          </Animated.View>
        )}
      </View>
    </SafeAreaView>
  );
}
