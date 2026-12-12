import React, { useEffect, useRef } from 'react';
import { View, Animated, Dimensions, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width: SCREEN_W } = Dimensions.get('window');

function ShimmerWave({ children, style }: { children: React.ReactNode; style?: any }) {
  const translateX = useRef(new Animated.Value(-SCREEN_W)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(translateX, {
        toValue: SCREEN_W,
        duration: 1500,
        useNativeDriver: true,
      })
    );
    anim.start();
    return () => anim.stop();
  }, [translateX]);

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: '#e5e7eb' }, style]}>
      {children}
      <Animated.View
        style={{
          ...StyleSheet.absoluteFillObject,
          transform: [{ translateX }],
        }}
      >
        <LinearGradient
          colors={['transparent', 'rgba(255,255,255,0.55)', 'transparent']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ width: SCREEN_W * 0.6, height: '100%' }}
        />
      </Animated.View>
    </View>
  );
}

export function SkeletonBanner({ height = 420 }: { height?: number }) {
  return (
    <ShimmerWave style={{ width: SCREEN_W, height, borderRadius: 0 }}>
      <View style={{ width: SCREEN_W, height }} />
    </ShimmerWave>
  );
}

export function SkeletonCategoryGrid() {
  const items = Array.from({ length: 6 });
  return (
    <View style={{ paddingHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
      {items.map((_, i) => (
        <ShimmerWave key={i} style={{ width: (SCREEN_W - 48) / 2, height: 140, borderRadius: 16, marginBottom: 16 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
      ))}
    </View>
  );
}

export function SkeletonFeaturedProduct() {
  return (
    <View style={{ paddingHorizontal: 16 }}>
      <ShimmerWave style={{ width: '100%', height: 400, borderRadius: 20, marginBottom: 20 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>
      <ShimmerWave style={{ width: '60%', height: 18, borderRadius: 6, marginBottom: 10 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>
      <ShimmerWave style={{ width: '40%', height: 16, borderRadius: 6, marginBottom: 12 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>
      <ShimmerWave style={{ width: '100%', height: 48, borderRadius: 12 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>
    </View>
  );
}

export function SkeletonProductMini() {
  return (
    <View style={{ width: SCREEN_W, paddingHorizontal: 16 }}>
      <ShimmerWave style={{ width: '100%', height: 440, borderRadius: 16, marginBottom: 12 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>
      <ShimmerWave style={{ width: '70%', height: 16, borderRadius: 6, marginBottom: 8 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>
      <ShimmerWave style={{ width: '45%', height: 14, borderRadius: 6 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>
    </View>
  );
}

export function SkeletonVideoCard() {
  return (
    <View style={{ width: SCREEN_W }}>
      <ShimmerWave style={{ width: SCREEN_W, height: 480, borderRadius: 0 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>
    </View>
  );
}

export function SkeletonTestimonial() {
  return (
    <View style={{ width: SCREEN_W * 0.85, marginHorizontal: 8 }}>
      <ShimmerWave style={{ width: '100%', height: 220, borderRadius: 24, padding: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#d1d5db' }} />
          <View style={{ marginLeft: 12, flex: 1 }}>
            <View style={{ width: '60%', height: 14, borderRadius: 4, backgroundColor: '#d1d5db', marginBottom: 8 }} />
            <View style={{ width: '40%', height: 10, borderRadius: 4, backgroundColor: '#d1d5db' }} />
          </View>
        </View>
        <View style={{ width: '100%', height: 10, borderRadius: 4, backgroundColor: '#d1d5db', marginBottom: 8 }} />
        <View style={{ width: '90%', height: 10, borderRadius: 4, backgroundColor: '#d1d5db', marginBottom: 8 }} />
        <View style={{ width: '70%', height: 10, borderRadius: 4, backgroundColor: '#d1d5db' }} />
      </ShimmerWave>
    </View>
  );
}

export function SkeletonBlogCard() {
  return (
    <View style={{ width: SCREEN_W * 0.85, marginHorizontal: 8 }}>
      <ShimmerWave style={{ width: '100%', height: 320, borderRadius: 16, overflow: 'hidden' }}>
        <View style={{ width: '100%', height: 190, backgroundColor: '#d1d5db' }} />
        <View style={{ padding: 16 }}>
          <View style={{ width: '80%', height: 14, borderRadius: 4, backgroundColor: '#d1d5db', marginBottom: 10 }} />
          <View style={{ width: '100%', height: 10, borderRadius: 4, backgroundColor: '#d1d5db', marginBottom: 6 }} />
          <View style={{ width: '60%', height: 10, borderRadius: 4, backgroundColor: '#d1d5db' }} />
        </View>
      </ShimmerWave>
    </View>
  );
}

export function SkeletonExploreCard() {
  return (
    <View style={{ width: SCREEN_W * 0.85, marginHorizontal: 8 }}>
      <ShimmerWave style={{ width: '100%', height: 380, borderRadius: 16, overflow: 'hidden' }}>
        <View style={{ width: '100%', height: 380, backgroundColor: '#d1d5db' }} />
      </ShimmerWave>
    </View>
  );
}

export function SkeletonMobileHeader() {
  return (
    <View style={{ backgroundColor: '#ad3132' }}>
      {/* Status bar placeholder */}
      <View style={{ height: 44 }} />
      {/* Announcement bar skeleton */}
      <View style={{ paddingVertical: 8, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' }}>
        <ShimmerWave style={{ width: 220, height: 14, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)' }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
      </View>
      {/* Header row skeleton */}
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
        {/* Menu icon */}
        <ShimmerWave style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.2)' }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
        {/* Logo */}
        <View style={{ alignItems: 'center' }}>
          <ShimmerWave style={{ width: 80, height: 22, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.2)' }}>
            <View style={{ width: '100%', height: '100%' }} />
          </ShimmerWave>
          <ShimmerWave style={{ width: 60, height: 10, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', marginTop: 4 }}>
            <View style={{ width: '100%', height: '100%' }} />
          </ShimmerWave>
        </View>
        {/* Search + Cart icons */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ShimmerWave style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.2)' }}>
            <View style={{ width: '100%', height: '100%' }} />
          </ShimmerWave>
          <ShimmerWave style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.2)' }}>
            <View style={{ width: '100%', height: '100%' }} />
          </ShimmerWave>
        </View>
      </View>
    </View>
  );
}

export function SkeletonSectionHeader() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 32, marginBottom: 16 }}>
      <ShimmerWave style={{ width: 160, height: 20, borderRadius: 4 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>
      <ShimmerWave style={{ width: 60, height: 14, borderRadius: 4 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>
    </View>
  );
}

export function SkeletonAuthForm() {
  return (
    <View style={{ paddingHorizontal: 24, paddingTop: 28, paddingBottom: 24 }}>
      {/* Tab switcher skeleton */}
      <ShimmerWave style={{ width: '100%', height: 52, borderRadius: 16, marginBottom: 24 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>

      {/* Input field 1 skeleton */}
      <ShimmerWave style={{ width: '100%', height: 56, borderRadius: 14, marginBottom: 20 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>

      {/* Input field 2 skeleton */}
      <ShimmerWave style={{ width: '100%', height: 56, borderRadius: 14, marginBottom: 20 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>

      {/* Input field 3 skeleton (for register/confirm password) */}
      <ShimmerWave style={{ width: '100%', height: 56, borderRadius: 14, marginBottom: 24 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>

      {/* Submit button skeleton */}
      <ShimmerWave style={{ width: '100%', height: 52, borderRadius: 16, marginBottom: 24 }}>
        <View style={{ width: '100%', height: '100%' }} />
      </ShimmerWave>

      {/* Divider line skeleton */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 24 }}>
        <ShimmerWave style={{ flex: 1, height: 1 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
        <ShimmerWave style={{ width: 40, height: 14, borderRadius: 4, marginHorizontal: 12 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
        <ShimmerWave style={{ flex: 1, height: 1 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
      </View>

      {/* Social buttons row skeleton */}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <ShimmerWave style={{ flex: 1, height: 48, borderRadius: 12 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
        <ShimmerWave style={{ flex: 1, height: 48, borderRadius: 12 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
      </View>
    </View>
  );
}

export function SkeletonHomeScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: '#faf8f5' }}>
      <SkeletonMobileHeader />

      {/* Hero banner with content skeleton overlay */}
      <View style={{ position: 'relative' }}>
        <SkeletonBanner height={420} />
        {/* Hero content overlay skeleton */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32, gap: 16 }} pointerEvents="none">
          <ShimmerWave style={{ width: 220, height: 28, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.25)' }}>
            <View style={{ width: '100%', height: '100%' }} />
          </ShimmerWave>
          <ShimmerWave style={{ width: 160, height: 18, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.2)' }}>
            <View style={{ width: '100%', height: '100%' }} />
          </ShimmerWave>
          <ShimmerWave style={{ width: 140, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.25)', marginTop: 4 }}>
            <View style={{ width: '100%', height: '100%' }} />
          </ShimmerWave>
        </View>
        {/* Slide indicator dots */}
        <View style={{ position: 'absolute', bottom: 16, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }} pointerEvents="none">
          {[1, 2, 3, 4].map((i) => (
            <ShimmerWave key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.35)' }}>
              <View style={{ width: '100%', height: '100%' }} />
            </ShimmerWave>
          ))}
        </View>
      </View>

      {/* Promo message skeleton */}
      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <ShimmerWave style={{ width: '100%', height: 40, borderRadius: 10 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
      </View>

      {/* Category section */}
      <SkeletonSectionHeader />
      <SkeletonCategoryGrid />

      {/* Featured products section */}
      <SkeletonSectionHeader />
      <View style={{ paddingHorizontal: 16 }}>
        <ShimmerWave style={{ width: '100%', height: 380, borderRadius: 20, marginBottom: 16 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
        <ShimmerWave style={{ width: '60%', height: 18, borderRadius: 6, marginBottom: 10 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
        <ShimmerWave style={{ width: '40%', height: 16, borderRadius: 6, marginBottom: 12 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
        <ShimmerWave style={{ width: '100%', height: 48, borderRadius: 12 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
      </View>

      {/* Product slider section */}
      <SkeletonSectionHeader />
      <View style={{ paddingHorizontal: 16 }}>
        <ShimmerWave style={{ width: '100%', height: 440, borderRadius: 16, marginBottom: 12 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
        <ShimmerWave style={{ width: '70%', height: 18, borderRadius: 6, marginBottom: 8 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
        <ShimmerWave style={{ width: '45%', height: 16, borderRadius: 6 }}>
          <View style={{ width: '100%', height: '100%' }} />
        </ShimmerWave>
      </View>

      {/* Video carousel section */}
      <SkeletonSectionHeader />
      <SkeletonVideoCard />

      {/* Another product section */}
      <SkeletonSectionHeader />
      <View style={{ paddingHorizontal: 16 }}>
        {[1, 2].map((i) => (
          <View key={i} style={{ marginBottom: 16 }}>
            <ShimmerWave style={{ width: '100%', height: 400, borderRadius: 20, marginBottom: 12 }}>
              <View style={{ width: '100%', height: '100%' }} />
            </ShimmerWave>
            <ShimmerWave style={{ width: '75%', height: 18, borderRadius: 6, marginBottom: 8 }}>
              <View style={{ width: '100%', height: '100%' }} />
            </ShimmerWave>
            <ShimmerWave style={{ width: '40%', height: 16, borderRadius: 6 }}>
              <View style={{ width: '100%', height: '100%' }} />
            </ShimmerWave>
          </View>
        ))}
      </View>

      {/* Testimonials section */}
      <SkeletonSectionHeader />
      <View style={{ paddingLeft: 16 }}>
        <View style={{ flexDirection: 'row' }}>
          {[1, 2].map((i) => (
            <View key={i} style={{ width: SCREEN_W * 0.82, marginRight: 12 }}>
              <ShimmerWave style={{ width: '100%', height: 220, borderRadius: 24 }}>
                <View style={{ width: '100%', height: '100%' }} />
              </ShimmerWave>
            </View>
          ))}
        </View>
      </View>

      {/* Bottom padding to match scroll content padding */}
      <View style={{ height: 140 }} />
    </View>
  );
}

export default function SkeletonLoader({ variant }: { variant: 'banner' | 'categories' | 'featured' | 'productMini' | 'video' | 'testimonial' | 'blog' | 'explore' | 'sectionHeader' | 'authForm' | 'mobileHeader' | 'homeScreen' }) {
  switch (variant) {
    case 'banner':
      return <SkeletonBanner />;
    case 'categories':
      return <SkeletonCategoryGrid />;
    case 'featured':
      return <SkeletonFeaturedProduct />;
    case 'productMini':
      return <SkeletonProductMini />;
    case 'video':
      return <SkeletonVideoCard />;
    case 'testimonial':
      return <SkeletonTestimonial />;
    case 'blog':
      return <SkeletonBlogCard />;
    case 'explore':
      return <SkeletonExploreCard />;
    case 'sectionHeader':
      return <SkeletonSectionHeader />;
    case 'authForm':
      return <SkeletonAuthForm />;
    case 'mobileHeader':
      return <SkeletonMobileHeader />;
    case 'homeScreen':
      return <SkeletonHomeScreen />;
    default:
      return <SkeletonBanner />;
  }
}
