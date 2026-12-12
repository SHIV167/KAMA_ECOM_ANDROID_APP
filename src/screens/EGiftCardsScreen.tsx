import { useNavigation } from '@react-navigation/native';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';
import { useResponsive } from '../hooks/useResponsive';
import { addGiftCardToCart } from '../store/slices/giftCardSlice';
import type { RootState } from '../store';

type GiftCardTheme = {
  id: number;
  name: string;
  label: string;
  imageUrl: any;
  thumbnailUrl?: string;
  isActive?: boolean;
  sortOrder?: number;
};

type GiftCardTemplate = {
  _id?: string;
  id?: number;
  minAmount: number;
  maxAmount: number;
  defaultAmount: number;
  stepAmount: number;
  expiryMonths: number;
  themes: GiftCardTheme[];
};

const PRESET_AMOUNTS = [500, 1000, 1500, 2000, 2500, 5000, 10000];

function toAbsoluteUrl(input?: any): string | undefined {
  if (!input) return undefined;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return undefined;
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
    if (trimmed.startsWith('//')) return `https:${trimmed}`;
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/|$)/.test(trimmed)) {
      return `https://${trimmed}`;
    }

    const rawBase = process.env.EXPO_PUBLIC_API_URL;
    const base = rawBase === undefined || rawBase === null ? undefined : String(rawBase).replace(/\/+$/, '');
    if (!base) return trimmed;
    return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
  }
  if (typeof input === 'object' && input !== null) {
    const candidates = [
      (input as any).cloud,
      (input as any).url,
      (input as any).secure_url,
      (input as any).secureUrl,
      (input as any).path,
      (input as any).src,
      (input as any).uri,
    ];

    for (const c of candidates) {
      if (typeof c === 'string' && c.trim()) return toAbsoluteUrl(c);
      if (typeof c === 'object' && c !== null) {
        const nested = (c as any).url || (c as any).secure_url || (c as any).path || (c as any).src || (c as any).uri;
        if (typeof nested === 'string' && nested.trim()) return toAbsoluteUrl(nested);
      }
    }
  }
  return undefined;
}

