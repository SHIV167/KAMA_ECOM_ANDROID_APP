# Social Login Setup Guide

This guide explains how to configure Google and Facebook social login for the native Android app.

## Prerequisites

- Google Cloud Console access
- Facebook Developer account
- Access to app signing certificates (debug and release)

---

## Google Sign-In Setup

### Step 1: Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or use existing project `dukan-e99f0`
3. Note your **Project ID** and **Project Number**

### Step 2: Configure OAuth Consent Screen

1. Navigate to **APIs & Services → OAuth consent screen**
2. Choose **External** user type
3. Fill in required fields:
   - App name: `SHIV AYURVEDA` (or your app name)
   - Support email
   - Developer contact email
4. Add scopes: `email`, `profile`
5. Add test users if in testing mode

### Step 3: Create OAuth 2.0 Client IDs

1. Navigate to **APIs & Services → Credentials**
2. Click **Create Credentials → OAuth client ID**

#### Web Client (Required for Backend)

1. Application type: **Web application**
2. Name: `Web Client`
3. Authorized JavaScript origins: Add your API URL
   - `https://mern-native-ecom-2026-reduxtoolkit-vjqd.onrender.com`
4. Note the **Client ID** (this is your `webClientId`)

#### Android Client (Required)

1. Application type: **Android**
2. Name: `Android Client`
3. Package name: `com.shivayurveda.nativeapp`
4. **SHA-1 certificate fingerprint**: See below for how to get this

### Step 4: Get SHA-1 Certificate Fingerprint

#### Debug Keystore

```powershell
# Windows PowerShell
keytool -list -v -keystore "$env:USERPROFILE\.android\debug.keystore" -alias androiddebugkey -storepass android -keypass android
```

If debug keystore doesn't exist, create it:
```powershell
keytool -genkey -v -keystore "$env:USERPROFILE\.android\debug.keystore" -alias androiddebugkey -storepass android -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
```

#### Release Keystore

```powershell
keytool -list -v -keystore path\to\your-release-key.keystore -alias your-alias -storepass your-password -keypass your-password
```

**Current Debug SHA-1:**
```
5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25
```

**Previous SHA-1 (if needed):**
```
3D:C6:13:8D:CC:43:84:37:52:D0:45:76:7D:AA:53:3F:D5:AB:8D:4F
```

### Step 5: Add SHA-1 to Google Cloud Console

1. Edit the **Android OAuth client ID** created in Step 3
2. Add the SHA-1 fingerprint
3. Save

### Step 6: Configure App

Add to `native/.env`:
```env
EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID=your-web-client-id.apps.googleusercontent.com
```

The app automatically uses this `webClientId` for Google Sign-In configuration.

---

## Facebook Login Setup

### Step 1: Create Facebook App

