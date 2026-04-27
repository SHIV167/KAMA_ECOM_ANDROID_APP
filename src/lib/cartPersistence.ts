import * as SecureStore from 'expo-secure-store';
import type { CartItem } from '../store/slices/cartSlice';

const CART_STORAGE_KEY = 'native_cart_v1';

export async function loadPersistedCart(): Promise<CartItem[]> {
  try {
    const raw = await SecureStore.getItemAsync(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed as CartItem[];
  } catch {
    return [];
  }
}

export async function savePersistedCart(items: CartItem[]): Promise<void> {
  try {
    await SecureStore.setItemAsync(CART_STORAGE_KEY, JSON.stringify(items || []));
  } catch {
    // ignore
  }
}

export async function clearPersistedCart(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(CART_STORAGE_KEY);
  } catch {
    // ignore
  }
}
