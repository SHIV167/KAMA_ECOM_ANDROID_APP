import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  FlatList,
  Dimensions,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { useFocusEffect } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { RootState } from '../store';
import { apiRequest } from '../lib/api';
import MobileHeader from '../components/MobileHeader';
import { useResponsive } from '../hooks/useResponsive';

const THEME_RED = '#ad3132';
const THEME_RED_DARK = '#8b2222';
const THEME_RED_LIGHT = '#f5e6e6';
const THEME_RED_BORDER = '#e8c4c4';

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
  timezone?: string;
  locationType: 'online' | 'in_store' | 'home_visit';
  location?: string;
  storeId?: number;
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  cancellationReason?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  isPaid: boolean;
  paymentAmount?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  notes?: string;
  customerNotes?: string;
  source?: string;
  rating?: number;
  feedback?: string;
  feedbackAt?: string;
  store?: { id: number; name: string; city: string; address?: string; phone?: string } | null;
  createdAt: string;
  updatedAt: string;
}

interface AppointmentStats {
  total: number;
  upcoming: number;
  past: number;
  completed: number;
  cancelled: number;
  pending: number;
}

interface ServiceType {
  value: string;
  label: string;
  duration: number;
  price: number;
}

const STATUS_CONFIG: Record<string, { color: string; bg: string; icon: string }> = {
  pending: { color: '#D97706', bg: '#FEF3C7', icon: 'time-outline' },
  confirmed: { color: THEME_RED, bg: THEME_RED_LIGHT, icon: 'checkmark-circle-outline' },
  in_progress: { color: THEME_RED, bg: THEME_RED_LIGHT, icon: 'sync-outline' },
  completed: { color: THEME_RED, bg: THEME_RED_LIGHT, icon: 'checkmark-done-circle-outline' },
  cancelled: { color: '#DC2626', bg: '#FEE2E2', icon: 'close-circle-outline' },
  no_show: { color: '#6B7280', bg: '#F3F4F6', icon: 'person-remove-outline' },
};

const LOCATION_ICONS: Record<string, string> = {
  online: 'videocam-outline',
  in_store: 'storefront-outline',
  home_visit: 'home-outline',
};

const SERVICE_TYPE_ICONS: Record<string, string> = {
  consultation: 'person-outline',
  product_demo: 'sparkles-outline',
  skincare_session: 'water-outline',
  makeup_session: 'color-palette-outline',
  wellness_consultation: 'heart-outline',
};

