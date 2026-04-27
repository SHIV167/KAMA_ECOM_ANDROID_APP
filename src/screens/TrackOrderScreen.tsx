import { useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import { ScrollView } from '../components/UniversalScrollView';

type TrackingActivity = {
  date?: string;
  time?: string;
  location?: string;
  status?: string;
  description?: string;
};

type TrackingData = {
  order_id?: string;
  status?: string;
  status_code?: number;
  message?: string;
  awb_code?: string;
  courier_name?: string;
  activities?: TrackingActivity[];
};

type TrackingResponse = {
  success: boolean;
  data?: TrackingData;
  orderInfo?: {
    orderNumber?: string;
    status?: string;
    createdAt?: string;
  };
  message?: string;
};

type OrderDetails = {
  id: string;
  orderNumber?: string;
  status?: string;
  createdAt?: string;
  totalAmount?: number | string;
  paymentStatus?: string;
};

function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(dateStr?: string, timeStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const formattedDate = date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
  return `${formattedDate}${timeStr ? `, ${timeStr}` : ''}`;
}

function getStatusColor(status?: string): string {
  const s = (status || '').toLowerCase();
  if (s === 'delivered') return '#059669';
  if (s === 'shipped' || s === 'in transit') return '#2563eb';
  if (s === 'processing' || s === 'confirmed') return '#d97706';
  if (s === 'cancelled' || s === 'refunded') return '#dc2626';
  return '#71717a';
}

export default function TrackOrderScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const orderId = route.params?.orderId;

  const { data: order, isLoading: isOrderLoading } = useQuery<OrderDetails>({
    queryKey: ['order', orderId],
    queryFn: async () => apiRequest<OrderDetails>('GET', `/api/orders/${orderId}`, undefined, { auth: false }),
    enabled: !!orderId,
  });

  const { data: tracking, isLoading: isTrackingLoading, error } = useQuery<TrackingResponse>({
    queryKey: ['tracking', orderId],
    queryFn: async () => apiRequest<TrackingResponse>('GET', `/api/orders/${orderId}/track`, undefined, { auth: false }),
    enabled: !!orderId,
  });

  const isLoading = isOrderLoading || isTrackingLoading;
  const trackingData = tracking?.data;
  const activities = trackingData?.activities || [];

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-white" edges={['top']}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#ad3132" />
          <Text className="text-zinc-600 mt-4">Fetching tracking info...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const statusColor = getStatusColor(trackingData?.status || order?.status);

  return (
    <SafeAreaView className="flex-1 bg-zinc-50" edges={['top']}>
      {/* Header */}
      <View className="bg-white border-b border-zinc-200">
        <View className="flex-row items-center px-4 py-3">
          <Pressable onPress={() => navigation.goBack()} hitSlop={10} className="w-10 h-10 items-center justify-center -ml-2">
            <Ionicons name="chevron-back" size={24} color="#18181b" />
          </Pressable>
          <View className="flex-1 ml-2">
            <Text className="text-lg font-semibold text-zinc-900">Track Order</Text>
            <Text className="text-xs text-zinc-500">#{order?.orderNumber || orderId}</Text>
          </View>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Current Status Card */}
        <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 overflow-hidden">
          <View className="p-4">
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-base font-semibold text-zinc-900">Current Status</Text>
              <View
                className="px-3 py-1.5 rounded-full"
                style={{ backgroundColor: statusColor + '20' }}
              >
                <Text className="text-xs font-semibold" style={{ color: statusColor }}>
                  {(trackingData?.status || order?.status || 'Processing').toUpperCase()}
                </Text>
              </View>
            </View>

            {trackingData?.message && (
              <View className="bg-zinc-50 rounded-xl p-3 mt-2">
                <Text className="text-sm text-zinc-700">{trackingData.message}</Text>
              </View>
            )}

            {/* Courier Info */}
            {trackingData?.awb_code && (
              <View className="flex-row items-center mt-4 pt-4 border-t border-zinc-100">
                <View className="w-10 h-10 rounded-full bg-blue-50 items-center justify-center">
                  <Ionicons name="airplane-outline" size={20} color="#2563eb" />
                </View>
                <View className="flex-1 ml-3">
                  <Text className="text-xs text-zinc-500">Courier</Text>
                  <Text className="text-sm font-semibold text-zinc-900">
                    {trackingData.courier_name || 'Shipping Partner'}
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-xs text-zinc-500">AWB</Text>
                  <Text className="text-sm font-semibold text-zinc-900">{trackingData.awb_code}</Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Tracking Timeline */}
        {activities.length > 0 ? (
          <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 overflow-hidden">
            <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
              <Text className="text-base font-semibold text-zinc-900">Tracking History</Text>
            </View>
            <View className="p-4">
              {activities.map((activity, index) => {
                const isLast = index === activities.length - 1;
                return (
                  <View key={index} className="flex-row">
                    <View className="items-center" style={{ width: 24 }}>
                      <View
                        className="w-4 h-4 rounded-full items-center justify-center"
                        style={{ backgroundColor: isLast ? '#059669' : '#d1d5db' }}
                      >
                        <View className="w-2 h-2 rounded-full bg-white" />
                      </View>
                      {!isLast && <View className="w-0.5 flex-1 bg-zinc-200 mt-1" />}
                    </View>
                    <View className={`flex-1 ml-3 ${!isLast ? 'pb-5' : ''}`}>
                      <Text className="text-sm font-semibold text-zinc-900">
                        {activity.status || activity.description || 'Status Update'}
                      </Text>
                      {activity.location && (
                        <Text className="text-xs text-zinc-500 mt-0.5">{activity.location}</Text>
                      )}
                      <Text className="text-xs text-zinc-400 mt-1">
                        {formatDateTime(activity.date, activity.time)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : (
          <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 p-6 items-center">
            <Ionicons name="time-outline" size={48} color="#d1d5db" />
            <Text className="text-base font-semibold text-zinc-900 mt-3">No Tracking Updates Yet</Text>
            <Text className="text-sm text-zinc-500 text-center mt-2">
              Your order is being prepared. Tracking information will appear here once shipped.
            </Text>
          </View>
        )}

        {/* Order Info */}
        <View className="bg-white mx-4 mt-4 rounded-2xl border border-zinc-200 overflow-hidden">
          <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
            <Text className="text-base font-semibold text-zinc-900">Order Information</Text>
          </View>
          <View className="p-4">
            <View className="flex-row justify-between mb-3">
              <Text className="text-zinc-600">Order Number</Text>
              <Text className="text-zinc-900 font-medium">#{order?.orderNumber || orderId}</Text>
            </View>
            <View className="flex-row justify-between mb-3">
              <Text className="text-zinc-600">Order Date</Text>
              <Text className="text-zinc-900 font-medium">{formatDate(order?.createdAt)}</Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-zinc-600">Payment</Text>
              <Text className="text-zinc-900 font-medium capitalize">{order?.paymentStatus || 'Pending'}</Text>
            </View>
          </View>
        </View>

        {/* Need Help */}
        <View className="mx-4 mt-4 mb-4">
          <Pressable
            onPress={() => navigation.navigate('Contact')}
            className="bg-white border border-zinc-200 rounded-2xl p-4 flex-row items-center"
          >
            <View className="w-10 h-10 rounded-full bg-zinc-100 items-center justify-center">
              <Ionicons name="help-circle-outline" size={20} color="#18181b" />
            </View>
            <View className="flex-1 ml-3">
              <Text className="text-sm font-semibold text-zinc-900">Need Help?</Text>
              <Text className="text-xs text-zinc-500">Contact our support team</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#a1a1aa" />
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