1. Go to [Facebook Developer Console](https://developers.facebook.com/)
2. Create a new app
3. Choose **Consumer** app type
4. Note your **App ID** and **App Secret**

### Step 2: Add Facebook Login

1. In your app dashboard, click **Add Product**
2. Select **Facebook Login**
3. Choose **Android** platform

### Step 3: Configure Android Settings

1. Package name: `com.shivayurveda.nativeapp`
2. Class name: `com.shivayurveda.nativeapp.MainActivity`
3. Add your **Key Hashes** (see below)

### Step 4: Get Key Hash

#### Debug Key Hash

Using PowerShell (OpenSSL not required):
```powershell
# Export certificate
keytool -exportcert -alias androiddebugkey -keystore "$env:USERPROFILE\.android\debug.keystore" -storepass android -file cert.cer

# Convert to Facebook key hash
$cert = [System.IO.File]::ReadAllBytes("cert.cer"); $sha1 = [System.Security.Cryptography.SHA1]::Create(); $hash = $sha1.ComputeHash($cert); $keyHash = [Convert]::ToBase64String($hash); Write-Host "Facebook Key Hash: $keyHash"
```

**Current Debug Key Hash:**
```
PcYTjcxDhDdS0EV2fapTP9WrjU8=
```

#### Release Key Hash
```powershell
keytool -exportcert -alias your-release-alias -keystore path\to\release.keystore -storepass your-password | openssl sha1 -binary | openssl base64
```

### Step 5: Configure Backend

Add to your backend `.env`:
```env
FACEBOOK_APP_ID=your-facebook-app-id
FACEBOOK_APP_SECRET=your-facebook-app-secret
```

### Step 6: Add Facebook App ID to Settings API

Update your settings endpoint to return:
```json
{
  "facebookAppId": "your-facebook-app-id"
}
```

---

## Environment Variables Summary

### Native App (`native/.env`)

```env
# API URL
EXPO_PUBLIC_API_URL=https://your-api-url.com

# Google Sign-In
EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID=your-web-client-id.apps.googleusercontent.com

# Deep Link Scheme
EXPO_PUBLIC_DEEP_LINK_SCHEME=shivayurveda
```

### Backend

```env
# Google OAuth
GOOGLE_CLIENT_ID=your-web-client-id.apps.googleusercontent.com

# Facebook OAuth
FACEBOOK_APP_ID=your-facebook-app-id
FACEBOOK_APP_SECRET=your-facebook-app-secret
```

---

## Google Services Configuration

### google-services.json

Place this file at `native/google-services.json`:

```json
{
  "project_info": {
    "project_number": "your-project-number",
    "project_id": "your-project-id",
    "storage_bucket": "your-project-id.appspot.com"
  },
  "client": [
    {
      "client_info": {
        "mobilesdk_app_id": "1:your-project-number:android:your-app-id",
        "android_client_info": {
          "package_name": "com.shivayurveda.nativeapp"
        }
      },
      "oauth_client": [
        {
          "client_id": "your-web-client-id.apps.googleusercontent.com",
          "client_type": 3
        }
      ],
      "api_key": [
        {
          "current_key": "your-api-key"
        }
      ]
    }
  ],
  "configuration_version": "1"
}
```

Download this file from:
1. Google Cloud Console → Firebase Console
2. Project Settings → Your Apps → Android App
3. Download `google-services.json`

---

## Troubleshooting

### Google Sign-In Shows "Developer Config" Error

**Cause:** Invalid or missing OAuth client configuration

**Solution:**
1. Ensure only `webClientId` is used in `GoogleSignin.configure()`
2. Verify SHA-1 fingerprint is added to Google Cloud Console
3. Ensure package name matches exactly: `com.shivayurveda.nativeapp`
4. Rebuild and reinstall the APK

### Google Sign-In Returns Error 10 (DEVELOPER_ERROR)

**Cause:** SHA-1 fingerprint mismatch between APK and Google Cloud Console

**Solution:**
1. Get your APK's actual SHA-1:
   ```powershell
   keytool -list -v -keystore e:\WINDSURF_PRODUCTION_2025\ECOMMERCE_KAMA_MERN_2025\ECOMAPP\native\android\app\debug.keystore -alias androiddebugkey -storepass android | findstr /i "SHA1"
   ```
2. Add this SHA-1 to Google Cloud Console → Android Client ID → Add fingerprint
3. Both debug and release SHA-1 fingerprints can be added to same client
4. Rebuild and reinstall APK

**Current Debug SHA-1:** `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`

### Facebook Login Fails

**Cause:** Key hash not registered

**Solution:**
1. Generate correct key hash for your signing certificate
2. Add to Facebook Developer Console → Settings → Basic → Android Key Hashes

### Social Login Works in Debug but Not Release

**Cause:** Different signing certificates

**Solution:**
1. Get SHA-1 and key hash from your release keystore
2. Add both to Google Cloud Console and Facebook Developer Console
3. Rebuild release APK

---

## Testing

### Test Google Sign-In

```powershell
# Build and install
cd native\android
.\gradlew assembleDebug
adb install -r app\build\outputs\apk\debug\app-debug.apk

# View logs
adb logcat | Select-String "Google"
```

### Test Facebook Login

```powershell
# View logs
adb logcat | Select-String "Facebook"
```

---

## Production Checklist

- [ ] SHA-1 fingerprint added to Google Cloud Console (release keystore)
- [ ] Key hash added to Facebook Developer Console (release keystore)
- [ ] OAuth consent screen published (not in testing mode)
- [ ] Facebook app reviewed and approved
- [ ] `google-services.json` updated with production values
- [ ] Environment variables configured in production backend
- [ ] Test social login on release APK before publishing

---

## Related Files

- `native/src/screens/LoginScreen.tsx` - Login UI and Google Sign-In handler
- `native/src/screens/FacebookAuthScreen.tsx` - Facebook OAuth WebView
- `native/src/store/slices/authSlice.ts` - Auth state management
- `native/src/lib/googleSignIn.ts` - Google Sign-In configuration
- `native/google-services.json` - Firebase/Google Services config
- `native/.env` - Environment variables
