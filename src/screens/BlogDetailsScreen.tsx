import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Dimensions, Image, Linking, Pressable, Share, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { ScrollView } from '../components/UniversalScrollView';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import MobileHeader from '../components/MobileHeader';
import { useResponsive } from '../hooks/useResponsive';

type Blog = {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  content?: string;
  imageUrl?: string;
  publishedAt: string;
  author?: string;
  authorImage?: string;
  authorBio?: string;
  relatedProducts?: string[];
};

type ProductItem = {
  _id: string;
  name: string;
  slug: string;
  price: number;
  images?: Array<{ cloud?: string; local?: string } | string>;
  imageUrl?: string | { cloud?: string; local?: string };
};

type RouteParams = {
  slug: string;
};

function stripHtml(html: string): string {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function headingId(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function decodeHtmlEntities(str: string): string {
  return String(str || '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&rsquo;/g, '\u2019')
    .replace(/&lsquo;/g, '\u2018')
    .replace(/&rdquo;/g, '\u201D')
    .replace(/&ldquo;/g, '\u201C')
    .replace(/&mdash;/g, '\u2014')
    .replace(/&ndash;/g, '\u2013')
    .replace(/&hellip;/g, '\u2026');
}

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

export default function BlogDetailsScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { isTablet, contentWidth } = useResponsive();
  const { slug } = (route.params || {}) as RouteParams;
  const screenWidth = Dimensions.get('window').width;

  const [liked, setLiked] = useState(false);
  const [helpful, setHelpful] = useState<'yes' | 'no' | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [sectionY, setSectionY] = useState<Record<string, number>>({});

  const { data: blog, isLoading, error } = useQuery<Blog>({
    queryKey: [`/api/blogs/${slug}`],
    queryFn: async () => apiRequest<Blog>('GET', `/api/blogs/${slug}`, undefined, { auth: false }),
    enabled: Boolean(slug),
  });

  // Fetch related products if available
  const { data: relatedProducts = [] } = useQuery<ProductItem[]>({
    queryKey: ['/api/products/related', blog?.relatedProducts],
    queryFn: async () => {
      if (!blog?.relatedProducts?.length) return [];
      const productIds = blog.relatedProducts.join(',');
      const res = await apiRequest<unknown>('GET', `/api/products/byIds?ids=${productIds}`, undefined, { auth: false });
      if (Array.isArray(res)) return res as ProductItem[];
      const wrapped = (res as any)?.products || (res as any)?.data || (res as any)?.items;
      return Array.isArray(wrapped) ? (wrapped as ProductItem[]) : [];
    },
    enabled: !!blog?.relatedProducts?.length,
  });

  const { data: allBlogs = [] } = useQuery<Blog[]>({
    queryKey: ['/api/blogs'],
    queryFn: async () => {
      const res = await apiRequest<unknown>('GET', '/api/blogs', undefined, { auth: false });
      if (Array.isArray(res)) return res as Blog[];
      const wrapped = (res as any)?.blogs || (res as any)?.data || (res as any)?.items;
      return Array.isArray(wrapped) ? (wrapped as Blog[]) : [];
    },
  });

  const blogTitle = blog?.title || '';
  const blogSummary = blog?.summary || '';
  const blogContent = blog?.content || '';
  const blogAuthor = blog?.author || 'Admin';
  const blogAuthorImage = blog?.authorImage;
  const blogAuthorBio = blog?.authorBio;
  const blogPublishedAt = blog?.publishedAt || '';

  const hero = useMemo(() => toAbsoluteUrl(blog?.imageUrl || '/uploads/blog-default-banner.jpg'), [blog?.imageUrl]);
  const dateText = useMemo(() => (blogPublishedAt ? new Date(blogPublishedAt).toLocaleDateString() : ''), [blogPublishedAt]);

  const contentBlocks = useMemo(() => {
    const rawHtml = String(blogContent || '');
    if (!rawHtml && !blogSummary) {
      return { blocks: [] as any[], highlights: [] as { id: string; text: string }[] };
    }

    // If no content but summary exists, show summary
    if (!rawHtml) {
      const s = [{ type: 'text' as const, text: decodeHtmlEntities(stripHtml(blogSummary)) }];
      return { blocks: s, highlights: [] as { id: string; text: string }[] };
    }

    // Enhanced regex: match h2, h3, p, ul, ol, blockquote, img tags separately
    const regex = /<(h[1-6])[^>]*>([\s\S]*?)<\/\1>|<(p)>[\s\S]*?<\/\3>|<(ul|ol)>[\s\S]*?<\/\4>|<blockquote[^>]*>[\s\S]*?<\/blockquote>|<img\b[^>]*>/gi;

    const blocks: Array<
      | { type: 'text'; text: string }
      | { type: 'heading'; id: string; text: string }
      | { type: 'image'; url: string; alt?: string }
      | { type: 'list'; ordered: boolean; items: string[] }
      | { type: 'quote'; text: string }
    > = [];
    const highlights: { id: string; text: string }[] = [];

    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(rawHtml))) {
      const start = match.index;
      const end = regex.lastIndex;
      const before = stripHtml(rawHtml.slice(lastIndex, start));
      if (before && before.trim()) blocks.push({ type: 'text', text: decodeHtmlEntities(before.trim()) });

      const fullMatch = match[0] || '';
      const headingTag = String(match[1] || '').toLowerCase();
      const isParagraph = Boolean(match[3]);
      const listTag = String(match[4] || '').toLowerCase();

      if (headingTag && headingTag.match(/^h[1-6]$/)) {
        const hText = decodeHtmlEntities(stripHtml(match[2] || ''));
        if (hText.trim()) {
          const id = headingId(hText);
          blocks.push({ type: 'heading', id, text: hText.trim() });
          highlights.push({ id, text: hText.trim() });
        }
      } else if (isParagraph) {
        const pText = decodeHtmlEntities(stripHtml(fullMatch));
        if (pText.trim()) blocks.push({ type: 'text', text: pText.trim() });
      } else if (listTag === 'ul' || listTag === 'ol') {
        const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
        const items: string[] = [];
        let liMatch: RegExpExecArray | null;
        while ((liMatch = liRegex.exec(fullMatch))) {
          const t = decodeHtmlEntities(stripHtml(liMatch[1] || '')).trim();
          if (t) items.push(t);
        }
        if (items.length > 0) blocks.push({ type: 'list', ordered: listTag === 'ol', items });
      } else if (fullMatch.toLowerCase().startsWith('<blockquote')) {
        const qText = decodeHtmlEntities(stripHtml(fullMatch)).trim();
        if (qText) blocks.push({ type: 'quote', text: qText });
      } else if (fullMatch.toLowerCase().startsWith('<img')) {
        const srcMatch = /src\s*=\s*["']([^"']+)["']/i.exec(fullMatch);
        const altMatch = /alt\s*=\s*["']([^"']+)["']/i.exec(fullMatch);
        const src = toAbsoluteUrl(srcMatch?.[1]);
        if (src) blocks.push({ type: 'image', url: src, alt: altMatch?.[1] });
      }
      lastIndex = end;
    }

    const after = stripHtml(rawHtml.slice(lastIndex));
    if (after && after.trim()) blocks.push({ type: 'text', text: decodeHtmlEntities(after.trim()) });

    return { blocks, highlights };
  }, [blogContent, blogSummary]);

  const readTimeText = useMemo(() => {
    const raw = String(blogContent || blogSummary || '');
    const text = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const words = text ? text.split(' ').length : 0;
    const mins = Math.max(1, Math.round(words / 200));
    return `${mins} min read`;
  }, [blogContent, blogSummary]);

  const breadcrumb = useMemo(() => {
    const t = (blogTitle || '').trim();
    if (!t) return 'HOME  >  BLOG';
    const short = t.length > 26 ? `${t.slice(0, 26)}...` : t;
    return `HOME  >  BLOG  >  ${short.toUpperCase()}`;
  }, [blogTitle]);

  const shareUrl = useMemo(() => {
    const envBase = process.env.EXPO_PUBLIC_API_URL;
    const extraBase =
      (Constants.expoConfig as any)?.extra?.EXPO_PUBLIC_API_URL ||
      (Constants.expoConfig as any)?.extra?.apiUrl ||
      (Constants.manifest as any)?.extra?.EXPO_PUBLIC_API_URL ||
      (Constants.manifest as any)?.extra?.apiUrl;
    const rawBase = envBase || extraBase;
    const base = rawBase === undefined || rawBase === null ? undefined : String(rawBase).replace(/\/+$/, '');
    if (!base) return '';
    return `${base}/blogs/${encodeURIComponent(String(slug))}`;
  }, [slug]);

  const bottomShareLinks = useMemo(() => {
    const url = encodeURIComponent(shareUrl);
    return [
      { name: 'Facebook', icon: 'logo-facebook' as const, color: '#3b5998', url: `https://www.facebook.com/sharer/sharer.php?u=${url}` },
      { name: 'Twitter', icon: 'logo-twitter' as const, color: '#1da1f2', url: `https://twitter.com/intent/tweet?url=${url}` },
      { name: 'Pinterest', icon: 'logo-pinterest' as const, color: '#bd081c', url: `https://pinterest.com/pin/create/button/?url=${url}` },
      { name: 'Email', icon: 'mail-outline' as const, color: '#52525b', url: `mailto:?subject=${encodeURIComponent(blogTitle)}&body=${url}` },
      { name: 'LinkedIn', icon: 'logo-linkedin' as const, color: '#0077b5', url: `https://www.linkedin.com/shareArticle?mini=true&url=${url}` },
    ];
  }, [blogTitle, shareUrl]);

  const relatedBlogs = useMemo(() => allBlogs.filter((b) => b.slug !== slug).slice(0, 10), [allBlogs, slug]);

  const isLoadingState = !!isLoading;
  const isErrorState = !isLoadingState && (!blog || error);
  const hasContent = !isLoadingState && !isErrorState;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-white">
      {isLoadingState ? (
        <View className="flex-1 bg-white items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : isErrorState ? (
        <View className="flex-1 bg-white pt-16 px-6">
          <Text className="text-xl font-semibold text-zinc-900">Blog not found</Text>
          <Text className="text-zinc-600 mt-2">{String((error as any)?.message || '')}</Text>
        </View>
      ) : hasContent ? (
      <React.Fragment>
      <MobileHeader title="Blog" showBack onBack={() => navigation.goBack()} />
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: 160,
          ...(isTablet ? { maxWidth: contentWidth, alignSelf: 'center', width: '100%' } : {}),
        }}
      >
        <View className="bg-white">
          {hero ? (
            <Image source={{ uri: hero }} style={{ width: '100%', height: 260 }} resizeMode="cover" />
          ) : (
            <View style={{ width: '100%', height: 260 }} className="bg-zinc-100" />
          )}
        </View>

        <View className="px-4" style={{ marginTop: -44 }}>
          <View className="bg-white rounded-2xl border border-zinc-200 p-4" style={{ shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 2 }}>
            <View className="flex-row items-center flex-wrap" style={{ columnGap: 6, rowGap: 4 }}>
              <Pressable
                onPress={() => navigation.navigate('Main', { screen: 'Blogs' })}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text className="text-[10px] text-zinc-500" style={{ letterSpacing: 1 }}>
                  HOME
                </Text>
              </Pressable>
              <Text className="text-[10px] text-zinc-500" style={{ letterSpacing: 1 }}>
                {'>'}
              </Text>
              <Pressable
                onPress={() => navigation.navigate('Main', { screen: 'Blogs' })}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text className="text-[10px] text-zinc-500" style={{ letterSpacing: 1 }}>
                  BLOG
                </Text>
              </Pressable>
              <Text className="text-[10px] text-zinc-500" style={{ letterSpacing: 1 }}>
                {'>'}
              </Text>
              <Text className="text-[10px] text-zinc-500" style={{ letterSpacing: 1 }} numberOfLines={1}>
                {(blogTitle || '').trim().length > 26 ? `${(blogTitle || '').trim().slice(0, 26)}...`.toUpperCase() : (blogTitle || '').trim().toUpperCase()}
              </Text>
            </View>

            <Text className="text-xl font-extrabold text-zinc-900 mt-3" style={{ lineHeight: 26 }}>
              {blogTitle}
            </Text>

            <View className="flex-row items-center justify-between mt-3">
              <View>
                <Text className="text-xs text-zinc-500">Authored by</Text>
                <Text className="text-xs text-zinc-900 font-semibold">{blogAuthor}</Text>
              </View>

              <View>
                <Text className="text-xs text-zinc-500">{dateText}</Text>
                <Text className="text-xs text-orange-600 font-semibold">{readTimeText}</Text>
              </View>
            </View>

            <View className="flex-row items-center mt-4">
              <Pressable onPress={() => setLiked((v) => !v)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} className="flex-row items-center">
                <Ionicons name={liked ? 'heart' : 'heart-outline'} size={18} color={liked ? '#dc2626' : '#111'} />
                <Text className="text-xs text-zinc-600 ml-2">Like</Text>
              </Pressable>

              <Pressable
                onPress={() => Share.share({ message: blog!.title })}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                className="flex-row items-center ml-6"
              >
                <Ionicons name="share-social-outline" size={18} color="#111" />
                <Text className="text-xs text-zinc-600 ml-2">Share</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {contentBlocks.highlights.length > 0 ? (
          <View className="mt-6 px-4">
            <View className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
              <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
                <Text className="text-sm font-semibold text-zinc-900">Highlights</Text>
              </View>
              <View className="px-4 py-3">
                {contentBlocks.highlights.slice(0, 10).map((h) => (
                  <Pressable
                    key={h.id}
                    onPress={() => {
                      const y = sectionY[h.id];
                      if (typeof y === 'number') {
                        scrollRef.current?.scrollTo({ y: Math.max(0, y - 90), animated: true });
                      }
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    className="py-3 border-b border-zinc-100"
                  >
                    <Text className="text-sm text-zinc-700" numberOfLines={2}>
                      {h.text}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        ) : null}

        <View className="mt-6 px-4">
          {contentBlocks.blocks.length > 0 ? (
            <View>
              {contentBlocks.blocks.map((b, idx) => {
                if (b.type === 'heading') {
                  return (
                    <View
                      key={`${b.id}-${idx}`}
                      onLayout={(e) => {
                        const y = e.nativeEvent.layout.y;
                        setSectionY((prev) => (prev[b.id] === y ? prev : { ...prev, [b.id]: y }));
                      }}
                      className="mt-8"
                    >
                      <Text className="text-lg font-bold text-zinc-900" style={{ lineHeight: 26 }}>
                        {b.text}
                      </Text>
                    </View>
                  );
                }

                if (b.type === 'image') {
                  return (
                    <View key={`img-${idx}`} className="mt-5 rounded-2xl overflow-hidden bg-zinc-100">
                      <Image
                        source={{ uri: b.url }}
                        style={{ width: '100%', height: 240 }}
                        resizeMode="cover"
                        accessibilityLabel={b.alt}
                      />
                    </View>
                  );
                }

                if (b.type === 'list') {
                  return (
                    <View key={`list-${idx}`} className="mt-4 bg-zinc-50 rounded-xl p-4 border border-zinc-100">
                      {b.items.map((item: string, liIdx: number) => (
                        <View key={`li-${idx}-${liIdx}`} className="flex-row mb-2 last:mb-0">
                          <Text className="text-zinc-500 mr-2 mt-0.5">
                            {b.ordered ? `${liIdx + 1}.` : '\u2022'}
                          </Text>
                          <Text className="flex-1 text-zinc-700 text-sm" style={{ lineHeight: 20 }}>
                            {item}
                          </Text>
                        </View>
                      ))}
                    </View>
                  );
                }

                if (b.type === 'quote') {
                  return (
                    <View key={`quote-${idx}`} className="mt-5 border-l-4 border-emerald-500 bg-emerald-50 rounded-r-xl p-4">
                      <Ionicons name="chatbubble-outline" size={16} color="#059669" />
                      <Text className="text-zinc-800 text-sm italic mt-1" style={{ lineHeight: 22 }}>
                        {b.text}
                      </Text>
                    </View>
                  );
                }

                // text block
                return (
                  <Text key={`t-${idx}`} className="text-zinc-700 text-sm mt-4" style={{ lineHeight: 22 }}>
                    {b.text}
                  </Text>
                );
              })}
            </View>
          ) : null}
        </View>

        <View className="mt-8 px-4">
          <View className="border-t border-zinc-200 pt-5">
            <View className="flex-row items-center flex-wrap">
              <Text className="text-xs text-zinc-700 mr-3">Share</Text>
              <View className="flex-row items-center">
                {bottomShareLinks.map((l) => (
                  <Pressable
                    key={l.name}
                    onPress={() => {
                      if (!l.url) return;
                      Linking.openURL(l.url);
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    className="mr-4"
                  >
                    <Ionicons name={l.icon} size={18} color={l.color} />
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          {relatedProducts.length > 0 && (
            <View className="mt-8 px-4">
              <Text className="text-base font-semibold text-zinc-900 mb-4">Products Mentioned</Text>
              <View className="flex-row flex-wrap" style={{ gap: 12 }}>
                {relatedProducts.map((product) => {
                  const firstImg = product.images?.[0];
                  const imgSrc = typeof firstImg === 'object' && firstImg !== null
                    ? (firstImg as any).cloud || (firstImg as any).local
                    : typeof firstImg === 'string'
                      ? firstImg
                      : typeof product.imageUrl === 'object'
                        ? (product.imageUrl as any)?.cloud
                        : product.imageUrl;
                  return (
                    <Pressable
                      key={product._id}
                      onPress={() => navigation.navigate('ProductDetails', { slug: product.slug })}
                      className="rounded-xl border border-zinc-200 bg-white overflow-hidden"
                      style={{ width: (screenWidth - 48) / 2 - 6 }}
                    >
                      {imgSrc ? (
                        <Image source={{ uri: toAbsoluteUrl(imgSrc) || '' }} style={{ width: '100%', height: 140 }} resizeMode="cover" />
                      ) : (
                        <View style={{ width: '100%', height: 140 }} className="bg-zinc-100 items-center justify-center">
                          <Ionicons name="image-outline" size={32} color="#d4d4d8" />
                        </View>
                      )}
                      <View className="p-3">
                        <Text className="text-sm font-semibold text-zinc-900" numberOfLines={2}>{product.name}</Text>
                        <Text className="text-sm text-emerald-700 font-semibold mt-1">₹{product.price}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <View className="mt-8 items-center">
            <View className="w-16 h-16 rounded-full bg-zinc-100 overflow-hidden">
              <Image
                source={{ uri: blogAuthorImage || 'https://blog.kamaayurveda.com/wp-content/uploads/2022/03/avatar_user_20_1647310804.png' }}
                style={{ width: 64, height: 64 }}
                resizeMode="cover"
              />
            </View>
            <Text className="text-sm font-semibold text-zinc-900 mt-4">About {blogAuthor}</Text>
            <Text className="text-xs text-zinc-600 mt-2 text-center" style={{ lineHeight: 18 }}>
              {blogAuthorBio || 'Expert in Ayurvedic skincare and wellness. Passionate about sharing knowledge on natural beauty remedies and traditional Ayurvedic practices for modern living.'}
            </Text>
          </View>

          <View className="mt-8 border-t border-zinc-200 pt-6">
            <Text className="text-base font-semibold text-zinc-900 mb-3">Was this article helpful?</Text>
            <View className="flex-row items-center">
              <Pressable
                onPress={() => setHelpful('yes')}
                className={helpful === 'yes' ? 'px-5 py-2 bg-black rounded-sm' : 'px-5 py-2 border border-zinc-900 rounded-sm'}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text className={helpful === 'yes' ? 'text-white text-sm font-semibold' : 'text-zinc-900 text-sm font-semibold'}>
                  Yes
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setHelpful('no')}
                className={helpful === 'no' ? 'ml-3 px-5 py-2 bg-black rounded-sm' : 'ml-3 px-5 py-2 border border-zinc-900 rounded-sm'}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text className={helpful === 'no' ? 'text-white text-sm font-semibold' : 'text-zinc-900 text-sm font-semibold'}>
                  No
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {relatedBlogs.length > 0 ? (
          <View className="mt-10 px-4">
            <View className="flex-row items-center justify-between mb-4">
              <View className="flex-row items-center">
                <View className="w-9 h-9 bg-emerald-100 rounded-xl items-center justify-center mr-3">
                  <Ionicons name="newspaper" size={18} color="#059669" />
                </View>
                <Text className="text-xl font-bold text-zinc-900">Kama Blog</Text>
              </View>
              <Pressable
                onPress={() => navigation.navigate('Main', { screen: 'Blogs' })}
                className="bg-zinc-100 px-3 py-1.5 rounded-full flex-row items-center"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text className="text-xs text-zinc-600 font-semibold">View All</Text>
                <Ionicons name="chevron-forward" size={12} color="#71717a" />
              </Pressable>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 16 }}>
              {relatedBlogs.map((b) => {
                const img = toAbsoluteUrl(b.imageUrl) || '/uploads/blog-default-banner.jpg';
                return (
                  <Pressable
                    key={b._id || b.slug}
                    onPress={() => navigation.navigate('BlogDetails', { slug: b.slug })}
                    style={{ width: screenWidth * 0.65 }}
                    className="mr-3"
                  >
                    <View className="bg-white rounded-2xl overflow-hidden border border-zinc-100" style={{ shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 3 }}>
                      {img ? (
                        <Image source={{ uri: img }} style={{ width: '100%', height: 140 }} resizeMode="cover" />
                      ) : (
                        <View style={{ width: '100%', height: 140 }} className="bg-zinc-100" />
                      )}
                      <View className="p-3">
                        <Text className="text-zinc-900 font-bold text-sm" numberOfLines={2} style={{ lineHeight: 18 }}>
                          {b.title}
                        </Text>
                        <Text className="text-zinc-500 text-xs mt-1.5">
                          {b.publishedAt ? new Date(b.publishedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}
      </ScrollView>
    </React.Fragment>
      ) : null}
    </SafeAreaView>
  );
}
