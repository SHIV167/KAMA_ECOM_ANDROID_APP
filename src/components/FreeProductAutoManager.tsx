import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, FlatList, Image, Modal, Pressable, Text, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState } from '../store';
import { addToCart, removeFromCart } from '../store/slices/cartSlice';
import { apiRequest } from '../lib/api';

type FreeProductRule = {
  id: number;
  productId: number | string | null;
  minOrderValue: number;
  maxOrderValue: number | null;
  enabled?: boolean;
  isActive?: boolean;
  quantity?: number;
  product?: {
    id?: number;
    _id?: string;
    name?: string;
    imageUrl?: string | null;
    price?: number;
    discountedPrice?: number | null;
    originalPrice?: number | null;
    images?: any[];
  };
};

type GiftPopupConfig = {
  title?: string;
  subTitle?: string;
  active?: boolean;
  minCartValue?: number;
  maxCartValue?: number | null;
  maxSelectableGifts?: number;
  giftProducts?: Array<string | number>;
};

function firstImage(rule: FreeProductRule): string | undefined {
  try {
    if (!rule) {
      console.log('[FreeProductAutoManager] firstImage - no rule provided');
      return undefined;
    }
    const p = rule.product;
    if (!p) {
      console.log('[FreeProductAutoManager] firstImage - no product in rule:', rule.id);
      return undefined;
    }
    console.log('[FreeProductAutoManager] firstImage - product data:', JSON.stringify({ name: p?.name, imageUrl: (p as any)?.imageUrl, images: (p as any)?.images }));
    const result = firstImageFromProduct(p);
    console.log('[FreeProductAutoManager] firstImage - extracted url:', result);
    return result;
  } catch (error) {
    console.error('[FreeProductAutoManager] firstImage - error:', error);
    return undefined;
  }
}

