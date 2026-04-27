# Native App UI Colors (Header / Footer / System Bars)

This document explains where to change colors for:

- In-app header (custom `MobileHeader`)
- In-app footer menu (bottom tab bar)
- Android system bars (status bar + navigation bar)

## 1) In-app Header Color (Top App Header)

The bottom tabs use a custom header component.

- File: `native/src/navigation/MainTabs.tsx`
- It renders:
  - `header: () => <MobileHeader title={route.name} />`

So to change header colors, edit:

- File: `native/src/components/MobileHeader.tsx`

Key places:

- Header background
  - Example: `className="bg-black"`
- Announcement strip background
  - Example: `className="bg-black ..."`
- Icon colors
  - Example: `Ionicons ... color="#fff"`
- Title text colors
  - Example: `className="text-white"`

If you want a custom hex color, you can use Tailwind-like bracket syntax:

- `bg-[#111827]` (example)
- `text-[#ffffff]` (example)

## 2) In-app Footer Menu Color (Bottom Tab Bar)

This is the app’s bottom tab menu.

- File: `native/src/navigation/MainTabs.tsx`

Edit these values:

- `tabBarStyle.backgroundColor`
- `tabBarActiveTintColor`
- `tabBarInactiveTintColor`

Example:

- `tabBarStyle: { ..., backgroundColor: '#000000' }`
- `tabBarActiveTintColor: '#ffffff'`
- `tabBarInactiveTintColor: '#9ca3af'`

## 3) Android System Navigation Bar (Device Footer Buttons Area)

This is the Android system navigation bar (outside your app UI).

- File: `native/app.json`
- Section: `androidNavigationBar`

Edit:

- `androidNavigationBar.backgroundColor`
- `androidNavigationBar.barStyle`

Example:

- `backgroundColor: "#000000"`
- `barStyle: "light-content"`

IMPORTANT: `app.json` changes require an APK/AAB rebuild.

### How Expo applies Android Navigation Bar customization

We customized the Android system navigation bar using Expo config + runtime calls:

- **Expo config (build-time)**
  - File: `native/app.json`
  - Key: `expo.androidNavigationBar`
  - Used fields:
    - `backgroundColor`
    - `barStyle`
    - `visible`

- **Runtime (optional but useful)**
  - File: `native/App.tsx`
  - Package: `expo-navigation-bar`
  - Used APIs:
    - `NavigationBar.setBackgroundColorAsync('#000000')`
    - `NavigationBar.setButtonStyleAsync('light')`

Notes:

- If `edgeToEdgeEnabled` is **true**, some navigation bar APIs can behave differently and may produce warnings depending on Android version/device.
- In this project we set `edgeToEdgeEnabled: false` to avoid transparent system bar areas and keep a solid background.

## 4) Android System Status Bar (Device Header Icons Area)

This is the Android system status bar (time/battery icons area).

Config:

- File: `native/app.json`
- Section: `android.statusBar`

Edit:

- `android.statusBar.backgroundColor`
- `android.statusBar.barStyle`

Runtime:

- File: `native/App.tsx`
- Component: `StatusBar` (from `expo-status-bar`)

Edit:

- `style`
- `backgroundColor`
- `translucent`

IMPORTANT: `app.json` changes require an APK/AAB rebuild.

### How Expo applies Android Status Bar customization

We customized the Android system status bar using:

- **Expo config (build-time)**
  - File: `native/app.json`
  - Key: `expo.android.statusBar`
  - Used fields:
    - `backgroundColor`
    - `barStyle`

- **Runtime (recommended to enforce in dev + ensure non-transparent)**
  - File: `native/App.tsx`
  - Component: `StatusBar` from `expo-status-bar`
  - Used props:
    - `style="light"`
    - `backgroundColor="#000000"`
    - `translucent={false}`

Notes:

- `translucent={false}` is important if you want a **solid** status bar background (not overlay/transparent).
- If the status bar still looks transparent, double-check:
  - `edgeToEdgeEnabled` is `false`
  - You rebuilt the APK after changing `app.json`

## Rebuild Note (Important)

- Changes in `native/app.json` (Android status bar / navigation bar) require a new native build.
- UI-only changes in `*.tsx` will reflect in development immediately, but you should still rebuild for production APK.
