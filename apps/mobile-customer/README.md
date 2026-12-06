# Adams Store — Customer App

React Native CLI (bare, TypeScript) customer e-commerce app for the Adams backend — feature parity with `apps/storefront`.

## Requirements

- Node.js ≥ 18, a JDK 17 and Android Studio (Android) or Xcode + CocoaPods (iOS, macOS only).
- The `backend/` API running and reachable from your phone/emulator.

## Setup

```bash
cd apps/mobile-customer
npm install
cp .env.example .env   # edit values — see below
```

Android:
```bash
npx react-native run-android
```

iOS (macOS only):
```bash
cd ios && pod install && cd ..
npx react-native run-ios
```

## Environment variables (`.env`)

| Variable | Description |
|---|---|
| `API_BASE_URL` | Backend API base URL including `/api`. Android emulator → `http://10.0.2.2:8080/api`. Physical device → `http://<your-LAN-IP>:8080/api`. |
| `RAZORPAY_KEY_ID` | Optional local fallback only — the real key used at checkout comes from the backend's `/payments/razorpay/create-order` response per-order, matching how the storefront does it. |
| `GOOGLE_WEB_CLIENT_ID` | The **Web application** OAuth client ID from Google Cloud Console (not the Android client) — `@react-native-google-signin/google-signin` needs this even for the native Android flow, to request an `idToken` the backend can verify server-side. |

`react-native-config` reads `.env` at native build time — after changing it you must rebuild (`npx react-native run-android`), a JS-only reload is not enough.

## Native setup: Google Sign-In + Firebase Push Notifications

Both features need a Firebase project wired to this app's package name (`com.adamsecommerce.mobilecustomer`):

1. Create (or reuse) a Firebase project → Add an Android app with package name `com.adamsecommerce.mobilecustomer`.
2. Get your debug keystore's SHA-1 and add it to the Firebase Android app (Settings → Your apps → Add fingerprint):
   ```bash
   keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android
   ```
   (Use your release keystore's SHA-1 too before shipping a signed build.)
3. Download `google-services.json` from Firebase and place it at `android/app/google-services.json`.
4. Uncomment the two lines left as placeholders in `android/build.gradle` (the `classpath("com.google.gms:google-services:...")` line) and `android/app/build.gradle` (the `apply plugin: "com.google.gms.google-services"` line) — they're commented out by default because the build fails hard if `google-services.json` doesn't exist yet.
5. In Firebase Authentication → Sign-in method, enable Google, and copy the generated **Web client ID** into `GOOGLE_WEB_CLIENT_ID` in `.env`.
6. iOS: download `GoogleService-Info.plist` from the same Firebase project's iOS app and add it to the Xcode project (drag into `ios/AdamsCustomer/`), then follow `@react-native-google-signin/google-signin`'s iOS setup (URL scheme in `Info.plist`) and `@react-native-firebase/app`'s iOS setup (Podfile `use_frameworks!` if needed) from their own docs — these are Xcode-project edits this environment can't safely make by hand.

Without steps 3–4, the app still runs fine — Google Sign-In and push notifications just silently no-op (OTP login and everything else works normally).

## Native setup: Razorpay

`react-native-razorpay` autolinks with RN's standard autolinking — no manual native edits needed for a debug build. Before a release build, follow Razorpay's own Android Proguard rules (https://razorpay.com/docs/payments/payment-gateway/android-integration/standard/) if you enable code shrinking.

## What's implemented

- **Onboarding** — a "check delivery availability" banner on Home opens a pincode-check modal (`/delivery/check-pincode`). *Simplification from the web app*: the storefront's `LocationPromptModal` auto-detects GPS and reverse-geocodes via free third-party APIs before ever hitting the backend; reproducing that here would need an additional native geolocation + permissions dependency, so this build asks the shopper to type their pincode directly against the same backend endpoint instead.
- **Auth** — Mobile + 6-digit OTP login and signup (`/customers/otp/*`, `/customers/signup`), Google Sign-In (`@react-native-google-signin/google-signin` → `/customers/google-login`), with Privacy Policy / Refund Policy / Terms links on the login screen.
- **Home** — hero banner carousel, category strip, Bestsellers/New Arrivals rails, notification bell with unread badge, cart badge.
- **Shop/Search** — category/subcategory/section filters, search, sort, infinite-scroll pagination, wishlist-filtered view.
- **Product Detail** — image gallery, variant selector (price/MRP/discount/stock per variant), wishlist toggle, quantity + add to cart, description, reviews list + submit review form, expandable return/refund policy summary linking to the full Policy screen.
- **Wishlist** — view, remove (tap through to product to move to cart).
- **Cart** — quantity +/-/remove, coupon apply/remove with auto re-validation when the cart changes, delivery-charge estimate.
- **Checkout** — address selector + add address, COD or Razorpay payment method, real delivery/discount quote (`/orders/preview`), Razorpay native checkout (`react-native-razorpay`) → backend signature verification → Payment Success/Failed screens.
- **Orders** — list with status + payment badges; Order Detail with items, price breakdown, delivery tracking, status timeline, Cancel Order (reason required, only while PENDING/CONFIRMED), refund status display.
- **Profile** — view/edit name+email, saved addresses CRUD, referral code + native share sheet, logout, policy links.
- **Policy screen** — `/pages/:slug` parity (privacy-policy, refund-policy, return-policy, shipping-policy, terms-and-conditions).
- **Notifications** — list, mark read/all-read, tap-through to the referenced order; device token registration on login via Firebase messaging (see native setup above).

## Verification run in this environment

`npx tsc --noEmit` and `npx eslint src App.tsx index.js` both pass with zero errors (a handful of non-blocking `react-native/no-inline-styles` warnings only). Native Android/iOS builds were not run here (no emulator/Xcode in this sandbox) — please verify `run-android`/`run-ios`, the Razorpay checkout flow, and Google Sign-In on your own machine (the latter two need real credentials this environment doesn't have) before shipping.
