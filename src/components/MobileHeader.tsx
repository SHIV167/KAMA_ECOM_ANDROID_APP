import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  Image,
  Pressable,
  ScrollView,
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
import OffersPopup, { type AppliedCouponInfo } from './OffersPopup';
import SlideOver from './SlideOver';
import SafeBottomBar from './SafeBottomBar';
import { removeFromCart, setQty, setCoupon, removeCoupon } from '../store/slices/cartSlice';
import { apiRequest } from '../lib/api';
import Toast from 'react-native-toast-message';

function toAbsoluteUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const rawBase = process.env.EXPO_PUBLIC_API_URL;
  const base = rawBase === undefined || rawBase === null ? undefined : String(rawBase).replace(/\/$/, '');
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
  hideRightActions = false,
  hideSearchIcon = false,
  onBack,
}: {
  title?: string;
  showBack?: boolean;
  hideAnnouncement?: boolean;
  hideRightActions?: boolean;
  hideSearchIcon?: boolean;
  onBack?: () => void;
}) {
  const themeColor = '#ad3132';
  const navigation = useNavigation<any>();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = Dimensions.get('window');

  // Responsive scaling factor based on screen width
  const isTablet = screenWidth >= 768;
  const isLargeTablet = screenWidth >= 1024;
  const scale = isTablet ? Math.min(screenWidth / 375, 1.3) : screenWidth / 375;

  // Responsive cart popup width
  const cartPopupWidth = isLargeTablet ? 460 : isTablet ? 400 : 340;

  // Responsive header sizing
  const headerHeight = isLargeTablet ? 72 : isTablet ? 64 : 56;
  const iconBtnSize = isLargeTablet ? 48 : isTablet ? 44 : 40;
  const iconSize = isLargeTablet ? 26 : isTablet ? 24 : 22;
  const backIconSize = isLargeTablet ? 28 : isTablet ? 26 : 24;
  const titleSize = isLargeTablet ? 20 : isTablet ? 18 : 16;
  const logoMainSize = isLargeTablet ? 28 : isTablet ? 25 : 22;
  const logoSubSize = isLargeTablet ? 12 : isTablet ? 11 : 10;
  const horizontalPad = isLargeTablet ? 24 : isTablet ? 20 : 16;

  // Modern translucent button style for icons — improves visibility on red bg
  const iconButtonStyle = {
    width: iconBtnSize,
    height: iconBtnSize,
    borderRadius: iconBtnSize / 2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  };
  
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
  const appliedCoupon = useSelector((s: RootState) => s.cart.appliedCoupon);
  const isAuthenticated = useSelector((s: RootState) => Boolean((s as any).auth?.isAuthenticated));

  const cartQty = useMemo(() => items.reduce((sum, i) => sum + (i.qty || 0), 0), [items]);
  const cartTotal = useMemo(() => items.reduce((sum, i) => sum + (i.qty || 0) * (i.price || 0), 0), [items]);
  const couponDiscount = appliedCoupon?.discountAmount || 0;
  const finalCartTotal = Math.max(0, cartTotal - couponDiscount);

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

  const handleApplyCoupon = (info: AppliedCouponInfo) => {
    dispatch(setCoupon(info));
  };

  const handleRemoveCoupon = () => {
    dispatch(removeCoupon());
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

  const openEGiftCards = () => {
    closeAll();
    navigation.navigate('EGiftCards');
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
      <OffersPopup
        open={offersOpen}
        onClose={() => setOffersOpen(false)}
        cartTotal={cartTotal}
        appliedCoupon={appliedCoupon}
        onApplyCoupon={handleApplyCoupon}
        onRemoveCoupon={handleRemoveCoupon}
      />
      <View style={{ backgroundColor: themeColor }}>
        <View style={{ paddingTop: insets.top }} />

        {!showBack && !hideAnnouncement ? (
          <View
            className="items-center justify-center"
            style={{ paddingVertical: isTablet ? 10 : 8, paddingHorizontal: horizontalPad }}
          >
            <Text
              style={{
                color: '#fff',
                fontSize: isTablet ? 14 : 13,
                fontWeight: '700',
                textAlign: 'center',
                letterSpacing: 0.5,
              }}
            >
              {announcementMessages[currentAnnouncement]}
            </Text>
          </View>
        ) : null}

        <View style={{ height: headerHeight }}>
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: horizontalPad,
              gap: isTablet ? 12 : 8,
            }}
          >
            {showBack ? (
              <Pressable
                onPress={handleBack}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                style={({ pressed }) => [iconButtonStyle, pressed ? { opacity: 0.7 } : null]}
                accessibilityRole="button"
                accessibilityLabel="Back"
              >
                <Ionicons name="arrow-back" size={backIconSize} color="#fff" />
              </Pressable>
            ) : (
              <Pressable
                onPress={openMenu}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                style={({ pressed }) => [iconButtonStyle, pressed ? { opacity: 0.7 } : null]}
                accessibilityRole="button"
                accessibilityLabel="Open menu"
              >
                <Ionicons name="menu-outline" size={iconSize + 2} color="#fff" />
              </Pressable>
            )}

            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              {showBack ? (
                <Text
                  numberOfLines={1}
                  style={{
                    color: '#fff',
                    fontSize: titleSize,
                    fontWeight: '600',
                  }}
                >
                  {title || 'Kama'}
                </Text>
              ) : (
                <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                  <Text
                    style={{
                      color: '#fff',
                      fontSize: logoMainSize,
                      fontWeight: '900',
                      letterSpacing: 4,
                    }}
                  >
                    SHIV
                  </Text>
                  <Text
                    style={{
                      color: '#fff',
                      fontSize: logoSubSize,
                      fontWeight: '600',
                      letterSpacing: 5,
                      opacity: 0.95,
                    }}
                  >
                    AYURVEDA
                  </Text>
                </View>
              )}
            </View>

            {!hideRightActions ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: isTablet ? 10 : 6 }}>
                {!hideSearchIcon && (
                  <Pressable
                    onPress={openSearch}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    style={({ pressed }) => [iconButtonStyle, pressed ? { opacity: 0.7 } : null]}
                    accessibilityRole="button"
                    accessibilityLabel="Search"
                  >
                    <Ionicons name="search-outline" size={iconSize} color="#fff" />
                  </Pressable>
                )}

                <Pressable
                  onPress={openCart}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  style={({ pressed }) => [iconButtonStyle, pressed ? { opacity: 0.7 } : null]}
                  accessibilityRole="button"
                  accessibilityLabel="Open cart"
                >
                  <View>
                    <Ionicons name="bag-handle-outline" size={iconSize} color="#fff" />
                    {cartQty > 0 && (
                      <View
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          top: -7,
                          right: -9,
                        }}
                      >
                        <View
                          style={{
                            height: isTablet ? 22 : 20,
                            minWidth: isTablet ? 22 : 20,
                            paddingHorizontal: 5,
                            borderRadius: 999,
                            backgroundColor: '#fbbf24',
                            borderWidth: 2,
                            borderColor: themeColor,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text
                            style={{
                              color: '#7c2d12',
                              fontSize: isTablet ? 12 : 11,
                              fontWeight: '800',
                            }}
                          >
                            {cartQty}
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
    </View>

      <SlideOver open={menuOpen} onClose={closeAll} width={isLargeTablet ? 380 : isTablet ? 360 : 320} side="left">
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
            <Pressable
              onPress={closeAll}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(255, 255, 255, 0.18)',
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.28)',
              }}
              accessibilityRole="button"
              accessibilityLabel="Close menu"
            >
              <Ionicons name="close" size={22} color="#fff" />
            </Pressable>
          </View>
        </LinearGradient>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="px-3 py-4">
            <Pressable
              onPress={() => goToTab('Home')}
              className="flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#fef2f2', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="home" size={18} color={themeColor} />
            </View>
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Home</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <View className="mt-3 rounded-2xl bg-white border border-zinc-200 overflow-hidden">
            <Pressable
              onPress={() => setCategoriesOpen((p) => !p)}
              className="flex-row items-center px-4 py-3"
            >
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#fef2f2', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="grid" size={18} color={themeColor} />
              </View>
              <Text className="text-zinc-900 font-semibold ml-3 flex-1">Categories</Text>
              <Ionicons name={categoriesOpen ? 'chevron-up' : 'chevron-down'} size={18} color="#71717a" />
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
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="layers" size={18} color="#2563eb" />
              </View>
              <Text className="text-zinc-900 font-semibold ml-3 flex-1">Collections</Text>
              <Ionicons name={collectionsOpen ? 'chevron-up' : 'chevron-down'} size={18} color="#71717a" />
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
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="newspaper" size={18} color="#d97706" />
            </View>
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Blogs</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <Pressable
            onPress={openEGiftCards}
            className="mt-3 flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#fce7f3', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="gift" size={18} color="#db2777" />
            </View>
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">eGift Cards</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <Pressable
            onPress={openStoreLocator}
            className="mt-3 flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#ecfdf5', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="location" size={18} color="#059669" />
            </View>
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Store Locator</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <Pressable
            onPress={openAppointments}
            className="mt-3 flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#f5f3ff', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="calendar" size={18} color="#7c3aed" />
            </View>
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Book Appointment</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <Pressable
            onPress={openContact}
            className="mt-3 flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#ecfeff', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="call" size={18} color="#0891b2" />
            </View>
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Contact Us</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <Pressable
            onPress={openCareers}
            className="mt-3 flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff7ed', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="briefcase" size={18} color="#ea580c" />
            </View>
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Careers</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>

          <Pressable
            onPress={() => goToTab('Account')}
            className="mt-3 flex-row items-center px-4 py-3 rounded-2xl bg-zinc-50 border border-zinc-200"
          >
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="person" size={18} color="#475569" />
            </View>
            <Text className="text-zinc-900 font-semibold ml-3 flex-1">Account</Text>
            <Ionicons name="chevron-forward" size={18} color="#a1a1aa" />
          </Pressable>
          </View>
        </ScrollView>
      </SlideOver>

      <SlideOver open={cartOpen} onClose={closeAll} width={cartPopupWidth}>
        <View style={{ paddingTop: 12 * scale, paddingHorizontal: 16 * scale, paddingBottom: 16 * scale, borderBottomWidth: 1, borderBottomColor: '#e4e4e7' }}>
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center flex-1 pr-2">
              <Text style={{ fontSize: 14 * scale, color: '#52525b', fontWeight: '500' }}>
                {cartQty} {cartQty === 1 ? 'item' : 'items'} in your bag -
              </Text>
              <Pressable onPress={openCartPage} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={{ marginLeft: 8 * scale, backgroundColor: 'rgba(24, 24, 27, 0.1)', paddingHorizontal: 8 * scale, paddingVertical: 4 * scale, borderRadius: 6 }}>
                <Text style={{ fontSize: 14 * scale, color: '#3f3f46', fontWeight: '500' }}>View Bag</Text>
              </Pressable>
            </View>
            <Pressable onPress={closeAll} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={{ width: 36 * scale, height: 36 * scale, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={20 * scale} color="#111" />
            </Pressable>
          </View>
        </View>

        <View style={{ flex: 1, paddingHorizontal: 16 * scale, paddingVertical: 16 * scale }}>
          {items.length === 0 ? (
            <View style={{ flex: 1 }}>
              <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 40 * scale }}>
                <Ionicons name="cart-outline" size={56 * scale} color="#d1d5db" />
                <Text style={{ fontSize: 18 * scale, fontWeight: '600', color: '#18181b', marginTop: 16 * scale }}>Your Shopping Bag Is Empty</Text>
                <Pressable
                  onPress={closeAll}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={{ backgroundColor: '#18181b', borderRadius: 8 * scale, paddingHorizontal: 24 * scale, paddingVertical: 12 * scale, marginTop: 16 * scale }}
                >
                  <Text style={{ color: '#fff', fontWeight: '600', fontSize: 16 * scale }}>Continue Shopping</Text>
                </Pressable>
              </View>

              <View style={{ marginTop: 8 * scale }}>
                <Text style={{ fontSize: 16 * scale, fontWeight: '600', color: '#18181b', marginBottom: 12 * scale }}>Recommendations</Text>

                <View style={{ position: 'relative', minHeight: 200 * scale }}>
                  {recLoading ? (
                    <View className="flex-row">
                      <View style={{ width: 150 * scale, height: 190 * scale, backgroundColor: '#f4f4f5', borderRadius: 12 * scale, marginRight: 12 * scale }} />
                      <View style={{ width: 150 * scale, height: 190 * scale, backgroundColor: '#f4f4f5', borderRadius: 12 * scale }} />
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
                        getItemLayout={(_, index) => ({ length: 172 * scale, offset: 172 * scale * index, index })}
                        ItemSeparatorComponent={() => <View style={{ width: 12 * scale }} />}
                        renderItem={({ item }) => {
                          const img = toAbsoluteUrl(item.imageUrl || item.images?.[0]);
                          const price = item.discountedPrice ?? item.price;

                          return (
                            <View style={{ width: 160 * scale, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e4e4e7', borderRadius: 12 * scale, padding: 12 * scale }}>
                              <View style={{ backgroundColor: '#f4f4f5', borderRadius: 8 * scale, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', height: 96 * scale }}>
                                {img ? (
                                  <Image source={{ uri: img }} style={{ width: 96 * scale, height: 96 * scale }} resizeMode="cover" />
                                ) : (
                                  <View style={{ width: 96 * scale, height: 96 * scale }} />
                                )}
                              </View>
                              <Text style={{ fontSize: 14 * scale, fontWeight: '600', color: '#18181b', textAlign: 'center', marginTop: 8 * scale }} numberOfLines={2}>
                                {item.name}
                              </Text>
                              <Text style={{ fontSize: 12 * scale, color: '#52525b', textAlign: 'center', marginTop: 4 * scale }}>
                                {typeof price === 'number' ? `₹${Math.round(price)}` : ''}
                              </Text>
                              <Pressable
                                onPress={() => {
                                  closeAll();
                                  const idOrSlug = String(item.slug || item._id || item.id);
                                  navigation.navigate('ProductDetails', { idOrSlug });
                                }}
                                style={{ backgroundColor: '#4b3a33', borderRadius: 6 * scale, paddingHorizontal: 12 * scale, paddingVertical: 8 * scale, marginTop: 12 * scale, alignItems: 'center' }}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                              >
                                <Text style={{ color: '#fff', fontSize: 12 * scale, fontWeight: '600' }}>View</Text>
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
                            left: -4 * scale,
                            right: -4 * scale,
                            top: 88 * scale,
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                          }}
                        >
                          <Pressable onPress={() => scrollRecommended('prev')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                            <View style={{ width: 36 * scale, height: 36 * scale, borderRadius: 18 * scale, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e4e4e7', alignItems: 'center', justifyContent: 'center' }}>
                              <Ionicons name="chevron-back" size={20 * scale} color="#111" />
                            </View>
                          </Pressable>
                          <Pressable onPress={() => scrollRecommended('next')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                            <View style={{ width: 36 * scale, height: 36 * scale, borderRadius: 18 * scale, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e4e4e7', alignItems: 'center', justifyContent: 'center' }}>
                              <Ionicons name="chevron-forward" size={20 * scale} color="#111" />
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
            <View>
              {promoMessages.length > 0 ? (
                <View style={{ backgroundColor: '#fef3c7', borderWidth: 1, borderColor: '#fde68a', borderRadius: 12 * scale, padding: 16 * scale }}>
                  <View className="flex-row items-start">
                    <Ionicons name="gift-outline" size={18 * scale} color="#d97706" style={{ marginTop: 1 * scale, marginRight: 8 * scale }} />
                    <Text style={{ fontSize: 14 * scale, color: '#27272a', flex: 1 }}>{promoMessages[0].message}</Text>
                  </View>
                </View>
              ) : null}

              {items.slice(0, 6).map((it) => {
                const src = toAbsoluteUrl(it.imageUrl);
                const lineTotal = Math.round((it.qty || 0) * (it.price || 0));
                const isFree = Boolean((it as any).isFree);
                const isGift = Boolean((it as any).isGift);
                return (
                  <View key={`${it.id}-${isFree ? 'free' : 'paid'}-${isGift ? 'gift' : 'nogift'}`} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 * scale }}>
                    <View style={{ height: 48 * scale, width: 48 * scale, borderRadius: 8 * scale, backgroundColor: '#f4f4f5', overflow: 'hidden', marginRight: 12 * scale }}>
                      {src ? <Image source={{ uri: src }} style={{ width: 48 * scale, height: 48 * scale }} /> : null}
                    </View>

                    <View style={{ flex: 1 }}>
                      <View className="flex-row items-start justify-between">
                        <View style={{ flex: 1, paddingRight: 8 * scale }}>
                          <Text style={{ fontSize: 14 * scale, fontWeight: '600', color: '#18181b' }} numberOfLines={2}>
                            {it.name}
                          </Text>
                          {isFree || isGift ? (
                            <View style={{ marginTop: 4 * scale, alignSelf: 'flex-start', paddingHorizontal: 8 * scale, paddingVertical: 2 * scale, borderRadius: 9999, backgroundColor: isFree ? '#d1fae5' : '#ede9fe' }}>
                              <Text style={{ fontSize: 10 * scale, fontWeight: '800', color: isFree ? '#065f46' : '#5b21b6' }}>
                                {isFree ? 'Free Product' : 'Gift Product'}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={{ fontSize: 14 * scale, fontWeight: '600', color: '#18181b' }}>{isFree || isGift ? '₹0' : `₹${lineTotal}`}</Text>
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 * scale }}>
                        {isFree || isGift ? (
                          <View style={{ paddingHorizontal: 8 * scale, paddingVertical: 4 * scale, borderRadius: 8 * scale, borderWidth: 1, borderColor: '#e4e4e7', backgroundColor: '#fafafa' }}>
                            <Text style={{ fontSize: 12 * scale, fontWeight: '600', color: '#3f3f46' }}>Qty: {it.qty || 1}</Text>
                          </View>
                        ) : (
                          <>
                            <Pressable
                              onPress={() => dispatch(setQty({ id: it.id, qty: Math.max(1, (it.qty || 1) - 1), isFree, isGift }))}
                              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                              style={{ width: 28 * scale, height: 28 * scale, borderRadius: 6 * scale, borderWidth: 1, borderColor: '#e4e4e7', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}
                            >
                              <Ionicons name="remove" size={14 * scale} color="#111" />
                            </Pressable>
                            <View style={{ width: 36 * scale, alignItems: 'center' }}>
                              <Text style={{ fontSize: 14 * scale, fontWeight: '600', color: '#18181b' }}>{it.qty}</Text>
                            </View>
                            <Pressable
                              onPress={() => {
                                const nextQty = (it.qty || 1) + 1;
                                if (nextQty > 10) {
                                  Alert.alert('Limit reached', 'Maximum 10 units per product allowed');
                                  return;
                                }
                                dispatch(setQty({ id: it.id, qty: nextQty, isFree, isGift }));
                              }}
                              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                              style={{ width: 28 * scale, height: 28 * scale, borderRadius: 6 * scale, borderWidth: 1, borderColor: '#e4e4e7', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}
                            >
                              <Ionicons name="add" size={14 * scale} color="#111" />
                            </Pressable>
                          </>
                        )}

                        <Pressable
                          onPress={() => {
                            dispatch(removeFromCart({ id: it.id, isFree, isGift }));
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
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                          style={{ marginLeft: 12 * scale, width: 28 * scale, height: 28 * scale, alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Ionicons name="close" size={18 * scale} color="#991b1b" />
                        </Pressable>
                      </View>

                      <Text style={{ fontSize: 12 * scale, color: '#71717a', marginTop: 4 * scale }}>
                        {it.qty} × {(isFree || isGift) ? '₹0' : `₹${Math.round(it.price || 0)}`}
                      </Text>
                    </View>
                  </View>
                );
              })}

              <View style={{ height: 1, backgroundColor: '#e4e4e7', marginVertical: 8 * scale }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 14 * scale, color: '#3f3f46' }}>Subtotal</Text>
                <Text style={{ fontSize: 14 * scale, fontWeight: '600', color: '#18181b' }}>₹{Math.round(cartTotal)}</Text>
              </View>
              {couponDiscount > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 * scale }}>
                  <Text style={{ fontSize: 12 * scale, color: '#047857' }}>Coupon ({appliedCoupon?.code})</Text>
                  <Text style={{ fontSize: 12 * scale, fontWeight: '600', color: '#047857' }}>-₹{Math.round(couponDiscount)}</Text>
                </View>
              )}
              {couponDiscount > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 * scale }}>
                  <Text style={{ fontSize: 14 * scale, fontWeight: '600', color: '#18181b' }}>Total</Text>
                  <Text style={{ fontSize: 14 * scale, fontWeight: '800', color: '#18181b' }}>₹{Math.round(finalCartTotal)}</Text>
                </View>
              )}
            </View>
          )}
        </View>

        {items.length > 0 ? (
          <SafeBottomBar minBottomPadding={60} style={{ borderTopWidth: 1, borderTopColor: '#e4e4e7', backgroundColor: '#fff', paddingHorizontal: 16 * scale, paddingVertical: 16 * scale }}>
            <Pressable
              onPress={openOffers}
              style={{ width: '100%', marginBottom: 16 * scale, backgroundColor: '#4b3a33', borderRadius: 6 * scale, paddingVertical: 12 * scale, alignItems: 'center' }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={{ color: '#fff', fontWeight: '600', fontSize: 12 * scale, letterSpacing: 1 }}>
                {appliedCoupon ? `OFFER APPLIED: ${appliedCoupon.code}` : 'APPLY OFFERS'}
              </Text>
            </Pressable>

            <View style={{ marginBottom: 16 * scale, paddingVertical: 12 * scale, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#e4e4e7' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 14 * scale, fontWeight: '500', color: '#18181b' }}>Subtotal</Text>
                <Text style={{ fontSize: 14 * scale, fontWeight: '600', color: '#18181b' }}>₹{Math.round(cartTotal)}</Text>
              </View>
              {couponDiscount > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 * scale }}>
                  <Text style={{ fontSize: 14 * scale, fontWeight: '500', color: '#047857' }}>Coupon Discount ({appliedCoupon?.code})</Text>
                  <Text style={{ fontSize: 14 * scale, fontWeight: '600', color: '#047857' }}>-₹{Math.round(couponDiscount)}</Text>
                </View>
              )}
              {couponDiscount > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 * scale }}>
                  <Text style={{ fontSize: 14 * scale, fontWeight: '600', color: '#18181b' }}>Total</Text>
                  <Text style={{ fontSize: 14 * scale, fontWeight: '800', color: '#18181b' }}>₹{Math.round(finalCartTotal)}</Text>
                </View>
              )}
            </View>

            <Pressable onPress={openCheckout} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <LinearGradient
                colors={GOLD_GRADIENT_COLORS}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ borderRadius: 12 * scale, paddingVertical: 14 * scale, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ color: '#000', fontWeight: '600', fontSize: 16 * scale }}>Checkout</Text>
              </LinearGradient>
            </Pressable>
          </SafeBottomBar>
        ) : null}
      </SlideOver>
    </>
  );
}
