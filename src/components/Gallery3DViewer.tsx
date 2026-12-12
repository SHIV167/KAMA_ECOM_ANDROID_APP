import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Image,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface Gallery3DImage {
  url: string;
  alt?: string;
  thumbnail?: string;
}

interface Gallery3DSettings {
  autoplay?: boolean;
  speed?: number;
  effect?: 'fade' | 'slide' | 'carousel' | 'rotate360';
  showThumbnails?: boolean;
}

interface Gallery3DViewerProps {
  images: Gallery3DImage[];
  settings?: Gallery3DSettings;
  isOpen: boolean;
  onClose: () => void;
  initialIndex?: number;
}

// 360 Degree Rotation Component - Uses FlatList with snap for smooth rotation
const Rotate360View: React.FC<{
  images: Gallery3DImage[];
  currentIndex: number;
  isPlaying: boolean;
  onIndexChange: (index: number) => void;
}> = ({ images, currentIndex, isPlaying, onIndexChange }) => {
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const autoplayRef = useRef<NodeJS.Timeout | null>(null);
  
  const anglePerImage = 360 / images.length;
  const ITEM_WIDTH = SCREEN_WIDTH * 0.6;
  const ITEM_SPACING = (SCREEN_WIDTH - ITEM_WIDTH) / 2;

  // Auto-scroll when playing
  useEffect(() => {
    if (isPlaying) {
      autoplayRef.current = setInterval(() => {
        const nextIndex = (currentIndex + 1) % images.length;
        onIndexChange(nextIndex);
        flatListRef.current?.scrollToIndex({
          index: nextIndex,
          animated: true,
        });
      }, 2000);
    }

    return () => {
      if (autoplayRef.current) {
        clearInterval(autoplayRef.current);
      }
    };
  }, [isPlaying, currentIndex, images.length]);

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems.length > 0 && viewableItems[0].index !== null) {
      onIndexChange(viewableItems[0].index);
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  const renderItem = useCallback(({ item, index }: { item: Gallery3DImage; index: number }) => {
    const inputRange = [
      (index - 1) * ITEM_WIDTH,
      index * ITEM_WIDTH,
      (index + 1) * ITEM_WIDTH,
    ];

    const scale = scrollX.interpolate({
      inputRange,
      outputRange: [0.85, 1, 0.85],
      extrapolate: 'clamp',
    });

    const rotateY = scrollX.interpolate({
      inputRange,
      outputRange: ['15deg', '0deg', '-15deg'],
      extrapolate: 'clamp',
    });

    const opacity = scrollX.interpolate({
      inputRange,
      outputRange: [0.5, 1, 0.5],
      extrapolate: 'clamp',
    });

    return (
      <Animated.View
        style={{
          width: ITEM_WIDTH,
          height: ITEM_WIDTH,
          marginHorizontal: 8,
          opacity,
          transform: [{ scale }, { rotateY }],
        }}
      >
        <Image
          source={{ uri: item.url }}
          style={{ 
            width: '100%', 
            height: '100%', 
            borderRadius: 20,
          }}
          resizeMode="cover"
        />
      </Animated.View>
    );
  }, [ITEM_WIDTH, scrollX]);

  return (
    <View className="flex-1">
      <Animated.FlatList
        ref={flatListRef}
        data={images}
        keyExtractor={(_, index) => `360-${index}`}
        horizontal
        showsHorizontalScrollIndicator={false}
        pagingEnabled
        snapToInterval={ITEM_WIDTH + 16}
        snapToAlignment="center"
        decelerationRate="fast"
        contentContainerStyle={{
          paddingHorizontal: ITEM_SPACING,
        }}
        renderItem={renderItem}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: true }
        )}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        scrollEventThrottle={16}
      />
      
      {/* 360 Degree Indicator */}
      <View className="absolute bottom-8 left-0 right-0 items-center">
        <View className="bg-black/50 rounded-full px-4 py-2 flex-row items-center">
          <Ionicons name="sync" size={16} color="#fff" />
          <Text className="text-white text-xs ml-2">Swipe to rotate 360°</Text>
        </View>
      </View>
      
      {/* Rotation Degree Indicator */}
      <View className="absolute top-4 left-0 right-0 items-center">
        <View className="bg-black/50 rounded-full px-3 py-1">
          <Text className="text-white text-xs font-medium">
            {Math.round(currentIndex * anglePerImage)}°
          </Text>
        </View>
      </View>
    </View>
  );
};

