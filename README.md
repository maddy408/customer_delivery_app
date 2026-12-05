# Adams Customer & Delivery Mobile Apps

Two React Native CLI (bare, TypeScript) apps built against the Adams e-commerce backend:

- **[mobile-customer/](mobile-customer/)** — the customer shopping app (browse, cart, checkout with Razorpay/COD, orders, profile, notifications).
- **[mobile-delivery/](mobile-delivery/)** — the delivery driver app (assigned deliveries, status updates, COD collection).

Each app is independent — see its own README for setup, environment variables, and native (Google Sign-In / Firebase / Razorpay) configuration steps:

- [mobile-customer/README.md](mobile-customer/README.md)
- [mobile-delivery/README.md](mobile-delivery/README.md)

## Quick start

```bash
cd mobile-customer && npm install && cp .env.example .env
cd ../mobile-delivery && npm install && cp .env.example .env
```

Both apps expect the Adams backend API reachable at the `API_BASE_URL` set in each app's `.env` (see each README for emulator vs. physical-device values).
