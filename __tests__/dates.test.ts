// __tests__/dates.test.ts
import { currentStreak, isoDate, lastNDays } from '../lib/dates';

describe('isoDate', () => {
  it('formats a date as local YYYY-MM-DD', () => {
    expect(isoDate(new Date(2025, 0, 5))).toBe('2025-01-05');
    expect(isoDate(new Date(2025, 11, 31))).toBe('2025-12-31');
  });
});

describe('lastNDays', () => {
  it('returns n days ending today, oldest first', () => {
    const from = new Date(2025, 2, 10);
    expect(lastNDays(3, from)).toEqual(['2025-03-08', '2025-03-09', '2025-03-10']);
  });
});

describe('currentStreak', () => {
  const today = new Date(2025, 2, 10);

  it('counts consecutive completed days up to today', () => {
    const comps = {
      '2025-03-10': ['a'],
      '2025-03-09': ['a'],
      '2025-03-08': ['b'],
    };
    expect(currentStreak(comps, today)).toBe(3);
  });

  it('still counts a streak that ended yesterday (today not yet done)', () => {
    const comps = { '2025-03-09': ['a'], '2025-03-08': ['a'] };
    expect(currentStreak(comps, today)).toBe(2);
  });

  it('returns 0 when there is a gap', () => {
    const comps = { '2025-03-07': ['a'] };
    expect(currentStreak(comps, today)).toBe(0);
  });
});