// Carousel 3D View
const Carousel3DView: React.FC<{
  images: Gallery3DImage[];
  currentIndex: number;
}> = ({ images, currentIndex }) => {
  const translateX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(translateX, {
      toValue: -currentIndex * (SCREEN_WIDTH * 0.7),
      useNativeDriver: true,
      tension: 50,
      friction: 8,
    }).start();
  }, [currentIndex]);

  return (
    <View 
      className="flex-1 items-center justify-center overflow-hidden"
    >
      <Animated.View
        style={{
          flexDirection: 'row',
          transform: [{ translateX }, { perspective: 1200 }],
        }}
      >
        {images.map((img, index) => {
          const diff = index - currentIndex;
          const absDiff = Math.abs(diff);
          const scale = 1 - absDiff * 0.15;
          const opacity = 1 - absDiff * 0.3;
          
          return (
            <View
              key={index}
              style={{
                width: SCREEN_WIDTH * 0.7,
                height: SCREEN_WIDTH * 0.7,
                marginHorizontal: SCREEN_WIDTH * 0.15,
                opacity: Math.max(0.3, opacity),
                transform: [{ scale: Math.max(0.7, scale) }],
              }}
            >
              <Image
                source={{ uri: img.url }}
                style={{ 
                  width: '100%', 
                  height: '100%', 
                  borderRadius: 20,
                }}
                resizeMode="cover"
              />
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
};

// Fade Transition
const FadeView: React.FC<{
  images: Gallery3DImage[];
  currentIndex: number;
}> = ({ images, currentIndex }) => {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    opacity.setValue(0);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, [currentIndex]);

  return (
    <Animated.View className="flex-1 items-center justify-center" style={{ opacity }}>
      <Image
        source={{ uri: images[currentIndex]?.url }}
        style={{ width: SCREEN_WIDTH * 0.9, height: SCREEN_HEIGHT * 0.6 }}
        resizeMode="contain"
      />
    </Animated.View>
  );
};

// Slide Transition
const SlideView: React.FC<{
  images: Gallery3DImage[];
  currentIndex: number;
}> = ({ images, currentIndex }) => {
  const translateX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(translateX, {
      toValue: -currentIndex * SCREEN_WIDTH,
      useNativeDriver: true,
      tension: 50,
      friction: 8,
    }).start();
  }, [currentIndex]);

  return (
    <View className="flex-1 overflow-hidden">
      <Animated.View
        style={{
          flexDirection: 'row',
          transform: [{ translateX }],
        }}
      >
        {images.map((img, index) => (
          <View key={index} style={{ width: SCREEN_WIDTH }}>
            <Image
              source={{ uri: img.url }}
              style={{ width: '100%', height: SCREEN_HEIGHT * 0.7 }}
              resizeMode="contain"
            />
          </View>
        ))}
      </Animated.View>
    </View>
  );
};

// Main Gallery3DViewer Component
export default function Gallery3DViewer({
  images,
  settings = {},
  isOpen,
  onClose,
  initialIndex = 0,
}: Gallery3DViewerProps) {
  const {
    autoplay = false,
    speed = 5,
    effect = 'rotate360',
    showThumbnails = true,
  } = settings;

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isPlaying, setIsPlaying] = useState(autoplay);
  const [showControls, setShowControls] = useState(true);
  const insets = useSafeAreaInsets();

  const autoplayRef = useRef<NodeJS.Timeout | null>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Autoplay
  useEffect(() => {
    if (isPlaying && images.length > 1) {
      autoplayRef.current = setInterval(() => {
        setCurrentIndex((prev) => (prev + 1) % images.length);
      }, speed * 1000);
    }

    return () => {
      if (autoplayRef.current) {
        clearInterval(autoplayRef.current);
      }
    };
  }, [isPlaying, speed, images.length]);

  // Auto-hide controls
  useEffect(() => {
    if (isOpen) {
      setShowControls(true);
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 3000);
    }

    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, [isOpen, currentIndex]);

  const handlePrevious = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
  }, [images.length]);

  const handleNext = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % images.length);
  }, [images.length]);

  const handleThumbnailPress = useCallback((index: number) => {
    setCurrentIndex(index);
  }, []);

  const handleControlsShow = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      setShowControls(false);
    }, 3000);
  }, []);

  const renderEffect = () => {
    switch (effect) {
      case 'fade':
        return <FadeView images={images} currentIndex={currentIndex} />;
      case 'slide':
        return <SlideView images={images} currentIndex={currentIndex} />;
      case 'carousel':
        return <Carousel3DView images={images} currentIndex={currentIndex} />;
      case 'rotate360':
      default:
        return (
          <Rotate360View
            images={images}
            currentIndex={currentIndex}
            isPlaying={isPlaying}
            onIndexChange={setCurrentIndex}
          />
        );
    }
  };

  if (!isOpen || images.length === 0) return null;

  return (
    <Modal
      visible={isOpen}
      animationType="fade"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <StatusBar barStyle="light-content" />
      <View className="flex-1 bg-black">
        {/* Header */}
        <Animated.View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 30,
            paddingTop: insets.top,
            opacity: showControls ? 1 : 0,
          }}
        >
          <LinearGradient
            colors={['rgba(0,0,0,0.8)', 'transparent']}
            style={{ paddingHorizontal: 16, paddingBottom: 20 }}
          >
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <Ionicons name="cube" size={20} color="#fff" />
                <Text className="text-white font-semibold ml-2">3D Gallery</Text>
                <Text className="text-white/60 text-sm ml-3">
                  {currentIndex + 1} / {images.length}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                className="w-10 h-10 rounded-full bg-white/10 items-center justify-center"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={20} color="#fff" />
              </Pressable>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* Main Gallery */}
        <Pressable 
          className="flex-1" 
          onPress={handleControlsShow}
          style={{ marginTop: insets.top, marginBottom: insets.bottom + 100 }}
        >
          {renderEffect()}
        </Pressable>

        {/* Navigation Arrows */}
        {images.length > 1 && (
          <>
            <Animated.View
              style={{
                position: 'absolute',
                left: 16,
                top: SCREEN_HEIGHT / 2 - 25,
                opacity: showControls ? 1 : 0,
              }}
            >
              <Pressable
                onPress={handlePrevious}
                className="w-12 h-12 rounded-full bg-white/10 items-center justify-center"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="chevron-back" size={24} color="#fff" />
              </Pressable>
            </Animated.View>
            
            <Animated.View
              style={{
                position: 'absolute',
                right: 16,
                top: SCREEN_HEIGHT / 2 - 25,
                opacity: showControls ? 1 : 0,
              }}
            >
              <Pressable
                onPress={handleNext}
                className="w-12 h-12 rounded-full bg-white/10 items-center justify-center"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="chevron-forward" size={24} color="#fff" />
              </Pressable>
            </Animated.View>
          </>
        )}

        {/* Bottom Controls */}
        <Animated.View
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 30,
            paddingBottom: insets.bottom + 10,
            opacity: showControls ? 1 : 0,
          }}
        >
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.8)']}
            style={{ paddingTop: 40, paddingHorizontal: 16 }}
          >
            {/* Play/Pause Button */}
            <View className="flex-row justify-center mb-4">
              <Pressable
                onPress={() => setIsPlaying(!isPlaying)}
                className={`w-12 h-12 rounded-full items-center justify-center ${isPlaying ? 'bg-emerald-500' : 'bg-white/10'}`}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={20}
                  color="#fff"
                />
              </Pressable>
            </View>

            {/* Thumbnails */}
            {showThumbnails && images.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 8 }}
              >
                {images.map((img, index) => (
                  <Pressable
                    key={index}
                    onPress={() => handleThumbnailPress(index)}
                    className={`mx-1 rounded-lg overflow-hidden border-2 ${
                      index === currentIndex ? 'border-emerald-500' : 'border-transparent'
                    }`}
                    style={{ width: 56, height: 56 }}
                    hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
                  >
                    <Image
                      source={{ uri: img.thumbnail || img.url }}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

// 3D Gallery Thumbnail Component for Product Page
export function Gallery3DThumbnail({
  images,
  onPress,
  has3dGallery,
}: {
  images: Gallery3DImage[];
  onPress: () => void;
  has3dGallery: boolean;
}) {
  if (!has3dGallery || images.length === 0) return null;

  return (
    <Pressable
      onPress={onPress}
      className="mr-3 rounded-xl overflow-hidden border-2 border-dashed border-emerald-500/50"
      style={{ width: 72, height: 72 }}
      hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
    >
      {/* Stacked images effect */}
      <View className="flex-1 bg-gradient-to-br from-emerald-100 to-emerald-50 items-center justify-center">
        <View className="relative">
          {/* Back layer */}
          <View
            className="absolute bg-white rounded-lg overflow-hidden shadow-sm"
            style={{
              width: 40,
              height: 40,
              top: -4,
              left: -4,
              transform: [{ rotate: '-6deg' }],
            }}
          >
            {images[0]?.url && (
              <Image
                source={{ uri: images[0].url }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            )}
          </View>
          
          {/* Middle layer */}
          <View
            className="absolute bg-white rounded-lg overflow-hidden shadow-sm"
            style={{
              width: 40,
              height: 40,
              top: -2,
              left: -2,
              transform: [{ rotate: '-3deg' }],
            }}
          >
            {images[Math.min(1, images.length - 1)]?.url && (
              <Image
                source={{ uri: images[Math.min(1, images.length - 1)].url }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            )}
          </View>
          
          {/* Front layer */}
          <View
            className="bg-white rounded-lg overflow-hidden shadow-md"
            style={{ width: 40, height: 40 }}
          >
            {images[Math.min(2, images.length - 1)]?.url && (
              <Image
                source={{ uri: images[Math.min(2, images.length - 1)].url }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            )}
          </View>
        </View>
      </View>
      
      {/* 3D Badge */}
      <View className="absolute top-1 right-1 bg-emerald-500 rounded px-1 py-0.5">
        <Text className="text-white text-[8px] font-bold">3D</Text>
      </View>
      
      {/* Tap indicator */}
      <View className="absolute bottom-1 left-1 right-1 bg-black/40 rounded px-1 py-0.5 items-center">
        <Text className="text-white text-[8px] font-medium">360°</Text>
      </View>
    </Pressable>
  );
}