function firstImageFromProduct(product: any): string | undefined {
  if (!product) return undefined;

  const raw =
    (product as any)?.imageUrl ||
    (Array.isArray((product as any)?.images) && (product as any).images.length > 0 ? (product as any).images[0] : undefined);

  if (!raw) return undefined;

  if (typeof raw === 'object' && raw !== null) {
    const cloudUrl = (raw as any).cloud || (raw as any).url;
    if (typeof cloudUrl === 'string' && cloudUrl.trim()) return cloudUrl;
    return undefined;
  }

  if (typeof raw !== 'string') return undefined;

  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base) return raw;
  return `${base}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

export default function FreeProductAutoManager() {
  const dispatch = useDispatch();
  const cartItems = useSelector((s: RootState) => s.cart.items);

  const screenWidth = Dimensions.get('window').width;

  const [rules, setRules] = useState<FreeProductRule[]>([]);
  const [giftConfig, setGiftConfig] = useState<GiftPopupConfig | null>(null);
  const [giftProducts, setGiftProducts] = useState<any[]>([]);
  const [giftPopupOpen, setGiftPopupOpen] = useState(false);
  const lastProcessedSubtotalRef = useRef<number | null>(null);
  const isProcessingRef = useRef(false);

  const dismissedForCartValueRef = useRef<number | null>(null);

  const paidSubtotal = useMemo(() => {
    return cartItems.reduce((sum, it) => {
      if (it.isFree || it.isGift) return sum;
      return sum + (it.qty || 0) * (it.price || 0);
    }, 0);
  }, [cartItems]);

  useEffect(() => {
    let mounted = true;

    Promise.all([
      apiRequest<FreeProductRule[]>('GET', '/api/free-products', undefined, { auth: false }).catch(() => [] as FreeProductRule[]),
      apiRequest<GiftPopupConfig>('GET', '/api/gift-popup', undefined, { auth: false }).catch(() => null as any),
      apiRequest<any[]>('GET', '/api/gift-products', undefined, { auth: false }).catch(() => [] as any[]),
    ])
      .then(([freeRules, cfg, gifts]) => {
        if (!mounted) return;
        setRules(Array.isArray(freeRules) ? freeRules : []);
        setGiftConfig(cfg && typeof cfg === 'object' ? cfg : null);
        setGiftProducts(Array.isArray(gifts) ? gifts : []);
      })
      .catch(() => {
        if (!mounted) return;
        setRules([]);
        setGiftConfig(null);
        setGiftProducts([]);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const eligibleFreeRules = useMemo(() => {
    const subtotal = paidSubtotal;
    return rules.filter((r) => {
      if (!r) return false;
      if ((r as any).enabled === false) return false;
      if ((r as any).isActive === false) return false;
      if (!r.productId) return false;

      const min = Number(r.minOrderValue || 0);
      const max = r.maxOrderValue === null || r.maxOrderValue === undefined ? null : Number(r.maxOrderValue);
      if (subtotal < min) return false;
      if (max !== null && subtotal > max) return false;
      return true;
    });
  }, [paidSubtotal, rules]);

  const isGiftEligible = useMemo(() => {
    const cfg = giftConfig;
    if (!cfg?.active) return false;
    const min = Number(cfg.minCartValue ?? 0);
    const max = cfg.maxCartValue === null || cfg.maxCartValue === undefined ? null : Number(cfg.maxCartValue);
    if (paidSubtotal < min) return false;
    if (max !== null && paidSubtotal > max) return false;
    return true;
  }, [giftConfig, paidSubtotal]);

  const maxSelectableGifts = useMemo(() => {
    const n = Number(giftConfig?.maxSelectableGifts ?? 2);
    return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 2;
  }, [giftConfig?.maxSelectableGifts]);

  const configuredGiftIds = useMemo(() => {
    const raw = giftConfig?.giftProducts;
    if (!Array.isArray(raw)) return new Set<string>();
    return new Set(raw.map((x) => String(x)).filter(Boolean));
  }, [giftConfig?.giftProducts]);

  const eligibleGiftProducts = useMemo(() => {
    if (!isGiftEligible) return [] as Array<{ id: string; name: string; imageUrl?: string }>;
    if (!giftProducts || giftProducts.length === 0) return [];

    const list: Array<{ id: string; name: string; imageUrl?: string }> = [];
    for (const p of giftProducts) {
      const id = String((p as any)?._id ?? (p as any)?.id ?? '');
      if (!id) continue;
      if (configuredGiftIds.size > 0 && !configuredGiftIds.has(id)) continue;

      const img = firstImageFromProduct(p);
      list.push({
        id,
        name: String((p as any)?.name ?? 'Gift Product'),
        imageUrl: img,
      });
    }
    return list;
  }, [giftProducts, configuredGiftIds, isGiftEligible]);

  const selectedGiftIds = useMemo(() => {
    return new Set(cartItems.filter((it) => it.isGift).map((it) => String(it.id)));
  }, [cartItems]);

  useEffect(() => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    try {
      const currentFreeIds = new Set(cartItems.filter((it) => it.isFree).map((it) => String(it.id)));
      const currentGiftIds = new Set(cartItems.filter((it) => it.isGift).map((it) => String(it.id)));

      const eligibleFreeIds = new Set(
        eligibleFreeRules
          .map((r) => String(r?.productId ?? ''))
          .filter((id) => Boolean(id && id !== '0' && id !== 'null' && id !== 'undefined'))
      );

      const eligibleGiftIds = new Set(eligibleGiftProducts.map((p) => String(p.id)));

      // If subtotal is unchanged AND there are no extra gifts to remove, skip.
      if (lastProcessedSubtotalRef.current === paidSubtotal) {
        const extraGift = Array.from(currentGiftIds).some((id) => !eligibleGiftIds.has(id));
        const extraFree = Array.from(currentFreeIds).some((id) => !eligibleFreeIds.has(id));
        if (!extraGift && !extraFree) {
          isProcessingRef.current = false;
          return;
        }
      }

      lastProcessedSubtotalRef.current = paidSubtotal;

      // Remove free items that are no longer eligible
      for (const it of cartItems) {
        if (!it.isFree) continue;
        const stillEligible = eligibleFreeIds.has(String(it.id));
        if (!stillEligible) {
          dispatch(removeFromCart({ id: String(it.id), isFree: true }) as any);
        }
      }

      // Auto-add eligible free products (under 8000 rules)
      for (const r of eligibleFreeRules) {
        const productIdStr = String(r?.productId ?? '');
        if (!productIdStr || productIdStr === '0' || productIdStr === 'null' || productIdStr === 'undefined') continue;
        if (currentFreeIds.has(productIdStr)) continue;

        const name = String(r?.product?.name ?? (r as any)?.name ?? 'Free Product');
        const imageUrl = firstImage(r);
        dispatch(
          addToCart({
            id: productIdStr,
            name,
            price: 0,
            qty: 1,
            imageUrl,
            isFree: true,
          } as any)
        );
      }

      // Remove gift items that are no longer eligible
      for (const it of cartItems) {
        if (!it.isGift) continue;
        const stillEligible = eligibleGiftIds.has(String(it.id));
        if (!stillEligible) {
          dispatch(removeFromCart({ id: it.id, isGift: true }) as any);
        }
      }

      // If user has only one eligible gift and only one can be selected, auto-add it (no popup)
      if (isGiftEligible && maxSelectableGifts === 1 && eligibleGiftProducts.length === 1) {
        const p = eligibleGiftProducts[0];
        if (p?.id && !currentGiftIds.has(String(p.id))) {
          dispatch(
            addToCart({
              id: String(p.id),
              name: p.name || 'Gift Product',
              price: 0,
              qty: 1,
              imageUrl: p.imageUrl,
              isGift: true,
            } as any)
          );
        }
      }
    } catch (error) {
      console.error('[FreeProductAutoManager] Failed to sync free products:', error);
    } finally {
      isProcessingRef.current = false;
    }
  }, [dispatch, eligibleFreeRules, eligibleGiftProducts, cartItems, paidSubtotal, isGiftEligible, maxSelectableGifts]);

  useEffect(() => {
    if (!isGiftEligible || eligibleGiftProducts.length === 0) {
      if (giftPopupOpen) setGiftPopupOpen(false);
      return;
    }

    const selectedEligible = Array.from(selectedGiftIds).filter((id) => eligibleGiftProducts.some((p) => String(p.id) === id));
    if (selectedEligible.length >= maxSelectableGifts) {
      if (giftPopupOpen) setGiftPopupOpen(false);
      return;
    }

    // Avoid instantly re-opening if user dismissed at same cart value
    if (dismissedForCartValueRef.current !== null && Math.abs(dismissedForCartValueRef.current - paidSubtotal) < 1) {
      return;
    }

    if (!giftPopupOpen) {
      setGiftPopupOpen(true);
    }
  }, [isGiftEligible, eligibleGiftProducts, selectedGiftIds, giftPopupOpen, maxSelectableGifts, paidSubtotal]);

  const toggleGift = (productIdStr: string, name: string, imageUrl?: string) => {
    if (!isGiftEligible) return;
    const eligibleSet = new Set(eligibleGiftProducts.map((p) => String(p.id)));
    if (!eligibleSet.has(productIdStr)) return;

    const selected = Array.from(selectedGiftIds).filter((id) => eligibleSet.has(id));
    const isSelected = selectedGiftIds.has(productIdStr);

    if (isSelected) {
      dispatch(removeFromCart({ id: productIdStr, isGift: true }) as any);
      return;
    }

    if (selected.length >= maxSelectableGifts) {
      return;
    }

    console.log('[FreeProductAutoManager] toggleGift - adding to cart:', { productIdStr, name, imageUrl });
    dispatch(
      addToCart({
        id: productIdStr,
        name,
        price: 0,
        qty: 1,
        imageUrl,
        isGift: true,
      } as any)
    );
  };

  const selectedCount = useMemo(() => {
    const eligibleSet = new Set(eligibleGiftProducts.map((p) => p.id));
    return Array.from(selectedGiftIds).filter((id) => eligibleSet.has(id)).length;
  }, [selectedGiftIds, eligibleGiftProducts]);

  // Don't render modal if no eligible products
  if (!giftPopupOpen || eligibleGiftProducts.length === 0) {
    return null;
  }

  return (
    <Modal visible={giftPopupOpen} transparent animationType="fade" onRequestClose={() => setGiftPopupOpen(false)}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
        <View style={{ width: '100%', maxWidth: 420, backgroundColor: 'white', borderRadius: 14, overflow: 'hidden' }}>
          <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, backgroundColor: '#FFF3C4' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#7c2d12' }}>{giftConfig?.title || 'Claim Your Complimentary Gift'}</Text>
                <Text style={{ marginTop: 2, fontSize: 12, color: '#7c2d12' }}>
                  {giftConfig?.subTitle || `Choose Any ${maxSelectableGifts}`}
                </Text>
              </View>
              <Pressable hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} onPress={() => setGiftPopupOpen(false)} style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 18, color: '#7c2d12' }}>×</Text>
              </Pressable>
            </View>
          </View>

          <View style={{ paddingVertical: 14 }}>
            <FlatList
              data={eligibleGiftProducts}
              keyExtractor={(p) => String(p?.id ?? '')}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16 }}
              snapToAlignment="start"
              decelerationRate="fast"
              renderItem={({ item: p }) => {
                if (!p || !p.id) return null;
                const selected = selectedGiftIds.has(p.id);

                const cardMaxWidth = 360;
                const computedWidth = Math.min(cardMaxWidth, Math.max(260, Math.round(screenWidth - 18 * 2 - 16 * 2)));

                return (
                  <View style={{ width: computedWidth, marginRight: 12, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, overflow: 'hidden', backgroundColor: 'white' }}>
                    <View style={{ backgroundColor: '#f8fafc', height: 180, alignItems: 'center', justifyContent: 'center' }}>
                      {p.imageUrl ? (
                        <Image source={{ uri: p.imageUrl }} style={{ width: 140, height: 140, borderRadius: 12 }} resizeMode="cover" onError={(e) => console.log('[FreeProductAutoManager] Image load error:', e.nativeEvent?.error)} />
                      ) : (
                        <View style={{ width: 140, height: 140, borderRadius: 12, backgroundColor: '#e5e7eb', alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ fontSize: 10, color: '#9ca3af' }}>No Image</Text>
                        </View>
                      )}
                    </View>
                    <View style={{ padding: 12 }}>
                      <Text numberOfLines={2} style={{ fontSize: 14, fontWeight: '800', color: '#111827' }}>{p.name}</Text>
                      <Text style={{ marginTop: 6, fontSize: 12, fontWeight: '800', color: '#16a34a' }}>Free</Text>
                      <Pressable
                        onPress={() => toggleGift(p.id, p.name, p.imageUrl)}
                        disabled={!selected ? selectedCount >= maxSelectableGifts : false}
                        style={{ marginTop: 12, borderRadius: 10, paddingVertical: 12, alignItems: 'center', backgroundColor: selected ? '#111827' : '#fef3c7' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: selected ? 'white' : '#7c2d12' }}>{selected ? 'Selected' : 'Select Gift'}</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              }}
            />
          </View>

          <View style={{ paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#e5e7eb', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 12, color: '#6b7280' }}>{selectedCount} of {maxSelectableGifts} gifts selected</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() => {
                  dismissedForCartValueRef.current = paidSubtotal;
                  setGiftPopupOpen(false);
                }}
                style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: '#f3f4f6' }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#111827' }}>Skip</Text>
              </Pressable>
              <Pressable
                onPress={() => setGiftPopupOpen(false)}
                disabled={selectedCount < maxSelectableGifts}
                style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: selectedCount >= maxSelectableGifts ? '#f59e0b' : '#fde68a' }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#111827' }}>Done</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
