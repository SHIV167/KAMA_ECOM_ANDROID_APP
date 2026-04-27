import React from 'react';
import { ScrollView, ScrollViewProps, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Global ScrollView replacement - automatically applies safe area to ALL ScrollViews in the app
// This is the most universal fix - replace all ScrollView imports with this

interface UniversalScrollViewProps extends ScrollViewProps {
  autoSafeArea?: boolean; // Set to false to disable automatic safe area
  additionalPadding?: number;
}

const UniversalScrollView = React.forwardRef<ScrollView, UniversalScrollViewProps>(({
  children,
  autoSafeArea = true,
  additionalPadding = 0,
  contentContainerStyle,
  ...props
}, ref) => {
  const insets = useSafeAreaInsets();

  const safePadding: ViewStyle = autoSafeArea
    ? { paddingBottom: 100 + insets.bottom + additionalPadding }
    : { paddingBottom: additionalPadding };

  return (
    <ScrollView
      ref={ref}
      {...props}
      contentContainerStyle={[safePadding, contentContainerStyle]}
    >
      {children}
    </ScrollView>
  );
});

UniversalScrollView.displayName = 'UniversalScrollView';

// Export the universal ScrollView as the default export
// This allows you to replace: import { ScrollView } from 'react-native'
// With: import { ScrollView } from '../components/UniversalScrollView'
// And all ScrollViews in the app automatically get safe area handling

export { UniversalScrollView as ScrollView };
export default UniversalScrollView;
