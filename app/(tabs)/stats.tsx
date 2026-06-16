// app/(tabs)/stats.tsx — stat cards, 7-day bars, GitHub heatmap, calendar
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { useCompletions, useHabits } from '../../hooks/useHabitsApi';
import { currentStreak, isoDate, lastNDays, shortWeekday } from '../../lib/dates';

// ---- helpers ----------------------------------------------------------------
function hexToRgb(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return { r, g, b };
}

function rateToColor(rate: number, primary: string, soft: string) {
  if (rate === 0) return soft;
  if (rate < 0.25) return primary + '44';
  if (rate < 0.5) return primary + '77';
  if (rate < 0.75) return primary + 'BB';
  return primary;
}

function getMonthLabel(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: 'short' });
}

// ---- sub-components ---------------------------------------------------------
function StatCard({ value, label, sub }: { value: string; label: string; sub?: string }) {
  const { theme } = useTheme();
  return (
    <View style={[styles.statCard, { backgroundColor: theme.card, borderRadius: theme.radius }, theme.shadow]}>
      <Text style={[styles.statValue, { color: theme.primary }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: theme.text }]}>{label}</Text>
      {sub && <Text style={[styles.statSub, { color: theme.textMuted }]}>{sub}</Text>}
    </View>
  );
}

