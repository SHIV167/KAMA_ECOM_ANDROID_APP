import { QueryClient } from '@tanstack/react-query';

// Optimized QueryClient for super speed with aggressive caching
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Cache data for 5 minutes before considering it stale
      staleTime: 5 * 60 * 1000,
      // Keep unused data in cache for 30 minutes
      gcTime: 30 * 60 * 1000,
      // Retry failed requests up to 3 times with exponential backoff
      retry: 3,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      // Don't refetch on window focus (mobile apps don't need this)
      refetchOnWindowFocus: false,
      // Don't refetch on mount if data is fresh
      refetchOnMount: true,
      // Refetch when network reconnects
      refetchOnReconnect: true,
      // Enable structural sharing for better performance
      structuralSharing: true,
    },
    mutations: {
      // Retry mutations once on failure
      retry: 1,
    },
  },
});

// Prefetch helper functions for proactive data loading
export const prefetchHelpers = {
  // Prefetch product details
  prefetchProduct: async (productId: string) => {
    const { apiRequest } = await import('./api');
    await queryClient.prefetchQuery({
      queryKey: ['product', productId],
      queryFn: () => apiRequest('GET', `/api/products/${productId}`),
      staleTime: 10 * 60 * 1000, // 10 minutes for products
    });
  },

  // Prefetch category products
  prefetchCategoryProducts: async (slug: string) => {
    const { apiRequest } = await import('./api');
    await queryClient.prefetchQuery({
      queryKey: ['categoryProducts', slug],
      queryFn: () => apiRequest('GET', `/api/categories/${slug}/products`),
      staleTime: 5 * 60 * 1000,
    });
  },

  // Prefetch collection products
  prefetchCollectionProducts: async (slug: string) => {
    const { apiRequest } = await import('./api');
    await queryClient.prefetchQuery({
      queryKey: ['collectionProducts', slug],
      queryFn: () => apiRequest('GET', `/api/collections/${slug}/products`),
      staleTime: 5 * 60 * 1000,
    });
  },

  // Prefetch user orders
  prefetchOrders: async (userId: string) => {
    const { apiRequest } = await import('./api');
    await queryClient.prefetchQuery({
      queryKey: ['orders', userId],
      queryFn: () => apiRequest('GET', `/api/orders?userId=${userId}`),
      staleTime: 2 * 60 * 1000, // 2 minutes for orders
    });
  },

  // Prefetch featured products on app start
  prefetchHomeData: async () => {
    const { apiRequest } = await import('./api');
    await Promise.all([
      queryClient.prefetchQuery({
        queryKey: ['featuredProducts'],
        queryFn: () => apiRequest('GET', '/api/products/featured'),
        staleTime: 10 * 60 * 1000,
      }),
      queryClient.prefetchQuery({
        queryKey: ['categories'],
        queryFn: () => apiRequest('GET', '/api/categories'),
        staleTime: 15 * 60 * 1000,
      }),
      queryClient.prefetchQuery({
        queryKey: ['collections'],
        queryFn: () => apiRequest('GET', '/api/collections'),
        staleTime: 15 * 60 * 1000,
      }),
    ]);
  },

  // Invalidate and refetch specific queries
  invalidateCart: () => {
    queryClient.invalidateQueries({ queryKey: ['cart'] });
  },

  invalidateOrders: () => {
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  },

  invalidateProducts: () => {
    queryClient.invalidateQueries({ queryKey: ['products'] });
    queryClient.invalidateQueries({ queryKey: ['featuredProducts'] });
  },

  // Set data directly without refetch (for optimistic updates)
  setQueryData: <T>(queryKey: unknown[], data: T) => {
    queryClient.setQueryData(queryKey, data);
  },
};
