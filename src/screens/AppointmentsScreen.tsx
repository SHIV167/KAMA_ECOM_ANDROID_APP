import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Image,
  ActivityIndicator,
  RefreshControl,
  FlatList,
  Dimensions,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { apiRequest } from '../lib/api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Types
interface Appointment {
  id: string;
  _id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  appointmentType: string;
  title: string;
  description?: string;
  appointmentDate: string;
  duration: number;
  locationType: 'online' | 'in_store' | 'home_visit';
  location?: string;
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  isPaid: boolean;
  paymentAmount?: string;
  store?: { id: number; name: string; city: string };
  createdAt: string;
}

const STATUS_CONFIG: Record<string, { color: string; bg: string; icon: string }> = {
  pending: { color: '#D97706', bg: '#FEF3C7', icon: 'time-outline' },
  confirmed: { color: '#2563EB', bg: '#DBEAFE', icon: 'checkmark-circle-outline' },
  in_progress: { color: '#7C3AED', bg: '#EDE9FE', icon: 'sync-outline' },
  completed: { color: '#059669', bg: '#D1FAE5', icon: 'checkmark-done-circle-outline' },
  cancelled: { color: '#DC2626', bg: '#FEE2E2', icon: 'close-circle-outline' },
  no_show: { color: '#6B7280', bg: '#F3F4F6', icon: 'person-remove-outline' },
};

const LOCATION_ICONS: Record<string, string> = {
  online: 'videocam-outline',
  in_store: 'storefront-outline',
  home_visit: 'home-outline',
};

const APPOINTMENT_TYPES = [
  { value: 'consultation', label: 'Consultation', icon: 'person-outline', duration: 30, price: 0 },
  { value: 'product_demo', label: 'Product Demo', icon: 'sparkles-outline', duration: 45, price: 0 },
  { value: 'skincare_session', label: 'Skincare Session', icon: 'water-outline', duration: 60, price: 499 },
  { value: 'makeup_session', label: 'Makeup Session', icon: 'color-palette-outline', duration: 90, price: 999 },
  { value: 'wellness_consultation', label: 'Wellness', icon: 'heart-outline', duration: 60, price: 799 },
];

