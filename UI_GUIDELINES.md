# Native UI Development Guidelines — Preventing CSS/Styling Regressions

> **Purpose**: Ensure all future native UI work avoids the padding, button, and styling issues we've fixed. Follow these rules for every new screen, component, or design update.

---

## 1. Golden Rule: Never Break `tw.ts` Proxy Logic

### File: `native/src/lib/tw.ts`

**The `safeArgs` logic MUST preserve objects.** If you edit this file, ensure:

```ts
// CORRECT — objects are preserved, only null/undefined become ''
const safeArgs = args.map((a: any) =>
  a == null ? '' : typeof a === 'string' || typeof a === 'object' ? a : String(a)
);
```

**WRONG patterns that will break every screen:**

```ts
// WRONG — converts objects to "[object Object]"
const safeArgs = args.map((a: any) =>
  typeof a === 'string' ? a : a == null ? '' : String(a)
);

// WRONG — passes arrays as-is (tw.style() doesn't handle arrays well)
const safeArgs = args.map((a: any) =>
  Array.isArray(a) ? a : typeof a === 'string' ? a : a == null ? '' : String(a)
);
```

**Verification after any `tw.ts` change:**

```bash
cd native
npx tsc --noEmit src/lib/tw.ts
# Then manually verify on at least one screen:
npx expo start --clear
# Check ContactScreen input padding and button backgrounds
```

---

## 2. Always Use Proper `hitSlop` Format

**React Native requires `hitSlop` as an object, NOT a number.**

```tsx
// CORRECT
type="button"
hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}

// WRONG — silently fails, touch area doesn't expand
hitSlop={10}
hitSlop={12}
hitSlop={5}
```

**Pre-flight check before committing:**

```bash
cd native/src
grep -rn "hitSlop={" --include="*.tsx" | grep -v "top:" | grep -v "bottom:" | grep -v "left:" | grep -v "right:"
# If output is empty = all hitSlops are correct
```

---

## 3. Use Theme Red (`#ad3132`) Consistently — No Green Accents

**The app theme color is `#ad3132` (red). Do NOT use green/emerald colors.**

| WRONG | CORRECT |
|---|---|
| `#059669` | `#ad3132` |
| `#558076` | `#ad3132` |
| `#10b981` | `#ad3132` |
| `bg-emerald-*` | `bg-red-*` or inline `#ad3132` |
| `text-emerald-*` | `text-red-*` or inline `#ad3132` |

**Pre-flight check:**

```bash
cd native/src
grep -rn "#059669\|#558076\|#10b981" --include="*.tsx"
# Should return empty for native screens
```

**Recommended: Create a constant instead of hard-coding:**

```tsx
// At top of any screen file, or in a shared constants file:
const THEME_RED = '#ad3132';
const THEME_RED_DARK = '#8b2222';

// Use everywhere:
style={{ backgroundColor: THEME_RED }}
```

---

## 4. Header Pattern: Two Different Approaches

There are two ways to show a header. **Mixing them causes double headers; omitting `headerShown` causes missing headers.**

### Pattern A: Inline MobileHeader (Most Screens)

The screen renders `<MobileHeader>` directly in its JSX. The navigator must NOT show React Navigation's header slot.

```tsx
// Screen file:
export default function ContactScreen() {
  return (
    <SafeAreaView>
      <MobileHeader title="Contact" showBack />
      <ScrollView>...</ScrollView>
    </SafeAreaView>
  );
}

// RootNavigator.tsx — CORRECT (no options needed)
<Stack.Screen name="Contact" component={ContactScreen} />
```

**Screens using inline MobileHeader:**
`ContactScreen`, `StoreLocatorScreen`, `OrderDetailsScreen`, `ThankYouScreen`, `EGiftCardsScreen`, `SearchScreen`, `HomeScreen`, `AccountScreen`, `CartScreen`, `BlogsScreen`, `BookAppointmentScreen`, `TrackOrderScreen`, `ProductDetailsScreen`, `BlogDetailsScreen`

### Pattern B: navigation.setOptions Header (Category/Collection)

The screen sets the header via `navigation.setOptions({ header: () => <MobileHeader /> })`. The navigator MUST enable the header slot with `headerShown: true`.

```tsx
// Screen file:
export default function CategoryProductsScreen() {
  useEffect(() => {
    navigation.setOptions({
      header: () => <MobileHeader title="Category" showBack />,
    });
  }, [navigation]);

  return (
    <View className="flex-1">
      <FlatList ... />
    </View>
  );
}

// RootNavigator.tsx — MUST have headerShown: true
<Stack.Screen name="CategoryProducts" component={CategoryProductsScreen} options={{ headerShown: true }} />
```

**Screens using setOptions header:**
`CategoryProductsScreen`, `CollectionProductsScreen`

### How to Tell Which Pattern a Screen Uses

```bash
cd native/src/screens
grep -l "setOptions.*header" *.tsx
# Output = Pattern B (needs headerShown: true)

grep -l "MobileHeader" *.tsx | xargs grep -L "setOptions.*header"
# Output = Pattern A (no headerShown needed)
```

---

## 5. Input Field Design Standard

**All new input fields must follow this pattern for consistency:**

