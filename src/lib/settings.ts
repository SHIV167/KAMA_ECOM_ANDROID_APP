import { ApiError, apiRequest } from './api';

export interface AppSettings {
  // Google Suite
  googleClientId?: string;
  googleClientSecret?: string;
  googleAnalyticsId?: string;
  googleTagManagerId?: string;
  googleMapsApiKey?: string;
  googleRecaptchaSiteKey?: string;
  googleRecaptchaSecretKey?: string;
  
  // Facebook Suite
  facebookAppId?: string;
  facebookAppSecret?: string;
  facebookPixelId?: string;
  
  // Email/SMTP Configuration
  emailEnabled?: boolean;
  smtpHost?: string;
  smtpPort?: string;
  smtpUser?: string;
  smtpPassword?: string;
  smtpSecure?: boolean;
  smtpFromEmail?: string;
  smtpFromName?: string;
  
  // SMS Gateway Configuration
  smsEnabled?: boolean;
  smsProvider?: 'fast2sms' | 'twilio' | 'msg91' | 'textlocal';
  smsApiKey?: string;
  smsApiSecret?: string;
  smsSenderId?: string;
  smsSenderPhone?: string;
  
  // Push Notifications
  pushNotificationsEnabled?: boolean;
  pushEnabled?: boolean;
  vapidPublicKey?: string;
  vapidPrivateKey?: string;
  webPushPublicKey?: string;
  webPushPrivateKey?: string;
  
  // Site Settings
  siteName?: string;
  siteUrl?: string;
  
  // Native App Configuration
  nativeGoogleAndroidClientId?: string;
  nativeGoogleIosClientId?: string;
  nativeExpoProjectId?: string;
  nativeDeepLinkScheme?: string;
  nativePushNotificationsEnabled?: boolean;
  
  // Other settings
  [key: string]: any;
}

let cachedSettings: AppSettings | null = null;
let settingsFetchPromise: Promise<AppSettings> | null = null;

/**
 * Fetch app settings from backend
 * Settings are managed via admin dashboard at /admin/settings
 */
export async function fetchSettings(): Promise<AppSettings> {
  // Return cached settings if available
  if (cachedSettings) {
    return cachedSettings;
  }
  
  // Return existing promise if fetch is in progress
  if (settingsFetchPromise) {
    return settingsFetchPromise;
  }
  
  settingsFetchPromise = (async () => {
    try {
      const settings = await apiRequest<AppSettings>('GET', '/api/admin/settings', undefined, { auth: false });
      cachedSettings = settings;
      return settings;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      const status = error instanceof ApiError ? error.status : undefined;
      if (status !== 401 && status !== 403 && !/not authenticated/i.test(msg)) {
        console.error('[Settings] Failed to fetch settings:', error);
      }
      // Return empty settings object on error
      return {};
    } finally {
      settingsFetchPromise = null;
    }
  })();
  
  return settingsFetchPromise;
}

/**
 * Get cached settings without fetching
 */
export function getSettings(): AppSettings | null {
  return cachedSettings;
}

/**
 * Clear cached settings (call when settings might have changed)
 */
export function clearSettingsCache(): void {
  cachedSettings = null;
}

/**
 * Check if Google OAuth is configured
 */
export function isGoogleOAuthConfigured(settings: AppSettings | null): boolean {
  return !!(settings?.googleClientId);
}

/**
 * Check if Facebook OAuth is configured
 */
export function isFacebookOAuthConfigured(settings: AppSettings | null): boolean {
  return !!(settings?.facebookAppId);
}

/**
 * Check if push notifications are enabled
 */
export function isPushNotificationsEnabled(settings: AppSettings | null): boolean {
  return !!(settings?.pushNotificationsEnabled || settings?.pushEnabled);
}

/**
 * Check if SMS is enabled
 */
export function isSMSEnabled(settings: AppSettings | null): boolean {
  return !!(settings?.smsEnabled);
}

/**
 * Check if email is enabled
 */
export function isEmailEnabled(settings: AppSettings | null): boolean {
  return !!(settings?.emailEnabled);
}

export default {
  fetchSettings,
  getSettings,
  clearSettingsCache,
  isGoogleOAuthConfigured,
  isFacebookOAuthConfigured,
  isPushNotificationsEnabled,
  isSMSEnabled,
  isEmailEnabled,
};
