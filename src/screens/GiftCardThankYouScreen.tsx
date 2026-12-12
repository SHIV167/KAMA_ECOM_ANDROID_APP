import { useNavigation, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo } from 'react';
import { ActivityIndicator, Alert, Clipboard, Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';
import { ScrollView } from '../components/UniversalScrollView';

const THEME_RED = '#ad3132';
const THEME_RED_DARK = '#8b2222';

function formatINR(amount?: string | number | null) {
  const n = typeof amount === 'string' ? Number(amount) : Number(amount || 0);
  if (!Number.isFinite(n)) return '₹0';
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

function toAbsoluteUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/* ─── Types ─── */
type RouteParams = { id: string };

type GiftCardItem = {
  receiverName?: string;
  receiverEmail?: string;
  senderName?: string;
  senderEmail?: string;
  message?: string;
  amount?: number;
  themeImageUrl?: string;
  themeLabel?: string;
};

type BillingAddress = {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
};

type GiftCardOrder = {
  id: number | string;
  orderNumber?: string;
  amount?: string | number;
  status?: string;
  giftCards?: GiftCardItem[];
  billingAddress?: BillingAddress;
  createdAt?: string;
  paidAt?: string;
  paymentMethod?: string;
};

/* ─── Components ─── */
function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  const isPaid = s.includes('paid') || s.includes('complete') || s.includes('success');
  return (
    <View
      className="px-3 py-1 rounded-full items-center justify-center"
      style={{ backgroundColor: isPaid ? '#fef2f2' : '#f3f4f6', borderWidth: 1, borderColor: isPaid ? THEME_RED : '#d1d5db' }}
    >
      <Text style={{ color: isPaid ? THEME_RED : '#6b7280', fontWeight: '700', fontSize: 12, textTransform: 'capitalize' }}>
        {isPaid ? '● Paid' : status}
      </Text>
    </View>
  );
}

function SectionCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <View
      className="bg-white rounded-2xl overflow-hidden"
      style={{
        borderWidth: 1,
        borderColor: '#e2e8f0',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
        <Text className="text-zinc-900 font-semibold">{title}</Text>
        {subtitle ? <Text className="text-zinc-500 text-xs mt-1">{subtitle}</Text> : null}
      </View>
      <View className="p-4">{children}</View>
    </View>
  );
}

function DetailRow({ label, value, valueStyle }: { label: string; value: string; valueStyle?: any }) {
  return (
    <View className="flex-row items-center justify-between py-2">
      <Text className="text-zinc-500 text-sm">{label}</Text>
      <Text className="text-zinc-900 font-semibold text-sm" style={valueStyle}>{value}</Text>
    </View>
  );
}

/* ─── Main Screen ─── */
export default function GiftCardThankYouScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { id } = (route.params || {}) as RouteParams;

  const idStr = id === null || id === undefined ? '' : String(id);
  const isValid = Boolean(idStr && idStr !== 'null' && idStr !== 'undefined');

  const { data, isLoading, isError, error, refetch } = useQuery<GiftCardOrder>({
    queryKey: ['giftcard-order', idStr],
    queryFn: async () => apiRequest<GiftCardOrder>('GET', `/api/giftcard-orders/${encodeURIComponent(idStr)}`, undefined, { auth: false }),
    enabled: isValid,
    staleTime: 0,
  });

  const order = data;
  const cards = useMemo(() => (Array.isArray(order?.giftCards) ? order?.giftCards : []), [order?.giftCards]);

  const orderNumber = String(order?.orderNumber || order?.id || 'N/A');

  const copyOrderNumber = () => {
    Clipboard.setString(orderNumber);
    Alert.alert('Copied', `Order #${orderNumber} copied to clipboard.`);
  };

  const status = String(order?.status || 'completed');

  return (
    <SafeAreaView edges={['bottom']} className="flex-1" style={{ backgroundColor: '#fafaf9' }}>
      <MobileHeader title="Order Confirmed" showBack onBack={() => navigation.navigate('Main', { screen: 'Home' })} />

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 80 }}>
        {/* ── Hero ── */}
        <View className="items-center mb-4 px-4 pt-4">
          <View
            className="w-20 h-20 rounded-full items-center justify-center"
            style={{ backgroundColor: THEME_RED }}
          >
            <Ionicons name="checkmark-circle" size={44} color="#fff" />
          </View>
          <Text className="text-2xl font-extrabold text-zinc-900 mt-4">Thank You!</Text>
          <Text className="text-zinc-500 text-center mt-2 px-4">
            Your eGift Cards have been sent. Recipients will receive them via email shortly.
          </Text>
        </View>

        {/* ── Loading ── */}
        {isLoading ? (
          <View className="items-center justify-center py-10">
            <ActivityIndicator size="large" color={THEME_RED} />
            <Text className="text-zinc-500 mt-3">Loading your order details...</Text>
          </View>
        ) : isError || !order ? (
          <View className="px-4 pt-4">
            <SectionCard title="Unable to Load Details">
              <Text className="text-zinc-600">{(error as any)?.message || 'Please try again.'}</Text>
              <Pressable
                onPress={() => refetch()}
                className="mt-4 rounded-xl py-3 items-center"
                style={{ backgroundColor: THEME_RED }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text className="text-white font-semibold">Retry</Text>
              </Pressable>
            </SectionCard>
          </View>
        ) : (
          <View style={{ gap: 14 }} className="pt-4">
            {/* ── Order Info ── */}
            <View
              className="bg-white rounded-2xl overflow-hidden"
              style={{
                borderWidth: 1,
                borderColor: '#e2e8f0',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.06,
                shadowRadius: 8,
                elevation: 3,
              }}
            >
              <LinearGradient
                colors={[THEME_RED, THEME_RED_DARK]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ paddingHorizontal: 16, paddingVertical: 14 }}
              >
                <View className="flex-row items-center justify-between">
                  <View>
                    <Text className="text-white/80 text-xs">Order Number</Text>
                    <Text className="text-white font-extrabold text-lg">#{orderNumber}</Text>
                  </View>
                  <Pressable
                    onPress={copyOrderNumber}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    className="w-9 h-9 rounded-full bg-white/20 items-center justify-center"
                  >
                    <Ionicons name="copy-outline" size={18} color="#fff" />
                  </Pressable>
                </View>
              </LinearGradient>

              <View className="p-4" style={{ gap: 4 }}>
                <DetailRow label="Total Amount" value={formatINR(order.amount)} valueStyle={{ color: THEME_RED, fontWeight: '800' }} />
                <View className="flex-row items-center justify-between py-2">
                  <Text className="text-zinc-500 text-sm">Status</Text>
                  <StatusBadge status={status} />
                </View>
                <DetailRow label="Payment" value={String(order?.paymentMethod || 'Razorpay').toUpperCase()} />
                <DetailRow label="Order Date" value={formatDate(order?.createdAt)} />
                <DetailRow label="Paid On" value={formatDate(order?.paidAt)} />
              </View>
            </View>

            {/* ── Billing Details ── */}
            {order?.billingAddress ? (
              <SectionCard title="Billing Details" subtitle="Address used for this payment">
                <View style={{ gap: 4 }}>
                  <Text className="text-zinc-900 font-semibold">{order.billingAddress.name}</Text>
                  <Text className="text-zinc-600 text-sm">{order.billingAddress.email}</Text>
                  <Text className="text-zinc-600 text-sm">{order.billingAddress.phone}</Text>
                  <View className="h-px bg-zinc-200 my-2" />
                  <Text className="text-zinc-700 text-sm">{order.billingAddress.address}</Text>
                  <Text className="text-zinc-700 text-sm">
                    {order.billingAddress.city}, {order.billingAddress.state} — {order.billingAddress.zipCode}
                  </Text>
                </View>
              </SectionCard>
            ) : null}

            {/* ── Gift Cards ── */}
            <SectionCard title={`Gift Cards (${cards.length})`} subtitle="Sent to recipients via email">
              <View style={{ gap: 14 }}>
                {cards.map((gc, idx) => {
                  const img = toAbsoluteUrl(gc?.themeImageUrl);
                  return (
                    <View
                      key={idx}
                      className="bg-white rounded-2xl overflow-hidden"
                      style={{
                        borderWidth: 1,
                        borderColor: '#e2e8f0',
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.06,
                        shadowRadius: 8,
                        elevation: 3,
                      }}
                    >
                      {/* Card Header with image and basic info */}
                      <View className="flex-row p-3" style={{ gap: 12 }}>
                        <View
                          className="w-20 h-20 rounded-xl items-center justify-center overflow-hidden shrink-0"
                          style={{ backgroundColor: THEME_RED }}
                        >
                          {img ? (
                            <Image source={{ uri: img }} style={{ width: 80, height: 80 }} resizeMode="cover" />
                          ) : (
                            <Ionicons name="gift-outline" size={32} color="#fff" />
                          )}
                        </View>
                        <View className="flex-1 justify-center">
                          <Text className="text-zinc-900 font-bold text-base" numberOfLines={1}>
                            {gc?.themeLabel ? `${gc.themeLabel} Gift Card` : 'Gift Card'}
                          </Text>
                          <Text className="text-sm font-extrabold mt-1" style={{ color: THEME_RED }}>
                            {formatINR(gc?.amount)}
                          </Text>
                        </View>
                      </View>

                      {/* Recipient details */}
                      <View className="bg-zinc-50 p-3 border-t border-zinc-100">
                        <View className="flex-row items-center mb-1.5">
                          <Ionicons name="person-outline" size={14} color="#71717a" />
                          <Text className="text-zinc-600 text-sm ml-2">To: <Text className="font-semibold text-zinc-900">{gc?.receiverName}</Text></Text>
                        </View>
                        <View className="flex-row items-center mb-1.5">
                          <Ionicons name="mail-outline" size={14} color="#71717a" />
                          <Text className="text-zinc-600 text-sm ml-2">{gc?.receiverEmail}</Text>
                        </View>
                        {gc?.message ? (
                          <View className="mt-2 bg-white rounded-lg p-2.5 border border-zinc-100">
                            <Text className="text-zinc-500 text-sm italic">"{gc.message}"</Text>
                          </View>
                        ) : null}
                        <View className="flex-row items-center mt-2">
                          <Ionicons name="paper-plane-outline" size={14} color="#a1a1aa" />
                          <Text className="text-zinc-400 text-sm ml-2">From: {gc?.senderName}</Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            </SectionCard>

            {/* ── CTAs ── */}
            <View style={{ gap: 10 }} className="px-4">
              {/* Primary: Continue Shopping */}
              <Pressable
                onPress={() => navigation.navigate('Main', { screen: 'Home' })}
                className="rounded-2xl overflow-hidden"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <LinearGradient
                  colors={[THEME_RED, THEME_RED_DARK]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ paddingVertical: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}
                >
                  <Ionicons name="home" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text className="text-white font-extrabold">Continue Shopping</Text>
                </LinearGradient>
              </Pressable>

              {/* Secondary: View Orders */}
              <Pressable
                onPress={() => navigation.navigate('Account', { screen: 'Orders' } as any)}
                className="rounded-2xl py-4 items-center flex-row justify-center"
                style={{ borderWidth: 2, borderColor: THEME_RED, backgroundColor: '#fef2f2' }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="receipt-outline" size={18} color={THEME_RED} style={{ marginRight: 8 }} />
                <Text className="font-extrabold" style={{ color: THEME_RED }}>View My Orders</Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
