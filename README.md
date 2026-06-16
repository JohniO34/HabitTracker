# Habit Tracker

A React Native (Expo SDK 54) habit tracker with offline-first sync, built for the
Mobile Application Development capstone. Auth + habit CRUD + daily completions,
streaks, and 7-day stats — all backed by a simulated REST API so it runs anywhere
with **no external backend to start or host**.

## Stack

- **Expo SDK 54** (React Native 0.81, React 19.1)
- **expo-router v6** — file-based navigation, deep linking via `habittracker://`
- **TanStack Query v5** — server-state cache, optimistic updates, offline mutation queue
- **AsyncStorage** — persistence for the simulated API, the query cache, and the session
- **expo-crypto** — SHA-256 password hashing (no plaintext passwords stored)
- **@react-native-community/netinfo** — drives React Query's online/offline manager
- **TypeScript**, strict mode

## Run it

```bash
npm install
npx expo install   # aligns native module versions to SDK 54
npx expo start
```

Press `i` (iOS), `a` (Android), or scan the QR with Expo Go.

```bash
npm test           # unit tests (data layer + date/streak logic)
```

## Architecture

```
app/                     expo-router screens
  _layout.tsx            providers + mount-safe auth redirect
  index.tsx              -> /login
  login.tsx, register.tsx
  (tabs)/
    _layout.tsx          bottom tabs + auth guard + offline banner
    today.tsx            progress + toggle completions
    habits.tsx           add (modal) / delete habits
    stats.tsx            stat cards + 7-day bar chart
    profile.tsx          avatar, totals, dark-mode toggle, logout
lib/
  fakeApi.ts             simulated REST backend (Repository / data-source)
  queryClient.ts         QueryClient + NetInfo onlineManager + persister
  auth.tsx               session Context
  theme.tsx              design tokens + light/dark Context
  ui.tsx                 shared Card / PrimaryButton / OfflineBanner
  dates.ts               pure date + streak helpers
  models.ts              types + ApiError
hooks/
  useHabitsApi.ts        typed query/mutation hooks (optimistic)
  useOnline.ts           connectivity hook
storage.ts               functional data API (named-contract compatibility)
__tests__/               jest tests
```

**Data flow:** screens → typed hooks (`hooks/useHabitsApi`) → TanStack Query →
`lib/fakeApi` (simulated network) → AsyncStorage. Screens never touch storage
directly; the UI only ever sees cached server state.

## How offline sync works

`NetInfo` reports connectivity to React Query's `onlineManager`. Mutations use
`networkMode: 'online'`, so when the device is offline a write (toggle a habit,
add/delete) is **paused and queued** instead of failing — the UI still updates
optimistically. The query cache *and* the paused mutations are persisted to
AsyncStorage via `PersistQueryClientProvider`. On reconnect (or next launch),
`resumePausedMutations()` replays the queue against the API. The banner at the top
of the tabs shows "Offline — queued" / "Syncing…".

## Security note

Passwords are hashed with SHA-256 before storage; plaintext is never persisted.
This is a client-side demo hash, not production auth (no salt, no server) — a real
app would hash server-side with a slow KDF (bcrypt/argon2).
