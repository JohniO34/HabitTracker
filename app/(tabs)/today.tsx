import React, { useCallback, useRef, useMemo } from 'react';
import {
  Animated, FlatList, Pressable, StyleSheet, Text, View, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { useCompletions, useHabits, useToggleCompletion } from '../../hooks/useHabitsApi';
import { isoDate, prettyToday, currentStreak } from '../../lib/dates';
import { Habit, formatScheduleTime, formatFrequency } from '../../lib/models';

function HabitRow({ item, done, onToggle }: { item: Habit; done: boolean; onToggle: () => void }) {
  const { theme } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;

  const handlePress = useCallback(() => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.93, duration: 70, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, bounciness: 14 }),
    ]).start();
    Haptics.impactAsync(done ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
    onToggle();
  }, [done, onToggle, scale]);

  const hasSchedule = !!item.schedule;
  const timeStr = hasSchedule ? formatScheduleTime(item.schedule!) : null;
  const freqStr = hasSchedule ? formatFrequency(item.schedule!) : null;

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={handlePress}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={`${item.name}, ${done ? 'completed' : 'not completed'}`}
        style={[
          styles.row,
          { backgroundColor: theme.card, borderRadius: theme.radius, borderLeftColor: item.color },
          theme.shadow,
          done && { opacity: 0.65 },
        ]}
      >
        <Text style={styles.rowEmoji}>{item.emoji}</Text>
        <View style={styles.rowBody}>
          <Text
            style={[styles.rowName, { color: theme.text }, done && { textDecorationLine: 'line-through', color: theme.textMuted }]}
            numberOfLines={1}
          >
            {item.name}
          </Text>
          {timeStr && (
            <View style={styles.rowMeta}>
              <Ionicons name="time-outline" size={11} color={theme.textMuted} />
              <Text style={[styles.rowTime, { color: theme.textMuted }]}>{timeStr}</Text>
              {freqStr && (
                <>
                  <Text style={[styles.rowDot, { color: theme.border }]}>·</Text>
                  <Text style={[styles.rowTime, { color: theme.textMuted }]}>{freqStr}</Text>
                </>
              )}
            </View>
          )}
        </View>
        <View style={[styles.check, { backgroundColor: done ? item.color : 'transparent', borderColor: done ? item.color : theme.border }]}>
          {done && <Ionicons name="checkmark" size={15} color="#fff" />}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function Today() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const userId = user?.id ?? '';
  const today = isoDate();

  const habitsQ = useHabits(userId);
  const compsQ = useCompletions(userId);
  const toggle = useToggleCompletion(userId);

  const habits = habitsQ.data ?? [];
  const completions = compsQ.data ?? {};
  const doneToday = useMemo(() => new Set(completions[today] ?? []), [completions, today]);
  const pct = habits.length ? Math.round((doneToday.size / habits.length) * 100) : 0;
  const clampedPct = Math.min(pct, 100);
  const streak = useMemo(() => currentStreak(completions), [completions]);
  const allDone = habits.length > 0 && doneToday.size >= habits.length;

  if (habitsQ.isLoading) return (
    <View style={[styles.center, { backgroundColor: theme.bg }]}>
      <ActivityIndicator color={theme.primary} size="large" />
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Gradient header */}
      <View style={[styles.header, { backgroundColor: theme.primary }]}>
        <View>
          <Text style={styles.dateText}>{prettyToday()}</Text>
          <Text style={styles.todayTitle}>{allDone ? '🎉 All done!' : 'Today'}</Text>
        </View>
        {streak > 0 && (
          <View style={styles.streakBadge}>
            <Text style={styles.streakFlame}>🔥</Text>
            <Text style={styles.streakNum}>{streak}</Text>
            <Text style={styles.streakLabel}>day{streak !== 1 ? 's' : ''}</Text>
          </View>
        )}
      </View>

      {/* Progress */}
      <View style={[styles.progressCard, { backgroundColor: theme.card }, theme.shadow]}>
        <View style={styles.progressTop}>
          <Text style={[styles.progressLabel, { color: theme.text }]}>{doneToday.size} of {habits.length} completed</Text>
          <Text style={[styles.progressPct, { color: theme.primary }]}>{clampedPct}%</Text>
        </View>
        <View style={[styles.track, { backgroundColor: theme.primarySoft }]}>
          <View style={[styles.fill, { width: `${clampedPct}%`, backgroundColor: allDone ? '#30A46C' : theme.primary }]} />
        </View>
      </View>

      <FlatList
        data={habits}
        keyExtractor={(h) => h.id}
        renderItem={({ item }) => (
          <HabitRow
            item={item}
            done={doneToday.has(item.id)}
            onToggle={() => toggle.mutate({ habitId: item.id, date: today })}
          />
        )}
        contentContainerStyle={{ paddingBottom: 24, gap: 10 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🌱</Text>
            <Text style={[styles.emptyText, { color: theme.textMuted }]}>No habits yet. Add one from the Habits tab.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dateText: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600' },
  todayTitle: { color: '#fff', fontSize: 32, fontWeight: '800', marginTop: 2 },
  streakBadge: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  streakFlame: { fontSize: 22 },
  streakNum: { color: '#fff', fontSize: 22, fontWeight: '800', lineHeight: 26 },
  streakLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '600' },
  progressCard: { marginHorizontal: 16, marginTop: -12, borderRadius: 16, padding: 16, marginBottom: 12 },
  progressTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  progressLabel: { fontSize: 14, fontWeight: '600' },
  progressPct: { fontSize: 14, fontWeight: '800' },
  track: { height: 8, borderRadius: 999, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 999 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 14, marginHorizontal: 16, borderLeftWidth: 4 },
  rowEmoji: { fontSize: 26 },
  rowBody: { flex: 1, gap: 3 },
  rowName: { fontSize: 16, fontWeight: '700' },
  rowMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rowTime: { fontSize: 12 },
  rowDot: { fontSize: 12 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingTop: 60, gap: 12, paddingHorizontal: 16 },
  emptyEmoji: { fontSize: 56 },
  emptyText: { fontSize: 15, textAlign: 'center' },
});
