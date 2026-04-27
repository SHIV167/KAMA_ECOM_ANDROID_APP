import React from 'react';
import { View, ViewProps, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface SafeBottomBarProps extends ViewProps {
  minBottomPadding?: number;
  extraBottomPadding?: number;
  absolute?: boolean;
}

export default function SafeBottomBar({
  children,
  style,
  minBottomPadding = 16,
  extraBottomPadding = 0,
  absolute = false,
  ...props
}: SafeBottomBarProps) {
  const insets = useSafeAreaInsets();

  const safeStyle: ViewStyle = {
    paddingBottom: Math.max(insets.bottom, minBottomPadding) + extraBottomPadding,
  };

  const absoluteStyle: ViewStyle = absolute
    ? {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
      }
    : {};

  return (
    <View {...props} style={[absoluteStyle, safeStyle, style]}>
      {children}
    </View>
  );
}