function getThemeImage(theme: GiftCardTheme | null | undefined): string | undefined {
  if (!theme) return undefined;
  const raw = theme.imageUrl ?? theme.thumbnailUrl;
  return toAbsoluteUrl(raw);
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export default function EGiftCardsScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch();
  const { isTablet, formWidth } = useResponsive();
  const user = useSelector((s: RootState) => s.auth.user);

  const { data, status, isFetching, isError, error, refetch } = useQuery<GiftCardTemplate[]>({
    queryKey: ['egiftcards'],
    queryFn: async ({ signal }) => {
      const res = await apiRequest<unknown>('GET', '/api/egiftcards', undefined, { auth: false, signal });
      // Normalize: handle both [...] and { templates: [...] } or { data: [...] }
      if (Array.isArray(res)) return res as GiftCardTemplate[];
      const obj = res as any;
      // Try common wrapper keys
      const wrapped =
        obj?.templates ??
        obj?.data ??
        obj?.items ??
        obj?.giftCards ??
        obj?.giftCardTemplates ??
        obj?.egiftcards ??
        obj?.egiftCards ??
        obj?.cards;
      if (Array.isArray(wrapped)) return wrapped as GiftCardTemplate[];
      // Deep scan: find first array value that looks like gift card templates
      if (obj && typeof obj === 'object') {
        for (const key of Object.keys(obj)) {
          const val = obj[key];
          if (Array.isArray(val) && val.length > 0 && (val[0]?.minAmount !== undefined || val[0]?.themes !== undefined || val[0]?.defaultAmount !== undefined)) {
            return val as GiftCardTemplate[];
          }
        }
      }
      return [];
    },
    staleTime: 5 * 60 * 1000,
    retry: 2,
  });

  // Track first focus to avoid cancelling useQuery's initial fetch
  const hasInitialFocus = useRef(false);

  useFocusEffect(
    React.useCallback(() => {
      if (!hasInitialFocus.current) {
        // First focus = mount: useQuery already fetching, skip refetch to avoid
        // cancelRefetch cancelling the in-flight request
        hasInitialFocus.current = true;
        return;
      }
      // Subsequent focuses: refetch to get fresh data
      refetch();
    }, [refetch])
  );

  useEffect(() => {
    console.log('[EGiftCardsScreen] mounted');
    return () => console.log('[EGiftCardsScreen] unmounted');
  }, []);

  useEffect(() => {
    if (status === 'pending') {
      console.log('[EGiftCardsScreen] loading');
      return;
    }
    if (isError) {
      console.log('[EGiftCardsScreen] error:', error);
      return;
    }
    console.log('[EGiftCardsScreen] loaded:', Array.isArray(data) ? data.length : typeof data, 'data:', JSON.stringify(data)?.slice(0, 200));
  }, [data, status, isError, error]);

  const template = useMemo(() => {
    const list = Array.isArray(data) ? data : [];
    return list.length ? list[0] : null;
  }, [data]);

  const [selectedTheme, setSelectedTheme] = useState<GiftCardTheme | null>(null);
  const [previewImageFailed, setPreviewImageFailed] = useState(false);
  const [previewImageLoading, setPreviewImageLoading] = useState(false);

  const [amount, setAmount] = useState<number>(1000);
  const [senderName, setSenderName] = useState<string>(user?.name || '');
  const [senderEmail, setSenderEmail] = useState<string>(user?.email || '');
  const [receiverName, setReceiverName] = useState<string>('');
  const [receiverEmail, setReceiverEmail] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [occasion, setOccasion] = useState<string>('');

  useEffect(() => {
    if (!template) return;
    setAmount(Number(template.defaultAmount || 1000));
    if (template.themes?.length) {
      setSelectedTheme(template.themes[0]);
    }
  }, [template]);

  useEffect(() => {
    setPreviewImageFailed(false);
    setPreviewImageLoading(false);
  }, [selectedTheme?.id ?? null]);

  const clampAmount = (next: number) => {
    if (!template) return;
    const min = Number(template.minAmount || 500);
    const max = Number(template.maxAmount || 25000);
    const step = Number(template.stepAmount || 100);

    const raw = Number(next || 0);
    const clamped = Math.max(min, Math.min(max, raw));
    const snapped = Math.round(clamped / step) * step;
    setAmount(snapped);
  };

  const canSubmit = useMemo(() => {
    if (!template || !selectedTheme) return false;
    if (!Number.isFinite(amount) || amount < template.minAmount || amount > template.maxAmount) return false;
    if (senderName.trim().length < 2) return false;
    if (!isEmail(senderEmail)) return false;
    if (receiverName.trim().length < 2) return false;
    if (!isEmail(receiverEmail)) return false;
    if (message.trim().length < 10) return false;
    return true;
  }, [template, selectedTheme, amount, senderName, senderEmail, receiverName, receiverEmail, message]);

  const themeImage = useMemo(() => getThemeImage(selectedTheme), [selectedTheme]);

  useEffect(() => {
    if (!selectedTheme) return;
    console.log('[EGiftCardsScreen] selectedTheme.imageUrl:', (selectedTheme as any)?.imageUrl);
    console.log('[EGiftCardsScreen] computed themeImage:', themeImage);
  }, [selectedTheme, themeImage]);

  const addToBag = (action: 'cart' | 'buy') => {
    if (!template || !selectedTheme) {
      Alert.alert('Select Theme', 'Please select a gift card theme.');
      return;
    }

    if (!canSubmit) {
      Alert.alert('Missing details', 'Please fill all required fields correctly.');
      return;
    }

    dispatch(
      addGiftCardToCart({
        templateId: String(template._id ?? template.id ?? ''),
        themeId: Number(selectedTheme.id),
        themeName: String(selectedTheme.name || ''),
        themeLabel: String(selectedTheme.label || ''),
        themeImageUrl: themeImage ?? '',
        amount: Number(amount),
        senderName: senderName.trim(),
        senderEmail: senderEmail.trim(),
        receiverName: receiverName.trim(),
        receiverEmail: receiverEmail.trim(),
        message: message.trim(),
        occasion: occasion.trim() ? occasion.trim() : undefined,
      }) as any
    );

    if (action === 'buy') {
      navigation.navigate('GiftCardCheckout');
      return;
    }

    Alert.alert('Added to Bag', `Gift Card ₹${Math.round(amount).toLocaleString('en-IN')} added to your bag.`);
  };

  const isPending = status === 'pending';
  const isLoadingState = isPending || (isFetching && !data);
  const isErrorState = !!isError;
  const isEmptyState = !isLoadingState && !isErrorState && (!template || !template.themes?.length);
  const hasContent = !isLoadingState && !isErrorState && !isEmptyState;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-white" style={{ flex: 1 }}>
      <MobileHeader title="eGift Cards" showBack onBack={() => navigation.goBack()} />

      {isLoadingState ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
          <Text className="text-zinc-600 mt-3">Loading gift cards...</Text>
        </View>
      ) : isErrorState ? (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="gift-outline" size={60} color="#d4d4d8" />
          <Text className="text-zinc-900 text-lg font-semibold mt-4">Unable to load gift cards</Text>
          <Text className="text-zinc-600 text-center mt-2">Please try again.</Text>
          <Pressable onPress={() => refetch()} className="mt-6 bg-black px-6 py-3 rounded-xl" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text className="text-white font-semibold">Retry</Text>
          </Pressable>
        </View>
      ) : isEmptyState ? (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="gift-outline" size={60} color="#d4d4d8" />
          <Text className="text-zinc-900 text-lg font-semibold mt-4">No gift cards available</Text>
          <Text className="text-zinc-600 text-center mt-2">Please try again later.</Text>
          <Pressable onPress={() => refetch()} className="mt-6 bg-black px-6 py-3 rounded-xl" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text className="text-white font-semibold">Retry</Text>
          </Pressable>
        </View>
      ) : (
      <ScrollView
        className="flex-1"
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: 18,
          ...(isTablet ? { maxWidth: formWidth, alignSelf: 'center', width: '100%' } : {}),
        }}
      >
        <LinearGradient
          colors={['#e11d48', '#d97706']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ paddingHorizontal: 16, paddingVertical: 16 }}
        >
          <View className="flex-row items-center">
            <Ionicons name="gift" size={22} color="#fff" />
            <Text className="text-white text-xl font-extrabold ml-2">eGift Card</Text>
          </View>
          <Text className="text-white/90 text-xs mt-1">Give the gift of natural beauty and wellness</Text>
        </LinearGradient>

        <View className="px-4 pt-5" style={{ gap: 14 }}>
          <View className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
            <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
              <Text className="text-zinc-900 font-semibold">Preview</Text>
            </View>

            <View className="p-4">
              <View className="rounded-2xl overflow-hidden bg-rose-50 border border-rose-100">
                <View style={{ height: 210, width: '100%' }}>
                  {themeImage && !previewImageFailed ? (
                    <Image
                      key={`preview-${selectedTheme?.id ?? 'none'}`}
                      source={{ uri: themeImage }}
                      style={{ flex: 1, width: '100%', backgroundColor: '#fff1f2' }}
                      resizeMode="cover"
                      onLoadStart={() => {
                        setPreviewImageLoading(true);
                      }}
                      onLoadEnd={() => {
                        setPreviewImageLoading(false);
                      }}
                      onError={(e) => {
                        setPreviewImageLoading(false);
                        setPreviewImageFailed(true);
                      }}
                    />
                  ) : (
                    <View key="preview-fallback" className="flex-1 w-full items-center justify-center" style={{ backgroundColor: '#fff1f2' }}>
                      <Ionicons name="gift" size={56} color="#fb7185" />
                      <Text className="text-rose-700 font-extrabold mt-3">Select a Theme</Text>
                      <Text className="text-zinc-600 text-xs mt-1">Preview will appear here</Text>
                    </View>
                  )}
                  {previewImageLoading && themeImage && !previewImageFailed ? (
                    <View key="preview-loader" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} className="items-center justify-center">
                      <ActivityIndicator />
                    </View>
                  ) : null}
                  <View style={{ position: 'absolute', right: 10, bottom: 10 }} className="bg-white/90 px-3 py-2 rounded-xl">
                    <Text className="text-rose-700 text-lg font-extrabold">₹{Math.round(amount).toLocaleString('en-IN')}</Text>
                  </View>
                </View>

                <View className="px-4 py-3" style={{ backgroundColor: '#C44B4B' }}>
                  <Text className="text-white font-semibold" numberOfLines={1}>
                    {selectedTheme?.label || 'Select Theme'}
                  </Text>
                </View>
              </View>

              <Text className="text-xs text-zinc-600 mt-4">Select Theme</Text>
              <FlatList
                data={template!.themes}
                keyExtractor={(t) => String(t.id)}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingVertical: 10 }}
                ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
                renderItem={({ item }) => {
                  const isActive = selectedTheme?.id === item.id;
                  const uri = getThemeImage(item);
                  return (
                    <Pressable
                      onPress={() => setSelectedTheme(item)}
                      className={isActive ? 'border-2 border-rose-600 rounded-xl overflow-hidden' : 'border border-zinc-200 rounded-xl overflow-hidden'}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <View style={{ width: 84 }}>
                        <View className="bg-rose-50" style={{ height: 72, alignItems: 'center', justifyContent: 'center' }}>
                          {uri ? (
                            <Image
                              source={{ uri }}
                              style={{ width: 70, height: 60 }}
                              resizeMode="contain"
                              onError={() => {
                                if (isActive) setPreviewImageFailed(true);
                              }}
                            />
                          ) : (
                            <Ionicons name="gift-outline" size={28} color="#fb7185" />
                          )}
                        </View>
                        <View className={isActive ? 'bg-rose-600 px-2 py-1.5' : 'bg-zinc-50 px-2 py-1.5'}>
                          <Text className={isActive ? 'text-white text-[10px] font-extrabold' : 'text-zinc-700 text-[10px] font-extrabold'} numberOfLines={1}>
                            {item.label}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                }}
              />
            </View>
          </View>

          <View style={ui.card}>
            <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
              <Text className="text-zinc-900 font-semibold">Select Amount</Text>
              <Text className="text-xs text-zinc-500 mt-1">Custom Amount (₹{template!.minAmount} - ₹{template!.maxAmount})</Text>
            </View>

            <View className="p-4">
              <View style={ui.pillWrap}>
                {PRESET_AMOUNTS.map((p) => {
                  const active = amount === p;
                  return (
                    <Pressable
                      key={p}
                      onPress={() => clampAmount(p)}
                      style={active ? ui.pillActive : ui.pill}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Text style={active ? ui.pillTextActive : ui.pillText}>
                        ₹{p.toLocaleString('en-IN')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View className="mt-4 flex-row items-center" style={{ gap: 10 }}>
                <View className="flex-1">
                  <View style={ui.inputRow}>
                    <Ionicons name="cash-outline" size={18} color="#64748b" />
                    <TextInput
                      value={String(amount)}
                      onChangeText={(t) => clampAmount(Number(t.replace(/[^0-9]/g, '')))}
                      keyboardType="number-pad"
                      placeholder="Enter amount"
                      placeholderTextColor="#94a3b8"
                      style={ui.input}
                    />
                  </View>
                </View>
              </View>
            </View>
          </View>

          <View style={ui.card}>
            <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
              <Text className="text-zinc-900 font-semibold">Occasion (Optional)</Text>
            </View>
            <View className="p-4">
              <View style={ui.inputRow}>
                <Ionicons name="sparkles-outline" size={18} color="#64748b" />
                <TextInput
                  value={occasion}
                  onChangeText={setOccasion}
                  placeholder="Birthday / Anniversary / Diwali ..."
                  placeholderTextColor="#94a3b8"
                  style={ui.input}
                />
              </View>
            </View>
          </View>

          <View style={ui.card}>
            <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
              <Text className="text-zinc-900 font-semibold">Your Details</Text>
            </View>
            <View className="p-4" style={{ gap: 10 }}>
              <View style={ui.inputRow}>
                <Ionicons name="person-outline" size={18} color="#64748b" />
                <TextInput
                  value={senderName}
                  onChangeText={setSenderName}
                  placeholder="Your Name"
                  placeholderTextColor="#94a3b8"
                  style={ui.input}
                />
              </View>
              <View style={ui.inputRow}>
                <Ionicons name="mail-outline" size={18} color="#64748b" />
                <TextInput
                  value={senderEmail}
                  onChangeText={setSenderEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="Your Email"
                  placeholderTextColor="#94a3b8"
                  style={ui.input}
                />
              </View>
            </View>
          </View>

          <View style={ui.card}>
            <View className="bg-zinc-50 px-4 py-3 border-b border-zinc-200">
              <Text className="text-zinc-900 font-semibold">Recipient Details</Text>
            </View>
            <View className="p-4" style={{ gap: 10 }}>
              <View style={ui.inputRow}>
                <Ionicons name="person-circle-outline" size={18} color="#64748b" />
                <TextInput
                  value={receiverName}
                  onChangeText={setReceiverName}
                  placeholder="Recipient's Name"
                  placeholderTextColor="#94a3b8"
                  style={ui.input}
                />
              </View>
              <View style={ui.inputRow}>
                <Ionicons name="mail-open-outline" size={18} color="#64748b" />
                <TextInput
                  value={receiverEmail}
                  onChangeText={setReceiverEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="Recipient's Email"
                  placeholderTextColor="#94a3b8"
                  style={ui.input}
                />
              </View>
              <View style={ui.messageBox}>
                <View className="flex-row items-center" style={{ gap: 8 }}>
                  <Ionicons name="chatbubble-ellipses-outline" size={18} color="#64748b" />
                  <Text style={ui.messageTitle}>Personal Message</Text>
                </View>
                <TextInput
                  value={message}
                  onChangeText={setMessage}
                  placeholder="Write a personal message (min 10 characters)"
                  placeholderTextColor="#94a3b8"
                  style={ui.messageInput}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
                <Text style={ui.helpText}>{message.length}/500</Text>
              </View>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={{ paddingBottom: 24, paddingTop: 8 }}>
            {/* Buy Now — Gradient Primary CTA */}
            <Pressable
              onPress={() => addToBag('buy')}
              disabled={!canSubmit}
              style={{
                width: '100%',
                borderRadius: 16,
                overflow: 'hidden',
                shadowColor: '#C44B4B',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: canSubmit ? 0.4 : 0,
                shadowRadius: 16,
                elevation: canSubmit ? 8 : 0,
                marginBottom: 12,
              }}
              android_ripple={canSubmit ? { color: '#ffffff25' } : undefined}
            >
              <LinearGradient
                colors={canSubmit ? ['#D4564E', '#C44B4B', '#A33A3A'] : ['#e5e7eb', '#d4d4d8']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ width: '100%', paddingVertical: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}
              >
                <Ionicons name="flash" size={20} color={canSubmit ? '#fff' : '#9ca3af'} />
                <Text style={{ color: canSubmit ? '#fff' : '#9ca3af', fontWeight: '800', fontSize: 15, letterSpacing: 0.5, marginLeft: 8 }}>
                  Buy Now • ₹{Math.round(amount).toLocaleString('en-IN')}
                </Text>
              </LinearGradient>
            </Pressable>

            {/* Add to Bag — Gradient Border Secondary CTA */}
            <Pressable
              onPress={() => addToBag('cart')}
              disabled={!canSubmit}
              style={{
                width: '100%',
                borderRadius: 16,
                overflow: 'hidden',
              }}
              android_ripple={canSubmit ? { color: '#C44B4B15' } : undefined}
            >
              <LinearGradient
                colors={canSubmit ? ['#D4564E', '#C44B4B', '#A33A3A'] : ['#e5e7eb', '#d4d4d8']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ width: '100%', padding: canSubmit ? 2 : 1, borderRadius: 16 }}
              >
                <View style={{
                  paddingVertical: 14,
                  backgroundColor: canSubmit ? '#fff' : '#f9fafb',
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                }}>
                  <Ionicons name="bag-handle-outline" size={20} color={canSubmit ? '#C44B4B' : '#9ca3af'} />
                  <Text style={{ color: canSubmit ? '#C44B4B' : '#9ca3af', fontWeight: '800', fontSize: 15, letterSpacing: 0.5, marginLeft: 8 }}>
                    Add to Bag • ₹{Math.round(amount).toLocaleString('en-IN')}
                  </Text>
                </View>
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </ScrollView>
      )}
    </SafeAreaView>
  );
}

const ui = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  pillActive: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#C44B4B',
    borderWidth: 1,
    borderColor: '#C44B4B',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  pillText: {
    color: '#111827',
    fontSize: 12,
    fontWeight: '800',
  },
  pillTextActive: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 50,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  input: {
    flex: 1,
    paddingHorizontal: 10,
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '700',
  },
  messageBox: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
  },
  messageTitle: {
    color: '#334155',
    fontWeight: '800',
  },
  messageInput: {
    marginTop: 10,
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '600',
    minHeight: 90,
  },
  helpText: {
    marginTop: 10,
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
});
