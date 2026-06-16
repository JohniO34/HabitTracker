// lib/notifications.ts — per-habit scheduled notifications

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { Habit, HabitSchedule, Weekday } from './models';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const PREF_KEY = 'notif:globalPrefs';
const CHANNEL_ID = 'habit-reminders';

export interface NotifPrefs {
  enabled: boolean;
  hour: number;
  minute: number;
  notifId: string | null;
}

const DEFAULT_PREFS: NotifPrefs = { enabled: false, hour: 20, minute: 0, notifId: null };

export async function ensureChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Habit Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#6C63FF',
    });
  }
}

export async function requestPermission(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function getNotifPrefs(): Promise<NotifPrefs> {
  try {
    const raw = await AsyncStorage.getItem(PREF_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch { return DEFAULT_PREFS; }
}

async function saveNotifPrefs(prefs: NotifPrefs) {
  await AsyncStorage.setItem(PREF_KEY, JSON.stringify(prefs));
}

// ---- Global daily reminder (Profile screen) --------------------------------

export async function scheduleDailyReminder(hour: number, minute: number): Promise<NotifPrefs> {
  await ensureChannel();
  const prev = await getNotifPrefs();
  if (prev.notifId) await Notifications.cancelScheduledNotificationAsync(prev.notifId).catch(() => {});
  const granted = await requestPermission();
  if (!granted) {
    const p: NotifPrefs = { enabled: false, hour, minute, notifId: null };
    await saveNotifPrefs(p); return p;
  }
  const notifId = await Notifications.scheduleNotificationAsync({
    content: {
      title: '🔥 Habit check-in time!',
      body: "Don't break your streak — log today's habits.",
      sound: true, data: { screen: '/(tabs)/today' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
  });
  const p: NotifPrefs = { enabled: true, hour, minute, notifId };
  await saveNotifPrefs(p); return p;
}

export async function cancelDailyReminder(): Promise<NotifPrefs> {
  const prev = await getNotifPrefs();
  if (prev.notifId) await Notifications.cancelScheduledNotificationAsync(prev.notifId).catch(() => {});
  const p: NotifPrefs = { ...prev, enabled: false, notifId: null };
  await saveNotifPrefs(p); return p;
}

export async function sendTestNotification() {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title: '✅ Notifications working!', body: "You'll get reminders at your set times.", sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2 },
  });
}

// ---- Per-habit notifications -----------------------------------------------

const WEEKDAY_MAP: Record<Weekday, number> = {
  Sun: 1, Mon: 2, Tue: 3, Wed: 4, Thu: 5, Fri: 6, Sat: 7,
};

/**
 * Schedule notifications for a single habit based on its schedule.
 * Returns the list of notifIds that were created.
 */
export async function scheduleHabitNotifications(habit: Habit): Promise<string[]> {
  if (!habit.schedule?.notifyEnabled) return [];
  await ensureChannel();
  const granted = await requestPermission();
  if (!granted) return [];

  const { startHour, startMinute, frequency, customDays, intervalHours } = habit.schedule;
  const ids: string[] = [];

  const content = {
    title: `${habit.emoji} Time for: ${habit.name}`,
    body: formatScheduleTime(habit.schedule),
    sound: true,
    data: { habitId: habit.id, screen: '/(tabs)/today' },
  };

  try {
    if (frequency === 'daily') {
      const id = await Notifications.scheduleNotificationAsync({
        content,
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: startHour, minute: startMinute },
      });
      ids.push(id);
    } else if (frequency === 'weekdays') {
      for (const day of (['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as Weekday[])) {
        const id = await Notifications.scheduleNotificationAsync({
          content,
          trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: WEEKDAY_MAP[day], hour: startHour, minute: startMinute },
        });
        ids.push(id);
      }
    } else if (frequency === 'custom' && customDays?.length) {
      for (const day of customDays) {
        const id = await Notifications.scheduleNotificationAsync({
          content,
          trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: WEEKDAY_MAP[day], hour: startHour, minute: startMinute },
        });
        ids.push(id);
      }
    } else if (frequency === 'interval' && intervalHours) {
      const id = await Notifications.scheduleNotificationAsync({
        content,
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: intervalHours * 3600, repeats: true },
      });
      ids.push(id);
    }
  } catch (e) {
    console.warn('Failed to schedule habit notification:', e);
  }

  return ids;
}

export async function cancelHabitNotifications(notifIds: string[]) {
  await Promise.allSettled(notifIds.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
}

function formatScheduleTime(schedule: HabitSchedule): string {
  const pad = (n: number) => `${n}`.padStart(2, '0');
  const start = `${pad(schedule.startHour)}:${pad(schedule.startMinute)}`;
  if (schedule.endHour !== undefined && schedule.endMinute !== undefined) {
    return `${start}–${pad(schedule.endHour)}:${pad(schedule.endMinute)}`;
  }
  return start;
}
