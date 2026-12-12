/**
 * Firebase Crashlytics helper for error tracking
 * Free alternative to Sentry for tracking crashes and errors
 */

// Lazy-load Firebase Crashlytics so missing native module doesn't crash the app
function getCrashlytics() {
  try {
    return require('@react-native-firebase/crashlytics').default;
  } catch {
    console.warn('[Crashlytics] Native module not available');
    return null;
  }
}

function crashlyticsInstance() {
  const c = getCrashlytics();
  if (!c) return null;
  try {
    return c();
  } catch {
    return null;
  }
}

interface CartItemInfo {
  id: string;
  name: string;
  price: number;
  qty: number;
  sku?: string;
  isFree?: boolean;
  isGift?: boolean;
}

/**
 * Initialize Crashlytics with user context
 */
export const initCrashlytics = () => {
  const crashlytics = crashlyticsInstance();
  if (!crashlytics) return;
  crashlytics.setCrashlyticsCollectionEnabled(true);
  console.log('[Crashlytics] Initialized');
};

/**
 * Track cart operations
 */
export const trackCart = {
  addToCart: (item: CartItemInfo) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    crashlytics.log(`Cart: Added ${item.name} (ID: ${item.id}, Qty: ${item.qty}, Price: ${item.price})`);
    if (item.isFree || item.isGift) {
      crashlytics.log(`Cart: Free/Gift item added - ${item.name}`);
    }
  },

  removeFromCart: (itemId: string, itemName?: string) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    crashlytics.log(`Cart: Removed ${itemName || itemId}`);
  },

  updateQty: (itemId: string, oldQty: number, newQty: number) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    crashlytics.log(`Cart: Updated ${itemId} qty ${oldQty} -> ${newQty}`);
  },

  cartError: (action: string, error: unknown, itemId?: string) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    const errorMsg = error instanceof Error ? error.message : String(error);
    crashlytics.log(`Cart Error [${action}]: ${errorMsg}`);
    crashlytics.recordError(error instanceof Error ? error : new Error(errorMsg));
    console.error(`[Cart Error: ${action}]`, error);
  },
};

/**
 * Track checkout operations
 */
export const trackCheckout = {
  started: (itemsCount: number, total: number) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    crashlytics.log(`Checkout: Started with ${itemsCount} items, total ${total}`);
  },

  paymentAttempt: (method: string, amount: number) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    crashlytics.log(`Checkout: Payment attempt - ${method} $${amount}`);
  },

  paymentSuccess: (orderId: string, amount: number) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    crashlytics.log(`Checkout: Payment success - Order ${orderId}, $${amount}`);
    crashlytics.setAttribute('last_order_id', orderId);
  },

  paymentFailed: (error: unknown, method: string, amount?: number) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    const errorMsg = error instanceof Error ? error.message : String(error);
    crashlytics.log(`Checkout: Payment failed - ${method} $${amount || 'unknown'}: ${errorMsg}`);
    crashlytics.recordError(error instanceof Error ? error : new Error(errorMsg));
  },

  orderPlaced: (orderId: string, itemsCount: number) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    crashlytics.log(`Checkout: Order placed - ${orderId} (${itemsCount} items)`);
    crashlytics.setAttribute('last_order_id', orderId);
  },

  checkoutError: (step: string, error: unknown) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    const errorMsg = error instanceof Error ? error.message : String(error);
    crashlytics.log(`Checkout Error [${step}]: ${errorMsg}`);
    crashlytics.recordError(error instanceof Error ? error : new Error(errorMsg));
    console.error(`[Checkout Error: ${step}]`, error);
  },
};

/**
 * Track auth operations
 */
export const trackAuth = {
  loginStart: (method: 'email' | 'otp' | 'google') => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    crashlytics.log(`Auth: Login start - ${method}`);
  },

  loginSuccess: (userId: string, method: string) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    crashlytics.log(`Auth: Login success - ${userId} via ${method}`);
    crashlytics.setUserId(userId);
  },

  loginFailed: (error: unknown, method: string) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    const errorMsg = error instanceof Error ? error.message : String(error);
    crashlytics.log(`Auth: Login failed - ${method}: ${errorMsg}`);
    crashlytics.recordError(error instanceof Error ? error : new Error(errorMsg));
  },

  logout: (userId: string) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    crashlytics.log(`Auth: Logout - ${userId}`);
    crashlytics.setUserId('');
  },
};

/**
 * Track order details viewing
 */
export const trackOrderDetails = {
  viewOrder: (orderId: string) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    crashlytics.log(`OrderDetails: Viewing order ${orderId}`);
    crashlytics.setAttribute('viewing_order_id', orderId);
  },

  orderError: (orderId: string, error: unknown) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    const errorMsg = error instanceof Error ? error.message : String(error);
    crashlytics.log(`OrderDetails Error [${orderId}]: ${errorMsg}`);
    crashlytics.recordError(error instanceof Error ? error : new Error(errorMsg));
  },
};

/**
 * Track thank you page
 */
export const trackThankYou = {
  pageViewed: (orderId: string) => {
    const crashlytics = crashlyticsInstance();
    if (!crashlytics) return;
    crashlytics.log(`ThankYou: Page viewed for order ${orderId}`);
    crashlytics.setAttribute('thankyou_order_id', orderId);
  },
};

/**
 * Generic error recording
 */
export const recordError = (error: unknown, context?: string) => {
  const crashlytics = crashlyticsInstance();
  if (!crashlytics) return;
  const errorMsg = error instanceof Error ? error.message : String(error);
  crashlytics.log(`Error: ${errorMsg}${context ? ` (${context})` : ''}`);
  crashlytics.recordError(error instanceof Error ? error : new Error(errorMsg));
  console.error('[Crashlytics]', context || 'Error', error);
};

/**
 * Set user ID for crash attribution
 */
export const setUserId = (userId: string) => {
  const crashlytics = crashlyticsInstance();
  if (!crashlytics) return;
  crashlytics.setUserId(userId);
};

/**
 * Add custom key-value for debugging
 */
export const setAttribute = (key: string, value: string) => {
  const crashlytics = crashlyticsInstance();
  if (!crashlytics) return;
  crashlytics.setAttribute(key, value);
};

/**
 * Test crash reporting (crashes the app - use only for testing!)
 */
export const testCrash = () => {
  const crashlytics = crashlyticsInstance();
  if (!crashlytics) return;
  crashlytics.crash();
};

/**
 * Test error recording
 */
export const testError = () => {
  recordError(new Error('Test error from Crashlytics'), 'test');
  console.log('[Crashlytics] Test error recorded - check Firebase Console in 1-2 minutes');
};
