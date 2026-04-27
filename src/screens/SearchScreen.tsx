import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useMemo, useState } from 'react';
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

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Enable LayoutAnimation for Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// Trending searches
const TRENDING_SEARCHES = ['Kumkumadi', 'Face Oil', 'Hair Care', 'Body Oil', 'Gift Set'];

type Product = {
  _id: string;
  id?: string;
  name: string;
  slug: string;
  imageUrl?: string;
  images?: string[];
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

function toAbsoluteUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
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
  const [isFocused, setIsFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(['Kumkumadi Oil', 'Face Cream', 'Hair Oil']);
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  const trimmed = query.trim();

  const { data, isLoading } = useQuery<ProductsResponse>({
    queryKey: ['products-search', trimmed],
    queryFn: async () => apiRequest<ProductsResponse>('GET', `/api/products?search=${encodeURIComponent(trimmed)}&page=1&limit=20`, undefined, { auth: false }),
    enabled: trimmed.length > 2,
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

    const img = toAbsoluteUrl(product.images?.[0] || product.imageUrl);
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

    Toast.show({
      type: 'success',
      text1: 'Added to Bag',
      text2: product.name,
      position: 'bottom',
      visibilityTime: 2000,
      autoHide: true,
      bottomOffset: 100,
    });
  };

  const handleSearch = (searchTerm: string) => {
    setQuery(searchTerm);
    if (searchTerm.trim() && !recentSearches.includes(searchTerm.trim())) {
      setRecentSearches(prev => [searchTerm.trim(), ...prev.slice(0, 4)]);
    }
  };

  const handleViewAll = () => {
    navigation.navigate('CategoryProducts', { slug: 'all' });
  };

  const renderSearchInput = () => (
    <View 
      className={`flex-row items-center rounded-2xl border bg-white px-4 py-3 ${isFocused ? 'border-[#558076] shadow-lg' : 'border-zinc-200'}`}
      style={{ shadowColor: isFocused ? '#558076' : 'transparent', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: isFocused ? 4 : 0 }}
    >
      <Ionicons name="search" size={20} color={isFocused ? '#558076' : '#9ca3af'} />
      <TextInput
        value={query}
        onChangeText={setQuery}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onSubmitEditing={() => handleSearch(query)}
        placeholder="Search products, categories..."
        placeholderTextColor="#9ca3af"
        autoCapitalize="none"
        autoCorrect={false}
        className="flex-1 text-zinc-900 ml-3 text-base"
        returnKeyType="search"
        style={{ paddingVertical: 4 }}
      />
      {query.length > 0 && (
        <Pressable onPress={() => setQuery('')} hitSlop={10}>
          <Ionicons name="close-circle" size={20} color="#9ca3af" />
        </Pressable>
      )}
    </View>
  );

  const renderRecentSearches = () => (
    <View className="mt-6">
      <View className="flex-row items-center justify-between mb-3">
        <Text className="text-zinc-900 font-semibold text-base">Recent Searches</Text>
        {recentSearches.length > 0 && (
          <Pressable onPress={() => setRecentSearches([])}>
            <Text className="text-[#558076] text-sm font-medium">Clear</Text>
          </Pressable>
        )}
      </View>
      {recentSearches.length > 0 ? (
        <View className="flex-row flex-wrap gap-2">
          {recentSearches.map((term, idx) => (
            <Pressable
              key={idx}
              onPress={() => handleSearch(term)}
              className="flex-row items-center bg-zinc-100 rounded-full px-3 py-2"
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
      <View className="flex-row flex-wrap gap-2">
        {TRENDING_SEARCHES.map((term, idx) => (
          <Pressable
            key={idx}
            onPress={() => handleSearch(term)}
            className="bg-gradient-to-r from-[#558076]/10 to-[#3d5c54]/10 rounded-full px-3 py-2 border border-[#558076]/20"
          >
            <View className="flex-row items-center">
              <Ionicons name="trending-up" size={14} color="#558076" />
              <Text className="text-[#558076] text-sm font-medium ml-1">{term}</Text>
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
        className="mt-4 bg-[#558076] px-6 py-3 rounded-full"
      >
        <Text className="text-white font-semibold">Browse All Products</Text>
      </Pressable>
    </View>
  );

  const renderProductCard = (p: Product) => {
    const src = toAbsoluteUrl(p.images?.[0] || p.imageUrl);
    const discountPercent = calculateDiscount(p.price, p.discountedPrice);
    const hasDiscount = !!discountPercent;
    const isOutOfStock = p.stock !== undefined && p.stock <= 0;

    return (
      <Pressable
        key={p._id || p.id || p.slug}
        onPress={() => {
          const navId = p.slug || p._id || p.id;
          if (navId) {
            navigation.navigate('ProductDetails', { idOrSlug: String(navId) });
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
              className={`rounded-lg py-2 items-center flex-row justify-center ${isOutOfStock ? 'bg-gray-400' : 'bg-[#558076]'}`}
              hitSlop={10}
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
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-zinc-50">
      <MobileHeader title="Search" showBack onBack={() => navigation.goBack()} />

      <View className="px-4 pt-4 flex-1">
        {renderSearchInput()}

        {trimmed.length <= 2 ? (
          <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
            {renderRecentSearches()}
            {renderTrendingSearches()}
            
            {/* Popular Categories */}
            <View className="mt-6 mb-4">
              <Text className="text-zinc-900 font-semibold text-base mb-3">Popular Categories</Text>
              <View className="flex-row flex-wrap gap-2">
                {['Skincare', 'Hair Care', 'Body Care', 'Wellness', 'Gifts'].map((cat, idx) => (
                  <Pressable
                    key={idx}
                    onPress={() => navigation.navigate('CategoryProducts', { slug: cat.toLowerCase().replace(' ', '-') })}
                    className="bg-white rounded-xl px-4 py-3 border border-zinc-200"
                  >
                    <Text className="text-zinc-700 text-sm font-medium">{cat}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </ScrollView>
        ) : isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#558076" />
            <Text className="text-zinc-500 text-sm mt-3">Searching...</Text>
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
                  className="mt-4 mb-6 bg-[#558076] py-4 rounded-2xl items-center justify-center flex-row"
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
