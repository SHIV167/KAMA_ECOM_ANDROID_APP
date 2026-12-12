# Debug README — Native App CSS/Config Errors & Fixes

> **Date**: May 4, 2026  
> **Scope**: All recent UI bugs traced to root causes, with exact file references and fix details.

---

## Table of Contents

1. [Root Cause #1: Babel Plugin Dropping `style` Props](#1-root-cause-1-babel-plugin-dropping-style-props)
2. [Root Cause #2: `tw` Instance Not Using Tailwind Config](#2-root-cause-2-tw-instance-not-using-tailwind-config)
3. [Screen-Specific Fixes](#3-screen-specific-fixes)
4. [EGiftCardsScreen: Blank on First Load](#4-egiftcardscreen-blank-on-first-load)
5. [SearchScreen: Image Crash + Dull Design + Clear Button Bug](#5-searchscreen-image-crash--dull-design--clear-button-bug)
6. [How to Verify Fixes](#6-how-to-verify-fixes)
7. [EGiftCardsScreen: Fatal Crash — IllegalViewOperationException](#7-egiftcardscreen-fatal-crash--illegalviewoperationexception)
8. [TypeError: undefined is not a function — Hermes Release Bundle](#8-typeerror-undefined-is-not-a-function--hermes-release-bundle)
9. [TypeError: str.trim is not a function — Babel Plugin className Crash](#9-typeerror-strtrim-is-not-a-function--babel-plugin-classname-crash)
10. [Padding & Button CSS Not Applying — tw.ts Proxy Converting Style Objects](#10-padding--button-css-not-applying--twts-proxy-converting-style-objects-to-strings)

---

## 1. Root Cause #1: Babel Plugin Dropping `style` Props

### File
`native/babel-plugin-twrnc-classname.js`

### The Bug
The custom Babel plugin transforms `className` attributes into `tw.style()` calls at build time. The **original** implementation had a critical flaw:

```jsx
// What developers wrote:
<View className="flex-1 bg-white p-4" style={{ height: 56, shadowOpacity: 0.1 }}>

// What the OLD plugin produced (BROKEN):
<View style={tw.style('flex-1 bg-white p-4')}>
//   ^^^ style prop is COMPLETELY REPLACED — { height: 56, shadowOpacity: 0.1 } is GONE
```

The old plugin found the `className` attribute, generated `tw.style('flex-1 bg-white p-4')`, and **replaced the entire `style` attribute** with this new expression. The existing `style={{ height: 56, shadowOpacity: 0.1 }}` was silently discarded.

### Impact (Cascading Across All Screens)
Any element that used **both** `className` and `style` lost its `style` prop entirely:

| Lost Style Property | Visual Symptom |
|---|---|
| `backgroundColor: '#059669'` | Buttons appeared dull/white instead of green |
| `maxWidth: 560, padding: 24` | Form card collapsed — blank page after header |
| `shadowColor/Opacity/Radius/Elevation` | No shadows — flat, lifeless UI |
| `height: 52` | Stats cards misaligned, content overflowing |
| `gap: 14` | Elements overlapping, no spacing |
| `borderRadius: 20` | Sharp corners instead of rounded |

### The Fix
The plugin now **merges** `className` styles with existing `style` props:

```jsx
// What the FIXED plugin produces:
<View style={tw.style('flex-1 bg-white p-4', { height: 56, shadowOpacity: 0.1 })}>
//   ^^^ tw.style() receives BOTH the className string AND the existing style object
//   tw.style() merges them: className styles + inline styles (inline wins on conflict)
```

### Code Change
```js
// BEFORE (broken): only used className, ignored existing style
const styleExpr = t.callExpression(
  t.memberExpression(t.identifier('tw'), t.identifier('style')),
  twStyleArgs  // only contained the className string
);
classNameAttr.name = t.jsxIdentifier('style');
classNameAttr.value = t.jsxExpressionContainer(styleExpr);

// AFTER (fixed): finds existing style, pushes it into tw.style() args
const styleAttr = attributes.find(
  attr => t.isJSXAttribute(attr) && attr.name.name === 'style'
);

if (styleAttr && styleAttr.value) {
  let existingStyleExpr;
  if (t.isJSXExpressionContainer(styleAttr.value)) {
    existingStyleExpr = styleAttr.value.expression;
  } else {
    existingStyleExpr = styleAttr.value;
  }
  twStyleArgs.push(existingStyleExpr);  // MERGE: push existing style as 2nd arg
  path.node.attributes = attributes.filter(attr => attr !== styleAttr);  // remove old style attr
}

const styleExpr = t.callExpression(
  t.memberExpression(t.identifier('tw'), t.identifier('style')),
  twStyleArgs  // now contains [classNameString, existingStyleObject]
);
```

---

## 2. Root Cause #2: `tw` Instance Not Using Tailwind Config

### File
`native/src/lib/tw.ts`

### The Bug
The global `tw` instance (used by the Babel plugin at runtime) was created without the project's `tailwind.config.js`:

```ts
// BEFORE (broken): no config = default Tailwind only
import { create } from 'twrnc';
const tw = create();
```

This meant custom colors, fonts, spacing, and breakpoints defined in `tailwind.config.js` were **completely ignored**. Any `className` using custom config values (e.g., `bg-[#558076]`, custom font sizes) would produce wrong or empty styles.

### The Fix
```ts
// AFTER (fixed): uses project's tailwind config
import { create } from 'twrnc';
const tw = create(require('../../tailwind.config'));
```

Now `tw.style('bg-[#558076]')` correctly resolves the custom color from the config.

---

## 3. Screen-Specific Fixes

### 3.1 ContactScreen — Blank After Header

**File**: `native/src/screens/ContactScreen.tsx`

**Symptom**: Page showed the header and hero gradient, but the form card below was invisible/blank.

**Root Cause**: The form card `<View>` had both `className="bg-white rounded-3xl w-full"` and `style={{ maxWidth: 560, padding: 24, shadowColor: '#000', ... }}`. The old babel plugin dropped the entire `style` prop, so the card had:
- No `maxWidth` → stretched full width or collapsed
- No `padding` → content crushed against edges
- No `shadow` → invisible against white background
- No `elevation` → flat on Android

**Fix**: The babel plugin fix (Section 1) now merges both. No code change needed in ContactScreen itself.

---

### 3.2 StoreLocatorScreen — Dull Buttons + Misaligned Stats

**File**: `native/src/screens/StoreLocatorScreen.tsx`

**Symptoms**:
1. "Get Directions" button appeared white/dull instead of emerald green
2. Stats section (Stores/Cities/Open Now) had misaligned content

**Root Causes**:

1. **Dull button**: The button had `className="flex-1 flex-row items-center justify-center py-3 rounded-xl"` AND `style={{ backgroundColor: '#059669' }}`. Old plugin dropped `style`, so `backgroundColor` was lost → button rendered with no background (white/transparent).

2. **Misaligned stats**: Stat cards had `className="flex-1 items-center bg-emerald-50 rounded-xl"` AND `style={{ height: 52 }}`. Old plugin dropped `style={{ height: 52 }}`, so cards had no height constraint → content overflowed or collapsed.

**Fixes Applied**:
- Babel plugin fix resolves the dull button (Section 1)
- Stats cards: Removed `height: 52` and replaced with `className="... py-3 px-1"` for auto-sizing that works regardless of plugin behavior

```jsx
// BEFORE:
<View className="flex-1 items-center bg-emerald-50 rounded-xl" style={{ height: 52 }}>

// AFTER:
<View className="flex-1 items-center bg-emerald-50 rounded-xl py-3 px-1">
```

---

### 3.3 BookAppointmentScreen — Date Chips One Per Row

**File**: `native/src/screens/BookAppointmentScreen.tsx`

**Symptom**: Date chips displayed one per row in a horizontal scroll, leaving the screen mostly blank.

**Root Cause**: The date chips were inside a horizontal `ScrollView` with each chip having a fixed `width: 100`. Only one chip was visible at a time.

**Fix**: Changed from horizontal `ScrollView` to a flex-wrap grid layout, 3 chips per row:

```jsx
// BEFORE: horizontal scroll, one chip visible
<ScrollView horizontal showsHorizontalScrollIndicator={false}>
  {upcomingDays.map((d) => (
    <Pressable key={ymd} style={[dateChip, { width: 100 }]}>...</Pressable>
  ))}
</ScrollView>

// AFTER: wrapping grid, 3 per row
<View className="flex-row flex-wrap mt-3" style={{ gap: 10 }}>
  {upcomingDays.map((d) => (
    <Pressable key={ymd} style={[dateChip, { width: '30.5%' }]}>...</Pressable>
  ))}
</View>
```

- Removed `ScrollView` import (no longer needed)
- Removed fixed `width: 100` from `dateChip` StyleSheet
- Added `width: '30.5%'` inline (3 per row with gap)

---

## 4. EGiftCardsScreen: Blank on First Load

### File
`native/src/screens/EGiftCardsScreen.tsx`

### Symptom
Screen appears completely blank the first time it's opened. Data only loads after navigating away and coming back.

### Root Cause: `useFocusEffect` + `useQuery` Race Condition

The screen used both `useQuery` (auto-fetches on mount) and `useFocusEffect` (calls `refetch()` on screen focus):

```jsx
// useQuery starts fetch A on mount
const { data, refetch } = useQuery({
  queryKey: ['egiftcards'],
  queryFn: async () => { ... },
  staleTime: 5 * 60 * 1000,
});

// useFocusEffect fires IMMEDIATELY on mount and calls refetch()
useFocusEffect(
  React.useCallback(() => {
    refetch();  // <-- THIS CANCELS FETCH A
    return undefined;
  }, [refetch])
);
```

**What happens step by step**:
1. Component mounts → `useQuery` starts **fetch A** to `/api/egiftcards`
2. `useFocusEffect` fires on the same render → calls `refetch()`
3. TanStack Query v5 has `cancelRefetch: true` by default → **cancels fetch A** and starts **fetch B**
4. Since `apiRequest()` had no `AbortSignal`, the cancelled fetch A's HTTP request continues in the background
5. When fetch A completes, React Query **discards** its result (because it was cancelled)
6. Fetch B may succeed, but there's a timing window where `data` is `undefined` → screen renders blank

### Fix Applied

**1. Skip refetch on first focus** (let useQuery's initial fetch complete):
```jsx
const hasInitialFocus = useRef(false);

useFocusEffect(
  React.useCallback(() => {
    if (!hasInitialFocus.current) {
      // First focus = mount: useQuery already fetching, skip to avoid cancellation
      hasInitialFocus.current = true;
      return;
    }
    // Subsequent focuses: refetch for fresh data
    refetch();
  }, [refetch])
);
```

**2. Pass AbortSignal to apiRequest** (proper request cancellation):
```jsx
// EGiftCardsScreen queryFn:
queryFn: async ({ signal }) => {
  const res = await apiRequest<unknown>('GET', '/api/egiftcards', undefined, { auth: false, signal });
  ...
},
```

**3. Added signal support to apiRequest** (`native/src/lib/api.ts`):
```ts
// Added signal to options type
export async function apiRequest<T>(
  method: ApiMethod,
  path: string,
  body?: unknown,
  options?: { returnToken?: boolean; auth?: boolean; signal?: AbortSignal }
): Promise<T> {
  ...
  const res = await fetch(url, {
    method,
    headers,
    credentials: 'omit',
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: options?.signal,  // <-- NEW: enables proper fetch cancellation
  });
  ...
}
```

**4. Added retry:2** for network resilience:
```jsx
const { data, refetch } = useQuery({
  ...
  staleTime: 5 * 60 * 1000,
  retry: 2,  // <-- NEW: retry failed requests up to 2 times
});
```

---

## 5. SearchScreen: Image Crash + Dull Design + Clear Button Bug

### File
`native/src/screens/SearchScreen.tsx`

### 5.1 Image Crash on Search Results

**Symptom**: App crashes when search results contain products with malformed/unresolvable image URLs.

**Root Cause**: The `Image` component receives `source={{ uri: src }}` where `src` comes from `getProductImage()` → `toAbsoluteUrl()`. If the URL resolution produces an invalid string (e.g., `undefined` cast to string, double-slash paths, non-HTTP protocols), React Native's `Image` component throws an unhandled native exception.

**Current Safeguard**: The code checks `src` before rendering:
```jsx
{src ? (
  <Image source={{ uri: src }} style={{ width: 96, height: 96 }} resizeMode="cover" />
) : (
  <View className="flex-1 items-center justify-center">
    <Ionicons name="image-outline" size={24} color="#d1d5db" />
  </View>
)}
```

**Remaining Risk**: `toAbsoluteUrl()` can return a string that passes the truthy check but is still invalid (e.g., `https://undefined`, `https:///path`). This causes a native crash.

**Recommended Hardening** (not yet applied — add if crashes persist):
```jsx
// Add onError handler to prevent crash propagation
<Image
  source={{ uri: src }}
  style={{ width: 96, height: 96 }}
  resizeMode="cover"
  onError={() => { /* silently fail, fallback icon already shown */ }}
/>
```

Also validate URLs in `toAbsoluteUrl()`:
```ts
function toAbsoluteUrl(url?: any): string | undefined {
  ...
  // Final validation: ensure URL is well-formed
  if (trimmed && !/^https?:\/\/[a-zA-Z0-9]/.test(trimmed)) return undefined;
  return trimmed;
}
```

### 5.2 Dull Search Input Design

**Symptom**: Search input looked flat, lifeless, and outdated.

**Root Cause**: Same babel plugin issue — the search container had both `className` and `style={{ backgroundColor, borderWidth, borderColor, shadow... }}`. The old plugin dropped the `style` prop, leaving only the basic `className` styles (no shadows, no focus effects, no border colors).

**Fix Applied**: Complete redesign of `renderSearchInput()`:

| Property | Before (Dull) | After (Modern) |
|---|---|---|
| Background (idle) | `#f4f4f5` (grey) | `#f8fafc` (light slate) |
| Background (focus) | `#f0fdf4` (light green) | `#ffffff` (white) |
| Border width | `2` | `1.5` |
| Border color (idle) | `#e4e4e7` | `#e2e8f0` |
| Border color (focus) | `#059669` | `#059669` |
| Shadow (focus) | emerald glow | emerald glow + elevation 6 |
| Shadow (idle) | none | subtle `#000` shadow |
| Search icon bg | `#d4d4d8` always | `#e2e8f0` idle, `#059669` focus |
| Search icon color | white always | `#64748b` idle, white focus |
| Icon container | `8x8 rounded-lg` | `9x9 rounded-xl` + focus shadow |
| Height | 52 | 54 |

### 5.3 Clear Button Bug — Keyword Not Properly Removed

**Symptom**: After pressing the clear (X) button, the search results remained visible for ~350ms showing stale results for the old keyword.

**Root Cause**: The clear button only reset `query` state:
```jsx
// BEFORE: only clears the visible input
<Pressable onPress={() => setQuery('')}>
  <Ionicons name="close-circle" size={20} color="#a1a1aa" />
</Pressable>
```

But the actual API query depends on `debouncedQuery`, which is set via a 350ms `setTimeout`:
```jsx
useEffect(() => {
  const t = setTimeout(() => {
    setDebouncedQuery(query);  // still has old value for 350ms!
  }, 350);
  return () => clearTimeout(t);
}, [query]);
```

So after clearing: `query = ''` but `debouncedQuery = 'old search term'` for 350ms → stale results displayed.

**Fix Applied**: New `clearSearch()` function resets both states immediately:
```jsx
const clearSearch = () => {
  setQuery('');          // clear visible input
  setDebouncedQuery(''); // clear API query IMMEDIATELY (no 350ms lag)
  inputRef.current?.focus();  // re-focus input for next search
};
```

Also redesigned the clear button from a bare icon to a proper round button:
```jsx
// BEFORE: bare icon, no visual feedback
<Pressable onPress={() => setQuery('')} hitSlop={10} className="ml-2">
  <Ionicons name="close-circle" size={20} color="#a1a1aa" />
</Pressable>

// AFTER: round button with background, visual feedback
<Pressable
  onPress={clearSearch}
  hitSlop={12}
  className="ml-2 w-7 h-7 rounded-full items-center justify-center"
  style={{ backgroundColor: isFocused ? '#fee2e2' : '#f1f5f9' }}
>
  <Ionicons name="close" size={14} color={isFocused ? '#dc2626' : '#94a3b8'} />
</Pressable>
```

---

## 6. How to Verify Fixes

### Step 1: Clear Metro Cache
The babel plugin change requires a cache clear:
```bash
cd native
npx expo start --clear
```

### Step 2: Test Each Screen

| Screen | What to Check |
|---|---|
| **ContactScreen** | Form card visible with padding, shadow, and maxWidth. Send button has emerald gradient. |
| **StoreLocatorScreen** | Get Directions button is emerald green (not white). Stats cards aligned with proper height. |
| **BookAppointmentScreen** | Date chips show 3 per row in a grid (not horizontal scroll). |
| **EGiftCardsScreen** | Data loads on first open (not blank). Gift card themes visible immediately. |
| **SearchScreen** | Search input has modern design with focus glow. Clear button removes keyword instantly. |

### Step 3: Release APK Build
```bash
cd native
npx expo start --clear   # clear cache first
cd android
./gradlew assembleRelease
```

APK will be at: `native/android/app/build/outputs/apk/release/app-release.apk`

---

## Files Modified Summary

| File | Change |
|---|---|
| `native/babel-plugin-twrnc-classname.js` | Merge `style` prop with `className` instead of replacing; use `globalThis.tw` instead of bare `tw` (fixes Hermes release crash); wrap dynamic expressions in `String(expr ?? '')` (fixes str.trim crash) |
| `native/src/lib/tw.ts` | Use `create(require('../../tailwind.config'))` for custom config |
| `native/src/lib/api.ts` | Add `signal?: AbortSignal` to options, pass to `fetch()` |
| `native/index.ts` | Use `globalThis.tw` instead of `global.tw` (matches babel plugin output) |
| `native/src/screens/ContactScreen.tsx` | No code change (fixed by babel plugin) |
| `native/src/screens/StoreLocatorScreen.tsx` | Stats: `py-3 px-1` instead of `height: 52` |
| `native/src/screens/BookAppointmentScreen.tsx` | Date grid: `flex-wrap` + `width: '30.5%'` instead of horizontal scroll |
| `native/src/screens/EGiftCardsScreen.tsx` | Skip first-focus refetch, pass abort signal, add `retry: 2`, single ternary chain (prevents IllegalViewOperationException) |
| `native/src/screens/SearchScreen.tsx` | Modern input design, `clearSearch()` resets both states, round clear button |
| `native/src/screens/TrackOrderScreen.tsx` | Single SafeAreaView + single ternary chain (prevents IllegalViewOperationException) |
| `native/src/screens/ThankYouScreen.tsx` | Single SafeAreaView + MobileHeader stays mounted + single ternary chain |
| `native/src/screens/ProductDetailsScreen.tsx` | Single SafeAreaView + single ternary chain; replaced `text-primary` with `text-rose-700` |
| `native/src/screens/OrderDetailsScreen.tsx` | Single SafeAreaView + header stays mounted + single ternary chain |
| `native/src/screens/BlogsScreen.tsx` | Single SafeAreaView + MobileHeader stays mounted + single ternary chain |
| `native/src/screens/BlogDetailsScreen.tsx` | Single SafeAreaView + single ternary chain |
| `native/src/components/OffersPopup.tsx` | Replaced `text-primary`/`bg-primary/10` with `text-rose-700`/`bg-rose-100` |
| `native/src/screens/HomeScreen.tsx` | Replaced `text-primary`/`bg-primary/10` with `text-rose-700`/`bg-rose-100` |
| `native/src/lib/tw.ts` | Fixed Proxy `safeArgs` to preserve style objects instead of converting to `"[object Object]"` |
| `native/src/components/MobileHeader.tsx` | Restructured with single wrapper View, safe-area spacer, theme red announcement bar; fixed all `hitSlop` props |
| `native/src/navigation/RootNavigator.tsx` | Removed `headerShown: true` and `blackHeaderOptions` from `BlogDetails`, `CategoryProducts`, `CollectionProducts` to fix double headers |
| `native/src/screens/SearchScreen.tsx` | Redesigned search input with theme red focus border, glow effect, larger clear button; changed all green accents to theme red |
| `native/src/screens/EGiftCardsScreen.tsx` | Removed progress bar slider and amount display; added amount to Buy Now / Add to Bag buttons |
| `native/src/screens/*` (23 files) | Fixed all invalid `hitSlop={10}` to proper object format `hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}` |

---

## 7. EGiftCardsScreen: Fatal Crash — IllegalViewOperationException

### File
`native/src/screens/EGiftCardsScreen.tsx`

### Crash Stack Trace
```
Fatal Exception: com.facebook.react.uimanager.IllegalViewOperationException
Trying to remove a view index above child count 12 view tag: 2023
detail: View tag:2023 View Type:class com.facebook.react.views.view.ReactViewGroup
children(12): [1869,1875,1879,2415,2417,2433,2435,2019,2449,2453,2467,2487]
indicesToRemove(1): [12]  ← OUT OF BOUNDS (valid indices are 0-11)
tagsToDelete(1): [2487]
```

### Device Context
- **Model**: Realme Narzo 20A (Oppo/Realme)
- **OS**: Android 11
- **Pattern**: Lower-end devices with aggressive UI optimization

### Root Causes (3 Issues)

#### 7.1 Early Returns Swapping Entire Component Trees (PRIMARY CAUSE)

The component had 3 separate `if` blocks that returned completely different `SafeAreaView` trees:

```jsx
// OLD CODE — each returns a DIFFERENT SafeAreaView tree
if (isPending) {
  return <SafeAreaView>...loading...</SafeAreaView>;  // Tree A (3 children)
}
if (isError) {
  return <SafeAreaView>...error...</SafeAreaView>;    // Tree B (5 children)
}
if (!template) {
  return <SafeAreaView>...empty...</SafeAreaView>;    // Tree C (5 children)
}
return <SafeAreaView>...full content...</SafeAreaView>; // Tree D (12+ children)
```

When data arrives (loading → content), React unmounts **Tree A** (3 children) and mounts **Tree D** (12+ children). On lower-end devices, the native UI thread processes the removal of Tree A's children while simultaneously trying to add Tree D's children. The bridge's async nature means the `manageChildren` operation for removal can execute **after** the new tree is already partially mounted, causing the out-of-bounds index error.

**Fix**: Single `SafeAreaView` tree with conditional **children** instead of conditional **entire trees**:

```jsx
// NEW CODE — ONE SafeAreaView, conditional children inside
return (
  <SafeAreaView>
    <MobileHeader ... />
    {isLoadingState ? (
      <View>...loading...</View>
    ) : isErrorState ? (
      <View>...error...</View>
    ) : isEmptyState ? (
      <View>...empty...</View>
    ) : null}
    {hasContent && (
      <ScrollView>...full content...</ScrollView>
    )}
  </SafeAreaView>
);
```

Now React only swaps **sibling children** within the same parent, not entire tree roots. The `MobileHeader` stays mounted throughout, providing a stable anchor for the view hierarchy.

#### 7.2 FlatList `gap` in `contentContainerStyle` (SECONDARY CAUSE)

```jsx
// OLD — gap not reliably supported in FlatList contentContainerStyle on older Android
<FlatList contentContainerStyle={{ paddingVertical: 10, gap: 10 }} />

// NEW — use ItemSeparatorComponent instead
<FlatList
  contentContainerStyle={{ paddingVertical: 10 }}
  ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
/>
```

The CSS `gap` property in `contentContainerStyle` is not reliably supported on Android 11 / older React Native versions. It can cause FlatList to miscalculate child indices during reconciliation.

#### 7.3 Unstable Keys in Preview Image Swap (TERTIARY CAUSE)

The preview area conditionally renders `<Image>` vs `<View>` (fallback) without stable keys:

```jsx
// OLD — no keys, React reuses native views incorrectly
{themeImage ? <Image source={{ uri: themeImage }} /> : <View>...</View>}
```

When switching between themes rapidly, React may try to reuse the native `ImageView` for the `View` fallback, causing index mismatches.

**Fix**: Add stable keys to all conditional children:

```jsx
// NEW — explicit keys prevent view reuse across condition branches
{themeImage && !previewImageFailed ? (
  <Image key={`preview-${selectedTheme?.id ?? 'none'}`} source={{ uri: themeImage }} />
) : (
  <View key="preview-fallback">...</View>
)}
{previewImageLoading && themeImage && !previewImageFailed ? (
  <View key="preview-loader">...</View>
) : null}
```

Also made the loading overlay conditional on `themeImage && !previewImageFailed` to prevent rendering a loader over the fallback view.

#### 7.4 Unstable useEffect Dependency

```jsx
// OLD — selectedTheme?.id can be undefined, causing extra re-renders
}, [selectedTheme?.id]);

// NEW — stable null comparison
}, [selectedTheme?.id ?? null]);
```

### Summary of Changes to EGiftCardsScreen

| Change | Purpose |
|---|---|
| Single SafeAreaView tree | Prevent full tree swap causing out-of-bounds crash |
| `hasContent` flag + conditional children | Stable view hierarchy across state transitions |
| `ItemSeparatorComponent` instead of `gap` | Reliable FlatList spacing on Android 11 |
| `key` props on preview Image/fallback/loader | Prevent native view reuse errors |
| `selectedTheme?.id ?? null` dependency | Stable useEffect, fewer re-renders |
| `template!` non-null assertions | TypeScript safety inside `hasContent` block |

### Same Fix Applied to All Screens with Early Returns

The same `if (isLoading) return <SafeAreaView>...loading...</SafeAreaView>` pattern existed in **6 other screens** and was fixed identically:

| Screen | Fix Applied |
|---|---|
| `TrackOrderScreen.tsx` | Single SafeAreaView + single ternary chain (loading ? ... : hasContent ? ... : null) |
| `ThankYouScreen.tsx` | Single SafeAreaView + MobileHeader stays mounted + single ternary chain |
| `ProductDetailsScreen.tsx` | Single SafeAreaView + single ternary chain (loading/error/content) |
| `OrderDetailsScreen.tsx` | Single SafeAreaView + header stays mounted + single ternary chain |
| `BlogsScreen.tsx` | Single SafeAreaView + MobileHeader stays mounted + single ternary chain |
| `BlogDetailsScreen.tsx` | Single SafeAreaView + single ternary chain |

### Critical: Two-Block Pattern Fix (Session 2)

The initial fix used **two separate conditional blocks** after the header:

```tsx
// BROKEN — two independent child slots
{isLoading ? <View>...loading...</View> : null}
{hasContent && <ScrollView>...content...</ScrollView>}
```

When transitioning from loading→content, React must **remove** the loading View from slot 2 AND **add** the ScrollView to slot 3 **simultaneously**. On slow devices (Android 11), the native view hierarchy gets out of sync → `IllegalViewOperationException`.

**Fix**: Merge into a **single ternary chain** so there's only ONE child slot transitioning:

```tsx
// FIXED — single child slot
{isLoading ? (
  <View>...loading...</View>
) : isError ? (
  <View>...error...</View>
) : hasContent ? (
  <ScrollView>...content...</ScrollView>
) : null}
```

This was applied to **all 7 screens**: EGiftCardsScreen, TrackOrderScreen, ThankYouScreen, ProductDetailsScreen, OrderDetailsScreen, BlogsScreen, BlogDetailsScreen.

---

## 8. TypeError: undefined is not a function — Hermes Release Bundle

### Files
`native/babel-plugin-twrnc-classname.js`, `native/index.ts`

### Crash Stack Trace
```
Fatal Exception: com.facebook.react.common.JavascriptException
TypeError: undefined is not a function
This error is located at:
  at EGiftCardsScreen (address at index.android.bundle:1:1893078)
```

### Device Context
- **Model**: Realme Narzo 20A (Oppo/Realme)
- **OS**: Android 11
- **Build**: Release APK with Hermes engine
- **Frequency**: 20 events in 24 hours (100% Oppo/Android 11)

### Root Cause

The babel plugin transforms `className="flex-1 bg-white"` into:

```js
// OLD OUTPUT — bare 'tw' identifier
tw.style('flex-1 bg-white')
```

In **development** (Metro bundler), `tw` resolves because:
- `index.ts` sets `(global as any).tw = tw` at startup
- Metro's module system runs in a shared global scope where `global.tw` is accessible as bare `tw`

In **release** (Hermes bytecode bundle), `tw` is **undefined** because:
- Hermes compiles each ES module into its own scope
- Bare `tw` is not declared in any module's local scope
- `global.tw` exists but is NOT accessible as a bare identifier in module scope
- `tw` resolves to `undefined`
- Calling `undefined.style()` → **TypeError: undefined is not a function**

This affects **every component** that uses `className` — not just EGiftCardsScreen. The crash appears at whichever component renders first with a `className` prop.

### The Fix

Changed the babel plugin to generate `globalThis.tw.style()` instead of `tw.style()`:

```js
// NEW OUTPUT — globalThis.tw member expression
globalThis.tw.style('flex-1 bg-white')
```

`globalThis` is the standard way to access the global object in JavaScript. It works in:
- Hermes (React Native's JS engine)
- V8 (Chrome, Android WebView)
- JSC (JavaScriptCore, iOS)

And updated `index.ts` to use `globalThis` explicitly:

```ts
// OLD
(global as any).tw = tw;

// NEW
(globalThis as any).tw = tw;
```

### Code Change in Babel Plugin

```js
// BEFORE — bare identifier (undefined in Hermes modules)
const styleExpr = t.callExpression(
  t.memberExpression(t.identifier('tw'), t.identifier('style')),
  twStyleArgs
);

// AFTER — globalThis member expression (works in all JS engines)
const styleExpr = t.callExpression(
  t.memberExpression(
    t.memberExpression(t.identifier('globalThis'), t.identifier('tw')),
    t.identifier('style')
  ),
  twStyleArgs
);
```

### Why This Wasn't Caught in Development

Metro's development bundler uses a different module system (require-based with shared scope) where `global.tw` is accessible as bare `tw`. The Hermes release compiler uses a completely different module system where each module has its own scope. This is a classic **dev-only bug** that only manifests in release builds.

---

## 9. TypeError: str.trim is not a function — Babel Plugin className Crash

### Files
`native/babel-plugin-twrnc-classname.js`, `native/src/components/OffersPopup.tsx`, `native/src/screens/ProductDetailsScreen.tsx`, `native/src/screens/HomeScreen.tsx`

### Crash Log
```
ERROR  [TypeError: str.trim is not a function (it is undefined)]
WARN   `primary` unknown or invalid utility
```

### Root Cause

Two issues:

1. **Invalid Tailwind class `primary`**: The class `text-primary`, `bg-primary/10` is not defined in the Tailwind config. `twrnc` doesn't recognize it and throws a warning. If the class string parsing fails, it can cascade into the `str.trim` error.

2. **Dynamic className expressions**: When `className={someVar}` is used and `someVar` evaluates to `undefined`, `null`, or a number at runtime, the babel plugin passes the raw expression to `tw.style()`. The `twrnc` `style()` function calls `.trim()` on each argument, which crashes on non-string values.

### The Fix

**A. Babel plugin safety wrapper** — Wrap dynamic className expressions in `String(expr ?? '')`:

```js
// BEFORE — raw expression passed to tw.style()
twStyleArgs.push(value.expression);

// AFTER — safe fallback prevents str.trim crash
const expr = value.expression;
const safeExpr = t.callExpression(
  t.identifier('String'),
  [t.logicalExpression('??', expr, t.stringLiteral(''))]
);
twStyleArgs.push(safeExpr);
```

This transforms `className={someVar}` into `globalThis.tw.style(String(someVar ?? ''))`, ensuring `tw.style()` always receives a string.

**B. Replace invalid `primary` classes** with valid Tailwind utilities:

| File | Old | New |
|---|---|---|
| `OffersPopup.tsx` | `text-primary` | `text-rose-700` |
| `OffersPopup.tsx` | `bg-primary/10` | `bg-rose-100` |
| `ProductDetailsScreen.tsx` | `text-primary` | `text-rose-700` |
| `HomeScreen.tsx` | `bg-primary/10` | `bg-rose-100` |
| `HomeScreen.tsx` | `text-primary` | `text-rose-700` |

---

## 10. Padding & Button CSS Not Applying — `tw.ts` Proxy Converting Style Objects to Strings

### File
`native/src/lib/tw.ts`

### Symptoms
- Input fields had no padding — text flush against edges
- Buttons lost background colors, border radius, and shadow effects
- Inline `style` props on components with `className` were silently ignored
- Issue affected **all screens** using both `className` and `style` together

### Root Cause

The `tw.ts` file wraps the `twrnc` instance in a JavaScript `Proxy` to prevent crashes when non-string values are passed. The proxy's `safeArgs` logic was:

```ts
// BROKEN — converts ALL non-strings to String(), including objects
const safeArgs = args.map((a: any) =>
  typeof a === 'string' ? a : a == null ? '' : String(a)
);
```

When the babel plugin merged `className` + `style` into a single `tw.style()` call:

```jsx
// What developers wrote:
<TextInput className="flex-1 px-4" style={{ paddingVertical: 12, fontSize: 15 }} />

// What babel produced:
<TextInput style={tw.style('flex-1 px-4', { paddingVertical: 12, fontSize: 15 })} />

// What the proxy DID (BROKEN):
// arg 1: 'flex-1 px-4'  → kept as string ✓
// arg 2: { paddingVertical: 12, fontSize: 15 }  → String({}) = "[object Object]" ✗
// tw.style('flex-1 px-4', '[object Object]')  → object styles LOST
```

`twrnc`'s `style()` function expects either strings (Tailwind classes) or plain objects (inline styles). When it receives `"[object Object]"`, it treats it as an invalid class name and ignores it. All inline padding, colors, borders, and shadows were discarded.

### Impact

| Component | Lost Inline Style | Visual Symptom |
|---|---|---|
| `TextInput` | `{ paddingVertical: 12 }` | Text flush against edges, no internal spacing |
| `Pressable` (buttons) | `{ backgroundColor: '#ad3132', borderRadius: 12 }` | Buttons white/transparent, sharp corners |
| `View` (cards) | `{ shadowColor, shadowOpacity, elevation }` | Flat, no elevation or shadow |
| `TextInput` (search) | `{ borderWidth: 2, borderColor: '#ad3132' }` | No focus border highlight |

### The Fix

Changed the proxy's `safeArgs` logic to **preserve objects** while still handling `null`/`undefined`:

```ts
// AFTER — preserves objects, only converts null/undefined to ''
const safeArgs = args.map((a: any) =>
  a == null ? '' : typeof a === 'string' || typeof a === 'object' ? a : String(a)
);
```

Now:
- `null`/`undefined` → `''` (safe for `tw.style()`)
- `string` → kept as-is (Tailwind classes)
- `object` → kept as-is (inline style objects)
- `number`/`boolean`/`bigint` → converted to string (edge case safety)

### Code Change

```ts
// native/src/lib/tw.ts
const tw = new Proxy(_tw, {
  apply(target, thisArg, args) {
    const safeArgs = args.map((a: any) =>
      a == null ? '' : typeof a === 'string' || typeof a === 'object' ? a : String(a)
    );
    return Reflect.apply(target, thisArg, safeArgs);
  },
  get(target, prop) {
    if (prop === 'style') {
      const origStyle = target.style.bind(target);
      return (...args: any[]) => {
        const safeArgs = args.map((a: any) =>
          a == null ? '' : typeof a === 'string' || typeof a === 'object' ? a : String(a)
        );
        return origStyle(...safeArgs);
      };
    }
    const val = (target as any)[prop];
    if (typeof val === 'function') return val.bind(target);
    return val;
  },
}) as typeof _tw;
```

### Verification

After the fix, `tw.style('px-4', { padding: 16 })` correctly merges:
- `px-4` → horizontal padding from Tailwind
- `{ padding: 16 }` → overrides with the explicit inline value

Result: input fields and buttons render with proper padding, colors, borders, and shadows.
