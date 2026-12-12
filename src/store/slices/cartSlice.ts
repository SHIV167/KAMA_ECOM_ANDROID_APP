import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export type CartItem = {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  discountedPrice?: number | null;
  qty: number;
  imageUrl?: string;
  isFree?: boolean;
  isGift?: boolean;
  sku?: string;
  variantInfo?: Array<{ groupIndex: number; label: string }>;
};

export type AppliedCoupon = {
  code: string;
  discountAmount: number;
  type: 'percentage' | 'fixed';
  value: number;
  message?: string;
};

type CartState = {
  items: CartItem[];
  appliedCoupon: AppliedCoupon | null;
};

const MAX_QTY_PER_PRODUCT = 10;

const initialState: CartState = {
  items: [],
  appliedCoupon: null,
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    setItems: (state, action: PayloadAction<{ items: CartItem[] }>) => {
      state.items = Array.isArray(action.payload.items) ? action.payload.items : [];
    },
    addToCart: (state, action: PayloadAction<Omit<CartItem, 'qty'> & { qty?: number }>) => {
      const qty = action.payload.qty ?? 1;
      const isFree = Boolean((action.payload as any).isFree);
      const isGift = Boolean((action.payload as any).isGift);
      const existing = state.items.find((i) => i.id === action.payload.id && Boolean(i.isFree) === isFree && Boolean(i.isGift) === isGift);
      if (existing) {
        // Free/gift items should not exceed 1 by default
        if (existing.isFree || existing.isGift) {
          existing.qty = 1;
        } else {
          existing.qty = Math.min(MAX_QTY_PER_PRODUCT, existing.qty + qty);
        }
        return;
      }
      state.items.push({
        id: action.payload.id,
        name: action.payload.name,
        price: action.payload.price,
        originalPrice: action.payload.originalPrice,
        discountedPrice: action.payload.discountedPrice,
        imageUrl: action.payload.imageUrl,
        sku: action.payload.sku,
        variantInfo: action.payload.variantInfo,
        isFree,
        isGift,
        qty: isFree || isGift ? 1 : Math.min(MAX_QTY_PER_PRODUCT, qty),
      });
    },
    removeFromCart: (state, action: PayloadAction<{ id: string; isFree?: boolean; isGift?: boolean }>) => {
      const hasFlags = typeof action.payload.isFree === 'boolean' || typeof action.payload.isGift === 'boolean';
      if (!hasFlags) {
        state.items = state.items.filter((i) => i.id !== action.payload.id);
        return;
      }

      const isFree = Boolean(action.payload.isFree);
      const isGift = Boolean(action.payload.isGift);
      state.items = state.items.filter((i) => !(i.id === action.payload.id && Boolean(i.isFree) === isFree && Boolean(i.isGift) === isGift));
    },
    setQty: (state, action: PayloadAction<{ id: string; qty: number; isFree?: boolean; isGift?: boolean }>) => {
      const hasFlags = typeof action.payload.isFree === 'boolean' || typeof action.payload.isGift === 'boolean';
      const item = state.items.find((i) => {
        if (i.id !== action.payload.id) return false;
        if (!hasFlags) return true;
        return Boolean(i.isFree) === Boolean(action.payload.isFree) && Boolean(i.isGift) === Boolean(action.payload.isGift);
      });
      if (!item) return;
      const next = Math.max(1, Math.floor(action.payload.qty || 1));
      item.qty = Math.min(MAX_QTY_PER_PRODUCT, next);
    },
    clearCart: (state) => {
      state.items = [];
      state.appliedCoupon = null;
    },
    setCoupon: (state, action: PayloadAction<AppliedCoupon>) => {
      state.appliedCoupon = action.payload;
    },
    removeCoupon: (state) => {
      state.appliedCoupon = null;
    },
  },
});

export const { setItems, addToCart, removeFromCart, setQty, clearCart, setCoupon, removeCoupon } = cartSlice.actions;
export default cartSlice.reducer;
