import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/fakeApi';
import { qk } from '../lib/queryClient';
import { CompletionMap, Habit, NewHabit } from '../lib/models';

function sortByTime(habits: Habit[]): Habit[] {
  return [...habits].sort((a, b) => {
    const aStart = a.schedule ? a.schedule.startHour * 60 + a.schedule.startMinute : Infinity;
    const bStart = b.schedule ? b.schedule.startHour * 60 + b.schedule.startMinute : Infinity;
    return aStart - bStart;
  });
}

export function useHabits(userId: string) {
  return useQuery({
    queryKey: qk.habits(userId),
    queryFn: async () => sortByTime(await api.getHabits(userId)),
    enabled: !!userId,
  });
}

export function useCompletions(userId: string) {
  return useQuery({
    queryKey: qk.completions(userId),
    queryFn: () => api.getCompletions(userId),
    enabled: !!userId,
  });
}

export function useAddHabit(userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewHabit) => api.createHabit(userId, input),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: qk.habits(userId) });
      const prev = qc.getQueryData<Habit[]>(qk.habits(userId)) ?? [];
      const optimistic: Habit = {
        id: `temp-${Date.now()}`, userId,
        name: input.name.trim(), emoji: input.emoji, color: input.color,
        schedule: input.schedule, createdAt: new Date().toISOString(),
      };
      qc.setQueryData<Habit[]>(qk.habits(userId), sortByTime([optimistic, ...prev]));
      return { prev };
    },
    onError: (_e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(qk.habits(userId), ctx.prev); },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.habits(userId) }),
  });
}

export function useUpdateHabit(userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ habitId, input }: { habitId: string; input: NewHabit }) =>
      api.updateHabit(userId, habitId, input),
    onMutate: async ({ habitId, input }) => {
      await qc.cancelQueries({ queryKey: qk.habits(userId) });
      const prev = qc.getQueryData<Habit[]>(qk.habits(userId)) ?? [];
      const updated = prev.map((h) =>
        h.id === habitId
          ? { ...h, name: input.name.trim(), emoji: input.emoji, color: input.color, schedule: input.schedule }
          : h,
      );
      qc.setQueryData<Habit[]>(qk.habits(userId), sortByTime(updated));
      return { prev };
    },
    onError: (_e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(qk.habits(userId), ctx.prev); },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.habits(userId) }),
  });
}

export function useDeleteHabit(userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (habitId: string) => api.deleteHabit(userId, habitId),
    onMutate: async (habitId) => {
      await qc.cancelQueries({ queryKey: qk.habits(userId) });
      const prev = qc.getQueryData<Habit[]>(qk.habits(userId)) ?? [];
      qc.setQueryData<Habit[]>(qk.habits(userId), prev.filter((h) => h.id !== habitId));
      return { prev };
    },
    onError: (_e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(qk.habits(userId), ctx.prev); },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: qk.habits(userId) });
      qc.invalidateQueries({ queryKey: qk.completions(userId) });
    },
  });
}

export function useToggleCompletion(userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ habitId, date }: { habitId: string; date: string }) =>
      api.toggleCompletion(userId, habitId, date),
    onMutate: async ({ habitId, date }) => {
      await qc.cancelQueries({ queryKey: qk.completions(userId) });
      const prev = qc.getQueryData<CompletionMap>(qk.completions(userId)) ?? {};
      const next: CompletionMap = JSON.parse(JSON.stringify(prev));
      const day = new Set(next[date] ?? []);
      day.has(habitId) ? day.delete(habitId) : day.add(habitId);
      const arr = [...day];
      if (arr.length) next[date] = arr; else delete next[date];
      qc.setQueryData(qk.completions(userId), next);
      return { prev };
    },
    onError: (_e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(qk.completions(userId), ctx.prev); },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.completions(userId) }),
  });
}
