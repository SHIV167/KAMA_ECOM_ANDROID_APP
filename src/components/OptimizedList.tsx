import React, { useCallback, useMemo, memo } from 'react';
import {
  FlatList,
  FlatListProps,
  View,
  ActivityIndicator,
  Text,
  StyleSheet,
  Dimensions,
  ListRenderItem,
} from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Optimized FlatList configuration for product grids
export interface OptimizedFlatListProps<T> extends Omit<FlatListProps<T>, 'renderItem'> {
  data: T[];
  renderItem: ListRenderItem<T>;
  itemHeight?: number;
  numColumns?: number;
  horizontal?: boolean;
  showLoading?: boolean;
  loadingText?: string;
  emptyText?: string;
  // Performance optimizations
  removeClippedSubviews?: boolean;
  maxToRenderPerBatch?: number;
  windowSize?: number;
  initialNumToRender?: number;
  // Prefetch config
  onEndReached?: () => void;
  onEndReachedThreshold?: number;
}

// Optimized FlatList component with performance defaults
export function OptimizedFlatList<T>({
  data,
  renderItem,
  itemHeight = 200,
  numColumns = 1,
  horizontal = false,
  showLoading = false,
  loadingText = 'Loading...',
  emptyText = 'No items found',
  removeClippedSubviews = true,
  maxToRenderPerBatch = 10,
  windowSize = 5,
  initialNumToRender = 10,
  onEndReached,
  onEndReachedThreshold = 0.5,
  ListEmptyComponent,
  ...rest
}: OptimizedFlatListProps<T>) {
  // Calculate getItemLayout for fixed-height items
  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: itemHeight,
      offset: itemHeight * index,
      index,
    }),
    [itemHeight]
  );

  // Key extractor with fallback
  const keyExtractor = useCallback(
    (item: any, index: number) => item?.id?.toString() || index.toString(),
    []
  );

  // Default empty component
  const DefaultEmptyComponent = useMemo(
    () => (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>{emptyText}</Text>
      </View>
    ),
    [emptyText]
  );

  // Loading component
  const LoadingComponent = useMemo(
    () =>
      showLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#8B4513" />
          <Text style={styles.loadingText}>{loadingText}</Text>
        </View>
      ) : null,
    [showLoading, loadingText]
  );

  if (showLoading && !data?.length) {
    return LoadingComponent;
  }

  return (
    <FlatList
      data={data}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      numColumns={numColumns}
      horizontal={horizontal}
      // Performance optimizations
      removeClippedSubviews={removeClippedSubviews}
      maxToRenderPerBatch={maxToRenderPerBatch}
      windowSize={windowSize}
      initialNumToRender={initialNumToRender}
      getItemLayout={numColumns === 1 && !horizontal ? getItemLayout : undefined}
      // Scroll optimizations
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      // Pagination
      onEndReached={onEndReached}
      onEndReachedThreshold={onEndReachedThreshold}
      // Empty state
      ListEmptyComponent={ListEmptyComponent || DefaultEmptyComponent}
      // Reduce memory usage
      legacyImplementation={false}
      {...rest}
    />
  );
}

// Optimized horizontal scroll list for carousels
export const OptimizedHorizontalList = memo(function OptimizedHorizontalList<T>({
  data,
  renderItem,
  itemWidth = SCREEN_WIDTH * 0.8,
  itemSpacing = 12,
  showLoading = false,
  snapToInterval,
  ...rest
}: Omit<OptimizedFlatListProps<T>, 'numColumns' | 'horizontal'> & {
  itemWidth?: number;
  itemSpacing?: number;
  snapToInterval?: number;
}) {
  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: itemWidth + itemSpacing,
      offset: (itemWidth + itemSpacing) * index,
      index,
    }),
    [itemWidth, itemSpacing]
  );

  const keyExtractor = useCallback(
    (item: any, index: number) => item?.id?.toString() || index.toString(),
    []
  );

  if (showLoading && !data?.length) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#8B4513" />
      </View>
    );
  }

  return (
    <FlatList
      data={data}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      horizontal
      showsHorizontalScrollIndicator={false}
      // Performance
      removeClippedSubviews={true}
      maxToRenderPerBatch={5}
      windowSize={3}
      initialNumToRender={3}
      getItemLayout={getItemLayout}
      // Snap scrolling
      snapToInterval={snapToInterval ?? itemWidth + itemSpacing}
      snapToAlignment="start"
      decelerationRate="fast"
      // Content style
      contentContainerStyle={{ paddingHorizontal: itemSpacing / 2 }}
      {...rest}
    />
  );
});

// Optimized product grid (2 columns)
export const OptimizedProductGrid = memo(function OptimizedProductGrid<T>({
  data,
  renderItem,
  itemHeight = 280,
  ...rest
}: Omit<OptimizedFlatListProps<T>, 'numColumns'>) {
  const columnWrapperStyle = useMemo(
    () => ({
      justifyContent: 'space-between' as const,
      paddingHorizontal: 8,
    }),
    []
  );

  return (
    <OptimizedFlatList
      data={data}
      renderItem={renderItem}
      numColumns={2}
      itemHeight={itemHeight}
      columnWrapperStyle={columnWrapperStyle}
      contentContainerStyle={{ paddingBottom: 20 }}
      {...rest}
    />
  );
});

// Optimized section list for categorized content
export const OptimizedSectionList = memo(function OptimizedSectionList<T>({
  sections,
  renderItem,
  renderSectionHeader,
  itemHeight = 80,
  ...rest
}: any) {
  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: itemHeight,
      offset: itemHeight * index,
      index,
    }),
    [itemHeight]
  );

  return (
    <FlatList
      data={sections}
      renderItem={renderItem}
      renderSectionHeader={renderSectionHeader}
      keyExtractor={(item: any, index: number) => item?.id?.toString() || index.toString()}
      removeClippedSubviews={true}
      maxToRenderPerBatch={15}
      windowSize={5}
      initialNumToRender={10}
      getItemLayout={getItemLayout}
      showsVerticalScrollIndicator={false}
      {...rest}
    />
  );
});

// Memoized item wrapper to prevent unnecessary re-renders
export const MemoizedItem = memo(function MemoizedItem<T>({
  item,
  renderItem,
}: {
  item: T;
  renderItem: (item: T) => React.ReactElement;
}) {
  return renderItem(item);
});

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
  },
});
