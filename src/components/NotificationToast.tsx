import React, { useEffect, useState, useCallback } from 'react';
import { Animated, Pressable, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';

type UserAlert = {
  id: number;
  title: string;
  message: string;
  type?: string;
  is_read?: boolean;
  metadata?: any;
  created_at: string;
};

type AlertsResponse = {
  success: boolean;
  alerts: UserAlert[];
  unreadCount: number;
};

type NotificationToastProps = {
  visible: boolean;
  notification: UserAlert | null;
  onDismiss: () => void;
  onPress?: () => void;
};

function ToastNotification({ visible, notification, onDismiss, onPress }: NotificationToastProps) {
  const [animation] = useState(new Animated.Value(0));

  useEffect(() => {
    if (visible && notification) {
      Animated.sequence([
        Animated.timing(animation, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.delay(5000),
        Animated.timing(animation, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => {
        onDismiss();
      });
    }
  }, [visible, notification]);

  if (!visible || !notification) return null;

  const getNotificationStyle = () => {
    switch (notification.type) {
      case 'success':
        return { bg: '#ecfdf5', border: '#10b981', text: '#065f46', icon: 'checkmark-circle' as const };
      case 'warning':
        return { bg: '#fef3c7', border: '#f59e0b', text: '#92400e', icon: 'warning' as const };
      case 'error':
        return { bg: '#fef2f2', border: '#ef4444', text: '#991b1b', icon: 'close-circle' as const };
      default:
        return { bg: '#eff6ff', border: '#3b82f6', text: '#1e40af', icon: 'information-circle' as const };
    }
  };

  const style = getNotificationStyle();

  const translateY = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [-100, 0],
  });

  const opacity = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <Animated.View
      style={[
        styles.toastContainer,
        {
          transform: [{ translateY }],
          opacity,
          backgroundColor: style.bg,
          borderColor: style.border,
        },
      ]}
    >
      <Pressable
        onPress={() => {
          onDismiss();
          onPress?.();
        }}
        className="flex-row items-center p-4"
      >
        <View
          className="w-10 h-10 rounded-full items-center justify-center"
          style={{ backgroundColor: style.border + '30' }}
        >
          <Ionicons name={style.icon} size={22} color={style.text} />
        </View>
        <View className="flex-1 ml-3">
          <Text className="font-semibold" style={{ color: style.text }}>
            {notification.title}
          </Text>
          <Text className="text-sm mt-0.5" style={{ color: style.text, opacity: 0.8 }}>
            {notification.message.length > 60
              ? notification.message.slice(0, 60) + '...'
              : notification.message}
          </Text>
        </View>
        <Pressable onPress={onDismiss} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="close" size={20} color={style.text} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toastContainer: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    borderRadius: 16,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    zIndex: 1000,
  },
});

// Hook to manage notifications
export function useNotifications() {
  const user = useSelector((s: RootState) => s.auth.user);
  const queryClient = useQueryClient();
  const [currentToast, setCurrentToast] = useState<UserAlert | null>(null);
  const [dismissedIds, setDismissedIds] = useState<Set<number>>(new Set());

  const { data: alertsResp } = useQuery<AlertsResponse>({
    queryKey: ['alerts', user?.id],
    queryFn: async () => apiRequest<AlertsResponse>('GET', '/api/user/alerts'),
    enabled: !!user?.id,
    refetchInterval: 15000,
  });

  const alerts = alertsResp?.alerts || [];
  const unreadAlerts = alerts.filter((a) => !a.is_read && !dismissedIds.has(a.id));

  // Show toast for new unread notifications
  useEffect(() => {
    if (unreadAlerts.length > 0 && !currentToast) {
      const latestUnread = unreadAlerts[0];
      if (latestUnread) {
        setCurrentToast(latestUnread);
      }
    }
  }, [unreadAlerts.length, currentToast]);

  const dismissToast = useCallback(() => {
    if (currentToast) {
      setDismissedIds((prev) => new Set(prev).add(currentToast.id));
      setCurrentToast(null);
    }
  }, [currentToast]);

  const markRead = useCallback(async (alertId: number) => {
    try {
      await apiRequest('PATCH', `/api/user/alerts/${alertId}/read`);
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    } catch (err) {
      console.error('Failed to mark alert as read:', err);
    }
  }, [queryClient]);

  return {
    currentToast,
    dismissToast,
    markRead,
    unreadCount: alertsResp?.unreadCount || 0,
    alerts,
  };
}

export { ToastNotification };
export default ToastNotification;
