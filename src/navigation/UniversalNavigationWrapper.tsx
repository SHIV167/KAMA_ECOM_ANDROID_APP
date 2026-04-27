import React from 'react';
import { UniversalScreenWrapper } from '../components/UniversalScreenWrapper';

// Universal Navigation Wrapper - automatically wraps all screens with safe area handling
// This eliminates the need to manually wrap each screen component

interface UniversalNavigationWrapperProps {
  children: React.ReactNode;
  screenName?: string;
}

// Custom screen options for different screen types
const getScreenEdges = (screenName?: string): ('top' | 'bottom' | 'left' | 'right')[] => {
  // Different screens might need different safe area handling
  const fullScreen = ['Home', 'Categories', 'Collections', 'Account', 'Blogs'];

  if (fullScreen.includes(screenName || '')) {
    return ['top', 'bottom'];
  }

  // Modal screens might only need top safe area
  return ['top'];
};

export const UniversalNavigationWrapper: React.FC<UniversalNavigationWrapperProps> = ({
  children,
  screenName
}) => {
  const edges = getScreenEdges(screenName);

  return (
    <UniversalScreenWrapper edges={edges}>
      {children}
    </UniversalScreenWrapper>
  );
};

// HOC for wrapping screen components universally
export function withUniversalNavigation<P extends object>(
  Component: React.ComponentType<P>,
  screenName?: string
) {
  return (props: P) => (
    <UniversalNavigationWrapper screenName={screenName}>
      <Component {...props} />
    </UniversalNavigationWrapper>
  );
}

// For manual wrapping of screens that need custom behavior
export const wrapScreenWithSafeArea = <P extends object>(
  Component: React.ComponentType<P>,
  options: {
    edges?: ('top' | 'bottom' | 'left' | 'right')[];
    screenName?: string;
  } = {}
) => {
  return (props: P) => (
    <UniversalScreenWrapper edges={options.edges || ['top', 'bottom']}>
      <Component {...props} />
    </UniversalScreenWrapper>
  );
};
