import React from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { apiRequest } from '../lib/api';
import MobileHeader from '../components/MobileHeader';

type Category = {
  id: string;
  _id?: string;
  name: string;
  slug: string;
  imageUrl?: string;
  mobileImageUrl?: string;
  desktopImageUrl?: string;
};

function toAbsoluteUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

export default function CategoriesScreen() {
  const navigation = useNavigation<any>();

  const { data: categories = [], isLoading } = useQuery<Category[]>({
    queryKey: ['/api/categories'],
    queryFn: async () => apiRequest<Category[]>('GET', '/api/categories', undefined, { auth: false }),
  });

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-white">
      <MobileHeader title="Categories" />

      <View className="flex-1 bg-white">
        <View className="px-4">
          <Text className="text-2xl font-bold text-zinc-900">Categories</Text>
          <Text className="text-zinc-600 mt-2">Browse by category</Text>
        </View>

        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator />
          </View>
        ) : (
          <FlatList
            data={categories}
            keyExtractor={(c) => c.id || c._id || c.slug}
            numColumns={2}
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 160 }}
            columnWrapperStyle={{ gap: 12 }}
            renderItem={({ item }) => {
              const src = toAbsoluteUrl(item.mobileImageUrl || item.imageUrl || item.desktopImageUrl);

              return (
                <Pressable
                  onPress={() => navigation.navigate('CategoryProducts', { slug: item.slug })}
                  className="flex-1 mb-4"
                >
                  <View className="rounded-2xl overflow-hidden bg-zinc-100">
                    {src ? (
                      <Image source={{ uri: src }} style={{ width: '100%', height: 160 }} resizeMode="cover" />
                    ) : (
                      <View style={{ width: '100%', height: 160 }} />
                    )}
                    <View className="absolute inset-0 bg-black/25 items-center justify-center px-3">
                      <Text className="text-white font-semibold uppercase tracking-wider text-sm text-center" numberOfLines={2}>
                        {item.name}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              );
            }}
          />
        )}
      </View>
    </SafeAreaView>
  );
 }
