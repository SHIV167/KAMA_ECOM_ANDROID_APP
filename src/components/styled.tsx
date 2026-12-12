import React from 'react';
import {
  View as RNView,
  Text as RNText,
  TextInput as RNTextInput,
  ScrollView as RNScrollView,
  Image as RNImage,
  Pressable as RNPressable,
  FlatList as RNFlatList,
  TouchableOpacity as RNTouchableOpacity,
  TouchableHighlight as RNTouchableHighlight,
  ActivityIndicator as RNActivityIndicator,
  Modal as RNModal,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TextStyle,
  ImageStyle,
} from 'react-native';
import tw from './tw';

type ClassNameProp = { className?: string };
type ViewProps = React.ComponentProps<typeof RNView> & ClassNameProp;
type TextProps = React.ComponentProps<typeof RNText> & ClassNameProp;
type TextInputProps = React.ComponentProps<typeof RNTextInput> & ClassNameProp;
type ScrollViewProps = React.ComponentProps<typeof RNScrollView> & ClassNameProp;
type ImageProps = React.ComponentProps<typeof RNImage> & ClassNameProp;
type PressableProps = React.ComponentProps<typeof RNPressable> & ClassNameProp;
type TouchableOpacityProps = React.ComponentProps<typeof RNTouchableOpacity> & ClassNameProp;
type TouchableHighlightProps = React.ComponentProps<typeof RNTouchableHighlight> & ClassNameProp;
type ActivityIndicatorProps = React.ComponentProps<typeof RNActivityIndicator> & ClassNameProp;
type ModalProps = React.ComponentProps<typeof RNModal> & ClassNameProp;

// Helper to convert className to style
function getStyleFromClassName(className?: string): StyleProp<ViewStyle | TextStyle | ImageStyle> {
  if (!className) return undefined;
  const styles = className.split(' ').filter(Boolean).map(cls => {
    try {
      return tw.style(cls);
    } catch {
      return undefined;
    }
  }).filter(Boolean);
  
  if (styles.length === 0) return undefined;
  return StyleSheet.flatten(styles as any);
}

// Styled components that support className
export function View(props: ViewProps) {
  const { className, style, ...rest } = props;
  const classNameStyle = getStyleFromClassName(className);
  return <RNView style={[classNameStyle as any, style as any]} {...rest} />;
}

export function Text(props: TextProps) {
  const { className, style, ...rest } = props;
  const classNameStyle = getStyleFromClassName(className);
  return <RNText style={[classNameStyle as any, style as any]} {...rest} />;
}

export function TextInput(props: TextInputProps) {
  const { className, style, ...rest } = props;
  const classNameStyle = getStyleFromClassName(className);
  return <RNTextInput style={[classNameStyle as any, style as any]} {...rest} />;
}

export function ScrollView(props: ScrollViewProps) {
  const { className, style, ...rest } = props;
  const classNameStyle = getStyleFromClassName(className);
  return <RNScrollView style={[classNameStyle as any, style as any]} {...rest} />;
}

export function Image(props: ImageProps) {
  const { className, style, ...rest } = props;
  const classNameStyle = getStyleFromClassName(className);
  return <RNImage style={[classNameStyle as any, style as any]} {...rest} />;
}

export function Pressable(props: PressableProps) {
  const { className, style, ...rest } = props;
  const classNameStyle = getStyleFromClassName(className);
  if (typeof style === 'function') {
    return (
      <RNPressable
        style={(state) => [classNameStyle as any, style(state) as any]}
        {...rest}
      />
    );
  }
  return <RNPressable style={[classNameStyle as any, style as any]} {...rest} />;
}

export function TouchableOpacity(props: TouchableOpacityProps) {
  const { className, style, ...rest } = props;
  const classNameStyle = getStyleFromClassName(className);
  return <RNTouchableOpacity style={[classNameStyle as any, style as any]} {...rest} />;
}

export function TouchableHighlight(props: TouchableHighlightProps) {
  const { className, style, ...rest } = props;
  const classNameStyle = getStyleFromClassName(className);
  return <RNTouchableHighlight style={[classNameStyle as any, style as any]} {...rest} />;
}

export function ActivityIndicator(props: ActivityIndicatorProps) {
  const { className, style, ...rest } = props;
  const classNameStyle = getStyleFromClassName(className);
  return <RNActivityIndicator style={[classNameStyle as any, style as any]} {...rest} />;
}

export function Modal(props: ModalProps) {
  const { className, style, ...rest } = props;
  const classNameStyle = getStyleFromClassName(className);
  return <RNModal style={[classNameStyle as any, style as any]} {...rest} />;
}

// FlatList with className support
type FlatListProps<T> = React.ComponentProps<typeof RNFlatList<T>> & ClassNameProp;
export function FlatList<T>(props: FlatListProps<T>) {
  const { className, style, ...rest } = props;
  const classNameStyle = getStyleFromClassName(className);
  return <RNFlatList style={[classNameStyle as any, style as any]} {...rest} />;
}

// Export other components from react-native
export {
  Animated,
  Dimensions,
  Easing,
  Keyboard,
  Platform,
  StatusBar,
  StyleSheet,
  TouchableWithoutFeedback,
  PanResponder,
  Linking,
  Alert,
} from 'react-native';

export default tw;
