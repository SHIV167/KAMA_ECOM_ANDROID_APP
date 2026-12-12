import React, { useEffect, useMemo } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation, useRoute } from '@react-navigation/native';
import { apiRequest } from '../lib/api';
import MobileHeader from '../components/MobileHeader';
import GreenBoxBlogSlider from '../components/GreenBoxBlogSlider';

type Category = {
  id?: string;
  _id?: string;
  name: string;
  slug: string;
  imageUrl?: string;
  mobileImageUrl?: string;
  description?: string;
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
  stock?: number;
};

type ProductsResponse = {
  products?: Product[];
  data?: Product[];
};

type RouteParams = {
  slug: string;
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

export default function CategoryProductsScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { slug } = (route.params || {}) as RouteParams;

  const { data: category, isLoading: isCategoryLoading } = useQuery<Category>({
    queryKey: [`/api/categories/${slug}`],
    queryFn: async () => apiRequest<Category>('GET', `/api/categories/${slug}`, undefined, { auth: false }),
    enabled: Boolean(slug),
  });

  const categoryId = category?.id || (category as any)?._id;

  const { data: productsResp, isLoading: isProductsLoading } = useQuery<ProductsResponse>({
    queryKey: ['/api/products', categoryId],
    queryFn: async () => apiRequest<ProductsResponse>('GET', `/api/products?categoryId=${categoryId}`, undefined, { auth: false }),
    enabled: Boolean(categoryId),
  });

  const products = useMemo(() => {
    return (productsResp?.products ?? productsResp?.data ?? []) as Product[];
  }, [productsResp]);

  useEffect(() => {
    navigation.setOptions({
      header: () => <MobileHeader title={category?.name || 'Category'} showBack={true} />,
    });
  }, [navigation, category]);

  const bannerSrc = useMemo(() => {
    return toAbsoluteUrl(category?.mobileImageUrl || category?.imageUrl);
  }, [category]);

  return (
    <View className="flex-1 bg-white">
      <FlatList
        data={products}
        keyExtractor={(p) => p._id || p.id || p.slug}
        numColumns={2}
        contentContainerStyle={{ paddingBottom: 160 }}
        ListHeaderComponent={
          <View>
            {bannerSrc ? (
              <Image 
                source={{ uri: bannerSrc }} 
                style={{ width: '100%', height: 200 }} 
                resizeMode="cover" 
              />
            ) : null}
            <View className="px-4 py-4 border-b border-zinc-100">
              <Text className="text-2xl font-bold text-zinc-900">{category?.name || 'Category'}</Text>
              {category?.description ? (
                <Text className="text-sm text-zinc-500 mt-1">{category.description}</Text>
              ) : (
                <Text className="text-sm text-zinc-500 mt-1">{slug}</Text>
              )}
            </View>
          </View>
        }
        ListFooterComponent={
          <View>
            <GreenBoxBlogSlider />
            <View style={{ height: 24 }} />
          </View>
        }
        columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
        renderItem={({ item }) => {
            const src = toAbsoluteUrl(item.imageUrl || item.images?.[0]);
            const priceText = formatINR(item.discountedPrice ?? item.price);
            const originalText = item.discountedPrice ? formatINR(item.price) : '';
            const isOutOfStock = item.stock !== undefined && item.stock <= 0;

            return (
              <Pressable
                onPress={() => {
                  const navId = item.slug || item._id || item.id;
                  if (navId) {
                    navigation.navigate('ProductDetails', { idOrSlug: String(navId) });
                  }
                }}
                className="flex-1 mb-4"
              >
                <View className="rounded-2xl overflow-hidden border border-zinc-200 bg-white">
                  <View className="bg-zinc-100 relative">
                    {src ? (
                      <Image source={{ uri: src }} style={{ width: '100%', height: 160 }} resizeMode="cover" />
                    ) : (
                      <View style={{ width: '100%', height: 160 }} />
                    )}
                    {isOutOfStock && (
                      <View className="absolute top-2 right-2 bg-gray-500 px-2 py-1 rounded">
                        <Text className="text-white text-[10px] font-bold">OUT OF STOCK</Text>
                      </View>
                    )}
                  </View>
                  <View className="p-3">
                    <Text className="text-sm font-semibold text-zinc-900" numberOfLines={2}>
                      {item.name}
                    </Text>
                    <View className="flex-row items-center mt-2">
                      <Text className="text-sm font-bold text-zinc-900">{priceText}</Text>
                      {originalText ? (
                        <Text className="text-xs text-zinc-500 ml-2 line-through">{originalText}</Text>
                      ) : null}
                    </View>
                  </View>
                </View>
              </Pressable>
            );
          }}
        />
    </View>
  );
}
