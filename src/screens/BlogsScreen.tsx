import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ScrollView } from '../components/UniversalScrollView';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { apiRequest } from '../lib/api';

type Blog = {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  imageUrl?: string;
  publishedAt: string;
  category?: string;
};

type BlogBanner = {
  id: string;
  imageUrl: string;
  title: string;
  category?: string;
};

function toAbsoluteUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

export default function BlogsScreen() {
  const navigation = useNavigation<any>();

  const screenWidth = Dimensions.get('window').width;
  const bannerRef = useRef<FlatList<BlogBanner>>(null);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [newsletterEmail, setNewsletterEmail] = useState('');

  const { data: blogs = [], isLoading } = useQuery<Blog[]>({
    queryKey: ['/api/blogs'],
    queryFn: async () => apiRequest<Blog[]>('GET', '/api/blogs', undefined, { auth: false }),
  });

  const sampleBlogs: Blog[] = useMemo(
    () => [
      {
        _id: '1',
        title: 'Kumkumadi Serum: Your glow boosting serum in a Bottle',
        slug: 'kumkumadi-serum-glow-boosting',
        publishedAt: new Date('2025-05-20').toISOString(),
        summary:
          'Glowing skin is a universal beauty goal, yet achieving it often feels challenging. Modern skincare routines are filled with countless [...]',
        imageUrl: '/uploads/blog/kumkumadi-serum.jpg',
        category: 'Skincare',
      },
      {
        _id: '2',
        title: 'Brighten Eyes, Naturally: Meet the Kumkumadi Eye Serum',
        slug: 'brighten-eyes-naturally-kumkumadi-eye-serum',
        publishedAt: new Date('2025-05-18').toISOString(),
        summary:
          'The skin around our eyes is the most delicate and thinnest on the face, making it more prone to signs [...]',
        imageUrl: '/uploads/blog/kumkumadi-eye-serum.jpg',
        category: 'Ayurveda',
      },
      {
        _id: '3',
        title: 'How To Use Henna and Indigo Powder As Natural Hair Dye?',
        slug: 'how-to-use-henna-indigo-natural-hair-dye',
        publishedAt: new Date('2025-05-15').toISOString(),
        summary:
          'Henna hair dye is the most common way to color grey hair and has become a part of the hair care routine of many people. However, many people do not know the correct way to use it. To help you [...]',
        imageUrl: '/uploads/blog/henna-indigo-natural-hair-dye.jpg',
        category: 'Natural Remedies',
      },
      {
        _id: '4',
        title: 'Aloe, Shea, Tea Tree - Top 10 Natural Anti-Acne Ingredients',
        slug: 'natural-anti-acne-ingredients',
        publishedAt: new Date('2025-05-12').toISOString(),
        summary: 'Discover the top natural ingredients to fight acne effectively.',
        imageUrl: '/uploads/blog/anti-acne.jpg',
        category: 'Skincare',
      },
    ],
    []
  );

  const displayBlogs = blogs.length > 0 ? blogs : sampleBlogs;

  const categories = useMemo(
    () => ['All', 'Skincare', 'Hair Care', 'Wellness', 'Ayurveda', 'Natural Remedies', 'Product Guides'],
    []
  );

  const filteredBlogs = useMemo(() => {
    if (selectedCategory === 'All') return displayBlogs;
    return displayBlogs.filter((b) => String(b.category || '').toLowerCase() === selectedCategory.toLowerCase());
  }, [displayBlogs, selectedCategory]);

  const banners: BlogBanner[] = useMemo(
    () => [
      {
        id: '1',
        imageUrl: '/uploads/banners/blog-banner1-mobile.jpg',
        title: 'Ayurvedic Skin Care Blog',
        category: 'Skincare',
      },
      {
        id: '2',
        imageUrl: '/uploads/banners/blog-banner2-mobile.jpg',
        title: 'Hair Care Wisdom',
        category: 'Hair Care',
      },
      {
        id: '3',
        imageUrl: '/uploads/banners/blog-banner3-mobile.jpg',
        title: 'Wellness Tips & Tricks',
        category: 'Wellness',
      },
    ],
    []
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setBannerIndex((prev) => {
        const next = (prev + 1) % banners.length;
        bannerRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [banners.length]);

  if (isLoading) {
    return (
      <View className="flex-1 bg-white items-center justify-center">
        <ActivityIndicator />
      </View>
    );
  }

  const latestPost = displayBlogs[0];
  const recentPosts = displayBlogs.slice(0, 4);

  return (
    <ScrollView className="flex-1 bg-white" contentContainerClassName="pb-56">
      <View className="bg-[#f8f4ea]">
        <FlatList
          ref={bannerRef}
          data={banners}
          keyExtractor={(b) => b.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScrollToIndexFailed={() => {}}
          getItemLayout={(_, index) => ({ length: screenWidth, offset: screenWidth * index, index })}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round((e.nativeEvent.contentOffset.x || 0) / screenWidth);
            setBannerIndex(idx);
          }}
          renderItem={({ item }) => {
            const src = toAbsoluteUrl(item.imageUrl || '/uploads/banners/placeholder.jpg');
            return (
              <Pressable
                onPress={() => {
                  if (item.category) setSelectedCategory(item.category);
                }}
                style={{ width: screenWidth }}
              >
                {src ? (
                  <Image source={{ uri: src }} style={{ width: '100%', height: 220 }} resizeMode="cover" />
                ) : (
                  <View style={{ width: '100%', height: 220 }} />
                )}
              </Pressable>
            );
          }}
        />

        <View className="absolute bottom-4 left-0 right-0 flex-row justify-center">
          {banners.map((b, idx) => (
            <View
              key={b.id}
              className={`mx-1 h-2 w-2 rounded-full ${idx === bannerIndex ? 'bg-red-700' : 'bg-white/70'}`}
            />
          ))}
        </View>
      </View>

      <View className="px-4 pt-6">
        <Text className="text-3xl font-semibold text-zinc-900">Top Blogs</Text>
      </View>

      <View className="mt-4">
        <FlatList
          data={categories}
          keyExtractor={(c) => c}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="px-4"
          ItemSeparatorComponent={() => <View className="w-2" />}
          renderItem={({ item }) => {
            const active = item === selectedCategory;
            return (
              <Pressable
                onPress={() => setSelectedCategory(item)}
                className={`px-4 py-2 rounded-full border ${active ? 'bg-black border-black' : 'bg-white border-zinc-200'}`}
                hitSlop={10}
              >
                <Text className={`${active ? 'text-white' : 'text-zinc-900'} font-semibold text-xs`}>{item}</Text>
              </Pressable>
            );
          }}
        />
      </View>

      <View className="px-4 mt-6">
        <View className="gap-5">
          {filteredBlogs.map((blog) => {
            const src = toAbsoluteUrl(blog.imageUrl || '/uploads/blog/placeholder.jpg');
            return (
              <Pressable
                key={blog._id || blog.slug}
                onPress={() => navigation.navigate('BlogDetails', { slug: blog.slug })}
                className="rounded-2xl border border-zinc-200 bg-white overflow-hidden"
              >
                <View className="flex-row">
                  <View className="flex-1 p-4">
                    <Text className="text-lg font-semibold text-zinc-900" numberOfLines={3}>
                      {blog.title}
                    </Text>
                    <Text className="text-zinc-600 text-sm mt-2" numberOfLines={3}>
                      {blog.summary?.length > 120 ? `${blog.summary.substring(0, 120)} [...]` : blog.summary}
                    </Text>
                    <Text className="text-zinc-900 font-semibold text-sm mt-3">Read more</Text>
                  </View>

                  <View className="w-36 bg-zinc-100">
                    {src ? (
                      <Image source={{ uri: src }} style={{ width: '100%', height: 140 }} resizeMode="cover" />
                    ) : (
                      <View style={{ width: '100%', height: 140 }} />
                    )}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="px-4 mt-10">
        <Text className="text-xl font-semibold text-zinc-900">Recent Posts</Text>
        <View className="mt-4 gap-3">
          {recentPosts.map((blog) => {
            const src = toAbsoluteUrl(blog.imageUrl || '/uploads/blog/placeholder.jpg');
            return (
              <Pressable
                key={`recent-${blog._id || blog.slug}`}
                onPress={() => navigation.navigate('BlogDetails', { slug: blog.slug })}
                className="flex-row items-center rounded-2xl border border-zinc-200 bg-white p-3"
              >
                <View className="h-14 w-14 rounded-xl bg-zinc-100 overflow-hidden">
                  {src ? <Image source={{ uri: src }} style={{ width: 56, height: 56 }} resizeMode="cover" /> : null}
                </View>
                <View className="flex-1 ml-3">
                  <Text className="text-zinc-900 font-semibold" numberOfLines={2}>
                    {blog.title}
                  </Text>
                  <Text className="text-zinc-500 text-xs mt-1">
                    {blog.publishedAt ? new Date(blog.publishedAt).toLocaleDateString() : ''}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {latestPost ? (
        <View className="mt-12">
          <View className="px-4">
            <Text className="text-2xl font-semibold text-zinc-900">Latest Post</Text>
          </View>

          <Pressable
            onPress={() => navigation.navigate('BlogDetails', { slug: latestPost.slug })}
            className="mt-4 mx-4 rounded-2xl overflow-hidden border border-zinc-200 bg-white"
          >
            {(() => {
              const src = toAbsoluteUrl(latestPost.imageUrl || '/uploads/blog/placeholder.jpg');
              return src ? (
                <Image source={{ uri: src }} style={{ width: '100%', height: 220 }} resizeMode="cover" />
              ) : (
                <View style={{ width: '100%', height: 220 }} />
              );
            })()}
            <View className="p-4">
              <Text className="text-zinc-900 font-semibold" numberOfLines={2}>
                {latestPost.title}
              </Text>
              <Text className="text-zinc-600 text-sm mt-2" numberOfLines={3}>
                {latestPost.summary}
              </Text>
              <Text className="text-zinc-900 font-semibold text-sm mt-3">Continue Reading</Text>
            </View>
          </Pressable>
        </View>
      ) : null}

      <View className="mt-12 mx-4 rounded-2xl bg-[#558076] p-6">
        <Text className="text-white text-xl font-semibold text-center">Join Our Newsletter</Text>
        <Text className="text-white/80 text-sm text-center mt-2">
          Subscribe to receive updates, access to exclusive deals, and more.
        </Text>
        <View className="mt-5">
          <TextInput
            value={newsletterEmail}
            onChangeText={setNewsletterEmail}
            placeholder="Enter your email"
            placeholderTextColor="#e5e7eb"
            keyboardType="email-address"
            autoCapitalize="none"
            className="bg-white rounded-xl px-4 py-3 text-zinc-900"
          />
          <Pressable className="mt-3 bg-black rounded-xl py-3 items-center">
            <Text className="text-white font-semibold">Subscribe</Text>
          </Pressable>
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
    </ScrollView>
  );
}
