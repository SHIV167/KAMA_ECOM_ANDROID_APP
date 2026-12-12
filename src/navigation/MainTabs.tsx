import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  ToastAndroid,
  Platform,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import Svg, { Path } from 'react-native-svg';

import HomeScreen from '../screens/HomeScreen';
import CategoriesScreen from '../screens/CategoriesScreen';
import CartScreen from '../screens/CartScreen';
import AccountScreen from '../screens/AccountScreen';
import LiveChatScreen from '../screens/LiveChatScreen';
import BlogsScreen from '../screens/BlogsScreen';
import MobileHeader from '../components/MobileHeader';
import { RootState } from '../store';
import { apiRequest } from '../lib/api';

export type MainTabParamList = {
  Home: undefined;
  Categories: undefined;
  Cart: undefined;
  Account: undefined;
  LiveChat: undefined;
  Blogs: undefined;
};

export const TAB_BAR_HEIGHT = 80;

function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const cartItems = useSelector((s: RootState) => s.cart.items);
  const cartCount = cartItems.reduce((sum, item) => sum + item.qty, 0);
  const { width: screenWidth } = useWindowDimensions();
  const [chatOnline, setChatOnline] = useState(true);

  // Responsive breakpoints
  const isTablet = screenWidth >= 768;
  const isLargeTablet = screenWidth >= 1024;
  const scale = isTablet ? Math.min(screenWidth / 375, 1.3) : screenWidth / 375;

  // Cap visible tab bar width on tablet — keeps icons properly grouped instead
  // of spreading edge-to-edge. The colored background still spans full width.
  const tabBarMaxWidth = isLargeTablet ? 720 : isTablet ? 600 : screenWidth;
  const width = Math.min(screenWidth, tabBarMaxWidth);

  // Responsive dimensions
  const notchWidth = 60 * scale;
  const notchCurve = 30 * scale;
  const notchHeight = 45 * scale;
  const tabBarHeight = 65 * scale;
  const backgroundHeight = 90 * scale;
  const notchCenterX = screenWidth / 2;

  const iconCircleSize = 35 * scale;
  const redCircleSize = 45 * scale;
  const centerGap = 70 * scale;
  const centerButtonOffset = 27 * scale;
  const centerButtonMargin = redCircleSize / 2;

  // Fetch chat business hours to show correct status dot
  useEffect(() => {
    const checkOnline = async () => {
      try {
        const data = await apiRequest<any>('GET', '/api/chat/bot-config', undefined, { auth: false });
        if (data.success && data.config?.businessHours) {
          const bh = data.config.businessHours;
          if (!bh.enabled) { setChatOnline(true); return; }
          const now = new Date();
          const day = now.getDay();
          if (!bh.days.includes(day)) { setChatOnline(false); return; }
          const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
          setChatOnline(currentTime >= bh.start && currentTime <= bh.end);
        }
      } catch {
        setChatOnline(true); // default to online on error
      }
    };
    checkOnline();
    const interval = setInterval(checkOnline, 60000); // recheck every minute
    return () => clearInterval(interval);
  }, []);

  // Blinking dot animation for live chat status
  const blinkAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(blinkAnim, { toValue: 0.3, duration: 800, useNativeDriver: true }),
        Animated.timing(blinkAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [blinkAnim]);

  const cartIconAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(cartIconAnim, {
          toValue: 1.15,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(cartIconAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  const currentRoute = state.routes[state.index].name;

  const handleCartPress = () => {
    if (cartCount > 0) {
      navigation.navigate('Checkout');
    } else {
      if (Platform.OS === 'android') {
        ToastAndroid.show('Cart is empty', ToastAndroid.SHORT);
      } else {
        Alert.alert('Cart Empty', 'Please add products to your cart');
      }
    }
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom || 8 }]}>

      {/* 🔥 PERFECT NOTCH BACKGROUND — full width on all devices */}
      <View style={[styles.tabBarBackground, { height: backgroundHeight }]}>
        <Svg width={screenWidth} height={backgroundHeight}>
          <Path
            d={`
              M0 0
              H${notchCenterX - notchWidth}
              C${notchCenterX - notchCurve} 0, ${notchCenterX - notchCurve} ${notchHeight}, ${notchCenterX} ${notchHeight}
              C${notchCenterX + notchCurve} ${notchHeight}, ${notchCenterX + notchCurve} 0, ${notchCenterX + notchWidth} 0
              H${screenWidth}
              V${backgroundHeight}
              H0
              Z
            `}
            fill="rgba(144, 50, 50, 1)"
          />
        </Svg>
      </View>

      {/* 🔴 CENTER BUTTON */}
      <Pressable onPress={handleCartPress} style={[styles.centerButton, { top: -centerButtonOffset, marginLeft: -centerButtonMargin }]}>
        <View style={[styles.redCircle, { width: redCircleSize, height: redCircleSize, borderRadius: redCircleSize * 0.72 }]}>
          <Ionicons name="cart" size={30 * scale} color="#fff" />
        </View>

        {cartCount >= 0 && (
          <View style={[styles.badge, { top: -10 * scale, right: -5 * scale }]}>
            <Text style={[styles.badgeText, { fontSize: 14 * scale }]}>{cartCount}</Text>
          </View>
        )}
      </Pressable>

      {/* MENU — capped width, centered on tablet for proper alignment */}
      <View
        style={[
          styles.tabBar,
          {
            height: tabBarHeight,
            width,
            alignSelf: 'center',
            paddingHorizontal: isTablet ? 24 : 0,
          },
        ]}
      >
        <TabItem
          label="Home"
          icon="home"
          active={currentRoute === 'Home'}
          onPress={() => navigation.navigate('Home')}
          scale={scale}
        />
        <TabItem
          label="Categories"
          icon="grid"
          active={currentRoute === 'Categories'}
          onPress={() => navigation.navigate('Categories')}
          scale={scale}
        />

        <View style={{ width: centerGap }} />

        <TabItem
          label="Account"
          icon="person"
          active={currentRoute === 'Account'}
          onPress={() => navigation.navigate('Account')}
          scale={scale}
        />
        <TabItem
          label="Chat"
          icon="chatbubble-ellipses"
          active={currentRoute === 'LiveChat'}
          onPress={() => navigation.navigate('LiveChat')}
          statusDot={
            <Animated.View style={{ opacity: blinkAnim }}>
              <View style={[styles.statusDot, { backgroundColor: chatOnline ? '#34d399' : '#ef4444', width: 10 * scale, height: 10 * scale }]} />
            </Animated.View>
          }
          scale={scale}
        />
      </View>
    </View>
  );
}

