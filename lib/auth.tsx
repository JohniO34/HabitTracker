// lib/auth.tsx — session state as React Context (not prop drilling, not globals).
// Holds the current PublicUser, persists it, and exposes login/register/logout
// that delegate to the api layer.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './fakeApi';
import { PublicUser } from './models';

const SESSION_KEY = 'session:user';

interface AuthCtx {
  user: PublicUser | null;
  /** false until the persisted session has been read from disk */
  hydrated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(SESSION_KEY);
        if (alive && raw) setUser(JSON.parse(raw) as PublicUser);
      } catch {
        // ignore — treat as logged out
      } finally {
        if (alive) setHydrated(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const persist = async (u: PublicUser | null) => {
    setUser(u);
    if (u) await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(u));
    else await AsyncStorage.removeItem(SESSION_KEY);
  };

  const login = useCallback(async (email: string, password: string) => {
    const u = await api.login(email, password);
    await persist(u);
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    const u = await api.register(email, password);
    await persist(u);
  }, []);

  const logout = useCallback(async () => {
    await persist(null);
  }, []);

  const value = useMemo(
    () => ({ user, hydrated, login, register, logout }),
    [user, hydrated, login, register, logout],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
