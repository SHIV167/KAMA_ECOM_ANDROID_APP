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
    gradient: ['#059669', '#10b981'], 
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
          <Text className="text-zinc-900 font-extrabold text-xl">{title}</Text>
          {subtitle ? <Text className="text-zinc-500 text-xs mt-0.5">{subtitle}</Text> : null}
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
    queryFn: async () => apiRequest<StoresResponse>('GET', '/api/stores', undefined, { auth: false }),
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
        className="bg-white rounded-3xl mb-4 overflow-hidden mx-4"
        style={{
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.08,
          shadowRadius: 16,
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
              <View className="w-10 h-10 bg-white/20 rounded-xl items-center justify-center">
                <Ionicons name={typeConfig.icon as any} size={20} color="#fff" />
              </View>
              <View className="ml-3 flex-1">
                <Text className="text-white font-bold text-lg" numberOfLines={1}>{store.name}</Text>
                <View className="flex-row items-center mt-1">
                  <View className="bg-white/20 px-2 py-0.5 rounded-full">
                    <Text className="text-white text-xs font-medium">{typeConfig.badge}</Text>
                  </View>
                  <View className={`w-2 h-2 rounded-full mx-2 ${store.isActive ? 'bg-green-400' : 'bg-red-400'}`} />
                  <Text className="text-white/80 text-xs">{store.isActive ? 'Open Now' : 'Closed'}</Text>
                </View>
              </View>
            </View>
            <Ionicons 
              name={isSelected ? "chevron-up" : "chevron-down"} 
              size={20} 
              color="rgba(255,255,255,0.8)" 
            />
          </View>
        </LinearGradient>

        {/* Store Details */}
        <View className="p-4">
          {/* Location Info */}
          <View className="flex-row items-start mb-3">
            <View className="w-8 h-8 bg-emerald-50 rounded-lg items-center justify-center">
              <Ionicons name="location" size={16} color="#059669" />
            </View>
            <View className="ml-3 flex-1">
              <Text className="text-zinc-800 font-medium text-sm">{store.address}</Text>
              <Text className="text-zinc-500 text-sm">{store.city}, {store.state}</Text>
            </View>
          </View>

          {/* Contact & Hours Row */}
          <View className="flex-row mb-3">
            <View className="flex-1 flex-row items-center">
              <View className="w-8 h-8 bg-blue-50 rounded-lg items-center justify-center">
                <Ionicons name="call" size={16} color="#2563eb" />
              </View>
              <Pressable onPress={() => openUrl(`tel:${store.phone}`)}>
                <Text className="text-blue-600 font-medium text-sm ml-2">{store.phone}</Text>
              </Pressable>
            </View>
            <View className="flex-1 flex-row items-center">
              <View className="w-8 h-8 bg-amber-50 rounded-lg items-center justify-center">
                <Ionicons name="time" size={16} color="#d97706" />
              </View>
              <Text className="text-zinc-600 text-sm ml-2">{store.hours}</Text>
            </View>
          </View>

          {/* Expanded Details */}
          {isSelected && (
            <>
              {/* Email & Website */}
              <View className="flex-row mb-3 pt-2 border-t border-zinc-100">
                {store.email && (
                  <Pressable 
                    onPress={() => openUrl(`mailto:${store.email}`)}
                    className="flex-1 flex-row items-center"
                  >
                    <Ionicons name="mail-outline" size={16} color="#71717a" />
                    <Text className="text-zinc-600 text-sm ml-2" numberOfLines={1}>{store.email}</Text>
                  </Pressable>
                )}
                {store.website && (
                  <Pressable 
                    onPress={() => openUrl(store.website)}
                    className="flex-row items-center"
                  >
                    <Ionicons name="globe-outline" size={16} color="#71717a" />
                    <Text className="text-emerald-600 text-sm ml-1">Website</Text>
                  </Pressable>
                )}
              </View>

              {/* Notes */}
              {store.notes && (
                <View className="bg-zinc-50 rounded-xl p-3 mb-3">
                  <Text className="text-zinc-600 text-sm">{store.notes}</Text>
                </View>
              )}

              {/* Action Buttons */}
              <View className="flex-row gap-3">
                <Pressable
                  onPress={() => openUrl(getDirectionsUrl(store))}
                  className="flex-1 bg-emerald-600 py-3 rounded-xl flex-row items-center justify-center"
                >
                  <Ionicons name="navigate" size={18} color="#fff" />
                  <Text className="text-white font-bold text-sm ml-2">Get Directions</Text>
                </Pressable>
                <Pressable
                  onPress={() => openUrl(getMapUrl(store))}
                  className="flex-1 bg-zinc-100 py-3 rounded-xl flex-row items-center justify-center"
                >
                  <Ionicons name="map" size={18} color="#52525b" />
                  <Text className="text-zinc-700 font-bold text-sm ml-2">View on Map</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </Pressable>
    );
  };

  const renderFilterChip = (label: string, isSelected: boolean, onPress: () => void, color?: string) => (
    <Pressable
      onPress={onPress}
      className={`px-4 py-2 rounded-full mr-2 ${isSelected ? '' : 'bg-white border border-zinc-200'}`}
      style={isSelected ? { backgroundColor: color || '#059669' } : undefined}
    >
      <Text className={`text-sm font-semibold ${isSelected ? 'text-white' : 'text-zinc-700'}`}>{label}</Text>
    </Pressable>
  );

  const renderMapPreview = () => {
    const active = selectedStore;

    return (
      <View className="mx-4 mt-6">
        <View
          className="bg-white rounded-3xl overflow-hidden border border-zinc-200"
          style={{
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.06,
            shadowRadius: 12,
            elevation: 3,
          }}
        >
          <View className="p-5 border-b border-zinc-100">
            <SectionHeader
              icon="map"
              iconBg="bg-emerald-100"
              iconColor="#059669"
              title="Map Preview"
              subtitle="Select a store to view location and actions"
            />
          </View>
          <View className="h-40 bg-zinc-100 items-center justify-center">
            <Ionicons name="map" size={44} color="#71717a" />
            <Text className="text-zinc-700 font-bold mt-2">
              {active ? active.name : 'Select a store to view on map'}
            </Text>
            <Text className="text-zinc-500 text-xs mt-1">
              {active ? `${active.city}, ${active.state}` : 'Tap any store card to see details here'}
            </Text>
          </View>

          <View className="p-4">
            {active ? (
              <>
                <View className="flex-row items-start">
                  <View className="w-10 h-10 bg-emerald-50 rounded-xl items-center justify-center">
                    <Ionicons name="location" size={18} color="#059669" />
                  </View>
                  <View className="ml-3 flex-1">
                    <Text className="text-zinc-900 font-semibold" numberOfLines={1}>
                      {active.address}
                    </Text>
                    <Text className="text-zinc-500 text-sm" numberOfLines={2}>
                      {active.city}, {active.state}
                    </Text>
                  </View>
                </View>

                <View className="flex-row mt-4" style={{ gap: 10 }}>
                  <Pressable
                    onPress={() => openUrl(getDirectionsUrl(active))}
                    className="flex-1 bg-emerald-600 py-3 rounded-xl flex-row items-center justify-center"
                  >
                    <Ionicons name="navigate" size={18} color="#fff" />
                    <Text className="text-white font-bold text-sm ml-2">Directions</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openUrl(getMapUrl(active))}
                    className="flex-1 bg-zinc-100 py-3 rounded-xl flex-row items-center justify-center"
                  >
                    <Ionicons name="map" size={18} color="#52525b" />
                    <Text className="text-zinc-700 font-bold text-sm ml-2">View Map</Text>
                  </Pressable>
                </View>

                {active.phone ? (
                  <Pressable
                    onPress={() => openUrl(`tel:${active.phone}`)}
                    className="mt-3 bg-white border border-zinc-200 py-3 rounded-xl flex-row items-center justify-center"
                  >
                    <Ionicons name="call" size={18} color="#2563eb" />
                    <Text className="text-blue-600 font-bold text-sm ml-2">Call Store</Text>
                  </Pressable>
                ) : null}
              </>
            ) : (
              <View className="flex-row items-center justify-between">
                <Text className="text-zinc-600 text-sm">Map preview will appear here</Text>
                <View className="w-10 h-10 bg-zinc-100 rounded-xl items-center justify-center">
                  <Ionicons name="chevron-down" size={18} color="#71717a" />
                </View>
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  // Stats section
  const renderStats = () => (
    <View className="flex-row justify-around py-4 px-4 bg-white mx-4 rounded-2xl -mt-6 z-10"
      style={{
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 5,
      }}
    >
      <View className="items-center">
        <View className="w-12 h-12 bg-emerald-100 rounded-xl items-center justify-center mb-1">
          <Ionicons name="storefront" size={24} color="#059669" />
        </View>
        <Text className="text-zinc-900 font-bold text-xl">{stores?.length || 0}</Text>
        <Text className="text-zinc-500 text-xs">Total Stores</Text>
      </View>
      <View className="items-center">
        <View className="w-12 h-12 bg-blue-100 rounded-xl items-center justify-center mb-1">
          <Ionicons name="location" size={24} color="#2563eb" />
        </View>
        <Text className="text-zinc-900 font-bold text-xl">{cities.length}</Text>
        <Text className="text-zinc-500 text-xs">Cities</Text>
      </View>
      <View className="items-center">
        <View className="w-12 h-12 bg-amber-100 rounded-xl items-center justify-center mb-1">
          <Ionicons name="checkmark-circle" size={24} color="#d97706" />
        </View>
        <Text className="text-zinc-900 font-bold text-xl">{stores?.filter(s => s.isActive).length || 0}</Text>
        <Text className="text-zinc-500 text-xs">Open Now</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} className="flex-1" style={{ flex: 1, backgroundColor: '#fafaf9' }}>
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
        contentContainerStyle={{ paddingTop: 0, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#059669']}
            tintColor="#059669"
          />
        }
        ListHeaderComponent={
          <View>
            {/* Hero Section with Gradient */}
            <LinearGradient
              colors={['#059669', '#047857', '#065f46']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ paddingHorizontal: 16, paddingVertical: 28, paddingBottom: 40 }}
            >
              <View className="flex-row items-center mb-2">
                <View className="bg-white/20 rounded-full px-3 py-1 flex-row items-center">
                  <Ionicons name="location" size={12} color="#fff" />
                  <Text className="text-white text-xs font-medium ml-1">Find Stores Near You</Text>
                </View>
              </View>
              <Text className="text-white font-bold text-3xl">Visit Our Stores</Text>
              <Text className="text-white/80 text-sm mt-2">
                Experience authentic Ayurvedic wellness at our locations across India
              </Text>
            </LinearGradient>

            {/* Stats Cards */}
            {stores && renderStats()}

            {/* Map Preview (matches web "Select a store to view on map") */}
            {renderMapPreview()}

            {/* Search and Filters */}
            <View
              className="mx-4 mt-6 bg-white rounded-3xl p-5"
              style={{
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.06,
                shadowRadius: 14,
                elevation: 3,
              }}
            >
              <SectionHeader
                icon="search"
                iconBg="bg-zinc-100"
                iconColor="#111827"
                title="Search & Filters"
                subtitle="Find stores by name, city, or type"
              />

              {/* Search Input */}
              <View className="flex-row items-center bg-white rounded-2xl px-4 py-3.5 border border-zinc-200">
                <Ionicons name="search" size={20} color="#9ca3af" />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search stores, cities..."
                  placeholderTextColor="#9ca3af"
                  className="flex-1 text-zinc-900 ml-3 text-base"
                />
                {searchQuery.length > 0 && (
                  <Pressable onPress={() => setSearchQuery('')} hitSlop={10}>
                    <Ionicons name="close-circle" size={20} color="#9ca3af" />
                  </Pressable>
                )}
              </View>

              {/* City Filter */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-4" contentContainerStyle={{ paddingRight: 6 }}>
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
              <View className="flex-row items-center justify-between mt-4">
                <Text className="text-zinc-600 text-sm">
                  <Text className="font-bold text-zinc-900">{filteredStores.length}</Text> stores found
                </Text>
                {(searchQuery || selectedCity || selectedType) && (
                  <Pressable
                    onPress={() => {
                      setSearchQuery('');
                      setSelectedCity(null);
                      setSelectedType(null);
                    }}
                  >
                    <Text className="text-emerald-600 font-semibold text-sm">Clear Filters</Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* Store List State */}
            {isLoading ? (
              <View className="items-center justify-center" style={{ paddingVertical: 40 }}>
                <ActivityIndicator size="large" color="#059669" />
                <Text className="text-zinc-500 text-sm mt-3">Loading stores...</Text>
              </View>
            ) : error ? (
              <View className="items-center justify-center px-8" style={{ paddingVertical: 40 }}>
                <View className="w-16 h-16 bg-red-100 rounded-full items-center justify-center mb-4">
                  <Ionicons name="alert-circle" size={32} color="#dc2626" />
                </View>
                <Text className="text-zinc-800 font-bold text-lg">Failed to Load</Text>
                <Text className="text-zinc-500 text-sm text-center mt-1">Unable to fetch store data. Please try again.</Text>
                <Pressable onPress={() => refetch()} className="mt-4 bg-emerald-600 px-6 py-3 rounded-xl">
                  <Text className="text-white font-semibold">Retry</Text>
                </Pressable>
              </View>
            ) : filteredStores.length === 0 ? (
              <View className="items-center justify-center px-8" style={{ paddingVertical: 40 }}>
                <View className="w-16 h-16 bg-zinc-100 rounded-full items-center justify-center mb-4">
                  <Ionicons name="storefront-outline" size={32} color="#71717a" />
                </View>
                <Text className="text-zinc-800 font-bold text-lg">No Stores Found</Text>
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
                style={{ borderRadius: 20, padding: 20 }}
              >
                <View className="flex-row items-center mb-2">
                  <Ionicons name="help-circle" size={24} color="#fff" />
                  <Text className="text-white font-bold text-lg ml-2">Need Help?</Text>
                </View>
                <Text className="text-white/80 text-sm">Our support team can help you find the nearest store</Text>
                <View className="flex-row mt-4">
                  <Pressable
                    onPress={() => openUrl('tel:18001232031')}
                    className="flex-1 bg-white py-3 rounded-xl flex-row items-center justify-center mr-3"
                  >
                    <Ionicons name="call" size={18} color="#7c3aed" />
                    <Text className="text-violet-600 font-bold text-sm ml-2">Call Us</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openUrl('https://wa.me/918001232031')}
                    className="flex-1 bg-white py-3 rounded-xl flex-row items-center justify-center"
                  >
                    <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
                    <Text className="text-green-600 font-bold text-sm ml-2">WhatsApp</Text>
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
