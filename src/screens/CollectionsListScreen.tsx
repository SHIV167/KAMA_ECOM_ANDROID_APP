import React from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { apiRequest } from '../lib/api';

type Collection = {
  id?: string;
  _id?: string;
  name: string;
  slug: string;
  description?: string;
};

export default function CollectionsListScreen() {
  const navigation = useNavigation<any>();

  const { data: collections = [], isLoading } = useQuery<Collection[]>({
    queryKey: ['/api/collections'],
    queryFn: async () => apiRequest<Collection[]>('GET', '/api/collections', undefined, { auth: false }),
  });

  return (
    <View className="flex-1 bg-white pt-14">
      <View className="px-4">
        <Text className="text-2xl font-bold text-zinc-900">Collections</Text>
        <Text className="text-zinc-600 mt-2">Browse collections</Text>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : (
        <FlatList
          data={collections}
          keyExtractor={(c) => String(c.slug || c.id || c._id)}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 160 }}
          ItemSeparatorComponent={() => <View className="h-3" />}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => navigation.navigate('CollectionProducts', { slug: item.slug })}
              className="rounded-2xl border border-zinc-200 bg-white p-4"
            >
              <Text className="text-base font-semibold text-zinc-900">{item.name}</Text>
              {item.description ? (
                <Text className="text-sm text-zinc-600 mt-2" numberOfLines={2}>
                  {item.description}
                </Text>
              ) : null}
              <Text className="text-xs text-zinc-500 mt-2">/{item.slug}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
