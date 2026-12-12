import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Modal,
  Pressable,
  Text,
  View,
  Clipboard,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');

interface DiscountModalProps {
  visible: boolean;
  onClose: () => void;
  couponCode?: string;
}

const WELCOME_COUPON_CODE = 'WELCOME10';

// Optional haptics - will silently fail if not available
const triggerHaptic = async (type: 'success' | 'light') => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Haptics = require('expo-haptics') as any;
    if (type === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Haptics not available, silently ignore
  }
};

export default function DiscountModal({ visible, onClose, couponCode = WELCOME_COUPON_CODE }: DiscountModalProps) {
  const scaleAnim = useRef(new Animated.Value(0.3)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const bounceAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      // Trigger haptic feedback
      if (Platform.OS !== 'web') {
        triggerHaptic('success');
      }

      // Animate in
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 4,
          tension: 100,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.loop(
          Animated.sequence([
            Animated.timing(bounceAnim, {
              toValue: 1,
              duration: 1000,
              useNativeDriver: true,
            }),
            Animated.timing(bounceAnim, {
              toValue: 0,
              duration: 1000,
              useNativeDriver: true,
            }),
          ]),
        ),
      ]).start();
    } else {
      scaleAnim.setValue(0.3);
      opacityAnim.setValue(0);
      bounceAnim.setValue(0);
    }
  }, [visible]);

  const handleCopyCode = () => {
    Clipboard.setString(couponCode);
    if (Platform.OS !== 'web') {
      triggerHaptic('success');
    }
    Alert.alert('Copied!', `Coupon code ${couponCode} copied to clipboard.`);
  };

  const handleClose = () => {
    if (Platform.OS !== 'web') {
      triggerHaptic('light');
    }
    onClose();
  };

  const bounceTranslate = bounceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -15],
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0, 0, 0, 0.6)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
        }}
      >
        <Animated.View
          style={{
            backgroundColor: '#fff',
            borderRadius: 24,
            overflow: 'hidden',
            maxWidth: 360,
            width: '100%',
            transform: [{ scale: scaleAnim }],
            opacity: opacityAnim,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.3,
            shadowRadius: 20,
            elevation: 20,
          }}
        >
          {/* Close Button */}
          <Pressable
            onPress={handleClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              zIndex: 10,
              backgroundColor: 'rgba(0,0,0,0.1)',
              borderRadius: 15,
              width: 30,
              height: 30,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="close" size={20} color="#666" />
          </Pressable>

          {/* Gift Icon Section */}
          <View
            style={{
              backgroundColor: '#22c55e',
              paddingVertical: 30,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Animated.View
              style={{
                transform: [{ translateY: bounceTranslate }],
              }}
            >
              <Ionicons name="gift" size={80} color="#fff" />
            </Animated.View>
          </View>

          {/* Content Section */}
          <View style={{ padding: 24, alignItems: 'center' }}>
            <Text style={{ fontSize: 18, fontWeight: '600', color: '#374151', marginBottom: 8, textAlign: 'center' }}>
              Welcome! Get
            </Text>
            <Text style={{ fontSize: 36, fontWeight: 'bold', color: '#22c55e', marginBottom: 4 }}>
              10% OFF
            </Text>
            <Text style={{ fontSize: 16, color: '#6b7280', marginBottom: 20 }}>
              your first order
            </Text>

            {/* Coupon Code Box */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                borderWidth: 2,
                borderColor: '#22c55e',
                borderStyle: 'dashed',
                borderRadius: 12,
                overflow: 'hidden',
                marginBottom: 20,
              }}
            >
              <View
                style={{
                  paddingHorizontal: 20,
                  paddingVertical: 12,
                  alignItems: 'center',
                  backgroundColor: '#f0fdf4',
                }}
              >
                <Text style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase' }}>
                  Use Code
                </Text>
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: 'bold',
                    color: '#22c55e',
                    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
                  }}
                >
                  {couponCode}
                </Text>
              </View>
              <Pressable
                onPress={handleCopyCode}
                style={{
                  backgroundColor: '#22c55e',
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="copy" size={20} color="#fff" />
              </Pressable>
            </View>

            {/* CTA Button */}
            <Pressable
              onPress={handleClose}
              style={{
                backgroundColor: '#22c55e',
                borderRadius: 12,
                paddingVertical: 14,
                paddingHorizontal: 40,
                width: '100%',
                alignItems: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>
                Start Shopping
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
