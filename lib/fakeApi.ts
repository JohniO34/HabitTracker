import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { ApiError, CompletionMap, Habit, NewHabit, PublicUser, User } from './models';
import { cancelHabitNotifications, scheduleHabitNotifications } from './notifications';

const KEYS = {
  users: 'server:users',
  habits: (userId: string) => `server:habits:${userId}`,
  completions: (userId: string) => `server:completions:${userId}`,
} as const;

const LATENCY_MS = 180;
const delay = (ms = LATENCY_MS) => new Promise<void>((r) => setTimeout(r, ms));

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}

async function writeJson(key: string, value: unknown) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

const sha256 = (s: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, s);
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const toPublic = (u: User): PublicUser => ({ id: u.id, email: u.email, createdAt: u.createdAt });

export const api = {
  async register(email: string, password: string): Promise<PublicUser> {
    await delay();
    const clean = email.trim().toLowerCase();
    if (!clean || !password) throw new ApiError(400, 'Email and password are required.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) throw new ApiError(400, 'Enter a valid email.');
    if (password.length < 6) throw new ApiError(400, 'Password must be at least 6 characters.');
    const users = await readJson<User[]>(KEYS.users, []);
    if (users.some((u) => u.email === clean)) throw new ApiError(409, 'An account with that email already exists.');
    const user: User = { id: uid(), email: clean, passwordHash: await sha256(password), createdAt: new Date().toISOString() };
    await writeJson(KEYS.users, [...users, user]);
    return toPublic(user);
  },

  async login(email: string, password: string): Promise<PublicUser> {
    await delay();
    const clean = email.trim().toLowerCase();
    const users = await readJson<User[]>(KEYS.users, []);
    const user = users.find((u) => u.email === clean);
    const hash = await sha256(password);
    if (!user || user.passwordHash !== hash) throw new ApiError(401, 'Invalid email or password.');
    return toPublic(user);
  },

  async getHabits(userId: string): Promise<Habit[]> {
    await delay();
    return readJson<Habit[]>(KEYS.habits(userId), []);
  },

  async createHabit(userId: string, input: NewHabit): Promise<Habit> {
    await delay();
    if (!input.name?.trim()) throw new ApiError(400, 'Habit name is required.');
    const habits = await readJson<Habit[]>(KEYS.habits(userId), []);
    const habit: Habit = {
      id: uid(), userId,
      name: input.name.trim(),
      emoji: input.emoji,
      color: input.color,
      schedule: input.schedule,
      createdAt: new Date().toISOString(),
    };
    if (habit.schedule?.notifyEnabled) {
      const notifIds = await scheduleHabitNotifications(habit);
      if (notifIds.length && habit.schedule) habit.schedule.notifIds = notifIds;
    }
    await writeJson(KEYS.habits(userId), [habit, ...habits]);
    return habit;
  },

  async updateHabit(userId: string, habitId: string, input: NewHabit): Promise<Habit> {
    await delay();
    if (!input.name?.trim()) throw new ApiError(400, 'Habit name is required.');
    const habits = await readJson<Habit[]>(KEYS.habits(userId), []);
    const idx = habits.findIndex((h) => h.id === habitId);
    if (idx === -1) throw new ApiError(404, 'Habit not found.');

    const old = habits[idx];

    // Cancel old notifications before rescheduling
    if (old.schedule?.notifIds?.length) {
      await cancelHabitNotifications(old.schedule.notifIds);
    }

    const updated: Habit = {
      ...old,
      name: input.name.trim(),
      emoji: input.emoji,
      color: input.color,
      schedule: input.schedule,
    };

    // Schedule new notifications if needed
    if (updated.schedule?.notifyEnabled) {
      const notifIds = await scheduleHabitNotifications(updated);
      if (updated.schedule) updated.schedule.notifIds = notifIds;
    }

    habits[idx] = updated;
    await writeJson(KEYS.habits(userId), habits);
    return updated;
  },

  async deleteHabit(userId: string, habitId: string): Promise<{ id: string }> {
    await delay();
    const habits = await readJson<Habit[]>(KEYS.habits(userId), []);
    const target = habits.find((h) => h.id === habitId);
    if (!target) throw new ApiError(404, 'Habit not found.');
    if (target.schedule?.notifIds?.length) {
      await cancelHabitNotifications(target.schedule.notifIds);
    }
    await writeJson(KEYS.habits(userId), habits.filter((h) => h.id !== habitId));
    const comps = await readJson<CompletionMap>(KEYS.completions(userId), {});
    for (const date of Object.keys(comps)) {
      comps[date] = comps[date].filter((id) => id !== habitId);
      if (!comps[date].length) delete comps[date];
    }
    await writeJson(KEYS.completions(userId), comps);
    return { id: habitId };
  },

  async getCompletions(userId: string): Promise<CompletionMap> {
    await delay();
    return readJson<CompletionMap>(KEYS.completions(userId), {});
  },

  async toggleCompletion(userId: string, habitId: string, date: string): Promise<CompletionMap> {
    await delay();
    const comps = await readJson<CompletionMap>(KEYS.completions(userId), {});
    const forDay = new Set(comps[date] ?? []);
    forDay.has(habitId) ? forDay.delete(habitId) : forDay.add(habitId);
    const next = [...forDay];
    if (next.length) comps[date] = next; else delete comps[date];
    await writeJson(KEYS.completions(userId), comps);
    return comps;
  },
};
