import { apiRequest } from './api';

const MAX_ITEMS = 10;

// Helper to get auth token from Redux store or AsyncStorage if needed
async function getAuthHeaders(): Promise<Record<string, string>> {
  // The apiRequest function handles auth headers automatically
  return {};
}

export async function getRecentlyAddedToCart(userId?: string | null): Promise<string[]> {
  if (!userId) {
    // For guests, fall back to empty array or we could use AsyncStorage as backup
    return [];
  }

  try {
    const response = await apiRequest(
      'GET',
      `/api/users/${userId}/recently-added-to-cart`,
      undefined,
      { auth: true }
    ) as any;

    if (Array.isArray(response)) {
      // Return array of product IDs/slugs
      return response.map((item: any) => 
        String(item.slug || item.id || item._id || '')
      ).filter(Boolean);
    }
    return [];
  } catch (error) {
    console.error('[getRecentlyAddedToCart] Error:', error);
    return [];
  }
}

export async function pushRecentlyAddedToCart(
  productKey: string,
  userId?: string | null
): Promise<string[]> {
  if (!userId) {
    // For guests, just return the single item
    return [String(productKey)];
  }

  try {
    // productKey could be slug or ID - we need to resolve it to numeric ID
    // First, try to get product details to find the numeric ID
    const productResponse = await apiRequest(
      'GET',
      `/api/products/${encodeURIComponent(productKey)}`,
      undefined,
      { auth: false }
    ) as any;

    if (!productResponse || !productResponse.id) {
      console.error('[pushRecentlyAddedToCart] Product not found:', productKey);
      return [];
    }

    const productId = productResponse.id;

    // Add to recently added to cart via API
    await apiRequest(
      'POST',
      `/api/users/${userId}/recently-added-to-cart`,
      { productId },
      { auth: true }
    );

    // Return updated list
    return getRecentlyAddedToCart(userId);
  } catch (error) {
    console.error('[pushRecentlyAddedToCart] Error:', error);
    return [];
  }
}

export async function getRecentlyViewed(userId?: string | null): Promise<string[]> {
  if (!userId) {
    // For guests, fall back to empty array
    return [];
  }

  try {
    const response = await apiRequest(
      'GET',
      `/api/users/${userId}/recently-viewed`,
      undefined,
      { auth: true }
    ) as any;

    if (Array.isArray(response)) {
      // Return array of product IDs/slugs
      return response.map((item: any) => 
        String(item.slug || item.id || item._id || '')
      ).filter(Boolean);
    }
    return [];
  } catch (error) {
    console.error('[getRecentlyViewed] Error:', error);
    return [];
  }
}

export async function pushRecentlyViewed(
  productKey: string,
  userId?: string | null
): Promise<string[]> {
  if (!userId) {
    // For guests, just return the single item
    return [String(productKey)];
  }

  try {
    // productKey could be slug or ID - we need to resolve it to numeric ID
    const productResponse = await apiRequest(
      'GET',
      `/api/products/${encodeURIComponent(productKey)}`,
      undefined,
      { auth: false }
    ) as any;

    if (!productResponse || !productResponse.id) {
      console.error('[pushRecentlyViewed] Product not found:', productKey);
      return [];
    }

    const productId = productResponse.id;

    // Add to recently viewed via API
    await apiRequest(
      'POST',
      `/api/users/${userId}/recently-viewed`,
      { productId },
      { auth: true }
    );

    // Return updated list
    return getRecentlyViewed(userId);
  } catch (error) {
    console.error('[pushRecentlyViewed] Error:', error);
    return [];
  }
}
