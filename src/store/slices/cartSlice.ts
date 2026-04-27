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
};

type CartState = {
  items: CartItem[];
};

const MAX_QTY_PER_PRODUCT = 10;

const initialState: CartState = {
  items: [],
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
        isFree,
        isGift,
        qty: isFree || isGift ? 1 : Math.min(MAX_QTY_PER_PRODUCT, qty),
      });
    },
    removeFromCart: (state, action: PayloadAction<{ id: string }>) => {
      state.items = state.items.filter((i) => i.id !== action.payload.id);
    },
    setQty: (state, action: PayloadAction<{ id: string; qty: number }>) => {
      const item = state.items.find((i) => i.id === action.payload.id);
      if (!item) return;
      const next = Math.max(1, Math.floor(action.payload.qty || 1));
      item.qty = Math.min(MAX_QTY_PER_PRODUCT, next);
    },
    clearCart: (state) => {
      state.items = [];
    },
  },
});

export const { setItems, addToCart, removeFromCart, setQty, clearCart } = cartSlice.actions;
export default cartSlice.reducer;
