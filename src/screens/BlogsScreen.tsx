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
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { ScrollView } from '../components/UniversalScrollView';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import MobileHeader from '../components/MobileHeader';
import { useResponsive } from '../hooks/useResponsive';

type Blog = {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  imageUrl?: string;
  publishedAt: string;
  category?: string;
  author?: string;
  authorImage?: string;
};

type BlogBanner = {
  id?: string;
  _id?: string;
  title: string;
  subtitle?: string;
  desktopImageUrl?: string;
  mobileImageUrl?: string;
  imageUrl?: string;
  localMobileUrl?: string;
  localDesktopUrl?: string;
  alt?: string;
  linkUrl?: string;
  enabled?: boolean;
  position?: number;
};

type BannerItem = {
  key: string;
  imageUrl?: string;
  alt?: string;
  linkUrl?: string;
};

function toAbsoluteUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = String(url).trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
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
  const base = rawBase === undefined || rawBase === null ? undefined : String(rawBase).replace(/\/+$/, '');
  if (!base) return trimmed;
  return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export default function BlogsScreen() {
  const navigation = useNavigation<any>();
  const { isTablet, contentWidth } = useResponsive();

  const screenWidth = Dimensions.get('window').width;
  const BANNER_HEIGHT = 520;
  const bannerRef = useRef<FlatList<BannerItem>>(null);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [newsletterEmail, setNewsletterEmail] = useState('');

  const { data: blogs = [], isLoading } = useQuery<Blog[]>({
    queryKey: ['/api/blogs'],
    queryFn: async () => {
      const res = await apiRequest<unknown>('GET', '/api/blogs', undefined, { auth: false });
      if (Array.isArray(res)) return res as Blog[];
      const wrapped = (res as any)?.blogs || (res as any)?.data || (res as any)?.items;
      return Array.isArray(wrapped) ? (wrapped as Blog[]) : [];
    },
  });

  const { data: blogBanners = [] } = useQuery<BlogBanner[]>({
    queryKey: ['/api/banners/blog/enabled'],
    queryFn: async () => {
      const res = await apiRequest<unknown>('GET', '/api/banners/blog/enabled', undefined, { auth: false });
      if (Array.isArray(res)) return res as BlogBanner[];
      const wrapped = (res as any)?.banners || (res as any)?.data || (res as any)?.items;
      return Array.isArray(wrapped) ? (wrapped as BlogBanner[]) : [];
    },
    staleTime: 60000,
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

  const bannerItems = useMemo<BannerItem[]>(() => {
    const sorted = [...(blogBanners || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    return sorted
      .map((b) => {
        const src = b.mobileImageUrl || b.imageUrl || b.desktopImageUrl;
        const local = b.localMobileUrl || b.localDesktopUrl;
        const absoluteUrl = toAbsoluteUrl(src || local || '/uploads/banners/placeholder-mobile.jpg');
        return {
          key: String(b.id || b._id || b.position || Math.random()),
          imageUrl: absoluteUrl,
          alt: b.alt || b.title,
          linkUrl: b.linkUrl,
        };
      })
      .filter((x) => Boolean(x.imageUrl));
  }, [blogBanners]);

  useEffect(() => {
    if (bannerItems.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIndex((prev) => {
        const next = (prev + 1) % bannerItems.length;
        bannerRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [bannerItems.length]);

  const hasContent = !isLoading;
  const latestPost = hasContent ? displayBlogs[0] : undefined;
  const recentPosts = hasContent ? displayBlogs.slice(0, 4) : [];

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-white">
      <MobileHeader title="Blogs" />
      {isLoading ? (
        <View className="flex-1 bg-white items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : hasContent ? (
      <React.Fragment>
      <ScrollView
        className="flex-1 bg-white"
        contentContainerStyle={{
          paddingBottom: 224,
          ...(isTablet ? { maxWidth: contentWidth, alignSelf: 'center', width: '100%' } : {}),
        }}
      >
        {/* Banner Slider — same dimensions as HomeScreen hero */}
        <View style={{ height: BANNER_HEIGHT + 28 }}>
          <FlatList
            ref={bannerRef}
            data={bannerItems}
            keyExtractor={(b) => b.key}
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
              return (
                <Pressable
                  onPress={() => {
                    if (item.linkUrl) {
                      // If linkUrl looks like a blog slug, navigate natively
                      const slugMatch = item.linkUrl.match(/\/blogs?\/([a-zA-Z0-9-]+)$/);
                      if (slugMatch) {
                        navigation.navigate('BlogDetails', { slug: slugMatch[1] });
                      } else {
                        // External URL — open in system browser for better UX
                        Linking.openURL(item.linkUrl);
                      }
                    }
                  }}
                  style={{ width: screenWidth, height: BANNER_HEIGHT }}
                >
                  {item.imageUrl ? (
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={{ width: screenWidth, height: BANNER_HEIGHT }}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={{ width: screenWidth, height: BANNER_HEIGHT }} className="bg-zinc-100 items-center justify-center">
                      <Ionicons name="image-outline" size={40} color="#d4d4d8" />
                    </View>
                  )}
                </Pressable>
              );
            }}
          />

          <View className="flex-row justify-center mt-3">
            {bannerItems.map((b, idx) => (
              <View
                key={b.key}
                className={
                  idx === bannerIndex
                    ? 'w-2 h-2 rounded-full bg-[#A72B1D] mx-1'
                    : 'w-2 h-2 rounded-full bg-zinc-300 mx-1'
                }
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
            contentContainerStyle={{ paddingHorizontal: 16 }}
            ItemSeparatorComponent={() => <View className="w-2" />}
            renderItem={({ item }) => {
              const active = item === selectedCategory;
              return (
                <Pressable
                  onPress={() => setSelectedCategory(item)}
                  className={`px-4 py-2 rounded-full border ${active ? 'bg-black border-black' : 'bg-white border-zinc-200'}`}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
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
          <View className="mt-4">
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
    </React.Fragment>
      ) : null}
    </SafeAreaView>
  );
}
