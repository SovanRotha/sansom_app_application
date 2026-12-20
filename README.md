# Sansom mobile app

The phone app for Sansom, built with Expo (SDK 58). It uses the same Laravel backend and accounts as the web app.

## Start it

1. Start the backend, from the `BackEnd` folder:

   ```bash
   php artisan serve                  # simulator or emulator only
   php artisan serve --host=0.0.0.0   # also for a real phone on the same Wi-Fi
   ```

2. Start the app, from this folder:

   ```bash
   npm install
   npx expo start
   ```

   Press `i` for the iPhone simulator or `a` for the Android emulator. On a real phone, scan the QR code with Expo Go.

## Where the app looks for the backend

With nothing set, it uses port 8000 on the computer that runs `npx expo start`. To use another address, create a `.env.local` file here:

```
EXPO_PUBLIC_API_URL=https://your-server.example/api
```

A build for the app stores always needs this address, and it should be `https`.

## Where things are

- `src/app`: the screens. Each file is one page.
- `src/components`: shared parts such as cards, buttons, pickers and charts.
- `src/lib`: everything without a design: backend calls (`api`), theme, dates, money and reports.
- `src/lib/records.ts`: the fields of budgets, bills, goals, recurring payments and the other simple lists.

## Uploading receipts and bank files

The app takes CSV, TXT, PNG, JPG and WebP files up to 10 MB. The text on a receipt photo is read on the phone, then checked by the backend. The reader is downloaded from cdn.jsdelivr.net, so scanning needs an internet connection.

## Before you commit

```bash
npm run typecheck
npx expo lint
```
