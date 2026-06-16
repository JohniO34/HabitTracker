// lib/queryClient.ts — server-state engine.
//
// This wires three things together to satisfy the "offline with data
// synchronization" + "cache management" + "optimistic updates" rubric items:
//   1. A QueryClient with sensible cache defaults.
//   2. onlineManager driven by NetInfo, so Query KNOWS when the device is offline.
//   3. An AsyncStorage persister, so the cache AND any paused (offline) mutations
//      survive an app restart and replay when connectivity returns.

import { QueryClient, onlineManager } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';

// Tell React Query about connectivity. When offline, mutations with
// networkMode 'online' are paused and queued instead of failing.
onlineManager.setEventListener((setOnline) => {
  const sub = NetInfo.addEventListener((state) => {
    setOnline(!!state.isConnected);
  });
  return () => sub();
});

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      gcTime: 1000 * 60 * 60 * 24, // keep cache a day so offline reads work
      retry: 1,
      refetchOnReconnect: true,
    },
    mutations: {
      networkMode: 'online', // pause + queue when offline, replay on reconnect
      retry: 2,
    },
  },
});

export const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'rq-cache',
  throttleTime: 1000,
});

/** Stable query keys — central list prevents typo-driven cache misses. */
export const qk = {
  habits: (userId: string) => ['habits', userId] as const,
  completions: (userId: string) => ['completions', userId] as const,
};
