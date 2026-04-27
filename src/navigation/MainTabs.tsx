import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  ToastAndroid,
  Platform,
  Alert,
  Dimensions,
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
import BlogsScreen from '../screens/BlogsScreen';
import MobileHeader from '../components/MobileHeader';
import { RootState } from '../store';

export type MainTabParamList = {
  Home: undefined;
  Categories: undefined;
  Cart: undefined;
  Account: undefined;
  Blogs: undefined;
};

export const TAB_BAR_HEIGHT = 80;

function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const cartItems = useSelector((s: RootState) => s.cart.items);
  const cartCount = cartItems.reduce((sum, item) => sum + item.qty, 0);
  const { width } = Dimensions.get('window');

  const cartIconAnim = useRef(new Animated.Value(1)).current;

  const tabBarHeight = 65;
  const notchCenterX = width / 2;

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

      {/* 🔥 PERFECT NOTCH BACKGROUND */}
      <View style={styles.tabBarBackground}>
        <Svg width={width} height={90}>
          <Path
            d={`
              M0 0
              H${notchCenterX - 60}
              C${notchCenterX - 30} 0, ${notchCenterX - 30} 45, ${notchCenterX} 45
              C${notchCenterX + 30} 45, ${notchCenterX + 30} 0, ${notchCenterX + 60} 0
              H${width}
              V90
              H0
              Z
            `}
            fill="rgba(144, 50, 50, 1)"
          />
        </Svg>
      </View>

      {/* 🔴 CENTER BUTTON */}
      <Pressable onPress={handleCartPress} style={styles.centerButton}>
        <View style={[styles.redCircle]}>
          <Ionicons name="cart" size={30} color="#fff" />
        </View>

        {cartCount >= 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{cartCount}</Text>
          </View>
        )}
      </Pressable>

      {/* MENU */}
      <View style={styles.tabBar}>
        <TabItem
          label="Home"
          icon="home"
          active={currentRoute === 'Home'}
          onPress={() => navigation.navigate('Home')}
        />
        <TabItem
          label="Categories"
          icon="grid"
          active={currentRoute === 'Categories'}
          onPress={() => navigation.navigate('Categories')}
        />

        <View style={{ width: 70 }} />

        <TabItem
          label="Account"
          icon="person"
          active={currentRoute === 'Account'}
          onPress={() => navigation.navigate('Account')}
        />
        <TabItem
          label="Blogs"
          icon="newspaper"
          active={currentRoute === 'Blogs'}
          onPress={() => navigation.navigate('Blogs')}
        />
      </View>
    </View>
  );
}

/* 🔹 TAB ITEM COMPONENT */
const TabItem = ({ label, icon, active, onPress }: any) => {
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
    outputRange: [0, -10],
  });

  const scale = animatedValue.interpolate({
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

  return (
    <Pressable onPress={onPress} style={styles.tabItem}>
      <Animated.View
        style={[
          styles.iconCircle,
          {
            backgroundColor,
            borderColor,
            transform: [{ translateY }, { scale }],
            elevation: active ? 8 : 0,
          },
        ]}
      >
        <Ionicons
          name={active ? icon : `${icon}-outline`}
          size={20}
          color={active ? '#fff' : '#ffffffff'}
        />
      </Animated.View>
      <Text style={[styles.tabLabel, { color: active ? '#ffffffff' : '#ffffffff' }]}>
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
    height: 90,
  },

  tabBar: {
    flexDirection: 'row',
    height: 65,
    alignItems: 'center',
    justifyContent: 'space-around',
  },

  tabItem: {
    alignItems: 'center',
    flex: 1,
  },

  tabLabel: {
    fontSize: 11,
    marginTop: 4,
  },

  iconCircle: {
    width: 35,
    height: 35,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#ddd',
    alignItems: 'center',
    justifyContent: 'center',
  },

  activeCircle: {
    width: 35,
    height: 35,
    borderRadius: 20,
    backgroundColor: '#ad3132',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    transform: [{ translateY: -10 }],
  },

  centerButton: {
    position: 'absolute',
    top: -27,
    left: '53%',
    transform: [{ translateX: -35 }],
    alignItems: 'center',
    zIndex: 10,
  },

  redCircle: {
    width: 45,
    height: 45,
    borderRadius: 32.5,
    backgroundColor: '#ad3132',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 14,
  },

  badge: {
    position: 'absolute',
    top: -10,
    right: -5,
    backgroundColor: '#000000ff',
    borderRadius: 15,
    paddingHorizontal: 5,
  },

  badgeText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#ffffffff',
  },
});

const Tab = createBottomTabNavigator<MainTabParamList>();

/* 🔹 MAIN TABS */
function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={({ route }: any) => ({
        header: () => <MobileHeader title={route.name} />,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Categories" component={CategoriesScreen} />
      <Tab.Screen name="Cart" component={CartScreen} />
      <Tab.Screen name="Account" component={AccountScreen} />
      <Tab.Screen name="Blogs" component={BlogsScreen} />
    </Tab.Navigator>
  );
}

export default MainTabs;