/**
 * Sentry error tracking helper for core app functionality
 * Tracks errors and breadcrumbs for cart, checkout, auth, and free products
 */

import { recordError, setAttribute, setUserId, trackAuth, trackCart, trackCheckout } from './crashlyticsHelper';

interface CartItemInfo {
  id: string;
  name: string;
  price: number;
  qty: number;
  sku?: string;
  isFree?: boolean;
  isGift?: boolean;
  variantInfo?: unknown;
}

interface CheckoutInfo {
  orderId?: string;
  amount?: number;
  method?: string;
  itemsCount?: number;
  error?: unknown;
}

interface AuthInfo {
  userId?: string;
  email?: string;
  method?: 'email' | 'otp' | 'google';
  error?: unknown;
}

/**
 * Track cart operations with Sentry breadcrumbs
 */
export const sentryCart = {
  addToCart: (item: CartItemInfo) => {
    trackCart.addToCart(item);
  },

  removeFromCart: (itemId: string, itemName?: string) => {
    trackCart.removeFromCart(itemId, itemName);
  },

  updateQty: (itemId: string, oldQty: number, newQty: number) => {
    trackCart.updateQty(itemId, oldQty, newQty);
  },

  freeProductAdded: (item: CartItemInfo) => {
    trackCart.addToCart({ ...item, isFree: true });
  },

  cartError: (action: string, error: unknown, itemId?: string) => {
    trackCart.cartError(action, error, itemId);
  },
};

/**
 * Track checkout operations with Sentry breadcrumbs
 */
export const sentryCheckout = {
  started: (itemsCount: number, total: number) => {
    trackCheckout.started(itemsCount, total);
  },

  paymentAttempt: (method: string, amount: number) => {
    trackCheckout.paymentAttempt(method, amount);
  },

  paymentSuccess: (orderId: string, amount: number) => {
    trackCheckout.paymentSuccess(orderId, amount);
  },

  paymentFailed: (error: unknown, method: string, amount?: number) => {
    trackCheckout.paymentFailed(error, method, amount);
  },

  orderPlaced: (orderId: string, itemsCount: number) => {
    trackCheckout.orderPlaced(orderId, itemsCount);
  },

  checkoutError: (step: string, error: unknown) => {
    trackCheckout.checkoutError(step, error);
  },
};

/**
 * Track auth operations with Sentry breadcrumbs
 */
export const sentryAuth = {
  loginStart: (email: string, method: 'email' | 'otp' | 'google') => {
    trackAuth.loginStart(method);
    if (email) setAttribute('auth_email', email);
  },

  loginSuccess: (userId: string, method: string) => {
    trackAuth.loginSuccess(userId, method);
  },

  loginFailed: (error: unknown, method: string, email?: string) => {
    trackAuth.loginFailed(error, method);
    if (email) setAttribute('auth_email', email);
  },

  logout: (userId: string) => {
    trackAuth.logout(userId);
  },

  otpSent: (contact: string) => {
    if (contact) setAttribute('otp_contact', contact);
  },

  otpVerified: (userId: string) => {
    trackAuth.loginSuccess(userId, 'otp');
  },
};

/**
 * Track product operations
 */
export const sentryProduct = {
  view: (productId: string, productName: string) => {
    setAttribute('last_product_id', String(productId));
    setAttribute('last_product_name', String(productName));
  },

  variantSelected: (productId: string, variantInfo: unknown) => {
    setAttribute('last_product_id', String(productId));
    try {
      setAttribute('last_variant', JSON.stringify(variantInfo));
    } catch {
      // ignore stringify errors
    }
  },
};

/**
 * Generic error capture
 */
export const captureError = (error: unknown, context?: Record<string, unknown>) => {
  recordError(error, context ? `captureError:${Object.keys(context).join(',')}` : 'captureError');
};

/**
 * Set user context for Sentry
 */
export const setSentryUser = (userId: string, email?: string, extra?: Record<string, unknown>) => {
  setUserId(userId);
  if (email) setAttribute('user_email', email);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v === undefined || v === null) continue;
      try {
        setAttribute(String(k), typeof v === 'string' ? v : JSON.stringify(v));
      } catch {
        setAttribute(String(k), String(v));
      }
    }
  }
};

/**
 * Clear user context on logout
 */
export const clearSentryUser = () => {
  setUserId('');
};
