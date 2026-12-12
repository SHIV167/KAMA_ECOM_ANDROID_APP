import { useMemo } from 'react';
import { Dimensions, useWindowDimensions } from 'react-native';

/**
 * Shared responsive layout values for native screens.
 * Use this hook in screens to get consistent breakpoints and sizing
 * for phones, tablets, and large tablets.
 */
export function useResponsive() {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  return useMemo(() => {
    const isTablet = screenWidth >= 768;
    const isLargeTablet = screenWidth >= 1024;
    const isLandscape = screenWidth > screenHeight;

    // Scale factor (capped on tablet so text/icons don't get huge)
    const scale = isTablet ? Math.min(screenWidth / 375, 1.3) : screenWidth / 375;

    // Content width caps so forms/sections don't stretch edge-to-edge on tablets
    const maxContentWidth = isLargeTablet ? 1100 : isTablet ? 900 : screenWidth;
    const contentWidth = Math.min(screenWidth, maxContentWidth);

    // Centered form container (narrower for readability)
    const formMaxWidth = isLargeTablet ? 640 : isTablet ? 560 : screenWidth;
    const formWidth = Math.min(screenWidth, formMaxWidth);

    // Horizontal padding so content doesn't hug the edges on tablet
    const horizontalPadding = isLargeTablet ? 32 : isTablet ? 24 : 16;

    // Product card grid columns
    const productCardsPerView = isLargeTablet ? 3 : isTablet ? 2 : 1;
    const productCardGap = 12 * scale;
    const productCardWidth =
      productCardsPerView > 1
        ? (contentWidth - productCardGap * (productCardsPerView + 1)) / productCardsPerView
        : contentWidth;

    // Grid columns for category / collection tiles
    const tileColumns = isLargeTablet ? 4 : isTablet ? 3 : 2;

    return {
      screenWidth,
      screenHeight,
      isTablet,
      isLargeTablet,
      isLandscape,
      scale,
      contentWidth,
      maxContentWidth,
      formWidth,
      formMaxWidth,
      horizontalPadding,
      productCardsPerView,
      productCardWidth,
      productCardGap,
      tileColumns,
    };
  }, [screenWidth, screenHeight]);
}

/**
 * Static breakpoint check (no React subscription).
 * For use outside components.
 */
export function getBreakpoint() {
  const { width } = Dimensions.get('window');
  return {
    isTablet: width >= 768,
    isLargeTablet: width >= 1024,
    width,
  };
}
