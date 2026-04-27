import React from 'react';
import { ScrollView, ScrollViewProps, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface SafeScrollViewProps extends ScrollViewProps {
  additionalPadding?: number;
}

export const SafeScrollView: React.FC<SafeScrollViewProps> = ({
  children,
  additionalPadding = 0,
  contentContainerStyle,
  ...props
}) => {
  const insets = useSafeAreaInsets();

  const safeContentStyle: ViewStyle = {
    paddingBottom: 100 + insets.bottom + additionalPadding,
  };

  return (
    <ScrollView
      {...props}
      contentContainerStyle={[safeContentStyle, contentContainerStyle]}
    >
      {children}
    </ScrollView>
  );
};
