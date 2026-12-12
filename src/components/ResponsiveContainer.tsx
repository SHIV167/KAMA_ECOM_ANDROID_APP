import React from 'react';
import { View, ViewProps, ViewStyle } from 'react-native';
import { useResponsive } from '../hooks/useResponsive';

interface ResponsiveContainerProps extends ViewProps {
  /** 'content' = wide cap (~900-1100), 'form' = narrow cap (~560-640) */
  variant?: 'content' | 'form';
  centered?: boolean;
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
}

/**
 * Centers content on tablet/large screens and caps width for readability.
 * Phone layout is unchanged (full width).
 */
export default function ResponsiveContainer({
  variant = 'content',
  centered = true,
  style,
  children,
  ...rest
}: ResponsiveContainerProps) {
  const { isTablet, contentWidth, formWidth, horizontalPadding } = useResponsive();

  if (!isTablet) {
    return (
      <View style={style} {...rest}>
        {children}
      </View>
    );
  }

  const maxWidth = variant === 'form' ? formWidth : contentWidth;

  return (
    <View
      style={[
        { width: '100%', alignItems: centered ? 'center' : 'stretch' },
        style as any,
      ]}
      {...rest}
    >
      <View style={{ width: '100%', maxWidth, paddingHorizontal: horizontalPadding }}>
        {children}
      </View>
    </View>
  );
}
