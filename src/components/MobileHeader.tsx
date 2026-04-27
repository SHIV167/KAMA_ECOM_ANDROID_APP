import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootState } from '../store';
import OffersPopup from './OffersPopup';
import SlideOver from './SlideOver';
import SafeBottomBar from './SafeBottomBar';
import { removeFromCart, setQty } from '../store/slices/cartSlice';
import { apiRequest } from '../lib/api';
import Toast from 'react-native-toast-message';

function toAbsoluteUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

type RecommendedProduct = {
  _id: string;
  id?: string;
  name: string;
  slug?: string;
  imageUrl?: string;
  images?: string[];
  price?: number;
  discountedPrice?: number | null;
};

type PromoMessage = { message: string };

type CategoryMenuItem = {
  id: string;
  _id?: string;
  name: string;
  slug: string;
};

type CollectionMenuItem = {
  id?: string;
  _id?: string;
  name: string;
  slug: string;
};

const GOLD_GRADIENT_COLORS = [
  '#E0C294',
  '#E2C599',
  '#E6CFA7',
  '#EDE0BF',
  '#F7F9E0',
  '#F2EED2',
  '#E1CD9F',
  '#DAC18D',
  '#DBC391',
  '#DDC695',
  '#EBDFBA',
  '#F4EFD2',
  '#F8F7DD',
  '#EEE4C2',
  '#E7D6AE',
  '#E1CB9E',
  '#DDC494',
  '#DBC08F',
  '#DABF8D',
] as const;

