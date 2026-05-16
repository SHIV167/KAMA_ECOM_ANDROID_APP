import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Dimensions, FlatList, Image, Pressable, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { apiRequest } from '../lib/api';

type Blog = {
  _id: string;
  title: string;
  slug: string;
  summary?: string;
  content?: string;
  imageUrl?: string;
  localImageUrl?: string;
  category?: string;
  publishedAt?: string;
  author?: string;
  authorImage?: string;
};

type Slide = {
  key: string;
  slug: string;
  title: string;
  desc: string;
  meta: string;
  imageUrl?: string;
};

function toAbsoluteUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = String(url).trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
  if (!base) return trimmed;
  return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

function estimateReadMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.ceil(words / 200);
  return Math.max(1, mins);
}

function toDateString(iso?: string): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function GreenBoxBlogSlider() {
  const navigation = useNavigation<any>();
  const screenWidth = Dimensions.get('window').width;
  const listRef = useRef<FlatList<Slide>>(null);
  const [index, setIndex] = useState(0);

  const { data: blogs = [], isLoading } = useQuery<Blog[]>({
    queryKey: ['/api/blogs'],
    queryFn: async () => apiRequest<Blog[]>('GET', '/api/blogs', undefined, { auth: false }),
    staleTime: 60000,
  });

  const slides = useMemo<Slide[]>(() => {
    return (blogs || [])
      .filter((b) => !!b && !!b.slug)
      .slice(0, 8)
      .map((b) => {
        const category = (b.category || 'Blog').toUpperCase();
        const date = toDateString(b.publishedAt);
        const sourceText = (b.content || b.summary || '').toString();
        const mins = estimateReadMinutes(sourceText || b.title);
        const meta = [category, date, `${mins} MIN READ`].filter(Boolean).join(' | ');
        const descRaw = (b.summary || '').toString();
        const desc = descRaw.length > 140 ? `${descRaw.slice(0, 140)}...` : descRaw;
        return {
          key: String(b._id || b.slug),
          slug: b.slug,
          title: b.title,
          desc,
          meta,
          imageUrl: toAbsoluteUrl(b.imageUrl || b.localImageUrl || '/uploads/blog/placeholder.jpg'),
        };
      });
  }, [blogs]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const t = setInterval(() => {
      setIndex((prev) => {
        const next = (prev + 1) % slides.length;
        listRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 5000);

    return () => clearInterval(t);
  }, [slides.length]);

  const onMomentumEnd = (e: any) => {
    const x = e?.nativeEvent?.contentOffset?.x ?? 0;
    const idx = Math.round(x / screenWidth);
    if (!Number.isNaN(idx)) setIndex(idx);
  };

  if (isLoading) {
    return (
      <View className="mx-4 mt-8 rounded-2xl border border-zinc-100 bg-white" style={{ padding: 16 }}>
        <View className="items-center justify-center" style={{ height: 160 }}>
          <ActivityIndicator />
        </View>
      </View>
    );
  }

  if (!slides || slides.length === 0) return null;

  return (
    <View className="mt-8">
      <View className="px-4 flex-row items-center justify-between">
        <Text className="text-lg font-semibold text-zinc-900">Featured Articles</Text>
        <Pressable onPress={() => navigation.navigate('Blogs')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text className="text-sm font-semibold text-red-700">View all</Text>
        </Pressable>
      </View>

      <View className="mt-4">
        <FlatList
          ref={listRef}
          data={slides}
          keyExtractor={(s) => s.key}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onMomentumEnd}
          onScrollToIndexFailed={() => {}}
          getItemLayout={(_, i) => ({ length: screenWidth, offset: screenWidth * i, index: i })}
          renderItem={({ item }) => {
            return (
              <View style={{ width: screenWidth, paddingHorizontal: 16 }}>
                <Pressable
                  onPress={() => navigation.navigate('BlogDetails', { slug: item.slug })}
                  className="rounded-3xl overflow-hidden"
                  style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#e4e4e7' }}
                >
                  {item.imageUrl ? (
                    <Image source={{ uri: item.imageUrl }} style={{ width: '100%', height: 200 }} resizeMode="cover" />
                  ) : (
                    <View style={{ width: '100%', height: 200 }} />
                  )}
                  <View style={{ padding: 16 }}>
                    <Text className="text-[11px] font-semibold text-zinc-500" numberOfLines={1}>
                      {item.meta}
                    </Text>
                    <Text className="text-lg font-bold text-zinc-900 mt-2" numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Text className="text-sm text-zinc-600 mt-2" numberOfLines={3}>
                      {item.desc}
                    </Text>
                    <View className="mt-4 self-start bg-zinc-900 rounded-xl px-4 py-2">
                      <Text className="text-white font-semibold">Read Article</Text>
                    </View>
                  </View>
                </Pressable>
              </View>
            );
          }}
        />

        <View className="flex-row justify-center mt-3">
          {slides.map((s, idx) => (
            <View
              key={s.key}
              className={idx === index ? 'w-6 h-2 rounded-full bg-red-700 mx-1' : 'w-2 h-2 rounded-full bg-zinc-300 mx-1'}
            />
          ))}
        </View>
      </View>
    </View>
  );
}
