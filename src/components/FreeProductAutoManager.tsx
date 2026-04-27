import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState } from '../store';
import { addToCart, removeFromCart } from '../store/slices/cartSlice';
import { apiRequest } from '../lib/api';

type FreeProductRule = {
  id: number;
  productId: number | null;
  minOrderValue: number;
  maxOrderValue: number | null;
  enabled?: boolean;
  isActive?: boolean;
  product?: {
    id?: number;
    _id?: string;
    name?: string;
    imageUrl?: string | null;
    price?: number;
    discountedPrice?: number | null;
    originalPrice?: number | null;
    images?: string[];
  };
};

function firstImage(rule: FreeProductRule): string | undefined {
  const p = rule.product;
  const url = (p as any)?.imageUrl || (Array.isArray((p as any)?.images) ? (p as any).images[0] : undefined);
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!base) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

export default function FreeProductAutoManager() {
  const dispatch = useDispatch();
  const cartItems = useSelector((s: RootState) => s.cart.items);

  const [rules, setRules] = useState<FreeProductRule[]>([]);
  const lastProcessedSubtotalRef = useRef<number | null>(null);

  const paidSubtotal = useMemo(() => {
    return cartItems.reduce((sum, it) => {
      if (it.isFree || it.isGift) return sum;
      return sum + (it.qty || 0) * (it.price || 0);
    }, 0);
  }, [cartItems]);

  useEffect(() => {
    let mounted = true;
    apiRequest<FreeProductRule[]>('GET', '/api/free-products', undefined, { auth: false })
      .then((data) => {
        if (!mounted) return;
        setRules(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!mounted) return;
        setRules([]);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const eligible = useMemo(() => {
    const subtotal = paidSubtotal;
    return rules
      .filter((r) => {
        if (!r) return false;
        if ((r as any).enabled === false) return false;
        if ((r as any).isActive === false) return false;
        if (!r.productId) return false;
        const min = Number(r.minOrderValue || 0);
        const max = r.maxOrderValue === null || r.maxOrderValue === undefined ? null : Number(r.maxOrderValue);
        if (subtotal < min) return false;
        if (max !== null && subtotal > max) return false;
        return true;
      })
      .map((r) => ({
        ruleId: r.id,
        productId: Number(r.productId),
        name: r.product?.name || 'Gift Product',
        imageUrl: firstImage(r),
      }));
  }, [paidSubtotal, rules]);

  useEffect(() => {
    // Prevent heavy re-processing when subtotal hasn't changed and rules haven't changed.
    // Still allow first-run.
    if (lastProcessedSubtotalRef.current === paidSubtotal) {
      // But if we have missing eligible freebies, we must still process.
      const missing = eligible.some((e) => !cartItems.some((it) => it.isFree && String(it.id) === String(e.productId)));
      if (!missing) return;
    }

    lastProcessedSubtotalRef.current = paidSubtotal;

    // Remove free items that are no longer eligible
    for (const it of cartItems) {
      if (!it.isFree) continue;
      const stillEligible = eligible.some((e) => String(e.productId) === String(it.id));
      if (!stillEligible) {
        dispatch(removeFromCart({ id: it.id }) as any);
      }
    }

    // Add eligible free items if missing
    for (const e of eligible) {
      const exists = cartItems.some((it) => it.isFree && String(it.id) === String(e.productId));
      if (exists) continue;
      dispatch(
        addToCart({
          id: String(e.productId),
          name: e.name,
          price: 0,
          qty: 1,
          imageUrl: e.imageUrl,
          isFree: true,
        } as any)
      );
    }
  }, [dispatch, eligible, cartItems, paidSubtotal]);

  return null;
}