export default function AppointmentsScreen({ navigation }: any) {
  const user = useSelector((s: RootState) => s.auth.user);
  const isAuthenticated = useSelector((s: RootState) => Boolean(s.auth?.isAuthenticated));
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    try {
      const response = await apiRequest<Appointment[]>('GET', '/api/appointments/my-appointments');
      setAppointments(response || []);
    } catch (error) {
      console.error('Failed to fetch appointments:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchAppointments();
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const isUpcoming = (dateStr: string, status: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    return date > now && !['cancelled', 'completed', 'no_show'].includes(status);
  };

  const filteredAppointments = appointments.filter(apt => {
    if (activeTab === 'upcoming') return isUpcoming(apt.appointmentDate, apt.status);
    if (activeTab === 'past') return !isUpcoming(apt.appointmentDate, apt.status);
    return true;
  });

  const handleCancelAppointment = async (appointmentId: string) => {
    try {
      await apiRequest('PUT', `/api/appointments/my-appointments/${appointmentId}/cancel`, {});
      fetchAppointments();
      setShowDetail(false);
    } catch (error: any) {
      console.error('Failed to cancel:', error);
    }
  };

  const renderAppointmentCard = ({ item }: { item: Appointment }) => {
    const statusConfig = STATUS_CONFIG[item.status] || STATUS_CONFIG.pending;
    const locationIcon = LOCATION_ICONS[item.locationType] || 'location-outline';

    return (
      <Pressable
        onPress={() => {
          setSelectedAppointment(item);
          setShowDetail(true);
        }}
        className="bg-white rounded-2xl mb-3 overflow-hidden shadow-sm border border-gray-100"
        style={{ marginHorizontal: 16 }}
      >
        {/* Status Bar */}
        <View 
          className="h-1"
          style={{ backgroundColor: statusConfig.color }}
        />

        <View className="p-4">
          {/* Header */}
          <View className="flex-row justify-between items-start mb-3">
            <View className="flex-1">
              <Text className="text-lg font-semibold text-gray-900">{item.title}</Text>
              <Text className="text-sm text-gray-500 capitalize mt-0.5">
                {item.appointmentType.replace('_', ' ')}
              </Text>
            </View>
            <View 
              className="px-3 py-1 rounded-full flex-row items-center"
              style={{ backgroundColor: statusConfig.bg }}
            >
              <Ionicons 
                name={statusConfig.icon as any} 
                size={14} 
                color={statusConfig.color} 
              />
              <Text 
                className="ml-1 text-xs font-medium capitalize"
                style={{ color: statusConfig.color }}
              >
                {item.status.replace('_', ' ')}
              </Text>
            </View>
          </View>

          {/* Date & Time */}
          <View className="flex-row items-center mb-3">
            <View className="w-10 h-10 rounded-xl bg-indigo-50 items-center justify-center mr-3">
              <Ionicons name="calendar-outline" size={20} color="#6366F1" />
            </View>
            <View>
              <Text className="text-base font-medium text-gray-900">
                {formatDate(item.appointmentDate)}
              </Text>
              <Text className="text-sm text-gray-500">
                {formatTime(item.appointmentDate)} • {item.duration} min
              </Text>
            </View>
          </View>

          {/* Location */}
          <View className="flex-row items-center">
            <View className="w-10 h-10 rounded-xl bg-purple-50 items-center justify-center mr-3">
              <Ionicons name={locationIcon as any} size={20} color="#9333EA" />
            </View>
            <View>
              <Text className="text-sm font-medium text-gray-900 capitalize">
                {item.locationType.replace('_', ' ')}
              </Text>
              {item.store && (
                <Text className="text-xs text-gray-500">{item.store.name}</Text>
              )}
            </View>
          </View>

          {/* Payment Badge */}
          {item.isPaid && (
            <View className="mt-3 pt-3 border-t border-gray-100 flex-row justify-between items-center">
              <Text className="text-sm text-gray-500">Payment</Text>
              <View className="flex-row items-center">
                <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                <Text className="ml-1 text-sm font-medium text-green-600">
                  ₹{item.paymentAmount || '0'} Paid
                </Text>
              </View>
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  const renderEmptyState = () => (
    <View className="flex-1 items-center justify-center px-8 py-12">
      <View className="w-20 h-20 rounded-full bg-gray-100 items-center justify-center mb-4">
        <Ionicons name="calendar-outline" size={40} color="#9CA3AF" />
      </View>
      <Text className="text-lg font-semibold text-gray-900 mb-2">
        No {activeTab !== 'all' ? activeTab : ''} appointments
      </Text>
      <Text className="text-sm text-gray-500 text-center mb-6">
        {activeTab === 'upcoming' 
          ? "You don't have any upcoming appointments."
          : activeTab === 'past'
          ? "No past appointments to show."
          : "Book your first appointment to get started."}
      </Text>
      <Pressable 
        onPress={() => navigation.navigate('BookAppointment')}
        className="bg-indigo-600 px-6 py-3 rounded-xl flex-row items-center"
      >
        <Ionicons name="add" size={20} color="white" />
        <Text className="text-white font-semibold ml-1">Book Appointment</Text>
      </Pressable>
    </View>
  );

  const renderDetailModal = () => {
    if (!selectedAppointment) return null;
    const statusConfig = STATUS_CONFIG[selectedAppointment.status];
    const locationIcon = LOCATION_ICONS[selectedAppointment.locationType] || 'location-outline';

    return (
      <View className="absolute inset-0 bg-black/50 z-50">
        <View className="flex-1 justify-end">
          <View className="bg-white rounded-t-3xl max-h-[80%]">
            {/* Handle */}
            <View className="items-center py-3">
              <View className="w-10 h-1 bg-gray-300 rounded-full" />
            </View>

            <ScrollView className="px-6 pb-8">
              {/* Status */}
              <View className="items-center mb-6">
                <View 
                  className="w-16 h-16 rounded-full items-center justify-center mb-3"
                  style={{ backgroundColor: statusConfig.bg }}
                >
                  <Ionicons 
                    name={statusConfig.icon as any} 
                    size={32} 
                    color={statusConfig.color} 
                  />
                </View>
                <Text 
                  className="text-lg font-semibold capitalize"
                  style={{ color: statusConfig.color }}
                >
                  {selectedAppointment.status.replace('_', ' ')}
                </Text>
              </View>

              {/* Service */}
              <View className="bg-gray-50 rounded-2xl p-4 mb-4">
                <Text className="text-sm text-gray-500 mb-1">Service</Text>
                <Text className="text-xl font-semibold text-gray-900">{selectedAppointment.title}</Text>
                <Text className="text-sm text-gray-500 capitalize">
                  {selectedAppointment.appointmentType.replace('_', ' ')}
                </Text>
              </View>

              {/* Date & Time */}
              <View className="flex-row mb-4">
                <View className="flex-1 bg-indigo-50 rounded-xl p-4 mr-2">
                  <Ionicons name="calendar-outline" size={20} color="#6366F1" />
                  <Text className="text-sm text-gray-500 mt-2">Date</Text>
                  <Text className="font-semibold text-gray-900">
                    {formatDate(selectedAppointment.appointmentDate)}
                  </Text>
                </View>
                <View className="flex-1 bg-purple-50 rounded-xl p-4 ml-2">
                  <Ionicons name="time-outline" size={20} color="#9333EA" />
                  <Text className="text-sm text-gray-500 mt-2">Time</Text>
                  <Text className="font-semibold text-gray-900">
                    {formatTime(selectedAppointment.appointmentDate)}
                  </Text>
                </View>
              </View>

              {/* Duration & Location */}
              <View className="flex-row mb-4">
                <View className="flex-1 bg-teal-50 rounded-xl p-4 mr-2">
                  <Ionicons name="hourglass-outline" size={20} color="#0D9488" />
                  <Text className="text-sm text-gray-500 mt-2">Duration</Text>
                  <Text className="font-semibold text-gray-900">{selectedAppointment.duration} min</Text>
                </View>
                <View className="flex-1 bg-amber-50 rounded-xl p-4 ml-2">
                  <Ionicons name={locationIcon as any} size={20} color="#D97706" />
                  <Text className="text-sm text-gray-500 mt-2">Location</Text>
                  <Text className="font-semibold text-gray-900 capitalize">
                    {selectedAppointment.locationType.replace('_', ' ')}
                  </Text>
                </View>
              </View>

              {/* Store */}
              {selectedAppointment.store && (
                <View className="bg-gray-50 rounded-xl p-4 mb-4">
                  <View className="flex-row items-center">
                    <Ionicons name="storefront" size={20} color="#6B7280" />
                    <View className="ml-3">
                      <Text className="font-semibold text-gray-900">{selectedAppointment.store.name}</Text>
                      <Text className="text-sm text-gray-500">{selectedAppointment.store.city}</Text>
                    </View>
                  </View>
                </View>
              )}

              {/* Payment */}
              {selectedAppointment.isPaid && (
                <View className="bg-green-50 rounded-xl p-4 mb-4">
                  <View className="flex-row justify-between items-center">
                    <Text className="text-gray-600">Payment</Text>
                    <View className="flex-row items-center">
                      <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                      <Text className="ml-2 font-semibold text-green-600">
                        ₹{selectedAppointment.paymentAmount || '0'}
                      </Text>
                    </View>
                  </View>
                </View>
              )}

              {/* Actions */}
              {['pending', 'confirmed'].includes(selectedAppointment.status) && (
                <View className="mt-4">
                  <Pressable
                    onPress={() => handleCancelAppointment(selectedAppointment.id)}
                    className="bg-red-50 py-4 rounded-xl items-center"
                  >
                    <Text className="text-red-600 font-semibold">Cancel Appointment</Text>
                  </Pressable>
                </View>
              )}

              {/* Close Button */}
              <Pressable
                onPress={() => setShowDetail(false)}
                className="mt-4 bg-gray-100 py-4 rounded-xl items-center"
              >
                <Text className="text-gray-600 font-medium">Close</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </View>
    );
  };

  if (!isAuthenticated) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50">
        <View className="flex-1 items-center justify-center px-8">
          <View className="w-20 h-20 rounded-full bg-indigo-100 items-center justify-center mb-4">
            <Ionicons name="lock-closed-outline" size={32} color="#6366F1" />
          </View>
          <Text className="text-xl font-semibold text-gray-900 mb-2">Sign in Required</Text>
          <Text className="text-sm text-gray-500 text-center mb-6">
            Please sign in to view and manage your appointments.
          </Text>
          <Pressable 
            onPress={() => navigation.navigate('Login')}
            className="bg-indigo-600 px-8 py-3 rounded-xl"
          >
            <Text className="text-white font-semibold">Sign In</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      {/* Header */}
      <LinearGradient
        colors={['#6366F1', '#9333EA', '#EC4899']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        className="px-4 pt-2 pb-6"
      >
        <View className="flex-row justify-between items-center mb-4">
          <Pressable onPress={() => navigation.goBack()} className="w-10 h-10 rounded-full bg-white/20 items-center justify-center">
            <Ionicons name="arrow-back" size={24} color="white" />
          </Pressable>
          <Text className="text-xl font-bold text-white">My Appointments</Text>
          <Pressable onPress={() => navigation.navigate('BookAppointment')} className="w-10 h-10 rounded-full bg-white/20 items-center justify-center">
            <Ionicons name="add" size={24} color="white" />
          </Pressable>
        </View>

        {/* Tabs */}
        <View className="flex-row bg-white/20 rounded-xl p-1">
          {(['upcoming', 'past', 'all'] as const).map((tab) => (
            <Pressable
              key={tab}
              onPress={() => setActiveTab(tab)}
              className={`flex-1 py-2 rounded-lg ${activeTab === tab ? 'bg-white' : ''}`}
            >
              <Text className={`text-center font-medium capitalize ${activeTab === tab ? 'text-indigo-600' : 'text-white'}`}>
                {tab}
              </Text>
            </Pressable>
          ))}
        </View>
      </LinearGradient>

      {/* Content */}
      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#6366F1" />
        </View>
      ) : (
        <FlatList
          data={filteredAppointments}
          keyExtractor={(item) => item.id}
          renderItem={renderAppointmentCard}
          ListEmptyComponent={renderEmptyState}
          contentContainerStyle={{ paddingVertical: 16 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#6366F1']} />
          }
        />
      )}

      {/* Detail Modal */}
      {showDetail && renderDetailModal()}
    </SafeAreaView>
  );
}
