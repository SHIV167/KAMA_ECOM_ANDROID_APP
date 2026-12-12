import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState, useEffect } from 'react';
import { Alert, Pressable, Text, TextInput, View, ActivityIndicator, Switch } from 'react-native';
import Toast from 'react-native-toast-message';
import { ScrollView } from '../components/UniversalScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import MobileHeader from '../components/MobileHeader';
import type { AppDispatch, RootState } from '../store';
import { fetchCurrentUser, logoutUser, updateProfile } from '../store/slices/authSlice';
import * as Location from 'expo-location';

type TabKey = 'profile' | 'orders' | 'addresses' | 'notifications' | 'tickets';

type Order = {
  id: string;
  _id?: string;
  orderNumber?: string;
  status?: string;
  createdAt?: string;
  totalAmount?: number;
  paymentStatus?: string;
  paymentMethod?: string;
  items?: Array<{
    id: string;
    productId: string;
    quantity: number;
    price: number;
    product?: {
      _id: string;
      name: string;
      images?: string[];
    };
  }>;
};

type UserAlert = {
  id: number;
  title: string;
  message: string;
  type?: string;
  is_read?: boolean;
  metadata?: any;
  created_at: string;
};

type AlertsResponse = {
  success: boolean;
  alerts: UserAlert[];
  unreadCount: number;
};

type OrdersResponse = {
  orders?: Order[];
  total?: number;
};

type UserAddress = {
  id: string;
  userId?: number;
  label?: string | null;
  name?: string | null;
  phone?: string | null;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
};

type AddressesResponse = { addresses: UserAddress[] };

type PostalApiResponse = Array<{
  Status?: string;
  PostOffice?: Array<{
    District?: string;
    State?: string;
    Country?: string;
  }>;
}>;

function formatINR(amount?: number | string | null): string {
  if (amount === undefined || amount === null) return '';
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(num)) return '';
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const THEME_RED = '#ad3132';

function getStatusColor(status?: string): string {
  const s = (status || '').toLowerCase();
  if (s === 'delivered') return '#059669';
  if (s === 'shipped' || s === 'in transit') return '#2563eb';
  if (s === 'processing' || s === 'confirmed') return '#d97706';
  if (s === 'cancelled' || s === 'refunded') return '#dc2626';
  return '#71717a';
}