// GitHub-style heatmap — 12 weeks × 7 days
function Heatmap({
  completions,
  habitCount,
}: {
  completions: Record<string, string[]>;
  habitCount: number;
}) {
  const { theme } = useTheme();
  const days = lastNDays(84); // 12 weeks
  // Group into columns of 7 (weeks)
  const weeks: string[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  const DAY_LABELS = ['M', 'W', 'F'];
  const CELL = 13;
  const GAP = 3;

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderRadius: theme.radius }, theme.shadow]}>
      <Text style={[styles.cardTitle, { color: theme.text }]}>12-Week Heatmap</Text>
      <View style={styles.heatmapRow}>
        {/* Y-axis labels */}
        <View style={styles.heatmapYAxis}>
          {[0, 2, 4].map((i) => (
            <Text key={i} style={[styles.heatmapAxisLabel, { color: theme.textMuted, marginTop: i === 0 ? 0 : (CELL + GAP) * 2 - 8 }]}>
              {DAY_LABELS[i / 2]}
            </Text>
          ))}
        </View>
        {/* Grid */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
            {/* Month labels row */}
            <View style={[styles.heatmapMonthRow, { marginBottom: GAP }]}>
              {weeks.map((week, wi) => {
                const label = wi === 0 || getMonthLabel(week[0]) !== getMonthLabel(weeks[wi - 1]?.[0] ?? '') ? getMonthLabel(week[0]) : '';
                return (
                  <Text key={wi} style={[styles.heatmapMonthLabel, { color: theme.textMuted, width: CELL + GAP }]}>
                    {label}
                  </Text>
                );
              })}
            </View>
            {/* Cells */}
            <View style={{ flexDirection: 'row', gap: GAP }}>
              {weeks.map((week, wi) => (
                <View key={wi} style={{ gap: GAP }}>
                  {week.map((d) => {
                    const rate = habitCount ? (completions[d]?.length ?? 0) / habitCount : 0;
                    const bg = rateToColor(rate, theme.primary, theme.primarySoft);
                    const isToday = d === isoDate();
                    return (
                      <View
                        key={d}
                        accessibilityLabel={`${d}: ${Math.round(rate * 100)}% complete`}
                        style={[
                          styles.heatCell,
                          { width: CELL, height: CELL, borderRadius: 3, backgroundColor: bg },
                          isToday && { borderWidth: 1.5, borderColor: theme.primary },
                        ]}
                      />
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>
      {/* Legend */}
      <View style={styles.heatLegend}>
        <Text style={[styles.heatLegendLabel, { color: theme.textMuted }]}>Less</Text>
        {[0, 0.25, 0.5, 0.75, 1].map((r) => (
          <View key={r} style={[styles.heatLegendCell, { backgroundColor: rateToColor(r, theme.primary, theme.primarySoft), borderRadius: 3 }]} />
        ))}
        <Text style={[styles.heatLegendLabel, { color: theme.textMuted }]}>More</Text>
      </View>
    </View>
  );
}

// Calendar view for a single month — shows completion dots under each day
function CalendarMonth({
  year,
  month,
  completions,
  habitCount,
}: {
  year: number;
  month: number; // 0-based
  completions: Record<string, string[]>;
  habitCount: number;
}) {
  const { theme } = useTheme();
  const firstDay = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = isoDate();
  const pad = (firstDay + 6) % 7; // Mon-first offset

  const cells: (number | null)[] = [
    ...Array(pad).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  return (
    <View>
      {/* Day headers */}
      <View style={styles.calRow}>
        {DAYS.map((d, i) => (
          <Text key={i} style={[styles.calDayHeader, { color: theme.textMuted }]}>{d}</Text>
        ))}
      </View>
      {/* Weeks */}
      {Array.from({ length: Math.ceil(cells.length / 7) }).map((_, wi) => (
        <View key={wi} style={styles.calRow}>
          {cells.slice(wi * 7, wi * 7 + 7).map((day, di) => {
            if (day === null) return <View key={di} style={styles.calCell} />;
            const mm = `${month + 1}`.padStart(2, '0');
            const dd = `${day}`.padStart(2, '0');
            const iso = `${year}-${mm}-${dd}`;
            const count = completions[iso]?.length ?? 0;
            const rate = habitCount ? count / habitCount : 0;
            const isToday = iso === todayStr;
            const isFuture = iso > todayStr;
            return (
              <View key={di} style={[styles.calCell, { alignItems: 'center' }]}>
                <View style={[
                  styles.calDayCircle,
                  isToday && { backgroundColor: theme.primary },
                ]}>
                  <Text style={[
                    styles.calDayNum,
                    { color: isToday ? '#fff' : isFuture ? theme.border : theme.text },
                  ]}>{day}</Text>
                </View>
                {!isFuture && count > 0 && (
                  <View style={[styles.calDot, { backgroundColor: rate >= 1 ? '#30A46C' : theme.primary }]} />
                )}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// ---- main screen ------------------------------------------------------------
export default function Stats() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const userId = user?.id ?? '';

  const habits = useHabits(userId).data ?? [];
  const completions = useCompletions(userId).data ?? {};
  const today = new Date();
  const todayStr = isoDate();

  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());

  const doneToday = completions[todayStr]?.length ?? 0;
  const streak = useMemo(() => currentStreak(completions), [completions]);
  const allTime = useMemo(
    () => Object.values(completions).reduce((s, a) => s + a.length, 0),
    [completions],
  );
  const activeDays = Object.keys(completions).length;

  const week = useMemo(() => {
    return lastNDays(7).map((d) => ({
      iso: d,
      label: shortWeekday(d),
      rate: habits.length ? (completions[d]?.length ?? 0) / habits.length : 0,
    }));
  }, [completions, habits.length]);

  const monthLabel = new Date(calYear, calMonth).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const prevMonth = () => { if (calMonth === 0) { setCalYear(y => y - 1); setCalMonth(11); } else setCalMonth(m => m - 1); };
  const nextMonth = () => { if (calMonth === 11) { setCalYear(y => y + 1); setCalMonth(0); } else setCalMonth(m => m + 1); };

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={[styles.heading, { color: theme.text }]}>Stats</Text>

      {/* Stat cards */}
      <View style={styles.statRow}>
        <StatCard value={`${habits.length}`} label="Habits" />
        <StatCard value={`${doneToday}/${habits.length}`} label="Today" />
        <StatCard value={`${streak} 🔥`} label="Streak" sub={streak > 0 ? 'days' : ''} />
      </View>
      <View style={styles.statRow}>
        <StatCard value={`${allTime}`} label="All-time completions" />
        <StatCard value={`${activeDays}`} label="Active days" />
      </View>

      {/* 7-day bar chart */}
      <View style={[styles.card, { backgroundColor: theme.card, borderRadius: theme.radius }, theme.shadow]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Last 7 Days</Text>
        <View style={styles.barChart} accessibilityRole="image" accessibilityLabel="7 day completion bar chart">
          {week.map((w) => (
            <View key={w.iso} style={styles.barCol}>
              <Text style={[styles.barPct, { color: theme.primary }]}>
                {w.rate > 0 ? `${Math.round(w.rate * 100)}%` : ''}
              </Text>
              <View style={[styles.barTrack, { backgroundColor: theme.primarySoft }]}>
                <View style={[styles.bar, { height: `${Math.max(4, w.rate * 100)}%`, backgroundColor: w.rate >= 1 ? '#30A46C' : theme.primary }]} />
              </View>
              <Text style={[styles.barLabel, { color: w.iso === todayStr ? theme.primary : theme.textMuted, fontWeight: w.iso === todayStr ? '800' : '600' }]}>{w.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Heatmap */}
      <Heatmap completions={completions} habitCount={habits.length} />

      {/* Calendar */}
      <View style={[styles.card, { backgroundColor: theme.card, borderRadius: theme.radius }, theme.shadow]}>
        <View style={styles.calHeader}>
          <Pressable onPress={prevMonth} accessibilityRole="button" accessibilityLabel="Previous month" style={styles.calNav}>
            <Text style={[styles.calNavTxt, { color: theme.primary }]}>‹</Text>
          </Pressable>
          <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 0 }]}>{monthLabel}</Text>
          <Pressable onPress={nextMonth} accessibilityRole="button" accessibilityLabel="Next month" style={styles.calNav}>
            <Text style={[styles.calNavTxt, { color: theme.primary }]}>›</Text>
          </Pressable>
        </View>
        <CalendarMonth
          year={calYear}
          month={calMonth}
          completions={completions}
          habitCount={habits.length}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32, gap: 12 },
  heading: { fontSize: 30, fontWeight: '800', marginBottom: 4 },
  statRow: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, padding: 16, alignItems: 'center', gap: 2 },
  statValue: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  statSub: { fontSize: 11 },
  card: { padding: 16 },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 14 },
  barChart: { flexDirection: 'row', alignItems: 'flex-end', height: 130, gap: 6 },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  barPct: { fontSize: 10, fontWeight: '700' },
  barTrack: { flex: 1, width: '80%', borderRadius: 6, overflow: 'hidden', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 6 },
  barLabel: { fontSize: 12 },
  // heatmap
  heatmapRow: { flexDirection: 'row', gap: 4 },
  heatmapYAxis: { justifyContent: 'flex-start', paddingTop: 18 },
  heatmapAxisLabel: { fontSize: 10, height: 16 },
  heatmapMonthRow: { flexDirection: 'row' },
  heatmapMonthLabel: { fontSize: 9, fontWeight: '600' },
  heatCell: {},
  heatLegend: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10, alignSelf: 'flex-end' },
  heatLegendLabel: { fontSize: 10 },
  heatLegendCell: { width: 12, height: 12 },
  // calendar
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  calNav: { padding: 8 },
  calNavTxt: { fontSize: 24, fontWeight: '600', lineHeight: 24 },
  calRow: { flexDirection: 'row', marginBottom: 4 },
  calCell: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  calDayHeader: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', paddingBottom: 6 },
  calDayCircle: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  calDayNum: { fontSize: 13, fontWeight: '600' },
  calDot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
});