export default function AppointmentsScreen({ navigation }: any) {
  const fallbackNavigation = useNavigation<any>();
  const nav = navigation || fallbackNavigation;
  const queryClient = useQueryClient();
  const { isTablet, contentWidth } = useResponsive();

  const user = useSelector((s: RootState) => s.auth.user);
  const isAuthenticated = useSelector((s: RootState) => Boolean(s.auth?.isAuthenticated));
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  // Fetch service types dynamically
  const { data: serviceTypesResp } = useQuery<{ types?: ServiceType[] }>({
    queryKey: ['appointment-service-types'],
    queryFn: async () => apiRequest('GET', '/api/appointments/service-types', undefined, { auth: false }),
    staleTime: 5 * 60 * 1000,
    enabled: isAuthenticated,
  });

  const serviceTypes: ServiceType[] = Array.isArray(serviceTypesResp?.types) ? serviceTypesResp!.types! : [];

  // Normalize userId to string for consistent queryKey matching (avoids number/string mismatch after JSON serialization)
  const userId = user?.id ? String(user?.id) : undefined;

  // Fetch appointments
  const {
    data: appointmentsResp,
    isLoading: isLoadingAppointments,
    isFetching: isFetchingAppointments,
    isError: isAppointmentsError,
    error: appointmentsError,
    refetch: refetchAppointments,
  } = useQuery<{ appointments?: Appointment[] }>({
    queryKey: ['my-appointments', userId],
    queryFn: async () => apiRequest('GET', '/api/appointments/my-appointments'),
    staleTime: 0,
    enabled: isAuthenticated && !!userId,
    retry: 1,
    refetchOnMount: 'always',
  });

  const appointments = Array.isArray(appointmentsResp?.appointments) ? appointmentsResp!.appointments! : [];

  // Fetch stats
  const { data: stats, refetch: refetchStats } = useQuery<AppointmentStats>({
    queryKey: ['my-appointment-stats', userId],
    queryFn: async () => apiRequest('GET', '/api/appointments/my-stats'),
    staleTime: 0,
    enabled: isAuthenticated && !!userId,
    refetchOnMount: 'always',
  });

  // Refresh on screen focus — invalidateQueries ensures stale cache is cleared so fresh data is fetched
  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated && userId) {
        queryClient.invalidateQueries({ queryKey: ['my-appointments', userId] });
        queryClient.invalidateQueries({ queryKey: ['my-appointment-stats', userId] });
        // Also explicitly refetch in case the query is already active
        refetchAppointments();
        refetchStats();
      }
      return undefined;
    }, [isAuthenticated, userId, queryClient, refetchAppointments, refetchStats])
  );

  const onRefresh = () => {
    if (userId) {
      queryClient.invalidateQueries({ queryKey: ['my-appointments', userId] });
      queryClient.invalidateQueries({ queryKey: ['my-appointment-stats', userId] });
      refetchAppointments();
      refetchStats();
    }
  };

  const safeDate = (dateStr: string) => {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return null;
    return d;
  };

  const formatDate = (dateStr: string) => {
    const date = safeDate(dateStr);
    if (!date) return '';
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatTime = (dateStr: string) => {
    const date = safeDate(dateStr);
    if (!date) return '';
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const isUpcoming = (dateStr: string, status: string) => {
    const date = safeDate(dateStr);
    if (!date) return false;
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
      await apiRequest('PUT', `/api/appointments/my-appointments/${appointmentId}/cancel`, { reason: 'Cancelled by customer' });
      if (userId) {
        queryClient.invalidateQueries({ queryKey: ['my-appointments', userId] });
        queryClient.invalidateQueries({ queryKey: ['my-appointment-stats', userId] });
      }
      setShowDetail(false);
    } catch (error: any) {
      console.error('Failed to cancel:', error);
      Alert.alert('Error', 'Failed to cancel appointment. Please try again.');
    }
  };

  const handleSubmitFeedback = async () => {
    if (!selectedAppointment || feedbackRating < 1) return;
    setSubmittingFeedback(true);
    try {
      await apiRequest('PUT', `/api/appointments/my-appointments/${selectedAppointment.id}/feedback`, {
        rating: feedbackRating,
        feedback: feedbackText,
      });
      if (userId) {
        queryClient.invalidateQueries({ queryKey: ['my-appointments', userId] });
        queryClient.invalidateQueries({ queryKey: ['my-appointment-stats', userId] });
      }
      setShowDetail(false);
      setFeedbackRating(0);
      setFeedbackText('');
    } catch (error: any) {
      console.error('Failed to submit feedback:', error);
      Alert.alert('Error', 'Failed to submit feedback. Please try again.');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const getServiceTypeLabel = (typeValue: string) => {
    const found = serviceTypes.find(t => t.value === typeValue);
    return found ? found.label : String(typeValue).replace(/_/g, ' ');
  };

  const getServiceTypeIcon = (typeValue: string) => {
    return SERVICE_TYPE_ICONS[typeValue] || 'calendar-outline';
  };

  const renderAppointmentCard = ({ item }: { item: Appointment }) => {
    const statusConfig = STATUS_CONFIG[item.status] || STATUS_CONFIG.pending;
    const locationIcon = LOCATION_ICONS[item.locationType] || 'location-outline';
    const statusLabel = String(item.status).replace(/_/g, ' ');
    const locationLabel = String(item.locationType).replace(/_/g, ' ');
    const typeLabel = getServiceTypeLabel(item.appointmentType);
    const typeIcon = getServiceTypeIcon(item.appointmentType);

    return (
      <Pressable
        onPress={() => {
          setSelectedAppointment(item);
          setFeedbackRating(item.rating || 0);
          setFeedbackText(item.feedback || '');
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
              <View className="flex-row items-center mb-0.5">
                <Ionicons name={typeIcon as any} size={14} color={THEME_RED} style={{ marginRight: 6 }} />
                <Text className="text-xs font-semibold" style={{ color: THEME_RED }}>{typeLabel}</Text>
              </View>
              <Text className="text-lg font-semibold text-gray-900">{item.title}</Text>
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
                {statusLabel}
              </Text>
            </View>
          </View>

          {/* Date, Time, Duration — 3 cards in a row */}
          <View className="flex-row mb-2" style={{ gap: 6 }}>
            <View className="flex-1 rounded-xl p-2.5 items-center" style={{ backgroundColor: THEME_RED_LIGHT, borderWidth: 1, borderColor: THEME_RED_BORDER }}>
              <View className="w-6 h-6 rounded-md items-center justify-center mb-1" style={{ backgroundColor: THEME_RED_BORDER }}>
                <Ionicons name="calendar-outline" size={12} color={THEME_RED} />
              </View>
              <Text className="font-bold text-xs" numberOfLines={1} style={{ color: THEME_RED_DARK }}>
                {formatDate(item.appointmentDate)}
              </Text>
            </View>
            <View className="flex-1 bg-gray-50 rounded-xl p-2.5 items-center border border-gray-200">
              <View className="w-6 h-6 bg-gray-200 rounded-md items-center justify-center mb-1">
                <Ionicons name="time-outline" size={12} color={THEME_RED} />
              </View>
              <Text className="font-bold text-xs text-gray-900" numberOfLines={1}>
                {formatTime(item.appointmentDate)}
              </Text>
            </View>
            <View className="flex-1 bg-amber-50 rounded-xl p-2.5 items-center border border-amber-100">
              <View className="w-6 h-6 bg-amber-100 rounded-md items-center justify-center mb-1">
                <Ionicons name="hourglass-outline" size={12} color="#B45309" />
              </View>
              <Text className="font-bold text-amber-900 text-xs" numberOfLines={1}>
                {item.duration} min
              </Text>
            </View>
          </View>

          {/* Location */}
          <View className="flex-row items-center bg-amber-50 rounded-xl p-2.5 border border-amber-100">
            <View className="w-6 h-6 bg-amber-100 rounded-md items-center justify-center mr-2">
              <Ionicons name={locationIcon as any} size={12} color="#D97706" />
            </View>
            <View className="flex-1">
              <Text className="text-amber-900 font-semibold text-xs capitalize" numberOfLines={1}>
                {locationLabel}
              </Text>
              {item.store && (
                <Text className="text-amber-600 text-xs" numberOfLines={1}>{item.store.name}{item.store.city ? `, ${item.store.city}` : ''}</Text>
              )}
            </View>
          </View>

          {/* Payment Badge */}
          {item.isPaid && (
            <View className="mt-3 pt-3 border-t border-gray-100 flex-row justify-between items-center">
              <Text className="text-sm text-gray-500">Payment</Text>
              <View className="flex-row items-center">
                <Ionicons name="checkmark-circle" size={16} color={THEME_RED} />
                <Text className="ml-1 text-sm font-medium" style={{ color: THEME_RED }}>
                  ₹{item.paymentAmount || '0'} {item.paymentMethod ? `(${String(item.paymentMethod).replace(/_/g, ' ')})` : 'Paid'}
                </Text>
              </View>
            </View>
          )}

          {/* Cancellation Reason */}
          {item.status === 'cancelled' && item.cancellationReason && (
            <View className="mt-2 pt-2 border-t border-gray-100">
              <Text className="text-xs text-red-500" numberOfLines={2}>
                Reason: {item.cancellationReason}
              </Text>
            </View>
          )}

          {/* Customer Notes */}
          {item.customerNotes && (
            <View className="mt-2 pt-2 border-t border-gray-100 flex-row items-start">
              <Ionicons name="chatbubble-outline" size={12} color="#9CA3AF" style={{ marginTop: 2, marginRight: 6 }} />
              <Text className="text-xs text-gray-400 flex-1" numberOfLines={2}>{item.customerNotes}</Text>
            </View>
          )}

          {/* Rating for completed */}
          {item.status === 'completed' && item.rating && (
            <View className="mt-2 pt-2 border-t border-gray-100 flex-row items-center">
              {[1,2,3,4,5].map(s => (
                <Ionicons key={s} name={s <= (item.rating || 0) ? 'star' : 'star-outline'} size={12} color="#F59E0B" />
              ))}
              {item.feedback && <Text className="ml-2 text-xs text-gray-400" numberOfLines={1}>{item.feedback}</Text>}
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
        onPress={() => {
          if (nav && typeof (nav as any).navigate === 'function') {
            (nav as any).navigate('BookAppointment');
          }
        }}
        className="px-6 py-3 rounded-xl flex-row items-center"
        style={{ backgroundColor: THEME_RED }}
      >
        <Ionicons name="add" size={20} color="white" />
        <Text className="text-white font-semibold ml-1">Book Appointment</Text>
      </Pressable>
    </View>
  );

  const renderDetailModal = () => {
    if (!selectedAppointment) return null;
    const statusConfig = STATUS_CONFIG[selectedAppointment.status] || STATUS_CONFIG.pending;
    const locationIcon = LOCATION_ICONS[selectedAppointment.locationType] || 'location-outline';
    const statusLabel = String(selectedAppointment.status).replace(/_/g, ' ');
    const locationLabel = String(selectedAppointment.locationType).replace(/_/g, ' ');
    const appointmentId = String(selectedAppointment.id || selectedAppointment._id || '');
    const typeLabel = getServiceTypeLabel(selectedAppointment.appointmentType);

    return (
      <View className="absolute inset-0 bg-[#ad3132]/40 z-50">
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
                  {statusLabel}
                </Text>
              </View>

              {/* Service */}
              <View className="bg-gray-50 rounded-2xl p-4 mb-4">
                <Text className="text-sm text-gray-500 mb-1">Service</Text>
                <Text className="text-xl font-semibold text-gray-900">{selectedAppointment.title}</Text>
                <Text className="text-sm text-gray-500 capitalize">
                  {typeLabel}
                </Text>
                {selectedAppointment.description ? (
                  <Text className="text-xs text-gray-400 mt-1">{selectedAppointment.description}</Text>
                ) : null}
              </View>

              {/* Date, Time, Duration — Row 1 */}
              <View className="flex-row mb-2" style={{ gap: 8 }}>
                <View className="flex-1 rounded-2xl p-3 items-center border" style={{ backgroundColor: THEME_RED_LIGHT, borderColor: THEME_RED_BORDER }}>
                  <View className="w-8 h-8 rounded-lg items-center justify-center mb-1.5" style={{ backgroundColor: THEME_RED_BORDER }}>
                    <Ionicons name="calendar-outline" size={16} color={THEME_RED} />
                  </View>
                  <Text className="text-xs font-medium" style={{ color: THEME_RED }}>Date</Text>
                  <Text className="font-bold text-xs mt-0.5" numberOfLines={1} style={{ color: THEME_RED_DARK }}>
                    {formatDate(selectedAppointment.appointmentDate)}
                  </Text>
                </View>
                <View className="flex-1 rounded-2xl p-3 items-center border" style={{ backgroundColor: THEME_RED_LIGHT, borderColor: THEME_RED_BORDER }}>
                  <View className="w-8 h-8 rounded-lg items-center justify-center mb-1.5" style={{ backgroundColor: THEME_RED_BORDER }}>
                    <Ionicons name="time-outline" size={16} color={THEME_RED} />
                  </View>
                  <Text className="text-xs font-medium" style={{ color: THEME_RED }}>Time</Text>
                  <Text className="font-bold text-xs mt-0.5" numberOfLines={1} style={{ color: THEME_RED_DARK }}>
                    {formatTime(selectedAppointment.appointmentDate)}
                  </Text>
                </View>
                <View className="flex-1 rounded-2xl p-3 items-center border" style={{ backgroundColor: THEME_RED_LIGHT, borderColor: THEME_RED_BORDER }}>
                  <View className="w-8 h-8 rounded-lg items-center justify-center mb-1.5" style={{ backgroundColor: THEME_RED_BORDER }}>
                    <Ionicons name="hourglass-outline" size={16} color={THEME_RED} />
                  </View>
                  <Text className="text-xs font-medium" style={{ color: THEME_RED }}>Duration</Text>
                  <Text className="font-bold text-xs mt-0.5" numberOfLines={1} style={{ color: THEME_RED_DARK }}>
                    {selectedAppointment.duration} min
                  </Text>
                </View>
              </View>

              {/* Location — Row 2 */}
              <View className="bg-amber-50 rounded-2xl p-3 flex-row items-center border border-amber-100 mb-4">
                <View className="w-8 h-8 bg-amber-100 rounded-lg items-center justify-center mr-3">
                  <Ionicons name={locationIcon as any} size={16} color="#D97706" />
                </View>
                <View className="flex-1">
                  <Text className="text-xs text-amber-500 font-medium">Location</Text>
                  <Text className="font-bold text-amber-900 text-xs capitalize" numberOfLines={1}>
                    {locationLabel}
                  </Text>
                </View>
              </View>

              {/* Store */}
              {selectedAppointment.store && (
                <View className="bg-gray-50 rounded-xl p-4 mb-4">
                  <View className="flex-row items-center">
                    <Ionicons name="storefront" size={20} color={THEME_RED} />
                    <View className="ml-3 flex-1">
                      <Text className="font-semibold text-gray-900">{selectedAppointment.store.name}</Text>
                      <Text className="text-sm text-gray-500">{selectedAppointment.store.city}</Text>
                      {selectedAppointment.store.address ? (
                        <Text className="text-xs text-gray-400 mt-0.5" numberOfLines={2}>{selectedAppointment.store.address}</Text>
                      ) : null}
                      {selectedAppointment.store.phone ? (
                        <Text className="text-xs mt-0.5" style={{ color: THEME_RED }}>{selectedAppointment.store.phone}</Text>
                      ) : null}
                    </View>
                  </View>
                </View>
              )}

              {/* Payment */}
              {selectedAppointment.isPaid && (
                <View className="rounded-xl p-4 mb-4" style={{ backgroundColor: THEME_RED_LIGHT }}>
                  <View className="flex-row justify-between items-center">
                    <Text className="text-gray-600">Payment</Text>
                    <View className="flex-row items-center">
                      <Ionicons name="checkmark-circle" size={18} color={THEME_RED} />
                      <Text className="ml-2 font-semibold" style={{ color: THEME_RED }}>
                        ₹{selectedAppointment.paymentAmount || '0'}
                      </Text>
                    </View>
                  </View>
                  {selectedAppointment.paymentMethod && (
                    <Text className="text-xs text-gray-400 mt-1">Via {String(selectedAppointment.paymentMethod).replace(/_/g, ' ')}</Text>
                  )}
                  {selectedAppointment.paymentStatus && selectedAppointment.paymentStatus !== 'pending' && (
                    <View className="flex-row items-center mt-1">
                      <Ionicons name={selectedAppointment.paymentStatus === 'paid' ? 'checkmark-circle' : 'refresh-circle'} size={12} color={selectedAppointment.paymentStatus === 'paid' ? THEME_RED : '#D97706'} />
                      <Text className="ml-1 text-xs capitalize" style={{ color: selectedAppointment.paymentStatus === 'paid' ? THEME_RED : '#D97706' }}>{selectedAppointment.paymentStatus}</Text>
                    </View>
                  )}
                </View>
              )}

              {/* Cancellation Reason */}
              {selectedAppointment.status === 'cancelled' && selectedAppointment.cancellationReason && (
                <View className="bg-red-50 rounded-xl p-4 mb-4">
                  <Text className="text-xs text-red-400 font-medium mb-1">Cancellation Reason</Text>
                  <Text className="text-sm text-red-600">{selectedAppointment.cancellationReason}</Text>
                  {selectedAppointment.cancelledAt && (
                    <Text className="text-xs text-red-400 mt-1">{formatDate(selectedAppointment.cancelledAt)} {formatTime(selectedAppointment.cancelledAt)}</Text>
                  )}
                </View>
              )}

              {/* Customer Notes */}
              {selectedAppointment.customerNotes && (
                <View className="bg-blue-50 rounded-xl p-4 mb-4">
                  <Text className="text-xs text-blue-400 font-medium mb-1">Your Notes</Text>
                  <Text className="text-sm text-blue-700">{selectedAppointment.customerNotes}</Text>
                </View>
              )}

              {/* Feedback for completed appointments */}
              {selectedAppointment.status === 'completed' && !selectedAppointment.rating && (
                <View className="bg-yellow-50 rounded-xl p-4 mb-4">
                  <Text className="text-sm font-semibold text-gray-900 mb-3">Rate your experience</Text>
                  <View className="flex-row mb-3" style={{ gap: 8 }}>
                    {[1,2,3,4,5].map(s => (
                      <Pressable key={s} onPress={() => setFeedbackRating(s)} hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}>
                        <Ionicons name={s <= feedbackRating ? 'star' : 'star-outline'} size={32} color="#F59E0B" />
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    value={feedbackText}
                    onChangeText={setFeedbackText}
                    placeholder="Share your experience (optional)"
                    placeholderTextColor="#9CA3AF"
                    multiline
                    numberOfLines={3}
                    style={{ backgroundColor: '#fff', borderRadius: 12, padding: 12, fontSize: 14, color: '#111827', textAlignVertical: 'top', borderWidth: 1, borderColor: '#E5E7EB' }}
                  />
                  <Pressable
                    onPress={handleSubmitFeedback}
                    disabled={feedbackRating < 1 || submittingFeedback}
                    className="mt-3 py-3 rounded-xl items-center"
                    style={{ backgroundColor: feedbackRating < 1 ? '#D1D5DB' : THEME_RED }}
                  >
                    {submittingFeedback ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text className="text-white font-semibold">Submit Feedback</Text>
                    )}
                  </Pressable>
                </View>
              )}

              {/* Existing feedback */}
              {selectedAppointment.status === 'completed' && selectedAppointment.rating && (
                <View className="rounded-xl p-4 mb-4" style={{ backgroundColor: THEME_RED_LIGHT }}>
                  <Text className="text-xs font-medium mb-1" style={{ color: THEME_RED }}>Your Rating</Text>
                  <View className="flex-row mb-1">
                    {[1,2,3,4,5].map(s => (
                      <Ionicons key={s} name={s <= (selectedAppointment.rating || 0) ? 'star' : 'star-outline'} size={20} color="#F59E0B" />
                    ))}
                  </View>
                  {selectedAppointment.feedback && (
                    <Text className="text-sm text-gray-700">{selectedAppointment.feedback}</Text>
                  )}
                </View>
              )}

              {/* Actions */}
              {['pending', 'confirmed'].includes(selectedAppointment.status) && (
                <View className="mt-4">
                  <Pressable
                    onPress={() => {
                      if (!appointmentId) return;
                      Alert.alert(
                        'Cancel Appointment',
                        'Are you sure you want to cancel this appointment?',
                        [
                          { text: 'No', style: 'cancel' },
                          { text: 'Yes, Cancel', style: 'destructive', onPress: () => handleCancelAppointment(appointmentId) },
                        ]
                      );
                    }}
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
          <View className="w-20 h-20 rounded-full items-center justify-center mb-4" style={{ backgroundColor: THEME_RED_LIGHT }}>
            <Ionicons name="lock-closed-outline" size={32} color={THEME_RED} />
          </View>
          <Text className="text-xl font-semibold text-gray-900 mb-2">Sign in Required</Text>
          <Text className="text-sm text-gray-500 text-center mb-6">
            Please sign in to view and manage your appointments.
          </Text>
          <Pressable 
            onPress={() => {
              if (nav && typeof (nav as any).navigate === 'function') {
                (nav as any).navigate('Login');
              }
            }}
            className="px-8 py-3 rounded-xl"
            style={{ backgroundColor: THEME_RED }}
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
        colors={[THEME_RED, THEME_RED_DARK]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        className="px-4 pt-2 pb-6"
      >
        <View className="flex-row justify-between items-center mb-4">
          <Pressable
            onPress={() => {
              if (nav && typeof (nav as any).goBack === 'function') {
                (nav as any).goBack();
              }
            }}
            className="w-10 h-10 rounded-full bg-white/20 items-center justify-center"
          >
            <Ionicons name="arrow-back" size={24} color="white" />
          </Pressable>
          <Text className="text-xl font-bold text-white">My Appointments</Text>
          <Pressable
            onPress={() => {
              if (nav && typeof (nav as any).navigate === 'function') {
                (nav as any).navigate('BookAppointment');
              }
            }}
            className="w-10 h-10 rounded-full bg-white/20 items-center justify-center"
          >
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
              <Text className={`text-center font-medium capitalize ${activeTab === tab ? '' : 'text-white'}`} style={activeTab === tab ? { color: THEME_RED } : undefined}>
                {tab}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Stats Summary */}
        {stats && (
          <View className="flex-row mt-4" style={{ gap: 8 }}>
            <View className="flex-1 bg-white/20 rounded-xl py-2 px-3 items-center">
              <Text className="text-white font-bold text-lg">{stats.upcoming}</Text>
              <Text className="text-white/70 text-xs">Upcoming</Text>
            </View>
            <View className="flex-1 bg-white/20 rounded-xl py-2 px-3 items-center">
              <Text className="text-white font-bold text-lg">{stats.completed}</Text>
              <Text className="text-white/70 text-xs">Completed</Text>
            </View>
            <View className="flex-1 bg-white/20 rounded-xl py-2 px-3 items-center">
              <Text className="text-white font-bold text-lg">{stats.cancelled}</Text>
              <Text className="text-white/70 text-xs">Cancelled</Text>
            </View>
            <View className="flex-1 bg-white/20 rounded-xl py-2 px-3 items-center">
              <Text className="text-white font-bold text-lg">{stats.total}</Text>
              <Text className="text-white/70 text-xs">Total</Text>
            </View>
          </View>
        )}
      </LinearGradient>

      {/* Content */}
      {isLoadingAppointments ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={THEME_RED} />
        </View>
      ) : isAppointmentsError ? (
        <View className="flex-1 items-center justify-center px-8">
          <Ionicons name="alert-circle-outline" size={40} color="#EF4444" />
          <Text className="text-lg font-semibold text-gray-900 mt-4 mb-2">Failed to load</Text>
          <Text className="text-sm text-gray-500 text-center mb-6">
            {(appointmentsError as any)?.message || 'Something went wrong while fetching appointments.'}
          </Text>
          <Pressable
            onPress={onRefresh}
            className="px-6 py-3 rounded-xl"
            style={{ backgroundColor: THEME_RED }}
          >
            <Text className="text-white font-semibold">Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filteredAppointments}
          keyExtractor={(item) => String(item.id || item._id || '')}
          renderItem={renderAppointmentCard}
          ListEmptyComponent={renderEmptyState}
          contentContainerStyle={{
            paddingVertical: 16,
            ...(isTablet ? { maxWidth: contentWidth, alignSelf: 'center', width: '100%' } : {}),
          }}
          refreshControl={
            <RefreshControl refreshing={isFetchingAppointments} onRefresh={onRefresh} colors={[THEME_RED]} />
          }
        />
      )}

      {/* Detail Modal */}
      {showDetail && renderDetailModal()}
    </SafeAreaView>
  );
}
