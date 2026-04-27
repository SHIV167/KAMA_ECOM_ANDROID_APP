import React, { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

// Universal Screen Wrapper that applies safe area to all screens
interface UniversalScreenWrapperProps {
  children: ReactNode;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  style?: any;
}

export const UniversalScreenWrapper: React.FC<UniversalScreenWrapperProps> = ({
  children,
  edges = ['top', 'bottom'],
  style
}) => {
  return (
    <SafeAreaView
      edges={edges}
      style={[{ flex: 1, backgroundColor: 'white' }, style]}
    >
      {children}
    </SafeAreaView>
  );
};

// Higher-order component for screens that need safe area wrapping
export function withUniversalSafeArea<P extends object>(
  Component: React.ComponentType<P>,
  edges: ('top' | 'bottom' | 'left' | 'right')[] = ['top', 'bottom']
) {
  return (props: P) => (
    <UniversalScreenWrapper edges={edges}>
      <Component {...props} />
    </UniversalScreenWrapper>
  );
}
