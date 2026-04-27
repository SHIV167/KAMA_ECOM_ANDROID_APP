# Google OAuth & Password Reset Deep Link Setup (Native App)

## Overview
- Native app uses **Expo AuthSession** for Google login.
- Expo Go uses **Web Client ID + proxy redirect**.
- Standalone APK uses **Android/iOS Client IDs + custom scheme redirect**.
- Password reset emails include a native deep link (`shivayurveda://reset-password?token=...`).

---

## 1) Environment Variables (native/.env)

```bash
# Required for Google login (Expo Go)
EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID=your-web-client-id.apps.googleusercontent.com

# Required for Google login (Standalone APK)
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=your-android-client-id.apps.googleusercontent.com
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=your-ios-client-id.apps.googleusercontent.com

# Required for API calls
EXPO_PUBLIC_API_URL=https://mern-native-ecom-2026-reduxtoolkit-vjqd.onrender.com
```

### Where to find these values
- **Web Client ID**: Google Cloud Console → Credentials → OAuth 2.0 Client IDs → **Web application**
- **Android Client ID**: Google Cloud Console → Credentials → OAuth 2.0 Client IDs → **Android**
- **iOS Client ID**: Google Cloud Console → Credentials → OAuth 2.0 Client IDs → **iOS** (if you build for iOS later)

---

## 2) Google Cloud Console Configuration

### A) Web OAuth Client (for Expo Go)
- **Authorized redirect URIs**:
  ```
  https://auth.expo.io/@shivjhapersonal/trendsquickkart
  ```
- **Purpose**: Allows Expo Go proxy redirects during Google login.

### B) Android OAuth Client (for Standalone APK)
- **Package name**:
  ```
  com.shivayurveda.nativeapp
  ```
- **SHA-1 certificate fingerprint** (current EAS default keystore):
  ```
  1C:59:19:46:D4:9C:1B:F3:36:FF:76:19:79:64:77:7F:98:EB:21:F4
  ```
- **Purpose**: Allows custom scheme redirects (`shivayurveda://...`) from the native app.

### C) iOS OAuth Client (if you build for iOS)
- **Bundle ID**:
  ```
  com.shivayurveda.nativeapp
  ```
- **Purpose**: iOS native Google login (future).

---

## 3) Native App Deep Linking (Password Reset)

### Scheme
- Native app registers scheme: `shivayurveda`

### Deep Link Format
```
shivayurveda://reset-password?token=<JWT_TOKEN_HERE>
```

### NavigationContainer Linking Config
```tsx
// App.tsx
<NavigationContainer
  linking={{
    prefixes: [Linking.createURL('/'), 'shivayurveda://'],
    config: {
      screens: {
        ResetPassword: {
          path: 'reset-password',
          parse: {
            token: (token: string) => String(token),
          },
        },
      },
    },
  }}
>
```

### Backend Email Template (server/routes.ts)
- When `client: 'native'` is sent to `/api/auth/forgot-password`, the backend generates:
  ```
  shivayurveda://reset-password?token=...
  ```
- Email includes both **HTML** and **plain-text** versions for compatibility.

---

## 4) How the Native Google Login Flow Works

### Expo Go (Development)
- Uses **Web Client ID**.
- Redirects via **Expo proxy**: `https://auth.expo.io/...`
- Returns to app with `idToken`.

### Standalone APK (Production)
- Uses **Android Client ID**.
- Redirects via **custom scheme**: `shivayurveda://...`
- Returns to app with `idToken`.

### Code Summary (LoginScreen.tsx)
```tsx
const isExpoGo = Constants.appOwnership === 'expo';
const redirectUri = AuthSession.makeRedirectUri({
  scheme: 'shivayurveda',
});

const [googleReq, googleResp, promptGoogle] = Google.useAuthRequest({
  webClientId: isExpoGo ? googleExpoClientId : undefined,
  androidClientId: !isExpoGo ? googleAndroidClientId : undefined,
  iosClientId: !isExpoGo ? googleIosClientId : undefined,
  redirectUri,
});

// On button press
await (promptGoogle as any)({ useProxy: isExpoGo });
```

---

## 5) EAS Build & Keystore Notes

### Current Default Keystore (used for builds)
- **SHA-1**: `1C:59:19:46:D4:9C:1B:F3:36:FF:76:19:79:64:77:7F:98:EB:21:F4`
- **Package**: `com.shivayurveda.nativeapp`

### Build Commands
```bash
# Preview APK (quick testing)
npx eas build -p android --profile preview

# Production build (store-like)
npx eas build -p android --profile production
```

### If you ever regenerate keystore
- You **must** update the SHA-1 in Google Cloud Console under the Android OAuth client.
- Otherwise, APK Google login will fail.

---

## 6) Testing Checklist

### After Google Console setup
- [ ] Web OAuth client has Expo Go redirect URI
- [ ] Android OAuth client has package + SHA-1
- [ ] Wait a few minutes for Google to propagate changes

### After EAS build
- [ ] Install APK on Android device
- [ ] Google login opens system browser and returns to app
- [ ] No “Custom scheme URIs not allowed for WEB client type” error
- [ ] Forgot password email link is clickable and opens app to ResetPassword screen
- [ ] ResetPassword screen auto-fills token from deep link

---

## 7) Troubleshooting

### Google login fails in APK
- Verify SHA-1 in Android OAuth client matches the **current default EAS keystore**.
- Ensure you are not using the Web Client ID in APK builds.

### Google login fails in Expo Go
- Verify Web OAuth client has the exact proxy redirect URI.
- Ensure `EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID` is set in `.env`.

### Reset password deep link does not open app
- Ensure `NavigationContainer` linking config includes `shivayurveda://` prefix and `reset-password` path.
- On Android 12+, deep links may require user confirmation after install.

### Email link not clickable
- Ensure backend sends both HTML and plain-text versions.
- Test in Gmail and other email clients.

---

## 8) References

- Expo AuthSession Google provider: https://docs.expo.dev/versions/latest/sdk/auth-session/#googlesignin
- EAS credentials and keystore: https://docs.expo.dev/build-reference/credentials
- React Navigation deep linking: https://reactnavigation.org/docs/linking

---

**End of setup guide**