export default function AccountScreen() {
  const dispatch = useDispatch<AppDispatch>();
  const navigation = useNavigation<any>();
  const user = useSelector((s: RootState) => s.auth.user);

  const [tab, setTab] = useState<TabKey>('profile');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });

  const [editingAddress, setEditingAddress] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [isLocationDetected, setIsLocationDetected] = useState(false);
  const [addressForm, setAddressForm] = useState({
    address: user?.address || '',
    city: user?.city || '',
    state: user?.state || '',
    zipCode: user?.zipCode || '',
    phone: user?.phone || '',
    country: 'India',
    isDefault: true,
    latitude: null as number | null,
    longitude: null as number | null,
    locationSource: 'manual' as 'manual' | 'current_location',
  });

  const normalizedUserId = user?.id;

  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const { data: ordersResp, isLoading: isOrdersLoading } = useQuery<OrdersResponse>({
    queryKey: ['orders', normalizedUserId],
    queryFn: async () => apiRequest<OrdersResponse>('GET', `/api/orders?userId=${encodeURIComponent(String(normalizedUserId))}&page=1&limit=10`),
    enabled: Boolean(normalizedUserId),
    refetchInterval: 10000,
  });

  const orders = useMemo(() => ordersResp?.orders || [], [ordersResp]);

  const { data: addrResp, refetch: refetchAddresses } = useQuery<AddressesResponse>({
    queryKey: ['addresses', normalizedUserId],
    queryFn: async () => apiRequest<AddressesResponse>('GET', '/api/addresses'),
    enabled: Boolean(normalizedUserId),
  });

  const addresses = useMemo(() => addrResp?.addresses || [], [addrResp]);

  // Fetch user alerts/notifications
  const { data: alertsResp, isLoading: isAlertsLoading, refetch: refetchAlerts } = useQuery<AlertsResponse>({
    queryKey: ['alerts', normalizedUserId],
    queryFn: async () => apiRequest<AlertsResponse>('GET', '/api/user/alerts'),
    enabled: Boolean(normalizedUserId),
    refetchInterval: 30000,
  });

  const alerts = useMemo(() => alertsResp?.alerts || [], [alertsResp]);
  const unreadCount = useMemo(() => alertsResp?.unreadCount || 0, [alertsResp]);

  // Fetch user tickets
  const { data: ticketsResp, isLoading: isTicketsLoading } = useQuery<{ success: boolean; tickets: any[] }>({
    queryKey: ['tickets', normalizedUserId],
    queryFn: async () => apiRequest('GET', '/api/chat/tickets/my'),
    enabled: Boolean(normalizedUserId),
    refetchInterval: 30000,
  });

  const tickets = useMemo(() => ticketsResp?.tickets || [], [ticketsResp]);
  const hasTickets = tickets.length > 0;

  const [notificationEnabled, setNotificationEnabled] = useState(true);
  const [liveChatEnabled, setLiveChatEnabled] = useState(true);

  // Fetch settings for toggles
  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => apiRequest<any>('GET', '/api/admin/settings', undefined, { auth: false }),
  });

  // Fetch user preferences
  const { data: userPreferences, refetch: refetchUserPreferences } = useQuery({
    queryKey: ['userPreferences', normalizedUserId],
    queryFn: () => apiRequest<any>('GET', '/api/user/preferences'),
    enabled: Boolean(normalizedUserId),
  });

  useEffect(() => {
    if (userPreferences) {
      // Use user's individual preference if available
      setNotificationEnabled(userPreferences.pushEnabled !== undefined ? userPreferences.pushEnabled : !!(settings?.pushNotificationsEnabled || settings?.pushEnabled));
      setLiveChatEnabled(userPreferences.liveChatEnabled !== undefined ? userPreferences.liveChatEnabled : !!(settings?.chatEnabled ?? true));
    } else if (settings) {
      // Fallback to global settings if user preferences not loaded yet
      setNotificationEnabled(!!(settings.pushNotificationsEnabled || settings.pushEnabled));
      setLiveChatEnabled(!!(settings.chatEnabled ?? true));
    }
  }, [settings, userPreferences]);

  const toggleNotification = async (val: boolean) => {
    setNotificationEnabled(val);
    try {
      await apiRequest('PATCH', '/api/user/preferences', { pushEnabled: val });
      // Refetch user preferences to ensure UI is in sync
      await refetchUserPreferences();
      Toast.show({
        type: 'success',
        text1: `Notifications ${val ? 'Enabled' : 'Disabled'}`,
        position: 'bottom',
      });
    } catch (err) {
      setNotificationEnabled(!val);
      Toast.show({
        type: 'error',
        text1: 'Failed to update preferences',
        text2: 'Please try again later',
        position: 'bottom',
      });
    }
  };

  const toggleLiveChat = async (val: boolean) => {
    setLiveChatEnabled(val);
    try {
      // await apiRequest('PATCH', '/api/user/preferences', { liveChatEnabled: val });
      Toast.show({
        type: 'success',
        text1: `Live Chat ${val ? 'Enabled' : 'Disabled'}`,
        position: 'bottom',
      });
    } catch (err) {
      setLiveChatEnabled(!val);
    }
  };

  // Mark alert as read
  const markAlertRead = async (alertId: number) => {
    try {
      await apiRequest('PATCH', `/api/user/alerts/${alertId}/read`);
      refetchAlerts();
    } catch (err) {
      console.error('Failed to mark alert as read:', err);
    }
  };

  // Mark all alerts as read
  const markAllRead = async () => {
    try {
      await apiRequest('PATCH', '/api/user/alerts/read-all');
      refetchAlerts();
    } catch (err) {
      console.error('Failed to mark all alerts as read:', err);
    }
  };

  // Reverse geocoding using OpenStreetMap Nominatim
  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      // Prefer native provider first (more reliable on some devices)
      try {
        const results = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        const first = Array.isArray(results) ? results[0] : undefined;
        if (first) {
          const addressParts = [
            first.name,
            first.street,
            first.district,
            first.city,
            first.subregion,
            first.region,
            first.postalCode,
            first.country,
          ].filter(Boolean);

          return {
            address: addressParts.join(', '),
            city: String(first.city || first.subregion || first.district || ''),
            state: String(first.region || ''),
            zipCode: String(first.postalCode || ''),
            country: String(first.country || ''),
          };
        }
      } catch (nativeErr) {
        console.warn('[Location] reverseGeocodeAsync failed, falling back to Nominatim:', nativeErr);
      }

      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`,
        {
          headers: {
            'Accept-Language': 'en',
          },
        }
      );
      const data = await response.json();
      
      return {
        address: data.display_name || '',
        city: data.address?.city || data.address?.town || data.address?.village || data.address?.municipality || '',
        state: data.address?.state || '',
        zipCode: data.address?.postcode || '',
        country: data.address?.country || ''
      };
    } catch (error) {
      console.error('Reverse geocoding failed:', error);
      throw new Error('Failed to get address from location');
    }
  };

  // Handle current location detection
  const handleGetCurrentLocation = async () => {
    setLocationLoading(true);
    
    try {
      // Request foreground permission
      const { status } = await Location.requestForegroundPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert(
          'Permission Denied',
          'Location permission is required to detect your address. Please enable it in app settings.',
          [{ text: 'OK' }]
        );
        setLocationLoading(false);
        return;
      }
      
      // Try current position first; if it fails, fall back to last known location
      let coords: { latitude: number; longitude: number } | null = null;
      try {
        const location = await Promise.race([
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Location timeout')), 12000)),
        ]);
        coords = { latitude: location.coords.latitude, longitude: location.coords.longitude };
      } catch (err) {
        console.warn('[Location] getCurrentPositionAsync failed, trying last known:', err);
        const last = await Location.getLastKnownPositionAsync({});
        if (last?.coords) {
          coords = { latitude: last.coords.latitude, longitude: last.coords.longitude };
        }
      }

      if (!coords) {
        throw new Error('Unable to detect location. Please enable GPS and try again.');
      }

      const { latitude, longitude } = coords;
      
      // Reverse geocode to get address
      const addressData = await reverseGeocode(latitude, longitude);
      
      // Auto-fill form with detected address
      setAddressForm({
        ...addressForm,
        address: addressData.address,
        city: addressData.city,
        state: addressData.state,
        zipCode: addressData.zipCode,
        country: addressData.country || 'India',
        latitude: latitude,
        longitude: longitude,
        locationSource: 'current_location',
      });
      setIsLocationDetected(true);
      setEditingAddress(true);
      setEditingAddressId(null);
      
      Alert.alert('Location Detected', 'Please review and save your address.');
      
    } catch (error: any) {
      console.error('Location detection failed:', error);
      const msg = String(error?.message || 'Could not detect your location. Please try again or enter address manually.');
      const hint =
        msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('permission')
          ? 'Location permission is blocked. Please enable it from Settings and retry.'
          : msg.toLowerCase().includes('gps') || msg.toLowerCase().includes('location')
            ? 'Please turn on GPS / Location Services, go near a window, and try again.'
            : msg;
      Alert.alert('Location Detection Failed', hint, [{ text: 'OK' }]);
    } finally {
      setLocationLoading(false);
    }
  };

  const saveProfile = async () => {
    try {
      await dispatch(
        updateProfile({
          name: profileForm.name,
          email: profileForm.email,
          phone: profileForm.phone,
        })
      ).unwrap();
      setEditingProfile(false);
      Alert.alert('Profile updated', 'Your profile has been updated successfully.');
    } catch (e) {
      Alert.alert('Update failed', e instanceof Error ? e.message : 'Failed to update profile');
    }
  };

  const submitPasswordChange = async () => {
    if (!user?.id) return;
    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      Alert.alert('Missing fields', 'Please fill current and new password.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      Alert.alert('Mismatch', 'New password and confirm password do not match.');
      return;
    }

    try {
      await apiRequest('POST', `/api/users/${user.id}/password`, passwordForm);
      setChangingPassword(false);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      Alert.alert('Password updated', 'Your password has been updated successfully.');
    } catch (e) {
      Alert.alert('Update failed', e instanceof Error ? e.message : 'Failed to update password');
    }
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'You do not have access to delete your account from the app. Please contact admin/support.',
      [{ text: 'OK' }]
    );
  };

  const maybeAutofillFromPincode = async (pin: string) => {
    const v = pin.trim();
    if (!/^\d{6}$/.test(v)) return;
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${v}`);
      const data = (await res.json()) as PostalApiResponse;
      const first = Array.isArray(data) ? data[0] : null;
      const office = first?.PostOffice?.[0];
      const nextCity = office?.District ? String(office.District) : '';
      const nextState = office?.State ? String(office.State) : '';
      const nextCountry = office?.Country ? String(office.Country) : 'India';
      setAddressForm((p) => ({
        ...p,
        city: nextCity || p.city,
        state: nextState || p.state,
        country: nextCountry || p.country,
      }));
    } catch {
      // ignore
    }
  };

  const saveAddress = async () => {
    try {
      const payload = {
        address: addressForm.address,
        city: addressForm.city,
        state: addressForm.state,
        zipCode: addressForm.zipCode,
        phone: addressForm.phone,
        country: addressForm.country || 'India',
        isDefault: Boolean(addressForm.isDefault),
        latitude: addressForm.latitude,
        longitude: addressForm.longitude,
        locationSource: addressForm.locationSource,
      };

      if (editingAddressId) {
        await apiRequest('PUT', `/api/addresses/${encodeURIComponent(String(editingAddressId))}`, payload);
      } else {
        await apiRequest('POST', '/api/addresses', payload);
      }

      setEditingAddress(false);
      setEditingAddressId(null);
      await refetchAddresses();
      Alert.alert('Address saved', 'Your address has been saved.');
    } catch (e) {
      Alert.alert('Update failed', e instanceof Error ? e.message : 'Failed to save address');
    }
  };

  const deleteAddress = async (id: string) => {
    try {
      await apiRequest('DELETE', `/api/addresses/${encodeURIComponent(String(id))}`);
      await refetchAddresses();
      Alert.alert('Address deleted', 'Your address has been deleted.');
    } catch (e) {
      Alert.alert('Delete failed', e instanceof Error ? e.message : 'Failed to delete address');
    }
  };

  const makeDefaultAddress = async (id: string) => {
    try {
      await apiRequest('PATCH', `/api/addresses/${encodeURIComponent(String(id))}/default`);
      await refetchAddresses();
      await dispatch(fetchCurrentUser() as any);
    } catch (e) {
      Alert.alert('Update failed', e instanceof Error ? e.message : 'Failed to set default address');
    }
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-white">
      <MobileHeader title="Account" />
      <View className="flex-1 relative">
        <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 96 }}>
          <View className="bg-[#f8f4ea] py-10">
            <Text className="text-center text-3xl font-semibold text-zinc-900">My Account</Text>
            {user?.name ? <Text className="text-center text-zinc-600 mt-2">Welcome back, {user.name}!</Text> : null}
          </View>

          <View className="px-4 -mt-6">
              <Pressable
                onPress={() => setDropdownOpen(!dropdownOpen)}
                className="bg-white rounded-2xl border border-zinc-200 p-4 flex-row items-center justify-between shadow-sm"
              >
                <View className="flex-row items-center">
                  <Ionicons
                    name={
                      tab === 'profile' ? 'person-outline' :
                      tab === 'orders' ? 'cart-outline' :
                      tab === 'addresses' ? 'location-outline' :
                      tab === 'notifications' ? 'notifications-outline' :
                      'ticket-outline'
                    }
                    size={20}
                    color="#ad3132"
                  />
                  <Text className="ml-3 font-semibold text-zinc-900 capitalize text-base">
                    {tab === 'notifications' ? `Notifications (${unreadCount})` : tab}
                  </Text>
                </View>
                <Ionicons name={dropdownOpen ? 'chevron-up' : 'chevron-down'} size={20} color="#71717a" />
              </Pressable>
          </View>

          <View className="px-4">

          {tab === 'profile' ? (
            <View className="mt-6 z-[0]">
              <View className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                <View className="bg-zinc-50 p-5 border-b border-zinc-200">
                  <Text className="text-lg font-semibold text-zinc-900">Profile Information</Text>
                  <Text className="text-sm text-zinc-500 mt-1">Manage your personal information</Text>
                </View>

                <View className="p-5">
                  {editingProfile ? (
                    <View className="gap-3">
                      <TextInput
                        value={profileForm.name}
                        onChangeText={(t) => setProfileForm((p) => ({ ...p, name: t }))}
                        placeholder="Name"
                        className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                      />
                      <TextInput
                        value={profileForm.email}
                        onChangeText={(t) => setProfileForm((p) => ({ ...p, email: t }))}
                        placeholder="Email"
                        autoCapitalize="none"
                        keyboardType="email-address"
                        className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                      />
                      <TextInput
                        value={profileForm.phone}
                        onChangeText={(t) => setProfileForm((p) => ({ ...p, phone: t }))}
                        placeholder="Phone"
                        keyboardType="phone-pad"
                        className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                      />

                      <View className="flex-row mt-2">
                        <Pressable onPress={saveProfile} className="flex-1 bg-black rounded-2xl py-4 items-center mr-3" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                          <Text className="text-white font-semibold">Save</Text>
                        </Pressable>
                        <Pressable onPress={() => setEditingProfile(false)} className="flex-1 border border-zinc-300 rounded-2xl py-4 items-center" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                          <Text className="text-zinc-900 font-semibold">Cancel</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <View className="gap-4">
                      <View className="bg-zinc-50 rounded-2xl p-5">
                        <Text className="text-xs text-zinc-500">Name</Text>
                        <Text className="text-base font-semibold text-zinc-900 mt-1">{user?.name || 'Not provided'}</Text>
                      </View>
                      <View className="bg-zinc-50 rounded-2xl p-5">
                        <Text className="text-xs text-zinc-500">Email</Text>
                        <Text className="text-base font-semibold text-zinc-900 mt-1">{user?.email || 'Not provided'}</Text>
                      </View>
                      <View className="bg-zinc-50 rounded-2xl p-5">
                        <Text className="text-xs text-zinc-500">Phone</Text>
                        <Text className="text-base font-semibold text-zinc-900 mt-1">{user?.phone || 'Not provided'}</Text>
                      </View>

                      <Pressable onPress={() => {
                        setProfileForm({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '' });
                        setEditingProfile(true);
                      }} className="border border-zinc-300 rounded-2xl py-4 items-center" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                        <Text className="text-zinc-900 font-semibold">Edit Profile</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              </View>

              <View className="mt-6 bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                <View className="bg-zinc-50 p-5 border-b border-zinc-200">
                  <Text className="text-lg font-semibold text-zinc-900">Preferences</Text>
                  <Text className="text-sm text-zinc-500 mt-1">Manage your app experience</Text>
                </View>
                <View className="p-5 gap-4">
                  
                  <View className="flex-row items-center justify-between">
                    <View className="flex-1 mr-4">
                      <Text className="text-base font-semibold text-zinc-900">Notifications</Text>
                      <Text className="text-xs text-zinc-500">Enable or disable push notifications</Text>
                    </View>
                    <Switch
                      value={notificationEnabled}
                      onValueChange={toggleNotification}
                      trackColor={{ false: '#d1d5db', true: '#ad3132' }}
                      thumbColor={notificationEnabled ? '#fff' : '#f4f3f4'}
                    />
                  </View>
                </View>
              </View>

              <View className="mt-6 bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                <View className="bg-zinc-50 p-5 border-b border-zinc-200">
                  <Text className="text-lg font-semibold text-zinc-900">Change Password</Text>
                  <Text className="text-sm text-zinc-500 mt-1">Update your account password</Text>
                </View>
                <View className="p-5">
                  {changingPassword ? (
                    <View className="gap-3">
                      <TextInput
                        value={passwordForm.currentPassword}
                        onChangeText={(t) => setPasswordForm((p) => ({ ...p, currentPassword: t }))}
                        placeholder="Current Password"
                        secureTextEntry
                        className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                      />
                      <TextInput
                        value={passwordForm.newPassword}
                        onChangeText={(t) => setPasswordForm((p) => ({ ...p, newPassword: t }))}
                        placeholder="New Password"
                        secureTextEntry
                        className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                      />
                      <TextInput
                        value={passwordForm.confirmPassword}
                        onChangeText={(t) => setPasswordForm((p) => ({ ...p, confirmPassword: t }))}
                        placeholder="Confirm New Password"
                        secureTextEntry
                        className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                      />

                      <View className="flex-row mt-2">
                        <Pressable onPress={submitPasswordChange} className="flex-1 bg-black rounded-2xl py-4 items-center mr-3" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                          <Text className="text-white font-semibold">Update Password</Text>
                        </Pressable>
                        <Pressable onPress={() => setChangingPassword(false)} className="flex-1 border border-zinc-300 rounded-2xl py-4 items-center" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                          <Text className="text-zinc-900 font-semibold">Cancel</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <Pressable
                      onPress={() => setChangingPassword(true)}
                      className="border border-zinc-300 rounded-2xl py-4 items-center"
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Text className="text-zinc-900 font-semibold">Change Password</Text>
                    </Pressable>
                  )}
                </View>
              </View>

              <View className="mt-6 bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                <View className="bg-zinc-50 p-5 border-b border-zinc-200">
                  <Text className="text-lg font-semibold text-zinc-900">My Appointments</Text>
                  <Text className="text-sm text-zinc-500 mt-1">View and manage your appointments</Text>
                </View>
                <View className="p-5">
                  <Pressable
                    onPress={() => {
                      if (navigation && typeof (navigation as any).navigate === 'function') {
                        (navigation as any).navigate('Appointments');
                      }
                    }}
                    className="border border-zinc-300 rounded-2xl py-4 items-center flex-row justify-center"
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="calendar-outline" size={18} color="#18181b" />
                    <Text className="text-zinc-900 font-semibold ml-2">View Appointments</Text>
                  </Pressable>
                </View>
              </View>

              <View className="mt-6 bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                <View className="bg-zinc-50 p-5 border-b border-zinc-200">
                  <Text className="text-lg font-semibold text-zinc-900">Account Actions</Text>
                  <Text className="text-sm text-zinc-500 mt-1">Manage your account settings</Text>
                </View>
                <View className="p-5">
                  <Pressable
                    onPress={() => {
                      Alert.alert('Logout', 'Are you sure you want to logout?', [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Logout',
                          style: 'destructive',
                          onPress: async () => {
                            try {
                              await dispatch(logoutUser()).unwrap();
                              navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
                            } catch (e) {
                              Alert.alert('Logout failed', e instanceof Error ? e.message : 'Failed to logout');
                            }
                          },
                        },
                      ]);
                    }}
                    className="border border-red-500 rounded-2xl py-4 items-center"
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Text className="text-red-600 font-semibold">Logout</Text>
                  </Pressable>

                  <Pressable
                    onPress={confirmDeleteAccount}
                    className="mt-3 rounded-2xl py-4 items-center"
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Text className="text-zinc-900 font-semibold">Delete Account</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : null}

          {tab === 'orders' ? (
            <View className="mt-6">
              <View className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                <View className="bg-zinc-50 p-5 border-b border-zinc-200">
                  <Text className="text-lg font-semibold text-zinc-900">Orders</Text>
                  <Text className="text-sm text-zinc-500 mt-1">Your recent purchases</Text>
                </View>
                <View className="p-5">
                  {isOrdersLoading ? (
                    <View className="items-center py-8">
                      <ActivityIndicator color="#ad3132" />
                      <Text className="text-zinc-600 mt-3">Loading orders...</Text>
                    </View>
                  ) : orders.length === 0 ? (
                    <View className="items-center py-8">
                      <Ionicons name="cube-outline" size={48} color="#d1d5db" />
                      <Text className="text-zinc-600 mt-3">No orders found.</Text>
                      <Text className="text-zinc-400 text-sm mt-1">Start shopping to see your orders here.</Text>
                    </View>
                  ) : (
                    <View className="gap-3">
                      {orders.map((o) => (
                        <Pressable
                          key={o.id || o._id}
                          onPress={() => {
                            const orderId = o.id || o._id;
                            console.log('[AccountScreen] Order onPress - orderId:', orderId, 'o:', o);
                            if (orderId) {
                              navigation.navigate('OrderDetails', { orderId: String(orderId) });
                            } else {
                              console.warn('[AccountScreen] No valid orderId for order:', o);
                            }
                          }}
                          className="border border-zinc-200 rounded-2xl p-4 bg-zinc-50"
                        >
                          <View className="flex-row items-center justify-between">
                            <View className="flex-1">
                              <Text className="text-zinc-900 font-semibold">Order #{o.orderNumber || o.id}</Text>
                              <Text className="text-xs text-zinc-500 mt-1">{formatDate(o.createdAt)}</Text>
                            </View>
                            <Text className="text-zinc-900 font-extrabold">{formatINR(o.totalAmount)}</Text>
                          </View>
                          <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-zinc-200">
                            <View className="flex-row items-center">
                              <View
                                className="w-2 h-2 rounded-full mr-2"
                                style={{ backgroundColor: getStatusColor(o.status) }}
                              />
                              <Text className="text-sm text-zinc-700 capitalize">{o.status || 'Pending'}</Text>
                            </View>
                            <View className="flex-row items-center">
                              <Text className="text-xs text-zinc-500">{o.items?.length || 0} items</Text>
                              <Ionicons name="chevron-forward" size={16} color="#a1a1aa" className="ml-2" />
                            </View>
                          </View>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            </View>
          ) : null}

          {tab === 'addresses' ? (
            <View className="mt-6">
              <View className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                <View className="bg-zinc-50 p-5 border-b border-zinc-200">
                  <Text className="text-lg font-semibold text-zinc-900">Saved Addresses</Text>
                </View>

                <View className="p-5">
                  {editingAddress ? (
                    <View className="gap-3">
                      {isLocationDetected && (
                        <View className="bg-green-50 border border-green-200 rounded-xl p-3 flex-row items-center">
                          <Text className="text-green-700 text-sm">📍 Address detected from current location. Please review and edit if needed.</Text>
                        </View>
                      )}
                      <TextInput
                        value={addressForm.address}
                        onChangeText={(t) => setAddressForm((p) => ({ ...p, address: t }))}
                        placeholder="Address"
                        className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                      />
                      <TextInput
                        value={addressForm.city}
                        onChangeText={(t) => setAddressForm((p) => ({ ...p, city: t }))}
                        placeholder="City"
                        className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                      />
                      <TextInput
                        value={addressForm.state}
                        onChangeText={(t) => setAddressForm((p) => ({ ...p, state: t }))}
                        placeholder="State"
                        className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                      />
                      <TextInput
                        value={addressForm.zipCode}
                        onChangeText={(t) => {
                          const digits = String(t || '').replace(/\D/g, '').slice(0, 6);
                          setAddressForm((p) => ({ ...p, zipCode: digits }));
                          if (digits.length === 6) {
                            maybeAutofillFromPincode(digits);
                          }
                        }}
                        placeholder="Pincode"
                        keyboardType="number-pad"
                        className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                      />
                      <TextInput
                        value={addressForm.country}
                        onChangeText={(t) => setAddressForm((p) => ({ ...p, country: t }))}
                        placeholder="Country"
                        className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                      />
                      <TextInput
                        value={addressForm.phone}
                        onChangeText={(t) => setAddressForm((p) => ({ ...p, phone: t }))}
                        placeholder="Phone"
                        keyboardType="phone-pad"
                        className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
                      />

                      <Pressable
                        onPress={() => setAddressForm((p) => ({ ...p, isDefault: !p.isDefault }))}
                        className={`rounded-2xl py-4 items-center ${addressForm.isDefault ? 'bg-black' : 'border border-zinc-300'}`}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Text className={`${addressForm.isDefault ? 'text-white' : 'text-zinc-900'} font-semibold`}
                        >
                          {addressForm.isDefault ? 'Default address' : 'Make this default'}
                        </Text>
                      </Pressable>

                      <View className="flex-row mt-2">
                        <Pressable onPress={saveAddress} className="flex-1 bg-black rounded-2xl py-4 items-center mr-3" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                          <Text className="text-white font-semibold">Save Address</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setEditingAddress(false);
                            setEditingAddressId(null);
                          }}
                          className="flex-1 border border-zinc-300 rounded-2xl py-4 items-center"
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          <Text className="text-zinc-900 font-semibold">Cancel</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : addresses.length > 0 ? (
                    <View className="gap-3">
                      {addresses.map((a) => (
                        <View key={a.id} className="border border-zinc-200 rounded-2xl p-4">
                          <View className="flex-row items-center justify-between">
                            <Text className="text-zinc-900 font-semibold">{a.isDefault ? 'Default Address' : 'Address'}</Text>
                            <View className="flex-row">
                              {!a.isDefault ? (
                                <Pressable onPress={() => makeDefaultAddress(a.id)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                  <Text className="text-zinc-900 font-semibold">Make Default</Text>
                                </Pressable>
                              ) : null}
                              <Pressable
                                onPress={() => {
                                  setAddressForm({
                                    address: a.address || '',
                                    city: a.city || '',
                                    state: a.state || '',
                                    zipCode: a.zipCode || '',
                                    phone: a.phone || '',
                                    country: a.country || 'India',
                                    isDefault: Boolean(a.isDefault),
                                    latitude: null,
                                    longitude: null,
                                    locationSource: 'manual',
                                  });
                                  setEditingAddressId(a.id);
                                  setEditingAddress(true);
                                }}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                              >
                                <Text className="text-zinc-900 font-semibold">Edit</Text>
                              </Pressable>
                              <Pressable
                                onPress={() => {
                                  Alert.alert('Delete address', 'Are you sure you want to delete this address?', [
                                    { text: 'Cancel', style: 'cancel' },
                                    { text: 'Delete', style: 'destructive', onPress: () => deleteAddress(a.id) },
                                  ]);
                                }}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                              >
                                <Text className="text-red-600 font-semibold">Delete</Text>
                              </Pressable>
                            </View>
                          </View>
                          <Text className="text-zinc-700 mt-3">{a.address}</Text>
                          <Text className="text-zinc-700 mt-1">
                            {a.city}, {a.state} {a.zipCode}
                          </Text>
                          <Text className="text-zinc-700 mt-1">{a.country}</Text>
                          {a.phone ? <Text className="text-zinc-700 mt-1">{a.phone}</Text> : null}
                        </View>
                      ))}
                    </View>
                  ) : user?.address ? (
                    <View className="border border-zinc-200 rounded-2xl p-4">
                      <View className="flex-row items-center justify-between">
                        <Text className="text-zinc-900 font-semibold">Saved Address</Text>
                        <Pressable
                          onPress={() => {
                            setAddressForm({
                              address: user?.address || '',
                              city: user?.city || '',
                              state: user?.state || '',
                              zipCode: user?.zipCode || '',
                              phone: user?.phone || '',
                              country: 'India',
                              isDefault: true,
                              latitude: null,
                              longitude: null,
                              locationSource: 'manual',
                            });
                            setEditingAddressId(null);
                            setEditingAddress(true);
                          }}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          <Text className="text-zinc-900 font-semibold">Edit</Text>
                        </Pressable>
                      </View>
                      <Text className="text-zinc-700 mt-3">{user?.address}</Text>
                      <Text className="text-zinc-700 mt-1">
                        {user?.city}, {user?.state} {user?.zipCode}
                      </Text>
                      <Text className="text-zinc-700 mt-1">{user?.phone}</Text>
                      <Text className="text-xs text-zinc-500 mt-3">Add a new address to save multiple addresses.</Text>
                    </View>
                  ) : (
                    <Text className="text-zinc-600">You don't have any saved addresses yet.</Text>
                  )}

                  {!editingAddress ? (
                    <View className="mt-6" style={{ gap: 12 }}>
                      <Pressable
                        onPress={handleGetCurrentLocation}
                        disabled={locationLoading}
                        className="rounded-2xl py-4 px-5 items-center flex-row justify-center overflow-hidden"
                        style={{
                          backgroundColor: locationLoading ? '#d1d5db' : THEME_RED,
                          shadowColor: locationLoading ? 'transparent' : THEME_RED,
                          shadowOffset: { width: 0, height: 4 },
                          shadowOpacity: locationLoading ? 0 : 0.25,
                          shadowRadius: 12,
                          elevation: locationLoading ? 0 : 6,
                        }}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        {locationLoading ? (
                          <ActivityIndicator color="#fff" size="small" />
                        ) : (
                          <>
                            <Ionicons name="locate-outline" size={18} color="#fff" />
                            <Text className="text-white font-extrabold text-sm ml-2">
                              Use Current Location
                            </Text>
                          </>
                        )}
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          setAddressForm({
                            address: '',
                            city: '',
                            state: '',
                            zipCode: '',
                            phone: user?.phone || '',
                            country: 'India',
                            isDefault: addresses.length === 0,
                            latitude: null,
                            longitude: null,
                            locationSource: 'manual',
                          });
                          setEditingAddressId(null);
                          setIsLocationDetected(false);
                          setEditingAddress(true);
                        }}
                        className="rounded-2xl py-4 px-5 items-center flex-row justify-center overflow-hidden"
                        style={{
                          backgroundColor: THEME_RED,
                          shadowColor: THEME_RED,
                          shadowOffset: { width: 0, height: 4 },
                          shadowOpacity: 0.25,
                          shadowRadius: 12,
                          elevation: 6,
                        }}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Ionicons name="add-circle-outline" size={18} color="#fff" />
                        <Text className="text-white font-extrabold text-sm ml-2">
                          Add New Address
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>
          ) : null}

          {tab === 'tickets' ? (
            <View className="mt-6">
              <View className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                <View className="bg-zinc-50 p-5 border-b border-zinc-200">
                  <Text className="font-semibold text-lg">Support Tickets</Text>
                  <Text className="text-sm text-gray-500 mt-1">View your ticket status and details</Text>
                </View>
                {isTicketsLoading ? (
                  <View className="items-center justify-center py-12">
                    <ActivityIndicator size="large" color="#ad3132" />
                  </View>
                ) : tickets.length === 0 ? (
                  <View className="items-center py-12">
                    <Ionicons name="ticket-outline" size={40} color="#d1d5db" />
                    <Text className="text-gray-500 mt-2">No tickets found</Text>
                  </View>
                ) : (
                  <View className="divide-y divide-zinc-100">
                    {tickets.map((ticket: any) => (
                      <View key={ticket.id} className="p-4">
                        <View className="flex-row items-center justify-between mb-1">
                          <Text className="font-mono text-sm font-bold text-primary">{ticket.ticketNumber}</Text>
                          <View className={`px-2 py-0.5 rounded-full ${
                            ticket.status === 'open' ? 'bg-amber-50' :
                            ticket.status === 'in_progress' ? 'bg-blue-50' :
                            ticket.status === 'resolved' ? 'bg-emerald-50' :
                            'bg-gray-50'
                          }`}>
                            <Text className={`text-xs font-medium ${
                              ticket.status === 'open' ? 'text-amber-700' :
                              ticket.status === 'in_progress' ? 'text-blue-700' :
                              ticket.status === 'resolved' ? 'text-emerald-700' :
                              'text-gray-600'
                            }`}>
                              {ticket.status.replace('_', ' ')}
                            </Text>
                          </View>
                        </View>
                        <Text className="font-semibold text-gray-900">{ticket.subject}</Text>
                        <Text className="text-sm text-gray-500 mt-0.5">{ticket.category}</Text>
                        <Text className="text-xs text-gray-400 mt-1">Created: {new Date(ticket.createdAt).toLocaleDateString()}</Text>
                        <Text className="text-sm text-gray-700 mt-2">{ticket.description}</Text>
                        {ticket.adminNotes && (
                          <View className="mt-2 bg-blue-50 rounded-lg p-3">
                            <Text className="text-xs font-semibold text-blue-700 mb-1">Admin Response</Text>
                            <Text className="text-sm text-blue-900">{ticket.adminNotes}</Text>
                          </View>
                        )}
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>
          ) : null}

          {tab === 'notifications' ? (
            <View className="mt-6">
              <View className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                <View className="bg-zinc-50 p-5 border-b border-zinc-200 flex-row items-center justify-between">
                  <View>
                    <Text className="text-lg font-semibold text-zinc-900">Notifications</Text>
                    <Text className="text-sm text-zinc-500 mt-1">
                      {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up!'}
                    </Text>
                  </View>
                  {unreadCount > 0 && (
                    <Pressable onPress={markAllRead} className="px-3 py-1.5 bg-zinc-100 rounded-lg">
                      <Text className="text-xs font-semibold text-zinc-700">Mark all read</Text>
                    </Pressable>
                  )}
                </View>

                <View className="p-5">
                  {isAlertsLoading ? (
                    <View className="items-center py-8">
                      <ActivityIndicator color="#ad3132" />
                      <Text className="text-zinc-600 mt-3">Loading notifications...</Text>
                    </View>
                  ) : alerts.length === 0 ? (
                    <View className="items-center py-8">
                      <Ionicons name="notifications-off-outline" size={48} color="#d1d5db" />
                      <Text className="text-zinc-600 mt-3">No notifications yet</Text>
                      <Text className="text-zinc-400 text-sm mt-1">We'll notify you about orders, offers, and more.</Text>
                    </View>
                  ) : (
                    <View className="gap-3">
                      {alerts.map((alert) => (
                        <Pressable
                          key={alert.id}
                          onPress={() => !alert.is_read && markAlertRead(alert.id)}
                          className={`border rounded-2xl p-4 ${alert.is_read ? 'bg-zinc-50 border-zinc-200' : 'bg-blue-50 border-blue-200'}`}
                        >
                          <View className="flex-row items-start">
                            <View className={`w-10 h-10 rounded-full items-center justify-center ${
                              alert.type === 'success' ? 'bg-green-100' :
                              alert.type === 'warning' ? 'bg-yellow-100' :
                              alert.type === 'error' ? 'bg-red-100' :
                              'bg-blue-100'
                            }`}>
                              <Ionicons
                                name={
                                  alert.type === 'success' ? 'checkmark-circle' :
                                  alert.type === 'warning' ? 'warning' :
                                  alert.type === 'error' ? 'close-circle' :
                                  'information-circle'
                                }
                                size={20}
                                color={
                                  alert.type === 'success' ? '#059669' :
                                  alert.type === 'warning' ? '#d97706' :
                                  alert.type === 'error' ? '#dc2626' :
                                  '#2563eb'
                                }
                              />
                            </View>
                            <View className="flex-1 ml-3">
                              <View className="flex-row items-center justify-between">
                                <Text className={`font-semibold ${alert.is_read ? 'text-zinc-700' : 'text-zinc-900'}`}>
                                  {alert.title}
                                </Text>
                                {!alert.is_read && (
                                  <View className="w-2 h-2 rounded-full bg-blue-500" />
                                )}
                              </View>
                              <Text className={`text-sm mt-1 ${alert.is_read ? 'text-zinc-500' : 'text-zinc-700'}`}>
                                {alert.message}
                              </Text>
                              <Text className="text-xs text-zinc-400 mt-2">
                                {new Date(alert.created_at).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </Text>
                            </View>
                          </View>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            </View>
          ) : null}
          </View>
        </ScrollView>

        {dropdownOpen && (
          <View 
            className="absolute bg-white rounded-2xl border border-zinc-200 shadow-xl overflow-hidden z-[9999]"
            style={{ 
              top: 140,
              left: 16, 
              right: 16,
            }}
          >
            {[
              { key: 'profile', label: 'Profile', icon: 'person-outline' },
              { key: 'orders', label: 'Orders', icon: 'cart-outline' },
              { key: 'addresses', label: 'Addresses', icon: 'location-outline' },
              { key: 'notifications', label: `Notifications (${unreadCount})`, icon: 'notifications-outline' },
              { key: 'tickets', label: 'Tickets', icon: 'ticket-outline' },
            ].map((item) => (
              <Pressable
                key={item.key}
                onPress={() => {
                  setTab(item.key as TabKey);
                  setDropdownOpen(false);
                }}
                style={{ backgroundColor: tab === item.key ? 'rgba(173, 49, 50, 0.1)' : 'transparent' }}
                className="flex-row items-center justify-between p-4 border-b border-zinc-50"
              >
                <View className="flex-row items-center">
                  <Ionicons 
                    name={item.icon as any} 
                    size={18} 
                    color={tab === item.key ? '#ad3132' : '#71717a'} 
                  />
                  <Text className={`ml-3 text-base ${tab === item.key ? 'text-[#ad3132] font-bold' : 'text-zinc-700 font-medium'}`}>
                    {item.label}
                  </Text>
                </View>
                {tab === item.key && (
                  <Ionicons name="checkmark-circle" size={20} color="#10b981" />
                )}
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
