import React, { useMemo, useState, useCallback } from 'react';
import { Image, View, ActivityIndicator, ImageStyle, StyleSheet, ImageSourcePropType } from 'react-native';

// In-memory cache for tracking loaded images
const loadedImages = new Set<string>();

// Valid cache types for React Native Image
type ImageCacheType = 'force-cache' | 'only-if-cached' | 'default' | 'reload';

interface CachedImageProps {
  uri: string | undefined;
  style?: ImageStyle;
  resizeMode?: 'cover' | 'contain' | 'stretch' | 'center';
  placeholder?: React.ReactNode;
  className?: string;
  cache?: ImageCacheType;
}

// Cached Image Component using native caching
export default function CachedImage({
  uri,
  style,
  resizeMode = 'cover',
  placeholder,
  className,
  cache = 'force-cache',
}: CachedImageProps) {
  const [loading, setLoading] = useState(!loadedImages.has(uri || ''));
  const [error, setError] = useState(false);

  const handleLoadStart = useCallback(() => {
    setLoading(true);
    setError(false);
  }, []);

  const handleLoadEnd = useCallback(() => {
    setLoading(false);
    if (uri) {
      loadedImages.add(uri);
    }
  }, [uri]);

  const handleError = useCallback(() => {
    setLoading(false);
    setError(true);
  }, []);

  if (!uri || error) {
    return placeholder ? <>{placeholder}</> : <View style={style} />;
  }

  return (
    <View style={style}>
      <Image
        source={{ uri, cache } as ImageSourcePropType}
        style={StyleSheet.absoluteFill}
        resizeMode={resizeMode}
        onLoadStart={handleLoadStart}
        onLoadEnd={handleLoadEnd}
        onError={handleError}
        fadeDuration={0}
        className={className}
      />
      {loading && (
        <View style={StyleSheet.absoluteFill}>
          {placeholder || (
            <View style={StyleSheet.absoluteFill}>
              <ActivityIndicator size="small" color="#999" />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

// Optimized Image component with memoization
interface OptimizedImageProps {
  source: { uri: string } | number;
  style?: ImageStyle;
  resizeMode?: 'cover' | 'contain' | 'stretch' | 'center';
  className?: string;
  fallback?: React.ReactNode;
  cache?: ImageCacheType;
}

export const OptimizedImage = React.memo(function OptimizedImage({
  source,
  style,
  resizeMode = 'cover',
  className,
  fallback,
  cache = 'force-cache',
}: OptimizedImageProps) {
  const uri = typeof source === 'object' && 'uri' in source ? source.uri : null;

  // Memoize the image source
  const imageSource = useMemo((): ImageSourcePropType | number | null => {
    if (typeof source === 'number') {
      return source;
    }
    if (uri) {
      return { uri, cache };
    }
    return null;
  }, [source, uri, cache]);

  if (!imageSource) {
    return fallback ? <>{fallback}</> : <View style={style} />;
  }

  return (
    <Image
      source={imageSource}
      style={style}
      resizeMode={resizeMode}
      className={className}
      fadeDuration={0}
    />
  );
});

// Preload images for faster display
export async function preloadImages(urls: string[]): Promise<void> {
  await Promise.all(
    urls.map((url) => {
      return new Promise<void>((resolve) => {
        if (!url) {
          resolve();
          return;
        }
        Image.prefetch(url)
          .then(() => {
            loadedImages.add(url);
            resolve();
          })
          .catch(() => {
            resolve();
          });
      });
    })
  );
}

// Clear memory cache (for testing or memory management)
export function clearImageMemoryCache(): void {
  loadedImages.clear();
}

// Query cache status
export function isImagePreloaded(url: string): boolean {
  return loadedImages.has(url);
}
