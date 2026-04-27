import { ApiError } from './api';

// Request cache for deduplication and response caching
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  expiresAt: number;
}

interface PendingRequest<T> {
  promise: Promise<T>;
  timestamp: number;
}

// In-memory cache for API responses
const responseCache = new Map<string, CacheEntry<any>>();

// Pending requests for deduplication
const pendingRequests = new Map<string, PendingRequest<any>>();

// Default cache durations (in milliseconds)
export const CACHE_DURATIONS = {
  // Static content - long cache
  categories: 15 * 60 * 1000, // 15 minutes
  collections: 15 * 60 * 1000,
  banners: 10 * 60 * 1000,
  
  // Product data - medium cache
  products: 5 * 60 * 1000, // 5 minutes
  featuredProducts: 10 * 60 * 1000,
  productDetails: 10 * 60 * 1000,
  
  // User data - short cache
  cart: 2 * 60 * 1000, // 2 minutes
  orders: 2 * 60 * 1000,
  userProfile: 5 * 60 * 1000,
  
  // Dynamic data - very short cache
  search: 30 * 1000, // 30 seconds
  recommendations: 60 * 1000,
} as const;

// Generate cache key from request
function generateCacheKey(method: string, path: string, body?: any): string {
  const bodyHash = body ? JSON.stringify(body) : '';
  return `${method}:${path}:${bodyHash}`;
}

// Check if cached response is still valid
function isCacheValid<T>(entry: CacheEntry<T>): boolean {
  return Date.now() < entry.expiresAt;
}

// Get cached response
export function getCachedResponse<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (entry && isCacheValid(entry)) {
    return entry.data;
  }
  return null;
}

// Set cached response
export function setCachedResponse<T>(key: string, data: T, duration: number): void {
  const now = Date.now();
  responseCache.set(key, {
    data,
    timestamp: now,
    expiresAt: now + duration,
  });
}

// Remove cached response
export function invalidateCache(pattern?: string): void {
  if (!pattern) {
    responseCache.clear();
    return;
  }
  
  // Remove all keys matching pattern
  for (const key of responseCache.keys()) {
    if (key.includes(pattern)) {
      responseCache.delete(key);
    }
  }
}

// Invalidate multiple patterns
export function invalidateMultiple(patterns: string[]): void {
  patterns.forEach(invalidateCache);
}

// Deduplicated request wrapper
export async function deduplicatedRequest<T>(
  key: string,
  requestFn: () => Promise<T>,
  options?: {
    cacheDuration?: number;
    skipCache?: boolean;
    forceRefresh?: boolean;
  }
): Promise<T> {
  const { cacheDuration = 5 * 60 * 1000, skipCache = false, forceRefresh = false } = options || {};

  // Check cache first (unless skipCache or forceRefresh)
  if (!skipCache && !forceRefresh) {
    const cached = getCachedResponse<T>(key);
    if (cached !== null) {
      return cached;
    }
  }

  // Check for pending request (deduplication)
  const pending = pendingRequests.get(key);
  if (pending && Date.now() - pending.timestamp < 5000) {
    // Return existing pending request
    return pending.promise;
  }

  // Make new request
  const promise = requestFn()
    .then((data) => {
      // Cache successful response
      if (!skipCache) {
        setCachedResponse(key, data, cacheDuration);
      }
      return data;
    })
    .finally(() => {
      // Remove from pending
      pendingRequests.delete(key);
    });

  // Store as pending
  pendingRequests.set(key, {
    promise,
    timestamp: Date.now(),
  });

  return promise;
}

// Batch request helper for parallel requests
export async function batchRequests<T extends Record<string, any>>(
  requests: { [K in keyof T]: () => Promise<T[K]> }
): Promise<T> {
  const keys = Object.keys(requests) as (keyof T)[];
  const promises = keys.map((key) => requests[key]());
  const results = await Promise.all(promises);
  
  return keys.reduce((acc, key, index) => {
    acc[key] = results[index];
    return acc;
  }, {} as T);
}

