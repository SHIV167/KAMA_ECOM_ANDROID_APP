import analytics from '@react-native-firebase/analytics';
import { fetchSettings } from '../lib/settings';

/**
 * Initialize Firebase Analytics with settings from API
 */
export const initializeAnalytics = async () => {
  try {
    const settings = await fetchSettings();
    
    if (settings.googleAnalyticsId) {
      console.log('[Analytics] Initialized with GA ID:', settings.googleAnalyticsId);
      // Firebase Analytics automatically uses the project configuration
      // The GA ID is used for tracking configuration reference
    }
  } catch (error) {
    console.error('[Analytics] Failed to initialize:', error);
  }
};

/**
 * Track custom event
 */
export const trackEvent = async (name: string, params?: Record<string, any>) => {
  try {
    await analytics().logEvent(name, params);
    console.log('[Analytics] Event tracked:', name, params);
  } catch (error) {
    console.error('[Analytics] Failed to track event:', error);
  }
};

/**
 * Track screen view
 */
export const trackScreenView = async (screenName: string) => {
  try {
    await analytics().logScreenView({
      screen_name: screenName,
      screen_class: screenName,
    });
    console.log('[Analytics] Screen view tracked:', screenName);
  } catch (error) {
    console.error('[Analytics] Failed to track screen view:', error);
  }
};

/**
 * Set user ID for analytics
 */
export const setUserId = async (userId: string) => {
  try {
    await analytics().setUserId(userId);
    console.log('[Analytics] User ID set:', userId);
  } catch (error) {
    console.error('[Analytics] Failed to set user ID:', error);
  }
};

/**
 * Track user properties
 */
export const setUserProperties = async (properties: Record<string, string>) => {
  try {
    await analytics().setUserProperties(properties);
    console.log('[Analytics] User properties set:', properties);
  } catch (error) {
    console.error('[Analytics] Failed to set user properties:', error);
  }
};

/**
 * E-commerce events
 */
export const trackPurchase = async (transactionId: string, value: number, currency: string = 'INR', items?: any[]) => {
  try {
    await analytics().logPurchase({
      transaction_id: transactionId,
      value,
      currency,
      items: items || [],
    });
    console.log('[Analytics] Purchase tracked:', { transactionId, value, currency });
  } catch (error) {
    console.error('[Analytics] Failed to track purchase:', error);
  }
};

export const trackAddToCart = async (itemId: string, itemName: string, category: string, value?: number) => {
  try {
    await analytics().logAddToCart({
      item_id: itemId,
      item_name: itemName,
      item_category: category,
      value: value || 0,
    });
    console.log('[Analytics] Add to cart tracked:', { itemId, itemName, category });
  } catch (error) {
    console.error('[Analytics] Failed to track add to cart:', error);
  }
};

export const trackSearch = async (searchTerm: string) => {
  try {
    await analytics().logSearch({
      search_term: searchTerm,
    });
    console.log('[Analytics] Search tracked:', searchTerm);
  } catch (error) {
    console.error('[Analytics] Failed to track search:', error);
  }
};

export default {
  initializeAnalytics,
  trackEvent,
  trackScreenView,
  setUserId,
  setUserProperties,
  trackPurchase,
  trackAddToCart,
  trackSearch,
};
