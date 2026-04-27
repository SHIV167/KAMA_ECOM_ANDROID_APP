# Firebase Google Auth Setup (Native App Alternative)

## Overview
- You can use **Firebase Auth** instead of directly using Google OAuth via Expo AuthSession.
- Firebase handles token exchange and provides a ready-to-use JWT.
- Works in **Expo Go** and **standalone builds** with minimal configuration.
- You still need to exchange Firebase token with your backend for your app’s session/JWT.

---

## 1) Firebase Project Setup

### A) Create Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click **Add project**
3. Choose a name (e.g., `trendsquickkart-native`)
4. Enable **Google** as a sign-in method:
   - **Authentication** → **Sign-in method** → **Google** → **Enable**
5. In the Google provider, add your app’s **OAuth consent screen details** if prompted.

### B) Get Firebase Config
1. In Firebase Console, go to **Project Settings** (gear icon)
2. Under **Your apps**, click **Web app** (even for native, you’ll use Web config for Expo)
3. Copy the `firebaseConfig` object:
   ```js
   const firebaseConfig = {
     apiKey: "...",
     authDomain: "...",
     projectId: "...",
     storageBucket: "...",
     messagingSenderId: "...",
     appId: "..."
   };
   ```

---

## 2) Expo/Firebase Integration

### A) Required Packages
```bash
npm install firebase @react-native-firebase/app @react-native-firebase/auth
# OR if using Expo managed workflow (Expo Go):
npm install firebase
```

### B) Firebase Config in Native App
Create `src/lib/firebase.ts`:
```ts
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithCredential } from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
```

### C) Environment Variables (native/.env)
```bash
# Firebase Web Config (from Firebase Console → Project Settings → Web app)
EXPO_PUBLIC_FIREBASE_API_KEY=...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=...
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
EXPO_PUBLIC_FIREBASE_APP_ID=...
```

---

## 3) Google Login with Firebase (Expo Go + APK)

### Option 1: Expo Go (managed workflow)
Use `expo-auth-session` with Firebase Web SDK:
```tsx
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { signInWithCredential, GoogleAuthProvider } from 'firebase/auth';
import Constants from 'expo-constants';

const isExpoGo = Constants.appOwnership === 'expo';

const handleGoogleLogin = async () => {
  const redirectUri = AuthSession.makeRedirectUri({ scheme: 'shivayurveda' });
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${process.env.EXPO_PUBLIC_FIREBASE_API_KEY}&` +
    `redirect_uri=${encodeURIComponent(redirectUri)}&` +
    `response_type=token&` +
    `scope=email%20profile&` +
    `state=123`;

  const result = await AuthSession.startAsync({ authUrl, returnUrl: redirectUri });
  if (result.type === 'success') {
    const { id_token } = result.params;
    const credential = GoogleAuthProvider.credential(id_token);
    await signInWithCredential(auth, credential);
    // Now call your backend to exchange Firebase token for your JWT
  }
};
```

### Option 2: Standalone (bare workflow)
Use `@react-native-firebase/auth`:
```tsx
import auth from '@react-native-firebase/auth';

const handleGoogleLogin = async () => {
  try {
    await auth().signInWithGoogle();
    // Firebase handles the flow; get user via auth().currentUser
    // Call your backend to exchange Firebase token for your JWT
  } catch (e) {
    console.error('Google login failed', e);
  }
};
```

---

## 4) Backend: Exchange Firebase Token for Your JWT

### Endpoint Example (server/routes.ts)
```ts
app.post('/api/auth/firebase-google', async (req, res) => {
  const { idToken } = req.body;
  if (!idToken) return res.status(400).json({ message: 'Missing idToken' });

  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    const { email, name, picture } = decodedToken;

    // Find or create user in your DB
    let user = await db.query.users.findFirst({ where: eq(users.email, email) });
    if (!user) {
      user = await db.insert(users).values({
        email,
        name,
        avatar: picture,
        emailVerified: true,
      }).returning();
    }

    // Issue your JWT
    const jwtSecret = process.env.JWT_SECRET;
    const token = jwt.sign({ id: user.id, email }, jwtSecret, { expiresIn: '7d' });

    res.cookie('token', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({ user: { id: user.id, email, name }, token });
  } catch (e) {
    console.error('Firebase token verification failed', e);
    res.status(401).json({ message: 'Invalid Firebase token' });
  }
});
```

### Firebase Admin SDK Setup (server)
```bash
npm install firebase-admin
```
```ts
import admin from 'firebase-admin';
import { readFileSync } from 'fs';
import path from 'path';

const serviceAccount = JSON.parse(
  readFileSync(path.join(__dirname, '../firebase-service-account.json'), 'utf8')
);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});
```

- Get `firebase-service-account.json` from:
  - Firebase Console → Project Settings → Service Accounts → Generate new private key

---

## 5) Firebase vs Expo AuthSession: When to Choose

| Factor | Expo AuthSession (current) | Firebase Auth |
|---------|---------------------------|--------------|
| **Setup complexity** | Medium (client IDs + redirect URIs) | Low (one config) |
| **Expo Go support** | Yes (with Web client + proxy) | Yes (Web SDK) |
| **Standalone APK** | Yes (Android/iOS client IDs) | Yes (native SDK) |
| **Token handling** | You get `idToken`, call backend | Firebase handles token, you still call backend |
| **Future providers** | Add manually per provider | Firebase supports many out of the box |
| **Backend changes** | Minimal (already has Google) | Add Firebase Admin verification endpoint |

---

## 6) Migration Steps (If You Switch to Firebase)

### 1) Add Firebase packages and config
- Install `firebase` (Expo Go) or `@react-native-firebase/app @react-native-firebase/auth` (bare)
- Add Firebase config to `.env`

### 2) Update LoginScreen.tsx
- Replace `expo-auth-session/providers/google` with Firebase login flow
- Keep same UI and Redux dispatch to your backend

### 3) Add backend endpoint
- `/api/auth/firebase-google`
- Verify Firebase token with Admin SDK
- Issue your app’s JWT cookie

### 4) Optional: Keep both flows
- Keep existing Expo AuthSession as fallback
- Add a toggle in UI for testing

---

## 7) Testing Checklist

### Firebase Config
- [ ] Firebase project created and Google sign-in enabled
- [ ] `firebaseConfig` copied to `.env`
- [ ] `firebase-service-account.json` downloaded for backend

### Native App
- [ ] Packages installed and `src/lib/firebase.ts` created
- [ ] LoginScreen uses Firebase login
- [ ] Calls `/api/auth/firebase-google` after Firebase success

### Backend
- [ ] Firebase Admin SDK initialized
- [ ] `/api/auth/firebase-google` endpoint works
- [ ] Returns your JWT cookie

### End-to-End
- [ ] Google login works in Expo Go
- [ ] Google login works in standalone APK
- [ ] User session persists in your app

---

## 8) References

- Firebase Web SDK: https://firebase.google.com/docs/web/setup
- Firebase React Native: https://rnfirebase.io/
- Firebase Admin SDK: https://firebase.google.com/docs/admin/setup
- Expo + Firebase guide: https://docs.expo.dev/guides/using-firebase

---

**End of Firebase Google Auth setup guide**
