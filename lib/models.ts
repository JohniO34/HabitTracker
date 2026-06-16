// Domain models

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export type PublicUser = Omit<User, 'passwordHash'>;

export type Weekday = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export type FrequencyType = 'daily' | 'weekdays' | 'custom' | 'interval';
// daily    = every day
// weekdays = Mon–Fri only
// custom   = user picks specific days
// interval = every N hours (e.g. drink water every 2h)

export interface HabitSchedule {
  /** When the habit should be done / reminder fires */
  startHour: number;
  startMinute: number;
  /** Optional end time for ranged habits (e.g. Studying 15:00–17:30) */
  endHour?: number;
  endMinute?: number;
  frequency: FrequencyType;
  /** For frequency='custom': which days are selected */
  customDays?: Weekday[];
  /** For frequency='interval': fire every N hours */
  intervalHours?: number;
  /** Whether to send a notification for this habit */
  notifyEnabled: boolean;
  /** Scheduled notification identifiers (one per trigger slot) */
  notifIds?: string[];
}

export interface Habit {
  id: string;
  userId: string;
  name: string;
  emoji: string;
  color: string;
  schedule?: HabitSchedule;
  createdAt: string;
}

export type NewHabit = Pick<Habit, 'name' | 'emoji' | 'color'> & {
  schedule?: HabitSchedule;
};

export type CompletionMap = Record<string, string[]>;

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export const isApiError = (e: unknown): e is ApiError =>
  e instanceof ApiError ||
  (typeof e === 'object' && e !== null && (e as ApiError).name === 'ApiError');

// ---- display helpers -------------------------------------------------------

export function formatScheduleTime(schedule: HabitSchedule): string {
  const pad = (n: number) => `${n}`.padStart(2, '0');
  const start = `${pad(schedule.startHour)}:${pad(schedule.startMinute)}`;
  if (schedule.endHour !== undefined && schedule.endMinute !== undefined) {
    return `${start}–${pad(schedule.endHour)}:${pad(schedule.endMinute)}`;
  }
  return start;
}

export function formatFrequency(schedule: HabitSchedule): string {
  switch (schedule.frequency) {
    case 'daily': return 'Every day';
    case 'weekdays': return 'Weekdays';
    case 'interval': return `Every ${schedule.intervalHours}h`;
    case 'custom':
      return schedule.customDays?.join(', ') ?? 'Custom';
  }
}

export const WEEKDAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
