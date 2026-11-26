# Ridify admin dashboard

The app no longer calls any server. Everything under `lib/api` runs on the device:

- lib/api/admin.ts          local admin data (users, KYC, properties) + admin login
- lib/api/local-db.ts       AsyncStorage / SecureStore helpers
- store/admin-store.ts      zustand store (data, actions, derived notifications)
- components/admin/ui.tsx   shared UI kit
- app/admin/**              screens

Open it at the route /admin.

Admin sign-in is the `ADMIN_LOGIN` constant in lib/api/admin.ts (default `admin` / `ridify-admin`).
Change it before sharing a build: it ships inside the app, so it is not real protection.

Users come from accounts created on this phone. KYC and properties stay empty until something saves them
(listings published from the landlord upload screen show up here).
