# Native App ↔ Backend Update Audit

Comparison of the deployed backend (`https://quickcartmitra.in`, repo `MERN_NATIVE_ECOM_2026_REDUXTOOLKIT_UPGRADE-`) against the native app (`native/`). Lists what must be updated in the app to stay in sync with the server/web application.

Audit date: 2026-12-13

---

## 1. Bugs to fix first

### 1.1 `/api/admin/settings` is admin-only — settings fetch always fails
- `src/lib/settings.ts:79` and `src/screens/AccountScreen.tsx:201` call `GET /api/admin/settings` with `auth:false`.
- Backend requires `isAuthenticated, isAdmin` → always 401 → `fetchSettings()` silently returns `{}`.
- Result: native Google client ID, deep-link scheme, push flags never load.
- **Fix:** use the public `GET /api/config` endpoint (same one the web app uses via `client/src/hooks/useConfig.ts`). It returns all settings keys plus `googleClientId`, `razorpayKeyId`, shipping/tax config, `vapidPublicKey`, etc.

### 1.2 Newsletter form is dead UI
- `src/screens/HomeScreen.tsx` (~line 1168, 2344) and `src/screens/BlogsScreen.tsx` (~line 89, 408) render email inputs but never submit.
- **Fix:** wire to `POST /api/newsletter/subscribe`.

### 1.3 Deep-link host mismatch
- `app.json` intent filter verifies `mern-native-ecom-2026-reduxtoolkit-ve2y.onrender.com` only.
- Production domain is `quickcartmitra.in`; `https://quickcartmitra.in/.well-known/assetlinks.json` already contains `com.shivayurveda.nativeapp` + cert fingerprints.
- **Fix:** add `quickcartmitra.in` as an intent-filter host so `/reset-password` App Links open the app.

### 1.4 API base URL points at Render, not production domain
- `.env` / `eas.json` use `https://mern-native-ecom-2026-reduxtoolkit-ve2y.onrender.com`.
- Same backend, but `EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_API_URL_HOST` should be `https://quickcartmitra.in` to match the verified domain.

### 1.5 Account deletion not wired
- `AccountScreen.tsx` shows "contact admin/support" but backend has `DELETE /api/users/me`.
- **Fix:** call it and clear local auth state.

---

## 2. Feature gaps (backend supports, app doesn't)

| # | Feature | Backend endpoints | Notes |
|---|---------|-------------------|-------|
| 1 | **Wishlist** | `GET/POST/DELETE /api/wishlist`, `PUT /api/wishlist/:productId/notify`, plus `/api/users/:id/wishlist*` | Zero wishlist code in app. `notify` powers price-drop alerts. |
| 2 | **Loyalty program** | `GET /api/loyalty/me`, `/config`, `/ledger`; `POST /referral/apply`, `/activity/claim`, `/redeem/preview` | `createOrder` already accepts `loyaltyPointsRedeemed` — checkout redemption supported server-side. |
| 3 | **Server-side cart sync** | `GET/POST /api/cart`, `PUT/DELETE /api/cart/items/:itemId`, `POST /api/cart/merge` | App cart is SecureStore-only (`src/lib/cartPersistence.ts`). No abandoned-cart recovery, no cross-device cart. |
| 4 | **CMS-driven content** | `/api/pages(/:slug)`, `/api/mobile-menu`, `/api/mega-menu`, `/api/announcements`, `/api/dynamic-content(/all)`, `/api/storefronts/current(/modules)`, `/api/sections/current/sections/:page` | App UI is hardcoded; web is theme-editor-driven. Even pages + mobile-menu would allow admin changes without app releases. |
| 5 | **Grouped products** | `GET /api/grouped-products`, `/active`, `/slug/:slug` | Unused. |
| 6 | **QR Scanner + scanned coupons** | `GET/POST /api/scanners`, `/api/scanners/share`, `GET/POST /api/scanned-coupons`, `PATCH /:id/applied` | Whole feature missing. |
| 7 | **Payment gateways (PayU, Gokwik)** | `/api/payu/order|verify|status`, `/api/gokwik/order|verify|status`, `GET /api/payment-gateways/public` | App only implements Razorpay (`/api/razorpay/order|verify`). App already fetches gateway config — checkout must branch per enabled gateway. |
| 8 | **Paid appointments** | `POST /api/appointments/payment/create-order|verify|webhook` | `BookAppointmentScreen` has no payment flow; paid service types can't be booked. |
| 9 | **Real-time chat** | Socket.io at `/socket.io/chat`; `POST /chat/sessions/:id/read|/feedback`; `/chat/push/subscribe|unsubscribe` | App polls REST messages (`LiveChatScreen.tsx`). No realtime, read receipts, or push opt-in. |
| 10 | **Spin campaign extras** | `GET /spin-campaigns/:id/eligibility`, `GET /my/spin-histories`, `/my/unclaimed-spin-coupons`, `POST /my/claim-spin-prize` | App uses only `GET /spin-campaigns/:id` + `POST /:id/spin`. |
| 11 | **Shiprocket serviceability** | `GET /api/shiprocket/serviceability` | App uses external `api.postalpincode.in` only. |
| 12 | **Misc content** | `GET /api/home-videos`, `/api/brands`, `GET /api/gumlet/gallery|shop|settings`, `POST /api/gumlet/track/:id/view` | Optional parity with web homepage. |
| 13 | **Product feed** | `GET /api/feed/products/rss|csv`, `/sitemap.xml` | Probably not needed in-app. |

---

## 3. Already aligned (no change needed)

- **Auth:** login, register, OTP send/verify/resend, Google, Facebook, forgot/reset password (`/api/auth/*`, `/api/users/me`)
- **Catalog:** products (featured/bestsellers/new/byIds/reviews), categories, collections, banners (+blog banners), blogs, testimonials, careers
- **Cart/checkout read:** `GET /api/cart?userId=`, promo messages, promo timers, config, payment-gateways/shipment-providers public
- **Orders:** `POST /api/orders` (accepts `couponCode`, `giftCardCode`, `giftCardAmount`, `loyaltyPointsRedeemed`), `GET /api/orders(/:id|/:id/track)`, addresses CRUD
- **Payments (Razorpay):** `/api/razorpay/order|verify`, `/api/razorpay/giftcard-order|verify-giftcard`, `GET /api/giftcard-orders/:id`
- **Coupons/gift cards:** `POST /api/coupons/validate`, `POST /api/coupons/active`, `POST /api/giftcards/validate` — redeemed server-side inside `createOrder`
- **Appointments (free):** service-types, availability, my-appointments, cancel, feedback, my-stats
- **Chat (REST):** bot-config, sessions, messages, tickets
- **Spin (base):** campaigns list/detail/spin
- **User:** alerts, push-token, preferences, recently-viewed, recently-added-to-cart, track-activity
- **Contact:** `POST /api/contacts`

---

## 4. Suggested order of work

1. **Bug-fix PR:** items 1.1–1.5 (settings endpoint, newsletter submit, deep-link host, API URL, account deletion).
2. **High-value features:** wishlist + server-side cart sync (enables abandoned-cart recovery and cross-device cart).
3. **Commerce parity:** PayU/Gokwik gateway branching, paid-appointment payments, loyalty earn/redeem.
4. **Experience:** Socket.io live chat, CMS pages/mobile-menu, grouped products, QR scanner, spin extras.
