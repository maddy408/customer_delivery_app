# Adams Delivery — Driver App

React Native CLI (bare, TypeScript) app for delivery staff: view assigned deliveries, update delivery status, and collect COD.

## Requirements

- Node.js ≥ 18, a JDK 17 and Android Studio (Android) or Xcode + CocoaPods (iOS, macOS only).
- The `backend/` API running and reachable from your phone/emulator.
- A staff account whose role has the `delivery.driver` permission (a `DRIVER` role with this permission is seeded by `backend/database/migrate_delivery_driver_access.php` — see "Backend setup" below). Admins (`delivery.manage`) can also sign in and see every delivery, same as admin-pos.

## Setup

```bash
cd apps/mobile-delivery
npm install
cp .env.example .env   # edit API_BASE_URL — see below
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
| `API_BASE_URL` | Base URL of the backend API, including `/api`. Android emulator → `http://10.0.2.2:8080/api` (10.0.2.2 is the emulator's alias for your machine's localhost). Physical device → `http://<your-LAN-IP>:8080/api`. |

`react-native-config` reads `.env` at native build time — after changing it you must rebuild (`npx react-native run-android`), a JS-only reload is not enough.

## Backend setup (one-time, run from `backend/`)

```bash
php database/migrate_delivery_driver_access.php
```

This adds a `delivery.driver` permission (scoped: a driver only ever sees/updates deliveries assigned to *them*, unlike `delivery.manage` which sees everything) and a `DRIVER` role carrying it. Create a driver's login the same way as any other staff account (admin-pos → Users), assigning the `DRIVER` role.

To actually assign a delivery to a driver so it shows up in their app, call (as an admin/`delivery.manage` token):
```
PATCH /api/deliveries/{id}/driver
{ "driver_id": 123 }
```
(`driver_id: null` unassigns.) This is additive — it does not change `delivery_channel` or affect courier-partner assignment, so `apps/admin-pos`'s existing delivery screens are unaffected.

## What's implemented

- **Login** — `/api/auth/login`, persists the access + refresh token, auto-refreshes on a 401 and retries the original request once.
- **Dashboard** — the 4 summary cards (`/api/deliveries/summary`), scoped to the driver's own deliveries automatically server-side.
- **Deliveries list** — status filter chips (all 9 delivery statuses), search, infinite scroll, pull-to-refresh.
- **Delivery detail** — order/customer info, Call Customer (`tel:`) and Open in Maps, items, full status history, Update Status (enforces the same transition table as the backend) and Collect COD (amount is locked to the exact value the backend requires).
- **COD summary** — pending vs. collected, split from the deliveries list client-side (no dedicated backend filter exists for this split).
- **Profile** — driver name/role and logout.

## Native setup notes

- **`react-native-config`**: Android wiring (`dotenv.gradle`) is already applied in `android/app/build.gradle`. No further Android setup needed. iOS needs the one-time steps from https://github.com/lugg/react-native-config#ios (adding the `ReactNativeConfig` build phase) before the env var resolves correctly on a real device/simulator.
- No Google Sign-In or Razorpay in this app — it only talks to the staff (`/api/auth/*`) and delivery endpoints.

## Verification run in this environment

`npx tsc --noEmit` and `npx eslint src App.tsx index.js` both pass with zero errors (a handful of non-blocking `react-native/no-inline-styles` style warnings only). Native Android/iOS builds were not run here (no emulator/Xcode in this sandbox) — please verify `run-android`/`run-ios` on your machine before shipping.
