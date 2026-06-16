// app/_layout.tsx — wraps the app in all providers and performs the initial
// auth redirect only AFTER the navigator has mounted (the two-useEffect pattern).

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { asyncStoragePersister, queryClient } from '../lib/queryClient';
import { AuthProvider, useAuth } from '../lib/auth';
import { ThemeProvider, useTheme } from '../lib/theme';

function LoadingScreen() {
  return (
    <View style={styles.loading}>
      <Text style={styles.logo}>🔥</Text>
      <ActivityIndicator color="#fff" />
    </View>
  );
}

function RootNavigator() {
  const router = useRouter();
  const { user, hydrated } = useAuth();
  const { isDark } = useTheme();
  const [ready, setReady] = useState(false);

  // 1) mark the navigator as mounted
  useEffect(() => {
    setReady(true);
  }, []);

  // 2) once mounted AND session is hydrated, redirect
  useEffect(() => {
    if (!ready || !hydrated) return;
    router.replace(user ? '/(tabs)/today' : '/login');
  }, [ready, hydrated, user, router]);

  if (!ready || !hydrated) return <LoadingScreen />;

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{ persister: asyncStoragePersister }}
        onSuccess={() => {
          // replay any mutations that were queued while offline
          queryClient.resumePausedMutations();
        }}
      >
        <ThemeProvider>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </ThemeProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: '#6C63FF', alignItems: 'center', justifyContent: 'center', gap: 16 },
  logo: { fontSize: 64 },
});
