import React, { ReactNode } from 'react';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollView, ScrollViewProps, ViewStyle } from 'react-native';

interface UniversalSafeScrollViewProps extends ScrollViewProps {
  children: ReactNode;
  additionalPadding?: number;
  disableSafeArea?: boolean;
}

export const UniversalSafeScrollView: React.FC<UniversalSafeScrollViewProps> = ({
  children,
  additionalPadding = 0,
  disableSafeArea = false,
  contentContainerStyle,
  ...props
}) => {
  const insets = useSafeAreaInsets();

  const safePadding: ViewStyle = disableSafeArea
    ? { paddingBottom: additionalPadding }
    : { paddingBottom: 100 + insets.bottom + additionalPadding };

  return (
    <ScrollView
      {...props}
      contentContainerStyle={[safePadding, contentContainerStyle]}
    >
      {children}
    </ScrollView>
  );
};

// Universal SafeAreaProvider wrapper for the entire app
interface AppSafeAreaProviderProps {
  children: ReactNode;
}

export const AppSafeAreaProvider: React.FC<AppSafeAreaProviderProps> = ({ children }) => {
  return (
    <SafeAreaProvider>
      {children}
    </SafeAreaProvider>
  );
};
