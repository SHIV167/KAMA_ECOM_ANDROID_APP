import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState, useCallback, useEffect } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  LayoutAnimation,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  UIManager,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';
import { useResponsive } from '../hooks/useResponsive';

// Enable LayoutAnimation for Android
if (
  Platform.OS === 'android' &&
  typeof (UIManager as any).setLayoutAnimationEnabledExperimental === 'function'
) {
  (UIManager as any).setLayoutAnimationEnabledExperimental(true);
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type ConfigResponse = {
  googleMapsApiKey?: string;
};

type Store = {
  _id: string;
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  phone: string;
  email: string;
  website: string;
  hours: string;
  type: string;
  notes: string;
  isActive: boolean;
  latitude: number;
  longitude: number;
  image?: string;
};

type StoresResponse = Store[];

// Modern store type configuration with gradients
const STORE_TYPE_CONFIG: Record<string, { gradient: string[]; icon: string; badge: string }> = {
  'Exclusive Store': { 
    gradient: ['#7c3aed', '#a855f7'], 
    icon: 'diamond',
    badge: 'Premium'
  },
  'Standalone': { 
    gradient: ['#ad3132', '#c44040'], 
    icon: 'storefront',
    badge: 'Flagship'
  },
  'Mall': { 
    gradient: ['#2563eb', '#3b82f6'], 
    icon: 'business',
    badge: 'Popular'
  },
  'Partner': { 
    gradient: ['#dc2626', '#f43f5e'], 
    icon: 'hand-left',
    badge: 'Partner'
  },
  'default': { 
    gradient: ['#52525b', '#71717a'], 
    icon: 'location',
    badge: 'Store'
  },
};

export default function StoreLocatorScreen() {
  const navigation = useNavigation<any>();
  const { isTablet, contentWidth } = useResponsive();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const SectionHeader = useCallback(
    ({
      icon,
      iconBg,
      iconColor,
      title,
      subtitle,
    }: {
      icon: any;
      iconBg: string;
      iconColor: string;
      title: string;
      subtitle?: string;
    }) => (
      <View className="flex-row items-center mb-4">
        <View className={`w-11 h-11 ${iconBg} rounded-2xl items-center justify-center`}>
          <Ionicons name={icon} size={22} color={iconColor} />
        </View>
        <View className="ml-3 flex-1">
          <Text className="text-zinc-900 font-extrabold text-xl tracking-tight" numberOfLines={1}>{title}</Text>
          {subtitle ? <Text className="text-zinc-500 text-xs mt-1" numberOfLines={2}>{subtitle}</Text> : null}
        </View>
      </View>
    ),
    []
  );

  useEffect(() => {
    console.log('[StoreLocatorScreen] mounted');
    return () => console.log('[StoreLocatorScreen] unmounted');
  }, []);

  // Fetch config for Google Maps API key
  const { data: config, isLoading: configLoading, error: configError } = useQuery<ConfigResponse>({
    queryKey: ['config'],
    queryFn: async () => apiRequest<ConfigResponse>('GET', '/api/config', undefined, { auth: false }),
    staleTime: 10 * 60 * 1000,
  });

  const {
    data: stores,
    isLoading,
    error,
    refetch
  } = useQuery<StoresResponse>({
    queryKey: ['stores'],
    queryFn: async () => {
      const res = await apiRequest<unknown>('GET', '/api/stores', undefined, { auth: false });
      if (Array.isArray(res)) return res as StoresResponse;
      const wrapped =
        (res as any)?.stores ??
        (res as any)?.data ??
        (res as any)?.items;
      return Array.isArray(wrapped) ? (wrapped as StoresResponse) : [];
    },
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (configLoading) {
      console.log('[StoreLocatorScreen] config loading');
    } else if (configError) {
      console.log('[StoreLocatorScreen] config error:', configError);
    } else {
      console.log('[StoreLocatorScreen] config loaded');
    }
  }, [configLoading, configError]);

  useEffect(() => {
    if (isLoading) {
      console.log('[StoreLocatorScreen] stores loading');
      return;
    }
    if (error) {
      console.log('[StoreLocatorScreen] stores error:', error);
      return;
    }
    console.log('[StoreLocatorScreen] stores loaded:', Array.isArray(stores) ? stores.length : typeof stores);
  }, [stores, isLoading, error]);

  const googleMapsApiKey = config?.googleMapsApiKey;

  // Pull to refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  // Get unique cities and types
  const cities = useMemo(() => {
    if (!stores) return [];
    return [...new Set(stores.map(s => s.city))].sort();
  }, [stores]);

  const types = useMemo(() => {
    if (!stores) return [];
    return [...new Set(stores.map(s => s.type).filter(Boolean))].sort();
  }, [stores]);

  // Filter stores
  const filteredStores = useMemo(() => {
    if (!stores) return [];
    return stores.filter(store => {
      const matchesSearch = searchQuery === '' ||
        store.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        store.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
        store.address.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCity = !selectedCity || store.city === selectedCity;
      const matchesType = !selectedType || store.type === selectedType;
      return matchesSearch && matchesCity && matchesType;
    });
  }, [stores, searchQuery, selectedCity, selectedType]);

  const getDirectionsUrl = (store: Store) => {
    if (googleMapsApiKey) {
      return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(store.latitude + ',' + store.longitude)}&key=${googleMapsApiKey}`;
    }
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(store.latitude + ',' + store.longitude)}`;
  };

  const getMapUrl = (store: Store) => {
    if (googleMapsApiKey) {
      return `https://www.google.com/maps/search/?api=1&query=${store.latitude},${store.longitude}&key=${googleMapsApiKey}`;
    }
    return `https://www.google.com/maps?q=${store.latitude},${store.longitude}`;
  };

  const openUrl = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert('Not supported', 'This action is not supported on your device.');
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert('Failed', 'Unable to open link.');
    }
  };

  const toggleStoreSelection = (store: Store) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedStore(selectedStore?._id === store._id ? null : store);
  };

  const renderStoreCard = ({ item: store, index }: { item: Store; index: number }) => {
    const typeConfig = STORE_TYPE_CONFIG[store.type] || STORE_TYPE_CONFIG.default;
    const isSelected = selectedStore?._id === store._id;

    return (
      <Pressable
        onPress={() => toggleStoreSelection(store)}
        className="bg-white rounded-3xl mb-4 overflow-hidden mx-4 border border-zinc-100"
        style={{
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.06,
          shadowRadius: 14,
          elevation: 4,
        }}
      >
        {/* Store Type Header with Gradient */}
        <LinearGradient
          colors={typeConfig.gradient as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ paddingHorizontal: 16, paddingVertical: 12 }}
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center flex-1">
              <View className="w-8 h-8 bg-white/20 rounded-lg items-center justify-center mr-3">
                <Ionicons name={typeConfig.icon as any} size={16} color="#fff" />
              </View>
              <View className="flex-1">
                <Text className="text-white font-bold text-base" numberOfLines={1}>{store.name}</Text>
                <View className="flex-row items-center mt-0.5">
                  <View className="bg-white/20 px-2 py-0.5 rounded-full mr-2">
                    <Text className="text-white text-xs font-semibold">{typeConfig.badge}</Text>
                  </View>
                  <View className="flex-row items-center">
                    <View className={`w-1.5 h-1.5 rounded-full mr-1 ${store.isActive ? 'bg-green-400' : 'bg-red-400'}`} />
                    <Text className="text-white/90 text-xs font-medium">{store.isActive ? 'Open Now' : 'Closed'}</Text>
                  </View>
                </View>
              </View>
            </View>

            <Ionicons
              name={isSelected ? 'chevron-up' : 'chevron-down'}
              size={18}
              color="rgba(255,255,255,0.85)"
            />
          </View>
        </LinearGradient>

        {/* Store Details */}
        <View className="p-4">
          {/* Address */}
          <View className="flex-row items-start mb-3">
            <View className="w-9 h-9 bg-red-50 rounded-xl items-center justify-center mt-0.5">
              <Ionicons name="location" size={18} color="#ad3132" />
            </View>
            <View className="ml-3 flex-1">
              <Text className="text-zinc-800 font-semibold text-sm leading-5" numberOfLines={2}>{store.address}</Text>
              <Text className="text-zinc-500 text-xs mt-0.5" numberOfLines={1}>{store.city}, {store.state}</Text>
            </View>
          </View>

          {/* Info Chips Row */}
          <View className="flex-row mb-3">
            {store.phone ? (
              <Pressable
                onPress={() => openUrl(`tel:${store.phone}`)}
                className="flex-1 flex-row items-center bg-zinc-50 px-3 py-2.5 rounded-xl border border-zinc-100 mr-2"
              >
                <View className="w-7 h-7 bg-blue-50 rounded-lg items-center justify-center">
                  <Ionicons name="call" size={14} color="#2563eb" />
                </View>
                <Text className="text-blue-600 font-semibold text-xs ml-2 flex-1" numberOfLines={1}>{store.phone}</Text>
              </Pressable>
            ) : null}
            {store.hours ? (
              <View className="flex-1 flex-row items-center bg-zinc-50 px-3 py-2.5 rounded-xl border border-zinc-100">
                <View className="w-7 h-7 bg-amber-50 rounded-lg items-center justify-center">
                  <Ionicons name="time" size={14} color="#d97706" />
                </View>
                <Text className="text-zinc-600 font-medium text-xs ml-2 flex-1" numberOfLines={1}>{store.hours}</Text>
              </View>
            ) : null}
          </View>

          {/* Always Visible Action Buttons */}
          <View className="flex-row items-center">
            <Pressable
              onPress={() => openUrl(getDirectionsUrl(store))}
              className="flex-1 flex-row items-center justify-center py-3 rounded-xl mr-2"
              style={{ backgroundColor: '#ad3132' }}
            >
              <Ionicons name="navigate" size={16} color="#fff" />
              <Text className="text-white font-bold text-xs ml-1.5">Get Directions</Text>
            </Pressable>
            <Pressable
              onPress={() => openUrl(getMapUrl(store))}
              className="flex-1 flex-row items-center justify-center py-3 rounded-xl bg-zinc-50 border border-zinc-200 mr-2"
            >
              <Ionicons name="map" size={16} color="#52525b" />
              <Text className="text-zinc-700 font-bold text-xs ml-1.5">View Map</Text>
            </Pressable>
            {store.phone ? (
              <Pressable
                onPress={() => openUrl(`tel:${store.phone}`)}
                className="flex-row items-center justify-center py-3 px-4 rounded-xl bg-zinc-50 border border-zinc-200"
              >
                <Ionicons name="call" size={16} color="#2563eb" />
              </Pressable>
            ) : null}
          </View>

          {/* Expanded Details */}
          {isSelected && (
            <>
              {/* Email & Website */}
              <View className="flex-row mt-3 pt-3 border-t border-zinc-100">
                {store.email && (
                  <Pressable
                    onPress={() => openUrl(`mailto:${store.email}`)}
                    className="flex-1 flex-row items-center bg-zinc-50 px-3 py-2.5 rounded-xl border border-zinc-100 mr-2"
                  >
                    <View className="w-7 h-7 bg-violet-50 rounded-lg items-center justify-center">
                      <Ionicons name="mail" size={14} color="#7c3aed" />
                    </View>
                    <Text className="text-violet-600 font-medium text-xs ml-2" numberOfLines={1}>{store.email}</Text>
                  </Pressable>
                )}
                {store.website && (
                  <Pressable
                    onPress={() => openUrl(store.website)}
                    className="flex-1 flex-row items-center bg-zinc-50 px-3 py-2.5 rounded-xl border border-zinc-100"
                  >
                    <View className="w-7 h-7 bg-red-50 rounded-lg items-center justify-center">
                      <Ionicons name="globe" size={14} color="#ad3132" />
                    </View>
                    <Text className="text-red-600 font-medium text-xs ml-2">Website</Text>
                  </Pressable>
                )}
              </View>

              {/* Notes */}
              {store.notes && (
                <View className="bg-amber-50 rounded-xl p-3 mt-3 border border-amber-100">
                  <View className="flex-row items-center mb-1">
                    <Ionicons name="information-circle" size={14} color="#d97706" />
                    <Text className="text-amber-700 font-semibold text-xs ml-1">Note</Text>
                  </View>
                  <Text className="text-zinc-600 text-xs leading-4" numberOfLines={4}>{store.notes}</Text>
                </View>
              )}
            </>
          )}
        </View>
      </Pressable>
    );
  };

  const renderFilterChip = (label: string, isSelected: boolean, onPress: () => void, color?: string) => (
    <Pressable
      onPress={onPress}
      className={`rounded-full mr-2 ${isSelected ? '' : 'bg-zinc-100 border border-zinc-200'}`}
      style={
        isSelected
          ? {
              backgroundColor: color || '#ad3132',
              height: 32,
              paddingHorizontal: 16,
              alignItems: 'center',
              justifyContent: 'center',
            }
          : { height: 32, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' }
      }
    >
      <Text className={`text-xs font-semibold ${isSelected ? 'text-white' : 'text-zinc-600'}`} style={{ textAlign: 'center' }}>
        {label}
      </Text>
    </Pressable>
  );

  const renderMapPreview = () => {
    const active = selectedStore;

    return (
      <View className="mx-4 mt-6">
        <View
          className="bg-white rounded-3xl overflow-hidden border border-zinc-100"
          style={{
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.05,
            shadowRadius: 14,
            elevation: 4,
          }}
        >
          <View className="p-4 border-b border-zinc-100">
            <SectionHeader
              icon="map"
              iconBg="bg-red-100"
              iconColor="#ad3132"
              title="Map Preview"
              subtitle="Tap a store to view location"
            />
          </View>
          <View className="h-36 bg-zinc-50 items-center justify-center">
            {active ? (
              <Pressable
                onPress={() => openUrl(getMapUrl(active))}
                className="items-center"
              >
                <View className="w-14 h-14 bg-red-100 rounded-2xl items-center justify-center mb-2">
                  <Ionicons name="navigate" size={28} color="#ad3132" />
                </View>
                <Text className="text-zinc-800 font-bold text-sm">{active.name}</Text>
                <Text className="text-zinc-500 text-xs mt-0.5">{active.city}, {active.state}</Text>
                <Text className="text-red-600 text-xs font-semibold mt-1.5">Tap to open in Maps</Text>
              </Pressable>
            ) : (
              <>
                <Ionicons name="map-outline" size={40} color="#d4d4d8" />
                <Text className="text-zinc-400 font-medium text-sm mt-2">Select a store to view on map</Text>
              </>
            )}
          </View>

          {active && (
            <View className="p-4 flex-row items-center">
              <Pressable
                onPress={() => openUrl(getDirectionsUrl(active))}
                className="flex-1 flex-row items-center justify-center py-3 rounded-xl mr-2"
                style={{ backgroundColor: '#ad3132' }}
              >
                <Ionicons name="navigate" size={16} color="#fff" />
                <Text className="text-white font-bold text-xs ml-1.5">Get Directions</Text>
              </Pressable>
              <Pressable
                onPress={() => openUrl(`tel:${active.phone}`)}
                className="flex-row items-center justify-center py-3 px-4 rounded-xl bg-zinc-50 border border-zinc-200"
              >
                <Ionicons name="call" size={16} color="#2563eb" />
                <Text className="text-blue-600 font-bold text-xs ml-1.5">Call</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    );
  };

  // Stats section
  const renderStats = () => (
    <View
      className="flex-row py-3 px-3 bg-white mx-4 rounded-2xl -mt-8 z-10 border border-zinc-100"
      style={{
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 5,
      }}
    >
      <View className="flex-1 items-center bg-red-50 rounded-xl py-3 px-1">
        <View className="w-8 h-8 bg-red-100 rounded-lg items-center justify-center mb-1">
          <Ionicons name="storefront" size={16} color="#ad3132" />
        </View>
        <Text className="text-zinc-900 font-extrabold text-sm" numberOfLines={1}>
          {stores?.length || 0}
        </Text>
        <Text className="text-zinc-500 text-xs" numberOfLines={1}>
          Stores
        </Text>
      </View>

      <View style={{ width: 8 }} />

      <View className="flex-1 items-center bg-blue-50 rounded-xl py-3 px-1">
        <View className="w-8 h-8 bg-blue-100 rounded-lg items-center justify-center mb-1">
          <Ionicons name="location" size={16} color="#2563eb" />
        </View>
        <Text className="text-zinc-900 font-extrabold text-sm" numberOfLines={1}>
          {cities.length}
        </Text>
        <Text className="text-zinc-500 text-xs" numberOfLines={1}>
          Cities
        </Text>
      </View>

      <View style={{ width: 8 }} />

      <View className="flex-1 items-center bg-amber-50 rounded-xl py-3 px-1">
        <View className="w-8 h-8 bg-amber-100 rounded-lg items-center justify-center mb-1">
          <Ionicons name="checkmark-circle" size={16} color="#d97706" />
        </View>
        <Text className="text-zinc-900 font-extrabold text-sm" numberOfLines={1}>
          {stores?.filter((s) => s.isActive).length || 0}
        </Text>
        <Text className="text-zinc-500 text-xs" numberOfLines={1}>
          Open Now
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={[]} className="flex-1" style={{ flex: 1, backgroundColor: '#fafaf9' }}>
      <MobileHeader
        title="Store Locator"
        showBack
        onBack={() => {
          if (navigation && typeof (navigation as any).goBack === 'function') {
            (navigation as any).goBack();
          }
        }}
      />

      <FlatList
        style={{ flex: 1 }}
        data={isLoading || error ? [] : filteredStores}
        renderItem={renderStoreCard}
        keyExtractor={(item) => String((item as any)?._id ?? (item as any)?.id ?? '')}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: 0,
          paddingBottom: 32,
          ...(isTablet ? { maxWidth: contentWidth, alignSelf: 'center', width: '100%' } : {}),
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#ad3132']}
            tintColor="#ad3132"
          />
        }
        ListHeaderComponent={
          <View>
            {/* Hero Section with Gradient */}
            <LinearGradient
              colors={['#ad3132', '#8b2222', '#6b1a1a']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ paddingHorizontal: 20, paddingVertical: 28, paddingBottom: 40 }}
            >
              <View className="flex-row items-center mb-3">
                <View className="bg-white/20 rounded-full px-3 py-1.5 flex-row items-center">
                  <Ionicons name="storefront" size={14} color="#fff" />
                  <Text className="text-white text-xs font-semibold ml-1.5">Find Stores Near You</Text>
                </View>
              </View>
              <Text className="text-white font-bold text-3xl tracking-tight">Visit Our Stores</Text>
              <Text className="text-white/80 text-sm mt-2 leading-5">
                Experience authentic Ayurvedic wellness at our locations across India
              </Text>
            </LinearGradient>

            {/* Stats Cards */}
            {stores && renderStats()}

            {/* Map Preview (matches web "Select a store to view on map") */}
            {renderMapPreview()}

            {/* Search and Filters */}
            <View
              className="mx-4 mt-5 bg-white rounded-3xl p-4"
              style={{
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.06,
                shadowRadius: 14,
                elevation: 3,
              }}
            >
              {/* Search Input */}
              <View className="flex-row items-center bg-zinc-50 rounded-xl px-4 py-3 border border-zinc-200">
                <Ionicons name="search" size={18} color="#9ca3af" />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search stores, cities..."
                  placeholderTextColor="#9ca3af"
                  className="flex-1 text-zinc-900 ml-3 text-sm"
                />
                {searchQuery.length > 0 && (
                  <Pressable onPress={() => setSearchQuery('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Ionicons name="close-circle" size={18} color="#9ca3af" />
                  </Pressable>
                )}
              </View>

              {/* City Filter */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3" contentContainerStyle={{ paddingRight: 6 }}>
                {renderFilterChip('All Cities', !selectedCity, () => setSelectedCity(null))}
                {cities.slice(0, 8).map((city) => (
                  <View key={city}>
                    {renderFilterChip(city, selectedCity === city, () => setSelectedCity(city), '#2563eb')}
                  </View>
                ))}
              </ScrollView>

              {/* Type Filter */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2" contentContainerStyle={{ paddingRight: 6 }}>
                {renderFilterChip('All Types', !selectedType, () => setSelectedType(null))}
                {types.map((type) => {
                  const config2 = STORE_TYPE_CONFIG[type] || STORE_TYPE_CONFIG.default;
                  return (
                    <View key={type}>
                      {renderFilterChip(type, selectedType === type, () => setSelectedType(type), config2.gradient[0])}
                    </View>
                  );
                })}
              </ScrollView>

              {/* Results count */}
              <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-zinc-100">
                <Text className="text-zinc-500 text-xs">
                  <Text className="font-bold text-zinc-800">{filteredStores.length}</Text> stores found
                </Text>
                {(searchQuery || selectedCity || selectedType) && (
                  <Pressable
                    onPress={() => {
                      setSearchQuery('');
                      setSelectedCity(null);
                      setSelectedType(null);
                    }}
                    className="flex-row items-center"
                  >
                    <Ionicons name="close" size={12} color="#ad3132" />
                    <Text className="text-red-600 font-semibold text-xs ml-0.5">Clear</Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* Store List State */}
            {isLoading ? (
              <View className="items-center justify-center" style={{ paddingVertical: 40 }}>
                <ActivityIndicator size="large" color="#ad3132" />
                <Text className="text-zinc-500 text-sm mt-3">Loading stores...</Text>
              </View>
            ) : error ? (
              <View className="items-center justify-center px-8" style={{ paddingVertical: 40 }}>
                <View className="w-16 h-16 bg-red-100 rounded-full items-center justify-center mb-4">
                  <Ionicons name="alert-circle" size={32} color="#dc2626" />
                </View>
                <Text className="text-zinc-900 font-bold text-lg tracking-tight">Failed to Load</Text>
                <Text className="text-zinc-500 text-sm text-center mt-1">Unable to fetch store data. Please try again.</Text>
                <Pressable onPress={() => refetch()} className="mt-4 bg-red-700 px-6 py-3 rounded-xl">
                  <Text className="text-white font-semibold">Retry</Text>
                </Pressable>
              </View>
            ) : filteredStores.length === 0 ? (
              <View className="items-center justify-center px-8" style={{ paddingVertical: 40 }}>
                <View className="w-16 h-16 bg-zinc-100 rounded-full items-center justify-center mb-4">
                  <Ionicons name="storefront-outline" size={32} color="#71717a" />
                </View>
                <Text className="text-zinc-900 font-bold text-lg tracking-tight">No Stores Found</Text>
                <Text className="text-zinc-500 text-sm text-center mt-1">Try adjusting your search or filters</Text>
              </View>
            ) : null}
          </View>
        }
        ListFooterComponent={
          <View>
            {/* Help Card */}
            <View className="mx-4 mb-4">
              <LinearGradient
                colors={['#7c3aed', '#6d28d9']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ borderRadius: 20, padding: 18 }}
              >
                <View className="flex-row items-center mb-1.5">
                  <View className="w-8 h-8 bg-white/20 rounded-lg items-center justify-center mr-3">
                    <Ionicons name="help-circle" size={18} color="#fff" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-white font-bold text-base">Need Help?</Text>
                    <Text className="text-white/70 text-xs">Find the nearest store with our support team</Text>
                  </View>
                </View>
                <View className="flex-row mt-3">
                  <Pressable
                    onPress={() => openUrl('tel:18001232031')}
                    className="flex-1 bg-white py-2.5 rounded-xl flex-row items-center justify-center mr-2"
                  >
                    <Ionicons name="call" size={16} color="#7c3aed" />
                    <Text className="text-violet-600 font-bold text-xs ml-1.5">Call Us</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openUrl('https://wa.me/918001232031')}
                    className="flex-1 bg-white py-2.5 rounded-xl flex-row items-center justify-center"
                  >
                    <Ionicons name="logo-whatsapp" size={16} color="#25D366" />
                    <Text className="text-green-600 font-bold text-xs ml-1.5">WhatsApp</Text>
                  </Pressable>
                </View>
              </LinearGradient>
            </View>
          </View>
        }
      />
    </SafeAreaView>
  );
}
