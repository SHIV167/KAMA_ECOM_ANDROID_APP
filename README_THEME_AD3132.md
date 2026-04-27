# Native Theme Update: `#ad3132` (Header + Footer)

This README documents the changes made to the native app to replace the previous default **black** header/footer theme with the brand color **`#ad3132`**, while keeping icons/text **white** for contrast.

## What was changed

### 1) In-app header (MobileHeader)
**File:** `native/src/components/MobileHeader.tsx`

- Added a local constant:
  - `const themeColor = '#ad3132';`
- Updated the top announcement bar background from black to `themeColor`.
- Updated the main header container background from black to `themeColor`.
- Kept all header icons/text white (`#fff`) so the UI stays readable.

**Result:** The default app header uses `#ad3132` consistently.

---

### 2) Bottom tab / footer menu
**File:** `native/src/navigation/MainTabs.tsx`

- Added:
  - `const themeColor = '#ad3132';`
- Updated `tabBarStyle.backgroundColor` from `#fff` to `themeColor`.
- Updated tab tint colors:
  - `tabBarActiveTintColor: '#ffffff'`
  - `tabBarInactiveTintColor: 'rgba(255,255,255,0.75)'`

**Result:** The bottom tab bar now matches the header theme and stays readable.

---

### 3) Stack headers for screens that use native-stack header
**File:** `native/src/navigation/RootNavigator.tsx`

- Updated the shared header options (previously black) to:
  - `headerStyle: { backgroundColor: '#ad3132' }`
  - `headerTintColor: '#ffffff'`
  - `headerTitleStyle: { color: '#ffffff' }`

**Result:** Any screen that has `headerShown: true` uses the same theme color.

---

### 4) Android system bars (Status + Navigation bar)
These are *platform-level* UI elements.

#### Runtime (JS) configuration
**File:** `native/App.tsx`

- Updated Android navigation bar runtime background:
  - `NavigationBar.setBackgroundColorAsync('#ad3132')`
- Updated `StatusBar` background:
  - `<StatusBar style="light" backgroundColor="#ad3132" translucent={false} />`

#### Build-time (Expo config) defaults
**File:** `native/app.json`

- Updated:
  - `expo.android.statusBar.backgroundColor` → `#ad3132`
  - `expo.androidNavigationBar.backgroundColor` → `#ad3132`

**Important:** `app.json` changes require a **rebuild** of the native app (APK/AAB) to take effect.

---

## What you should do after these changes

### Dev testing
- If you are running in development and the header/footer is JS-driven, you should see updates immediately after reload.

### Release build (APK/AAB)
Because `app.json` was changed:
- You must create a new build (EAS Build / prebuild + rebuild) for Android system bar colors to update.

---

## Suggestions (recommended improvements)

### 1) Centralize theme color in one place
Right now, `#ad3132` is defined in multiple files.

Recommended approach:
- Create a single source of truth, e.g. `native/src/theme/colors.ts`:
  - `export const BRAND_COLOR = '#ad3132';`
- Import it in:
  - `MobileHeader.tsx`
  - `MainTabs.tsx`
  - `RootNavigator.tsx`
  - `App.tsx`

This prevents future mismatches.

### 2) Consider a lighter footer style (optional)
If you want a more “premium” look:
- Keep `tabBarStyle.backgroundColor` as `#ad3132`
- Reduce shadow intensity or increase border radius
- Keep inactive icons at ~60–75% opacity (already implemented)

### 3) Keep contrast accessible
If you change the theme color later:
- Keep text/icons at white (`#fff`) or ensure WCAG contrast is good.

---

## Files changed (summary)
- `native/src/components/MobileHeader.tsx`
- `native/src/navigation/MainTabs.tsx`
- `native/src/navigation/RootNavigator.tsx`
- `native/App.tsx`
- `native/app.json`
