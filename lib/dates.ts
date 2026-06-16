// lib/dates.ts — small, pure, easily testable date utilities.

/** Local YYYY-MM-DD for a given date (defaults to today). Avoids UTC off-by-one. */
export function isoDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Last `n` days ending today, oldest first. */
export function lastNDays(n: number, from: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(from);
    d.setDate(from.getDate() - i);
    out.push(isoDate(d));
  }
  return out;
}

export function prettyToday(d: Date = new Date()): string {
  return d.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function shortWeekday(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 1);
}

/**
 * Current streak: consecutive days up to and including today with at least one
 * completion. Pure function over the completion map so it's unit-testable.
 */
export function currentStreak(
  completions: Record<string, string[]>,
  from: Date = new Date(),
): number {
  let streak = 0;
  const cursor = new Date(from);
  // allow today to be empty without breaking a streak earned through yesterday
  if (!(completions[isoDate(cursor)]?.length)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (completions[isoDate(cursor)]?.length) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