export default function MobileHeader({
  title = '',
  showBack = false,
  hideAnnouncement = false,
  onBack,
}: {
  title?: string;
  showBack?: boolean;
  hideAnnouncement?: boolean;
  onBack?: () => void;
}) {
  const themeColor = '#ad3132';
  const navigation = useNavigation<any>();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [offersOpen, setOffersOpen] = useState(false);

  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);

  const announcementMessages = useMemo(
    () => ['Avail Sample on every order!', 'Subscribe and save up to 20%!'],
    []
  );
  const [currentAnnouncement, setCurrentAnnouncement] = useState(0);

  useEffect(() => {
    if (showBack) return;
    const t = setInterval(() => {
      setCurrentAnnouncement((p) => (p + 1) % announcementMessages.length);
    }, 5000);
    return () => clearInterval(t);
  }, [announcementMessages.length, showBack]);

  const items = useSelector((s: RootState) => s.cart.items);
  const isAuthenticated = useSelector((s: RootState) => Boolean((s as any).auth?.isAuthenticated));

  const cartQty = useMemo(() => items.reduce((sum, i) => sum + (i.qty || 0), 0), [items]);
  const cartTotal = useMemo(() => items.reduce((sum, i) => sum + (i.qty || 0) * (i.price || 0), 0), [items]);

  // Removed cart and account animations - static icons now

  const { data: promoMessages = [] } = useQuery<PromoMessage[]>({
    queryKey: ['promomessages', Math.round(cartTotal)],
    queryFn: async () =>
      apiRequest<PromoMessage[]>('GET', `/api/promomessages?cartTotal=${encodeURIComponent(String(Math.round(cartTotal)))}`),
    enabled: cartOpen && items.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  const { data: menuCategories = [] } = useQuery<CategoryMenuItem[]>({
    queryKey: ['/api/categories', 'menu'],
    queryFn: async () => apiRequest<CategoryMenuItem[]>('GET', '/api/categories', undefined, { auth: false }),
    enabled: menuOpen && categoriesOpen,
    staleTime: 10 * 60 * 1000,
  });

  const { data: menuCollections = [] } = useQuery<CollectionMenuItem[]>({
    queryKey: ['/api/collections', 'menu'],
    queryFn: async () => apiRequest<CollectionMenuItem[]>('GET', '/api/collections', undefined, { auth: false }),
    enabled: menuOpen && collectionsOpen,
    staleTime: 10 * 60 * 1000,
  });

  const recommendedSliderRef = React.useRef<FlatList<RecommendedProduct>>(null);
  const [recommendedIndex, setRecommendedIndex] = useState(0);

  const { data: recommendedProducts = [], isLoading: recLoading } = useQuery<RecommendedProduct[]>({
    queryKey: ['/api/products/bestsellers?limit=6'],
    queryFn: async () =>
      apiRequest<RecommendedProduct[]>('GET', '/api/products/bestsellers?limit=6', undefined, { auth: false }),
    enabled: cartOpen && items.length === 0,
  });

  useEffect(() => {
    if (!cartOpen || items.length > 0) return;
    if (!recommendedProducts || recommendedProducts.length <= 1) return;
    const t = setInterval(() => {
      setRecommendedIndex((prev) => {
        const next = (prev + 1) % recommendedProducts.length;
        recommendedSliderRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 2500);
    return () => clearInterval(t);
  }, [cartOpen, items.length, recommendedProducts]);

  const scrollRecommended = (dir: 'prev' | 'next') => {
    if (!recommendedProducts || recommendedProducts.length === 0) return;
    const next = dir === 'next'
      ? Math.min(recommendedProducts.length - 1, recommendedIndex + 1)
      : Math.max(0, recommendedIndex - 1);
    setRecommendedIndex(next);
    recommendedSliderRef.current?.scrollToIndex({ index: next, animated: true });
  };

  const openMenu = () => {
    setCartOpen(false);
    setMenuOpen(true);
  };

  const openCart = () => {
    setMenuOpen(false);
    setCartOpen(true);
  };

  const closeAll = () => {
    setMenuOpen(false);
    setCartOpen(false);
    setOffersOpen(false);
    setCategoriesOpen(false);
    setCollectionsOpen(false);
  };

  const openOffers = () => {
    setMenuOpen(false);
    setCartOpen(false);
    setOffersOpen(true);
  };

  const goToTab = (tab: 'Home' | 'Categories' | 'Collections' | 'Blogs' | 'Account') => {
    closeAll();
    navigation.navigate(tab);
  };

  const openCategoryProducts = (slug: string) => {
    closeAll();
    navigation.navigate('CategoryProducts', { slug });
  };

  const openCollectionProducts = (slug: string) => {
    closeAll();
    navigation.navigate('CollectionProducts', { slug });
  };

  const openSearch = () => {
    closeAll();
    navigation.navigate('Search');
  };

  const openCheckout = () => {
    closeAll();
    navigation.navigate('Checkout');
  };

  const openCartPage = () => {
    closeAll();
    navigation.navigate('Cart');
  };

  const openContact = () => {
    closeAll();
    navigation.navigate('Contact');
  };

  const openCareers = () => {
    closeAll();
    navigation.navigate('Careers');
  };

  const openStoreLocator = () => {
    closeAll();
    navigation.navigate('StoreLocator');
  };

  const openAppointments = () => {
    closeAll();
    navigation.navigate('Appointments');
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (navigation.canGoBack?.()) {
      navigation.goBack();
      return;
    }
  };

  return (
    <>
      <OffersPopup open={offersOpen} onClose={() => setOffersOpen(false)} />

      {!showBack && !hideAnnouncement ? (
        <View
          className="items-center justify-center"
          style={{ backgroundColor: themeColor, paddingTop: insets.top, paddingBottom: 10, paddingHorizontal: 16 }}
        >
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600', textAlign: 'center', letterSpacing: 0.5 }}>{announcementMessages[currentAnnouncement]}</Text>
        </View>
      ) : null}

      <View style={{ height: 56, backgroundColor: themeColor }}>
        <View className="flex-1 flex-row items-center justify-between px-4">
          {showBack ? (
            <Pressable onPress={handleBack} hitSlop={10} className="w-10 h-10 items-center justify-center -ml-2">
              <Ionicons name="chevron-back" size={26} color="#fff" />
            </Pressable>
          ) : (
            <Pressable onPress={openMenu} hitSlop={10} className="w-10 h-10 items-center justify-center -ml-2">
              <Ionicons name="menu" size={26} color="#fff" />
            </Pressable>
          )}

          <View className="flex-1 items-center justify-center">
            {showBack ? (
              <Text className="text-base font-semibold text-white" numberOfLines={1}>
                {title || 'Kama'}
              </Text>
            ) : (
              <View className="items-center justify-center">
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900', letterSpacing: 4 }}>
                  SHIV
                </Text>
                <Text style={{ color: '#fff', fontSize: 10, fontWeight: '600', letterSpacing: 5, opacity: 0.95 }}>
                  AYURVEDA
                </Text>
              </View>
            )}
          </View>

          <View className="flex-row items-center">
            <Pressable onPress={openSearch} hitSlop={10} className="w-10 h-10 items-center justify-center">
              <Ionicons name="search" size={22} color="#fff" />
            </Pressable>

            <Pressable onPress={openCart} hitSlop={10} className="w-10 h-10 items-center justify-center">
              <View>
                <Ionicons name="cart-outline" size={24} color="#fff" />
                {cartQty > 0 && (
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: -8,
                      right: -8,
                    }}
                  >
                    <View className="h-5 min-w-[20px] px-1 rounded-full bg-red-600 items-center justify-center">
                      <Text className="text-white text-[11px] font-semibold">{cartQty}</Text>
                    </View>
                  </View>
                )}
              </View>
            </Pressable>
          </View>
        </View>
      </View>

      <SlideOver open={menuOpen} onClose={closeAll} width={320} side="left">
        <LinearGradient
          colors={[themeColor, '#7f1d1d']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ paddingTop: 44, paddingBottom: 16, paddingHorizontal: 16 }}
        >
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-white text-xs font-semibold" style={{ letterSpacing: 2 }}>
                SHIV AYURVEDA
              </Text>
              <Text className="text-white text-lg font-extrabold mt-1">Menu</Text>
            </View>
            <Pressable onPress={closeAll} hitSlop={10} className="w-10 h-10 items-center justify-center">
              <Ionicons name="close" size={22} color="#fff" />
            </Pressable>
          </View>
        </LinearGradient>

        <View className="px-3 py-4">
          <Pressable
            onPress={() => goToTab('Home')}
            className="flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <Ionicons name="home-outline" size={18} color={themeColor} />
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Home</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <View className="mt-3 rounded-2xl bg-white border border-zinc-200 overflow-hidden">
            <Pressable
              onPress={() => setCategoriesOpen((p) => !p)}
              className="flex-row items-center px-4 py-3"
            >
              <Ionicons name="grid-outline" size={18} color={themeColor} />
              <Text className="text-zinc-900 font-semibold ml-3 flex-1">Categories</Text>
              <Ionicons name={categoriesOpen ? 'remove' : 'add'} size={18} color="#111827" />
            </Pressable>

            {categoriesOpen ? (
              <View className="pb-2">
                <Pressable onPress={() => goToTab('Categories')} className="flex-row items-center px-4 py-2">
                  <Text className="text-zinc-700 flex-1">All Categories</Text>
                  <Ionicons name="chevron-forward" size={16} color="#a1a1aa" />
                </Pressable>
                {menuCategories.slice(0, 12).map((c) => (
                  <Pressable
                    key={String(c.id || c._id || c.slug)}
                    onPress={() => openCategoryProducts(c.slug)}
                    className="flex-row items-center px-4 py-2"
                  >
                    <Text className="text-zinc-700 flex-1" numberOfLines={1}>
                      {c.name}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color="#a1a1aa" />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          <View className="mt-3 rounded-2xl bg-white border border-zinc-200 overflow-hidden">
            <Pressable
              onPress={() => setCollectionsOpen((p) => !p)}
              className="flex-row items-center px-4 py-3"
            >
              <Ionicons name="layers-outline" size={18} color={themeColor} />
              <Text className="text-zinc-900 font-semibold ml-3 flex-1">Collections</Text>
              <Ionicons name={collectionsOpen ? 'remove' : 'add'} size={18} color="#111827" />
            </Pressable>

            {collectionsOpen ? (
              <View className="pb-2">
                <Pressable onPress={() => goToTab('Collections')} className="flex-row items-center px-4 py-2">
                  <Text className="text-zinc-700 flex-1">All Collections</Text>
                  <Ionicons name="chevron-forward" size={16} color="#a1a1aa" />
                </Pressable>
                {menuCollections.slice(0, 12).map((c) => (
                  <Pressable
                    key={String(c.slug || c.id || c._id)}
                    onPress={() => openCollectionProducts(c.slug)}
                    className="flex-row items-center px-4 py-2"
                  >
                    <Text className="text-zinc-700 flex-1" numberOfLines={1}>
                      {c.name}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color="#a1a1aa" />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          <Pressable
            onPress={() => goToTab('Blogs')}
            className="mt-3 flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <Ionicons name="newspaper-outline" size={18} color={themeColor} />
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Blogs</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <Pressable
            onPress={openStoreLocator}
            className="mt-3 flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <Ionicons name="location-outline" size={18} color={themeColor} />
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Store Locator</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <Pressable
            onPress={openAppointments}
            className="mt-3 flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <Ionicons name="calendar-outline" size={18} color={themeColor} />
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Book Appointment</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <Pressable
            onPress={openContact}
            className="mt-3 flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <Ionicons name="call-outline" size={18} color={themeColor} />
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Contact Us</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <Pressable
            onPress={openCareers}
            className="mt-3 flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <Ionicons name="briefcase-outline" size={18} color={themeColor} />
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Careers</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <Pressable
            onPress={() => goToTab('Account')}
            className="mt-3 flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <Ionicons name="person-outline" size={18} color={themeColor} />
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Account</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>
        </View>
      </SlideOver>

      <SlideOver open={cartOpen} onClose={closeAll} width={340}>
        <View className="pt-12 px-4 border-b border-zinc-200">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center flex-1 pr-2">
              <Text className="text-sm text-zinc-600 font-medium">
                {cartQty} {cartQty === 1 ? 'item' : 'items'} in your bag -
              </Text>
              <Pressable onPress={openCartPage} hitSlop={10} className="ml-2 bg-zinc-900/10 px-2 py-1 rounded">
                <Text className="text-sm text-zinc-700 font-medium">View Bag</Text>
              </Pressable>
            </View>
            <Pressable onPress={closeAll} hitSlop={10} className="w-9 h-9 items-center justify-center">
              <Ionicons name="close" size={20} color="#111" />
            </Pressable>
          </View>
        </View>

        <View className="flex-1 px-4 py-4">
          {items.length === 0 ? (
            <View className="flex-1">
              <View className="items-center justify-center py-10">
                <Ionicons name="cart-outline" size={56} color="#d1d5db" />
                <Text className="text-lg font-semibold text-zinc-900 mt-4">Your Shopping Bag Is Empty</Text>
                <Pressable
                  onPress={closeAll}
                  className="bg-zinc-900 rounded-lg px-6 py-3 mt-4"
                  hitSlop={10}
                >
                  <Text className="text-white font-semibold">Continue Shopping</Text>
                </Pressable>
              </View>

              <View className="mt-2">
                <Text className="text-base font-semibold text-zinc-900 mb-3">Recommendations</Text>

                <View className="relative" style={{ minHeight: 200 }}>
                  {recLoading ? (
                    <View className="flex-row gap-3">
                      <View className="w-[150px] h-[190px] bg-zinc-100 rounded-xl" />
                      <View className="w-[150px] h-[190px] bg-zinc-100 rounded-xl" />
                    </View>
                  ) : (
                    <>
                      <FlatList
                        ref={recommendedSliderRef}
                        data={recommendedProducts}
                        keyExtractor={(p) => String(p._id || p.id || p.slug || p.name)}
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ paddingHorizontal: 0 }}
                        onScrollToIndexFailed={() => {}}
                        getItemLayout={(_, index) => ({ length: 172, offset: 172 * index, index })}
                        ItemSeparatorComponent={() => <View className="w-3" />}
                        renderItem={({ item }) => {
                          const img = toAbsoluteUrl(item.imageUrl || item.images?.[0]);
                          const price = item.discountedPrice ?? item.price;

                          return (
                            <View className="w-[160px] bg-white border border-zinc-200 rounded-xl p-3">
                              <View className="bg-zinc-50 rounded-lg overflow-hidden items-center justify-center" style={{ height: 96 }}>
                                {img ? (
                                  <Image source={{ uri: img }} style={{ width: 96, height: 96 }} resizeMode="cover" />
                                ) : (
                                  <View style={{ width: 96, height: 96 }} />
                                )}
                              </View>
                              <Text className="text-sm font-semibold text-zinc-900 text-center mt-2" numberOfLines={2}>
                                {item.name}
                              </Text>
                              <Text className="text-xs text-zinc-600 text-center mt-1">
                                {typeof price === 'number' ? `₹${Math.round(price)}` : ''}
                              </Text>
                              <Pressable
                                onPress={() => {
                                  closeAll();
                                  const idOrSlug = String(item.slug || item._id || item.id);
                                  navigation.navigate('ProductDetails', { idOrSlug });
                                }}
                                className="bg-[#4b3a33] rounded-md px-3 py-2 mt-3 items-center"
                                hitSlop={10}
                              >
                                <Text className="text-white text-xs font-semibold">View</Text>
                              </Pressable>
                            </View>
                          );
                        }}
                      />

                      {recommendedProducts.length > 2 ? (
                        <View
                          pointerEvents="box-none"
                          style={{
                            position: 'absolute',
                            left: -4,
                            right: -4,
                            top: 88,
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                          }}
                        >
                          <Pressable onPress={() => scrollRecommended('prev')} hitSlop={10}>
                            <View className="w-9 h-9 rounded-full bg-white border border-zinc-200 items-center justify-center">
                              <Ionicons name="chevron-back" size={20} color="#111" />
                            </View>
                          </Pressable>
                          <Pressable onPress={() => scrollRecommended('next')} hitSlop={10}>
                            <View className="w-9 h-9 rounded-full bg-white border border-zinc-200 items-center justify-center">
                              <Ionicons name="chevron-forward" size={20} color="#111" />
                            </View>
                          </Pressable>
                        </View>
                      ) : null}
                    </>
                  )}
                </View>
              </View>
            </View>
          ) : (
            <View className="gap-4">
              {promoMessages.length > 0 ? (
                <View className="bg-amber-50 border border-amber-100 rounded-xl p-4">
                  <View className="flex-row items-start gap-2">
                    <Ionicons name="gift-outline" size={18} color="#d97706" style={{ marginTop: 1 }} />
                    <Text className="text-sm text-zinc-800 flex-1">{promoMessages[0].message}</Text>
                  </View>
                </View>
              ) : null}

              {items.slice(0, 6).map((it) => {
                const src = toAbsoluteUrl(it.imageUrl);
                const lineTotal = Math.round((it.qty || 0) * (it.price || 0));
                return (
                  <View key={it.id} className="flex-row items-center gap-3">
                    <View className="h-12 w-12 rounded bg-zinc-100 overflow-hidden">
                      {src ? <Image source={{ uri: src }} style={{ width: 48, height: 48 }} /> : null}
                    </View>

                    <View className="flex-1">
                      <View className="flex-row items-start justify-between">
                        <View className="flex-1 pr-2">
                          <Text className="text-sm font-semibold text-zinc-900" numberOfLines={2}>
                            {it.name}
                          </Text>
                        </View>
                        <Text className="text-sm font-semibold text-zinc-900">₹{lineTotal}</Text>
                      </View>

                      <View className="flex-row items-center mt-2">
                        <Pressable
                          onPress={() => dispatch(setQty({ id: it.id, qty: Math.max(1, (it.qty || 1) - 1) }))}
                          hitSlop={10}
                          className="w-7 h-7 rounded border border-zinc-200 items-center justify-center bg-white"
                        >
                          <Ionicons name="remove" size={14} color="#111" />
                        </Pressable>
                        <View className="w-9 items-center">
                          <Text className="text-sm font-semibold text-zinc-900">{it.qty}</Text>
                        </View>
                        <Pressable
                          onPress={() => {
                            const nextQty = (it.qty || 1) + 1;
                            if (nextQty > 10) {
                              Alert.alert('Limit reached', 'Maximum 10 units per product allowed');
                              return;
                            }
                            dispatch(setQty({ id: it.id, qty: nextQty }));
                          }}
                          hitSlop={10}
                          className="w-7 h-7 rounded border border-zinc-200 items-center justify-center bg-white"
                        >
                          <Ionicons name="add" size={14} color="#111" />
                        </Pressable>

                        <Pressable
                          onPress={() => {
                            dispatch(removeFromCart({ id: it.id }));
                            Toast.show({
                              type: 'error',
                              text1: 'Removed from Bag',
                              text2: `${it.name} has been removed from your cart.`,
                              position: 'bottom',
                              visibilityTime: 2500,
                              autoHide: true,
                              bottomOffset: 100,
                            });
                          }}
                          hitSlop={10}
                          className="ml-3 w-7 h-7 items-center justify-center"
                        >
                          <Ionicons name="close" size={18} color="#991b1b" />
                        </Pressable>
                      </View>

                      <Text className="text-xs text-zinc-500 mt-1">
                        {it.qty} × ₹{Math.round(it.price || 0)}
                      </Text>
                    </View>
                  </View>
                );
              })}

              <View className="h-px bg-zinc-200 my-2" />
              <View className="flex-row items-center justify-between">
                <Text className="text-zinc-700">Subtotal</Text>
                <Text className="text-zinc-900 font-semibold">₹{Math.round(cartTotal)}</Text>
              </View>
            </View>
          )}
        </View>

        {items.length > 0 ? (
          <SafeBottomBar minBottomPadding={60} className="border-t border-zinc-200 bg-white px-4 py-4">
            <Pressable
              onPress={openOffers}
              className="w-full mb-4 bg-[#4b3a33] rounded-md py-3 items-center"
              hitSlop={10}
            >
              <Text className="text-white font-semibold text-xs" style={{ letterSpacing: 1 }}>
                APPLY OFFERS
              </Text>
            </Pressable>

            <View className="flex-row items-center justify-between mb-4 py-3 border-y border-zinc-200">
              <Text className="text-sm font-medium text-zinc-900">Subtotal</Text>
              <Text className="text-sm font-semibold text-zinc-900">₹{Math.round(cartTotal)}</Text>
            </View>

            <Pressable onPress={openCheckout} hitSlop={10}>
              <LinearGradient
                colors={GOLD_GRADIENT_COLORS}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text className="text-black font-semibold">Checkout</Text>
              </LinearGradient>
            </Pressable>
          </SafeBottomBar>
        ) : null}
      </SlideOver>
    </>
  );
}
