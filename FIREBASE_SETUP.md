# Firebase Setup Guide for Native App

## Step 1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Add project" or use existing project
3. Enable Google Analytics (use your existing GA ID: `G-6LF9B4NBP4`)

## Step 2: Add Android App

1. In Firebase Console, click "Add app" → Android
2. Enter package name (from `app.json` or `android/app/build.gradle`)
   - Usually: `com.yourcompany.appname`
3. Download `google-services.json`
4. Place in: `native/google-services.json`

## Step 3: Add iOS App

1. In Firebase Console, click "Add app" → iOS
2. Enter Bundle ID (from `app.json` or Xcode)
   - Usually: `com.yourcompany.appname`
3. Download `GoogleService-Info.plist`
4. Place in: `native/GoogleService-Info.plist`

## Step 4: Update app.json

Add the Firebase config to your `app.json`:

```json
{
  "expo": {
    "android": {
      "googleServicesFile": "./google-services.json"
    },
    "ios": {
      "googleServicesFile": "./GoogleService-Info.plist"
    },
    "plugins": [
      "@react-native-firebase/app",
      "@react-native-firebase/analytics"
    ]
  }
}
```

## Step 5: Rebuild the App

After adding config files, rebuild:

```bash
# For development
npx expo run:android
npx expo run:ios

# For production build
eas build --platform android
eas build --platform ios
```

## File Locations

```
native/
├── google-services.json          # Android Firebase config
├── GoogleService-Info.plist      # iOS Firebase config
├── app.json                      # Expo config
└── app.config.js                 # Dynamic Expo config
```

## Testing Analytics

```typescript
import { trackEvent, trackScreenView } from './src/utils/analytics';

// Track custom event
trackEvent('button_click', { button_name: 'login' });

// Track screen view
trackScreenView('HomeScreen');

// Track purchase
trackPurchase('ORDER_123', 999.00, 'INR');
```

## Testing Maps

```typescript
import MapComponent from './src/components/MapComponent';

<MapComponent
  markers={[
    { id: '1', latitude: 28.6139, longitude: 77.2090, title: 'Delhi' }
  ]}
  onMarkerPress={(marker) => console.log('Selected:', marker)}
/>
```

## Credentials from Admin Dashboard

Your admin dashboard settings are automatically used:

| Setting | Admin Field | Native Usage |
|---------|-------------|--------------|
| Google Analytics | `googleAnalyticsId` | Firebase Analytics |
| Google Maps | `googleMapsApiKey` | react-native-maps |
| Google OAuth | `nativeGoogleAndroidClientId` | Google Sign-In |

## Troubleshooting

### Android: "google-services.json not found"
- Ensure file is in `native/` folder
- Check `app.json` has correct path

### iOS: "GoogleService-Info.plist not found"
- Ensure file is in `native/` folder
- Check `app.json` has correct path
- May need to add via Xcode: Right-click project → Add Files

### Analytics not tracking
- Wait 24 hours for data to appear in Firebase Console
- Enable Debug View: `adb shell setprop debug.firebase.analytics.app <package_name>`

### Maps not loading
- Ensure Google Maps API is enabled in Google Cloud Console
- Check API key restrictions (should allow your app's package name)
