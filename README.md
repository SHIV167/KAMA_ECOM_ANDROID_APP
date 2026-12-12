# KAMA_ECOM_ANDROID_APP

Android e-commerce app for **TRENDSQUICKKART** (Kama Ayurveda), built with **Expo (React Native)**. Features product browsing, cart, checkout with Razorpay, orders, gift cards, appointments, store locator, live chat, voice search, and Firebase analytics/crash reporting.

## Tech Stack

- **Framework:** Expo SDK ~54, React Native 0.81.5, React 19, New Architecture enabled
- **Navigation:** React Navigation 7 (native-stack + bottom-tabs)
- **State:** Redux Toolkit (`authSlice`, `cartSlice`, `giftCardSlice`)
- **Data fetching:** TanStack React Query
- **Styling:** Tailwind CSS via `twrnc` + `tailwindcss`
- **Backend:** MERN API (hosted on Render) via `EXPO_PUBLIC_API_URL`
- **Payments:** Razorpay
- **Auth:** Google Sign-In (`@react-native-google-signin`), email/password, Facebook auth screen
- **Firebase:** `@react-native-firebase` app, analytics, crashlytics (+ Sentry helper)
- **Other:** expo-av, expo-video, expo-notifications, expo-location, react-native-maps, react-native-webview, @react-native-voice (voice search), expo-secure-store

## Project Structure

```
native/
├── App.tsx                  # App entry (providers, navigation)
├── index.ts
├── app.json                 # Expo config (name: TRENDSQUICKKART, scheme: shivayurveda)
├── eas.json                 # EAS Build profiles (preview APK / production AAB)
├── android/                 # Native Android project (prebuild)
├── assets/                  # Icons, splash, images
├── scripts/                 # pre-commit-check.ps1
└── src/
    ├── components/          # Reusable UI (CachedImage, MapComponent, SkeletonLoader, ...)
    ├── hooks/               # useResponsive, useVoiceSearch
    ├── lib/                 # api.ts, token.ts, settings.ts, queryClient.ts, helpers
    ├── navigation/          # RootNavigator, MainTabs, UniversalNavigationWrapper
    ├── screens/             # All app screens (Home, ProductDetails, Cart, Checkout, ...)
    ├── store/               # Redux store + slices
    ├── styles/
    └── utils/               # analytics.ts, pushNotifications.ts
```

## Screens

Home, Categories, Category/Collection Products, Product Details (incl. 3D gallery viewer), Search (voice + text), Cart, Checkout, Razorpay Payment, Thank You, Track Order, Order Details, Login, Register/Forgot/Reset Password, Facebook & Google auth, Account, E-Gift Cards (checkout + payment + thank you), Appointments, Book Appointment, Blogs, Store Locator, Contact, Live Chat, Careers, Spin & Win, NotFound.

## Prerequisites

- Node.js **20.11.0** (matches EAS build config)
- npm
- Android Studio / SDK (for local Android builds) or an Expo dev build
- EAS CLI (`npm i -g eas-cli`) for cloud builds

## Getting Started

```bash
cd native
npm install
cp .env.example .env   # then fill in values (see below)
npm start              # expo start --host lan
```

Scan the QR code with Expo Go / a development build. For a dev build with Firebase:

```bash
npx expo run:android
```

### Environment Variables (`.env`)

| Variable | Description |
|---|---|
| `EXPO_PUBLIC_API_URL` | Backend API base URL (Render prod, LAN IP, or `http://10.0.2.2:5000` for emulator) |
| `EXPO_PUBLIC_API_URL_HOST` | API host, used for deep-link intent filters in `app.json` |
| `EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID` | Google OAuth client ID (Expo) |
| `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | Google OAuth client ID (Android) |
| `EXPO_PROJECT_ID` | Expo project ID |
| `EXPO_PUBLIC_DEEP_LINK_SCHEME` | Deep link scheme (default `shivayurveda`) |

See `.env.example` for commented examples.

## Building

EAS Build is configured in `eas.json`:

```bash
eas build --profile preview      # APK (internal testing)
eas build --profile production   # AAB (Play Store)
```

Both profiles use Node 20.11.0, NDK 26.3.11579264, and point `EXPO_PUBLIC_API_URL` at the production Render backend.

Local APK/AAB can also be produced via `cd android && ./gradlew assembleRelease` (see `android/` prebuild output and existing `*-release` build logs in repo root for reference).

## Deep Links & Auth

- Custom scheme: `shivayurveda://`
- Verified App Link: `https://<EXPO_PUBLIC_API_URL_HOST>/reset-password` (password reset flow)
- `google-services.json` is required at `./google-services.json` for Firebase (see `FIREBASE_SETUP.md`, `FIREBASE_GOOGLE_AUTH_SETUP.md`, `GOOGLE_AND_RESET_LINK_SETUP.md`)

## Scripts

| Command | Description |
|---|---|
| `npm start` | Expo dev server (LAN) |
| `npm run start:clear` | Dev server with cleared cache |
| `npm run start:8082` | Dev server on port 8082 |
| `npm run android` | Same as start (Android) |
| `npm run ios` | `expo run:ios` |
| `npm run web` | Expo web |

## Notes

- `*.zip` archives and local build logs are gitignored / kept out of the repo.
- Prebuilt APK artifacts (`*.apk`) in the repo are release snapshots, not source.