/* 🔹 TAB ITEM COMPONENT */
const TabItem = ({ label, icon, active, onPress, statusDot, scale = 1 }: any) => {
  const animatedValue = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: active ? 1 : 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [active]);

  const translateY = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10 * scale],
  });

  const scaleAnim = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.1],
  });

  const backgroundColor = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['transparent', '#ad3132'],
  });

  const borderColor = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['#ddd', '#ad3132'],
  });

  const iconCircleSize = 35 * scale;
  const iconSize = 20 * scale;
  const labelFontSize = 11 * scale;

  return (
    <Pressable onPress={onPress} style={styles.tabItem}>
      <Animated.View
        style={[
          styles.iconCircle,
          {
            width: iconCircleSize,
            height: iconCircleSize,
            borderRadius: iconCircleSize / 2,
            backgroundColor,
            borderColor,
            transform: [{ translateY }, { scale: scaleAnim }],
            elevation: active ? 8 : 0,
          },
        ]}
      >
        <Ionicons
          name={active ? icon : `${icon}-outline`}
          size={iconSize}
          color={active ? '#fff' : '#ffffffff'}
        />
        {statusDot && (
          <View style={styles.statusDotWrap}>
            {statusDot}
          </View>
        )}
      </Animated.View>
      <Text style={[styles.tabLabel, { color: active ? '#ffffffff' : '#ffffffff', fontSize: labelFontSize }]}>
        {label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },

  tabBarBackground: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
  },

  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },

  tabItem: {
    alignItems: 'center',
    flex: 1,
  },

  tabLabel: {
    marginTop: 4,
  },

  iconCircle: {
    borderWidth: 2,
    borderColor: '#ddd',
    alignItems: 'center',
    justifyContent: 'center',
  },

  activeCircle: {
    backgroundColor: '#ad3132',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },

  centerButton: {
    position: 'absolute',
    left: '50%',
    alignItems: 'center',
    zIndex: 10,
  },

  redCircle: {
    backgroundColor: '#ad3132',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 14,
  },

  badge: {
    position: 'absolute',
    backgroundColor: '#000000ff',
    borderRadius: 15,
    paddingHorizontal: 5,
  },

  badgeText: {
    fontWeight: 'bold',
    color: '#ffffffff',
  },

  statusDotWrap: {
    position: 'absolute',
    top: -2,
    right: -2,
  },

  statusDot: {
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
});

const Tab = createBottomTabNavigator<MainTabParamList>();

/* 🔹 MAIN TABS */
function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Categories" component={CategoriesScreen} />
      <Tab.Screen name="Cart" component={CartScreen} />
      <Tab.Screen name="Account" component={AccountScreen} />
      <Tab.Screen name="LiveChat" component={LiveChatScreen} />
      <Tab.Screen name="Blogs" component={BlogsScreen} />
    </Tab.Navigator>
  );
}

export default MainTabs;