```tsx
<View
  style={{
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: isFocused ? '#ad3132' : '#e2e8f0',
    shadowColor: isFocused ? '#ad3132' : '#000',
    shadowOffset: { width: 0, height: isFocused ? 6 : 2 },
    shadowOpacity: isFocused ? 0.18 : 0.04,
    shadowRadius: isFocused ? 16 : 6,
    elevation: isFocused ? 8 : 2,
    height: 58,
  }}
>
  <TextInput
    className="flex-1"
    style={{ fontSize: 16, color: '#0f172a', fontWeight: '600', paddingVertical: 0 }}
    selectionColor="#ad3132"
    // ...other props
  />
</View>
```

**Key rules:**
- Use `className="flex-1"` (or similar layout classes) + `style={{ fontSize, color, fontWeight }}` for typography
- Never omit `style` prop when you need padding, colors, or borders
- Always set `selectionColor="#ad3132"`
- Focus state must show theme red border + glow shadow

---

## 6. Button Design Standard

**All new buttons must follow this pattern:**

```tsx
<Pressable
  className="rounded-2xl py-4 items-center flex-row justify-center overflow-hidden"
  style={{
    backgroundColor: isActive ? '#ad3132' : '#e2e8f0',
    // OR use LinearGradient for primary actions:
  }}
>
  <LinearGradient
    colors={isActive ? ['#ad3132', '#8b2222'] : ['#e2e8f0', '#d1d5db']}
    style={{ borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' }}
  >
    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>
      Buy Now • ₹{amount.toLocaleString('en-IN')}
    </Text>
  </LinearGradient>
</Pressable>
```

**Key rules:**
- Primary actions: theme red gradient (`['#ad3132', '#8b2222']`)
- Secondary actions: outlined or grey
- Always include the action + price in the button text when applicable
- Use `fontWeight: '800'` for CTA buttons

---

## 7. SafeAreaView Pattern — Prevent Crashes

**Never use multiple `return <SafeAreaView>...</SafeAreaView>` blocks for loading/error/content states.**

```tsx
// WRONG — causes IllegalViewOperationException on Android 11
try {
  if (isLoading) return <SafeAreaView><Loading /></SafeAreaView>;
  if (isError) return <SafeAreaView><Error /></SafeAreaView>;
  return <SafeAreaView><Content /></SafeAreaView>;
} catch { ... }

// CORRECT — single SafeAreaView, conditional children
return (
  <SafeAreaView edges={['bottom']}>
    <MobileHeader />
    {isLoading ? (
      <View><Loading /></View>
    ) : isError ? (
      <View><Error /></View>
    ) : (
      <ScrollView><Content /></ScrollView>
    )}
  </SafeAreaView>
);
```

---

## 8. Pre-Commit Checklist

Before pushing any native UI changes, run this checklist:

```bash
# 1. Check for invalid hitSlop
cd native/src && grep -rn "hitSlop={" --include="*.tsx" | grep -vE "top:|bottom:|left:|right:" && echo "PASS" || echo "FAIL: Fix hitSlop above"

# 2. Check for green color usage
grep -rn "#059669\|#558076\|#10b981\|emerald" --include="*.tsx" | grep -v "node_modules" && echo "FAIL: Remove green colors" || echo "PASS"

# 3. Check for double header risk (headerShown on known screens)
grep -rn "headerShown.*true" native/src/navigation/ && echo "FAIL: Review headerShown usage" || echo "PASS"

# 4. TypeScript check on changed files
npx tsc --noEmit src/lib/tw.ts

# 5. Clear Metro cache and test
npx expo start --clear
```

---

## 9. Component Reuse — Don't Reinvent

**Before creating a new input or button, check if a standardized version exists:**

| Component | Location | Use For |
|---|---|---|
| `MobileHeader` | `native/src/components/MobileHeader.tsx` | Every screen header |
| Search input pattern | `SearchScreen.tsx` `renderSearchInput()` | Any search field |
| CTA button pattern | `EGiftCardsScreen.tsx` Buy Now / Add to Bag | Primary purchase actions |
| Form input pattern | `ContactScreen.tsx` `InputField` | Contact forms, text inputs |

**If a component doesn't exist for your need, create it in `native/src/components/` and reuse it.**

---

## 10. When Adding New Screens

1. Import `MobileHeader` and place it at the top
2. Use `edges={['bottom']}` on `SafeAreaView` (not `['top']` — MobileHeader handles the top)
3. Do NOT add `headerShown: true` in `RootNavigator.tsx`
4. Use `THEME_RED` constant for all accent colors
5. Test on both iOS and Android (shadow/elevation behave differently)
6. Verify with `npx expo start --clear` after any babel/plugin change

---

## Quick Reference: Common Mistakes → Fix

| Mistake | Symptom | Fix |
|---|---|---|
| `hitSlop={10}` | Button not clickable, touch area too small | `hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}` |
| `style` object converted to string | No padding, no colors, flat UI | Check `tw.ts` proxy preserves `typeof a === 'object'` |
| `headerShown: true` + `MobileHeader` | Double header on screen | Remove `headerShown: true` from `Stack.Screen` |
| Green colors (`#059669`) | Inconsistent branding | Replace with `#ad3132` |
| Multiple `return <SafeAreaView>` | Crash on Android 11 | Single `SafeAreaView` with ternary children |
| Missing `key` on conditional elements | Native view reuse errors | Add stable `key` props to all conditional JSX |
| `className={undefined}` | `str.trim is not a function` crash | Babel plugin wraps in `String(expr ?? '')` |

---

> **Last Updated**: May 5, 2026  
> **Applies To**: All future native UI work in `native/src/screens/`, `native/src/components/`
