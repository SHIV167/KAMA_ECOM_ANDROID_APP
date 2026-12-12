import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { apiRequest } from '../lib/api';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    // Newer expo-notifications types require banner/list flags
    shouldShowBanner: true,
    shouldShowList: true,
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export type PushToken = string | null;

/**
 * Register for Expo Push Notifications
 * Returns the Expo Push Token if successful
 */
export async function registerForPushNotificationsAsync(): Promise<PushToken> {
  let token: PushToken = null;

  // Check if running on a physical device
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  // Request permissions if not already granted
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  // Exit if permissions not granted
  if (finalStatus !== 'granted') {
    console.log('[Push] Push notification permission denied');
    return null;
  }

  // Get the token
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#ad3132',
      });
    }

    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: Constants.expoConfig?.extra?.eas?.projectId,
    });
    
    token = tokenData.data;
    console.log('[Push] Expo Push Token:', token);
    
    // Send token to backend for storage
    await sendPushTokenToBackend(token);
    
    return token;
  } catch (error) {
    console.error('[Push] Error getting push token:', error);
    return null;
  }
}

/**
 * Send push token to backend to associate with user
 */
async function sendPushTokenToBackend(token: string): Promise<void> {
  try {
    await apiRequest('POST', '/api/user/push-token', { pushToken: token });
    console.log('[Push] Token sent to backend successfully');
  } catch (error) {
    console.error('[Push] Failed to send token to backend:', error);
  }
}

/**
 * Handle incoming push notifications
 */
export function setupNotificationHandlers(
  onNotification: (notification: Notifications.Notification) => void,
  onResponse: (response: Notifications.NotificationResponse) => void
) {
  // Handle notifications received while app is foregrounded
  const foregroundSubscription = Notifications.addNotificationReceivedListener(onNotification);

  // Handle user tapping on notification
  const responseSubscription = Notifications.addNotificationResponseReceivedListener(onResponse);

  return () => {
    foregroundSubscription.remove();
    responseSubscription.remove();
  };
}

/**
 * Get the badge count
 */
export async function getBadgeCount(): Promise<number> {
  return await Notifications.getBadgeCountAsync();
}

/**
 * Set the badge count
 */
export async function setBadgeCount(count: number): Promise<void> {
  await Notifications.setBadgeCountAsync(count);
}

/**
 * Clear all notifications
 */
export async function clearAllNotifications(): Promise<void> {
  await Notifications.dismissAllNotificationsAsync();
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.setBadgeCountAsync(0);
}

/**
 * Schedule a local notification
 */
export async function scheduleLocalNotification(
  title: string,
  body: string,
  data?: any,
  seconds: number = 1
): Promise<string | null> {
  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: data || {},
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
      },
    });
    return id;
  } catch (error) {
    console.error('[Push] Error scheduling notification:', error);
    return null;
  }
}

export default {
  registerForPushNotificationsAsync,
  setupNotificationHandlers,
  getBadgeCount,
  setBadgeCount,
  clearAllNotifications,
  scheduleLocalNotification,
};
