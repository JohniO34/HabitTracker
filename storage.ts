// storage.ts
//
// Functional data API matching the original capstone contract. The app itself
// talks to the data layer through TanStack Query hooks (see hooks/useHabitsApi),
// but these named functions are kept so the documented contract holds and so the
// layer can be unit-tested directly. Everything delegates to lib/fakeApi.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './lib/fakeApi';
import { CompletionMap, Habit, NewHabit, PublicUser } from './lib/models';

const SESSION_KEY = 'session:user';

export async function registerUser(email: string, password: string): Promise<PublicUser> {
  const user = await api.register(email, password);
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(user));
  return user;
}

export async function loginUser(email: string, password: string): Promise<PublicUser> {
  const user = await api.login(email, password);
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(user));
  return user;
}

export async function logoutUser(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_KEY);
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  return raw ? (JSON.parse(raw) as PublicUser) : null;
}

export function getHabits(userId: string): Promise<Habit[]> {
  return api.getHabits(userId);
}

export function addHabit(userId: string, habit: NewHabit): Promise<Habit> {
  return api.createHabit(userId, habit);
}

export async function deleteHabit(userId: string, habitId: string): Promise<void> {
  await api.deleteHabit(userId, habitId);
}

export function getCompletions(userId: string): Promise<CompletionMap> {
  return api.getCompletions(userId);
}

export function toggleCompletion(
  userId: string,
  habitId: string,
  date: string,
): Promise<CompletionMap> {
  return api.toggleCompletion(userId, habitId, date);
}
