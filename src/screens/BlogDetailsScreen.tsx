import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, Share, Text, View } from 'react-native';
import { ScrollView } from '../components/UniversalScrollView';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';

type Blog = {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  content?: string;
  imageUrl?: string;
  publishedAt: string;
  author?: string;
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

function toAbsoluteUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

export default function BlogDetailsScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { slug } = (route.params || {}) as RouteParams;

  const [liked, setLiked] = useState(false);
  const [helpful, setHelpful] = useState<'yes' | 'no' | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [sectionY, setSectionY] = useState<Record<string, number>>({});

  const announcementMessages = useMemo(
    () => ['Free shipping on orders over ₹500!', 'Subscribe and save up to 20%!'],
    []
  );
  const [currentAnnouncement, setCurrentAnnouncement] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setCurrentAnnouncement((p) => (p + 1) % announcementMessages.length);
    }, 5000);
    return () => clearInterval(t);
  }, [announcementMessages.length]);

  const { data: blog, isLoading, error } = useQuery<Blog>({
    queryKey: [`/api/blogs/${slug}`],
    queryFn: async () => apiRequest<Blog>('GET', `/api/blogs/${slug}`, undefined, { auth: false }),
    enabled: Boolean(slug),
  });

  const { data: allBlogs = [] } = useQuery<Blog[]>({
    queryKey: ['/api/blogs'],
    queryFn: async () => apiRequest<Blog[]>('GET', '/api/blogs', undefined, { auth: false }),
  });

  const blogTitle = blog?.title || '';
  const blogSummary = blog?.summary || '';
  const blogContent = blog?.content || '';
  const blogAuthor = blog?.author || 'Admin';
  const blogPublishedAt = blog?.publishedAt || '';

  const hero = useMemo(() => toAbsoluteUrl(blog?.imageUrl || '/uploads/blog-default-banner.jpg'), [blog?.imageUrl]);
  const dateText = useMemo(() => (blogPublishedAt ? new Date(blogPublishedAt).toLocaleDateString() : ''), [blogPublishedAt]);

  const contentBlocks = useMemo(() => {
    const rawHtml = String(blogContent || '');
    if (!rawHtml) {
      const s = blogSummary ? [{ type: 'text' as const, text: stripHtml(blogSummary) }] : [];
      return { blocks: s, highlights: [] as { id: string; text: string }[] };
    }

    const regex = /<(h2|h3)[^>]*>([\s\S]*?)<\/(h2|h3)>/gi;
    const blocks: Array<{ type: 'text'; text: string } | { type: 'heading'; id: string; text: string }> = [];
    const highlights: { id: string; text: string }[] = [];

    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(rawHtml))) {
      const start = match.index;
      const end = regex.lastIndex;
      const before = stripHtml(rawHtml.slice(lastIndex, start));
      if (before) blocks.push({ type: 'text', text: before });

      const hText = stripHtml(match[2] || '');
      if (hText) {
        const id = headingId(hText);
        blocks.push({ type: 'heading', id, text: hText });
        highlights.push({ id, text: hText });
      }
      lastIndex = end;
    }

    const after = stripHtml(rawHtml.slice(lastIndex));
    if (after) blocks.push({ type: 'text', text: after });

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
    const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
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

  if (isLoading) {
    return (
      <View className="flex-1 bg-white items-center justify-center">
        <ActivityIndicator />
      </View>
    );
  }

  if (!blog || error) {
    return (
      <View className="flex-1 bg-white pt-16 px-6">
        <Text className="text-xl font-semibold text-zinc-900">Blog not found</Text>
        <Text className="text-zinc-600 mt-2">{String((error as any)?.message || '')}</Text>
      </View>
    );
  }

  

  return (
    <View className="flex-1 bg-white">
      <View className="bg-[#444444] py-2 items-center justify-center">
        <Text className="text-white text-xs tracking-wide">{announcementMessages[currentAnnouncement]}</Text>
      </View>
      <MobileHeader title="" showBack onBack={() => navigation.goBack()} />

      <ScrollView ref={scrollRef} className="flex-1" contentContainerClassName="pb-40">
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
                hitSlop={10}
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
                hitSlop={10}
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
              <Pressable onPress={() => setLiked((v) => !v)} hitSlop={10} className="flex-row items-center">
                <Ionicons name={liked ? 'heart' : 'heart-outline'} size={18} color={liked ? '#dc2626' : '#111'} />
                <Text className="text-xs text-zinc-600 ml-2">Like</Text>
              </Pressable>

              <Pressable
                onPress={() => Share.share({ message: blog.title })}
                hitSlop={10}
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
                    hitSlop={10}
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
                      <Text className="text-lg font-semibold text-zinc-900" style={{ lineHeight: 24 }}>
                        {b.text}
                      </Text>
                    </View>
                  );
                }

                return (
                  <Text key={`t-${idx}`} className="text-zinc-700 mt-3" style={{ lineHeight: 22 }}>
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
                    hitSlop={10}
                    className="mr-4"
                  >
                    <Ionicons name={l.icon} size={18} color={l.color} />
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          <View className="mt-8 items-center">
            <View className="w-16 h-16 rounded-full bg-zinc-100 overflow-hidden">
              <Image
                source={{ uri: 'https://blog.kamaayurveda.com/wp-content/uploads/2022/03/avatar_user_20_1647310804.png' }}
                style={{ width: 64, height: 64 }}
              />
            </View>
            <Text className="text-sm font-semibold text-zinc-900 mt-4">About {blog.author || 'Admin'}</Text>
            <Text className="text-xs text-zinc-600 mt-2 text-center" style={{ lineHeight: 18 }}>
              Expert in Ayurvedic skincare and wellness. Passionate about sharing knowledge on natural beauty remedies and traditional Ayurvedic practices for modern living.
            </Text>
          </View>

          <View className="mt-8 border-t border-zinc-200 pt-6">
            <Text className="text-base font-semibold text-zinc-900 mb-3">Was this article helpful?</Text>
            <View className="flex-row items-center">
              <Pressable
                onPress={() => setHelpful('yes')}
                className={helpful === 'yes' ? 'px-5 py-2 bg-black rounded-sm' : 'px-5 py-2 border border-zinc-900 rounded-sm'}
                hitSlop={10}
              >
                <Text className={helpful === 'yes' ? 'text-white text-sm font-semibold' : 'text-zinc-900 text-sm font-semibold'}>
                  Yes
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setHelpful('no')}
                className={helpful === 'no' ? 'ml-3 px-5 py-2 bg-black rounded-sm' : 'ml-3 px-5 py-2 border border-zinc-900 rounded-sm'}
                hitSlop={10}
              >
                <Text className={helpful === 'no' ? 'text-white text-sm font-semibold' : 'text-zinc-900 text-sm font-semibold'}>
                  No
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View className="mt-10 px-4">
          <View className="flex-row items-center justify-between mb-4">
            <Text className="text-xl font-semibold text-zinc-900">Kama Blog</Text>
            <Pressable onPress={() => navigation.navigate('Main', { screen: 'Blogs' })} hitSlop={10}>
              <Text className="text-sm text-zinc-600 font-semibold">Explore All Blogs</Text>
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 6 }}>
            {relatedBlogs.map((b) => {
              const img = toAbsoluteUrl(b.imageUrl || '/uploads/blog-default-banner.jpg');
              return (
                <Pressable
                  key={b._id || b.slug}
                  onPress={() => navigation.navigate('BlogDetails', { slug: b.slug })}
                  hitSlop={10}
                  style={{ width: 320 }}
                  className="mr-4"
                >
                  <View className="rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200">
                    {img ? <Image source={{ uri: img }} style={{ width: '100%', height: 190 }} resizeMode="cover" /> : <View style={{ width: '100%', height: 190 }} />}
                    <View className="absolute inset-0 justify-end">
                      <View style={{ backgroundColor: 'rgba(0,0,0,0.45)', padding: 14 }}>
                        <Text className="text-white text-lg font-semibold" numberOfLines={2}>
                          {b.title}
                        </Text>
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}
