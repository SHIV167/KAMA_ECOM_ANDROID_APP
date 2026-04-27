import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Modal, Pressable, View } from 'react-native';

export default function SlideOver({
  open,
  onClose,
  children,
  width = 320,
  side = 'right',
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  width?: number;
  side?: 'left' | 'right';
}) {
  const translateX = useRef(new Animated.Value(width)).current;

  const animConfig = useMemo(
    () => ({
      duration: 220,
      useNativeDriver: true as const,
    }),
    []
  );

  useEffect(() => {
    if (open) {
      translateX.setValue(width);
      Animated.timing(translateX, { toValue: 0, ...animConfig }).start();
      return;
    }

    Animated.timing(translateX, { toValue: width, ...animConfig }).start();
  }, [open, width, translateX, animConfig]);

  if (!open) return null;

  return (
    <Modal transparent visible={open} animationType="none" onRequestClose={onClose}>
      <View className="flex-1">
        <Pressable className="flex-1 bg-black/30" onPress={onClose} />
        <Animated.View
          style={{
            position: 'absolute',
            top: 0,
            right: side === 'right' ? 0 : undefined,
            left: side === 'left' ? 0 : undefined,
            height: '100%',
            width,
            transform: [{ translateX: side === 'right' ? translateX : Animated.multiply(translateX, -1) }],
          }}
        >
          <View className="flex-1 bg-white">{children}</View>
        </Animated.View>
      </View>
    </Modal>
  );
}
