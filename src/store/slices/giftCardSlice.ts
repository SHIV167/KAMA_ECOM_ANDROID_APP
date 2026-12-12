import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export type GiftCardItem = {
  id: string;
  templateId: string;
  themeId: number;
  themeName: string;
  themeLabel: string;
  themeImageUrl: string;
  amount: number;
  senderName: string;
  senderEmail: string;
  senderPhone?: string;
  receiverName: string;
  receiverEmail: string;
  message: string;
  occasion?: string;
  scheduledDate?: string;
};

type GiftCardState = {
  items: GiftCardItem[];
};

const initialState: GiftCardState = {
  items: [],
};

function newId() {
  return `gc-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

const giftCardSlice = createSlice({
  name: 'giftCard',
  initialState,
  reducers: {
    addGiftCardToCart: (state, action: PayloadAction<Omit<GiftCardItem, 'id'>>) => {
      state.items.push({
        ...action.payload,
        id: newId(),
      });
    },
    removeGiftCardFromCart: (state, action: PayloadAction<{ id: string }>) => {
      state.items = state.items.filter((it) => it.id !== action.payload.id);
    },
    updateGiftCardItem: (state, action: PayloadAction<{ id: string; updates: Partial<GiftCardItem> }>) => {
      const idx = state.items.findIndex((it) => it.id === action.payload.id);
      if (idx === -1) return;
      state.items[idx] = { ...state.items[idx], ...action.payload.updates };
    },
    clearGiftCardCart: (state) => {
      state.items = [];
    },
  },
});

export const { addGiftCardToCart, removeGiftCardFromCart, updateGiftCardItem, clearGiftCardCart } = giftCardSlice.actions;
export default giftCardSlice.reducer;

export const selectGiftCardItems = (s: any) => (s?.giftCard?.items ?? []) as GiftCardItem[];
export const selectGiftCardTotal = (s: any) =>
  ((s?.giftCard?.items ?? []) as GiftCardItem[]).reduce((sum, it) => sum + Number(it.amount || 0), 0);