// Retry with exponential backoff
export async function retryWithBackoff<T>(
  requestFn: () => Promise<T>,
  options?: {
    maxRetries?: number;
    initialDelay?: number;
    maxDelay?: number;
    backoffFactor?: number;
    shouldRetry?: (error: any) => boolean;
  }
): Promise<T> {
  const {
    maxRetries = 3,
    initialDelay = 1000,
    maxDelay = 30000,
    backoffFactor = 2,
    shouldRetry = (error: any) => {
      // Retry on network errors or 5xx status codes
      if (error instanceof ApiError) {
        return error.status >= 500 || error.status === 0;
      }
      return true;
    },
  } = options || {};

  let lastError: any;
  let delay = initialDelay;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await requestFn();
    } catch (error) {
      lastError = error;
      
      if (attempt === maxRetries || !shouldRetry(error)) {
        throw error;
      }

      // Wait before retry
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(delay * backoffFactor, maxDelay);
    }
  }

  throw lastError;
}

// Request queue for rate limiting
class RequestQueue {
  private queue: Array<() => Promise<any>> = [];
  private processing = false;
  private concurrency: number;
  private activeCount = 0;

  constructor(concurrency = 5) {
    this.concurrency = concurrency;
  }

  async add<T>(requestFn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push(async () => {
        try {
          const result = await requestFn();
          resolve(result);
        } catch (error) {
          reject(error);
        }
      });
      this.process();
    });
  }

  private async process(): Promise<void> {
    if (this.processing) return;
    this.processing = true;

    while (this.queue.length > 0 && this.activeCount < this.concurrency) {
      const request = this.queue.shift();
      if (request) {
        this.activeCount++;
        request().finally(() => {
          this.activeCount--;
          this.process();
        });
      }
    }

    this.processing = false;
  }
}

// Global request queue instance
export const requestQueue = new RequestQueue(5);

// Prefetch helper for common data
export const prefetchData = {
  // Prefetch home screen data
  homeScreen: async (apiRequest: any) => {
    const cacheKey = 'home:prefetch';
    const cached = getCachedResponse(cacheKey);
    if (cached) return cached;

    const data = await batchRequests({
      featured: apiRequest('GET', '/api/products/featured'),
      categories: apiRequest('GET', '/api/categories'),
      collections: apiRequest('GET', '/api/collections'),
      banners: apiRequest('GET', '/api/banners'),
    });

    setCachedResponse(cacheKey, data, CACHE_DURATIONS.products);
    return data;
  },

  // Prefetch product details
  productDetails: async (apiRequest: any, productId: string) => {
    const cacheKey = `product:${productId}`;
    const cached = getCachedResponse(cacheKey);
    if (cached) return cached;

    const data = await apiRequest('GET', `/api/products/${productId}`);
    setCachedResponse(cacheKey, data, CACHE_DURATIONS.productDetails);
    return data;
  },

  // Prefetch cart
  cart: async (apiRequest: any, userId: string) => {
    const cacheKey = `cart:${userId}`;
    const cached = getCachedResponse(cacheKey);
    if (cached) return cached;

    const data = await apiRequest('GET', `/api/cart?userId=${userId}`);
    setCachedResponse(cacheKey, data, CACHE_DURATIONS.cart);
    return data;
  },
};

// Clear all caches
export function clearAllCaches(): void {
  responseCache.clear();
  pendingRequests.clear();
}

// Get cache statistics
export function getCacheStats(): {
  cacheSize: number;
  pendingRequests: number;
  oldestEntry: number | null;
} {
  let oldestTimestamp: number | null = null;
  
  for (const entry of responseCache.values()) {
    if (oldestTimestamp === null || entry.timestamp < oldestTimestamp) {
      oldestTimestamp = entry.timestamp;
    }
  }

  return {
    cacheSize: responseCache.size,
    pendingRequests: pendingRequests.size,
    oldestEntry: oldestTimestamp,
  };
}
