import React, { useState, useRef, useCallback } from 'react';
import {
  Alert, Animated, FlatList, Modal, Pressable, ScrollView,
  StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../../lib/auth';
import { HABIT_COLORS, HABIT_EMOJIS, useTheme } from '../../lib/theme';
import { useAddHabit, useDeleteHabit, useHabits, useUpdateHabit } from '../../hooks/useHabitsApi';
import { PrimaryButton } from '../../lib/ui';
import {
  Habit, HabitSchedule, Weekday, WEEKDAYS,
  formatScheduleTime, formatFrequency, FrequencyType, NewHabit,
} from '../../lib/models';

const pad = (n: number) => `${n}`.padStart(2, '0');

// ---- Time selector ---------------------------------------------------------
function TimeField({ label, hour, minute, onChange }: {
  label: string; hour: number; minute: number;
  onChange: (h: number, m: number) => void;
}) {
  const { theme } = useTheme();
  const bump = (field: 'h' | 'm', dir: 1 | -1) => {
    Haptics.selectionAsync();
    if (field === 'h') onChange((hour + dir + 24) % 24, minute);
    else onChange(hour, (minute + dir * 5 + 60) % 60);
  };
  return (
    <View style={styles.timeField}>
      <Text style={[styles.timeFieldLabel, { color: theme.textMuted }]}>{label}</Text>
      <View style={styles.timeRow}>
        <View style={styles.timeCol}>
          <Pressable onPress={() => bump('h', 1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Increase hour">
            <Ionicons name="chevron-up" size={20} color={theme.primary} />
          </Pressable>
          <Text style={[styles.timeDigit, { color: theme.text, backgroundColor: theme.bg }]}>{pad(hour)}</Text>
          <Pressable onPress={() => bump('h', -1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Decrease hour">
            <Ionicons name="chevron-down" size={20} color={theme.primary} />
          </Pressable>
        </View>
        <Text style={[styles.timeSep, { color: theme.primary }]}>:</Text>
        <View style={styles.timeCol}>
          <Pressable onPress={() => bump('m', 1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Increase minute">
            <Ionicons name="chevron-up" size={20} color={theme.primary} />
          </Pressable>
          <Text style={[styles.timeDigit, { color: theme.text, backgroundColor: theme.bg }]}>{pad(minute)}</Text>
          <Pressable onPress={() => bump('m', -1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Decrease minute">
            <Ionicons name="chevron-down" size={20} color={theme.primary} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// ---- Habit card — tap to edit, long press to delete ------------------------
function HabitCard({
  item, onEdit, onDelete,
}: { item: Habit; onEdit: () => void; onDelete: () => void }) {
  const { theme } = useTheme();
  const [revealed, setRevealed] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;

  const handleLongPress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.97, duration: 70, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1.02, duration: 70, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 70, useNativeDriver: true }),
    ]).start();
    setRevealed(true);
  }, [scale]);

  const handleDelete = useCallback(() => {
    Alert.alert('Delete habit', `Remove "${item.name}"?`, [
      { text: 'Cancel', style: 'cancel', onPress: () => setRevealed(false) },
      {
        text: 'Delete', style: 'destructive', onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          onDelete();
          setRevealed(false);
        },
      },
    ]);
  }, [item.name, onDelete]);

  const handlePress = useCallback(() => {
    if (revealed) { setRevealed(false); return; }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onEdit();
  }, [revealed, onEdit]);

  return (
    <Animated.View style={[styles.cardWrap, { transform: [{ scale }] }]}>
      <Pressable
        onPress={handlePress}
        onLongPress={handleLongPress}
        delayLongPress={400}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}. Tap to edit, long press to delete.`}
        style={[
          styles.card,
          {
            backgroundColor: theme.card,
            borderRadius: theme.radius,
            borderLeftColor: item.color,
            borderWidth: revealed ? 1.5 : 0,
            borderColor: revealed ? theme.danger : 'transparent',
          },
          theme.shadow,
        ]}
      >
        <Text style={styles.cardEmoji}>{item.emoji}</Text>
        <View style={styles.cardBody}>
          <Text style={[styles.cardName, { color: theme.text }]} numberOfLines={1}>{item.name}</Text>
          {item.schedule && (
            <Text style={[styles.cardMeta, { color: theme.textMuted }]}>
              {formatScheduleTime(item.schedule)} · {formatFrequency(item.schedule)}
            </Text>
          )}
          {revealed && (
            <Text style={[styles.cardHint, { color: theme.danger }]}>Tap × to delete · tap card to cancel</Text>
          )}
        </View>
        {revealed ? (
          <Pressable
            onPress={handleDelete}
            accessibilityRole="button"
            accessibilityLabel={`Confirm delete ${item.name}`}
            hitSlop={12}
            style={[styles.deleteX, { backgroundColor: theme.danger }]}
          >
            <Ionicons name="close" size={18} color="#fff" />
          </Pressable>
        ) : (
          <Ionicons name="chevron-forward" size={16} color={theme.border} />
        )}
      </Pressable>
    </Animated.View>
  );
}

// ---- Shared habit form used by both Add and Edit ---------------------------
interface FormState {
  name: string;
  emoji: string;
  emojiInput: string;
  color: string;
  customColor: string;
  schedule: HabitSchedule;
  hasEndTime: boolean;
  showSchedule: boolean;
}

const DEFAULT_SCHEDULE: HabitSchedule = {
  startHour: 9, startMinute: 0, frequency: 'daily', notifyEnabled: false,
};

function emptyForm(): FormState {
  return {
    name: '', emoji: '🔥', emojiInput: '🔥',
    color: HABIT_COLORS[0], customColor: '',
    schedule: { ...DEFAULT_SCHEDULE },
    hasEndTime: false, showSchedule: false,
  };
}

function formFromHabit(habit: Habit): FormState {
  return {
    name: habit.name,
    emoji: habit.emoji,
    emojiInput: habit.emoji,
    color: HABIT_COLORS.includes(habit.color) ? habit.color : HABIT_COLORS[0],
    customColor: HABIT_COLORS.includes(habit.color) ? '' : habit.color,
    schedule: habit.schedule ? { ...habit.schedule } : { ...DEFAULT_SCHEDULE },
    hasEndTime: habit.schedule?.endHour !== undefined,
    showSchedule: !!habit.schedule,
  };
}

function HabitForm({
  form, setForm,
}: { form: FormState; setForm: React.Dispatch<React.SetStateAction<FormState>> }) {
  const { theme } = useTheme();
  const resolvedColor = form.customColor.match(/^#[0-9A-Fa-f]{6}$/) ? form.customColor : form.color;

  const setSchedule = (updater: (s: HabitSchedule) => HabitSchedule) =>
    setForm((f) => ({ ...f, schedule: updater(f.schedule) }));

  const toggleDay = (day: Weekday) => {
    const curr = form.schedule.customDays ?? [];
    const next = curr.includes(day) ? curr.filter((d) => d !== day) : [...curr, day];
    setSchedule((s) => ({ ...s, customDays: next }));
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14 }} keyboardShouldPersistTaps="handled">
      {/* Live preview */}
      <View style={[styles.preview, { backgroundColor: theme.bg, borderLeftColor: resolvedColor }]}>
        <Text style={styles.previewEmoji}>{form.emoji}</Text>
        <View>
          <Text style={[styles.previewName, { color: form.name ? theme.text : theme.textMuted }]}>
            {form.name || 'Habit name…'}
          </Text>
          {form.showSchedule && (
            <Text style={[styles.previewTime, { color: theme.primary }]}>
              {formatScheduleTime(form.schedule)} · {formatFrequency(form.schedule)}
            </Text>
          )}
        </View>
      </View>

      {/* Name */}
      <TextInput
        value={form.name}
        onChangeText={(t) => setForm((f) => ({ ...f, name: t }))}
        placeholder="Habit name"
        placeholderTextColor={theme.textMuted}
        style={[styles.input, { color: theme.text, backgroundColor: theme.bg, borderColor: theme.border }]}
        accessibilityLabel="Habit name"
        returnKeyType="done"
      />

      {/* Emoji */}
      <View>
        <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>ICON — type or pick</Text>
        <View style={styles.emojiRow}>
          <TextInput
            value={form.emojiInput}
            onChangeText={(t) => {
              const val = t.trim() || '🔥';
              setForm((f) => ({ ...f, emojiInput: t, emoji: val }));
            }}
            style={[styles.emojiInput, { borderColor: theme.primary, backgroundColor: theme.bg, color: theme.text }]}
            accessibilityLabel="Type an emoji"
            placeholder="😀"
            placeholderTextColor={theme.textMuted}
            maxLength={8}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
            <View style={styles.emojiGrid}>
              {HABIT_EMOJIS.map((e) => (
                <Pressable
                  key={e}
                  onPress={() => setForm((f) => ({ ...f, emoji: e, emojiInput: e }))}
                  accessibilityRole="button" accessibilityLabel={`Emoji ${e}`}
                  accessibilityState={{ selected: form.emoji === e }}
                  style={[styles.emojiBtn, { backgroundColor: theme.bg }, form.emoji === e && { backgroundColor: theme.primarySoft, borderColor: theme.primary, borderWidth: 2 }]}
                >
                  <Text style={styles.emojiTxt}>{e}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>

      {/* Color */}
      <View>
        <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>COLOR</Text>
        <View style={styles.colorRow}>
          {HABIT_COLORS.map((c) => (
            <Pressable
              key={c}
              onPress={() => setForm((f) => ({ ...f, color: c, customColor: '' }))}
              accessibilityRole="button" accessibilityLabel={`Color ${c}`}
              style={[styles.colorBtn, { backgroundColor: c }, form.color === c && !form.customColor && styles.colorSelected]}
            >
              {form.color === c && !form.customColor && <Ionicons name="checkmark" size={14} color="#fff" />}
            </Pressable>
          ))}
        </View>
        <View style={styles.hexRow}>
          <Text style={[styles.hexHash, { color: theme.textMuted }]}>#</Text>
          <TextInput
            value={form.customColor.replace('#', '')}
            onChangeText={(t) => setForm((f) => ({ ...f, customColor: `#${t.toUpperCase()}` }))}
            placeholder="Custom hex e.g. FF6B35"
            placeholderTextColor={theme.textMuted}
            maxLength={6}
            autoCapitalize="characters"
            style={[styles.hexInput, { color: theme.text, backgroundColor: theme.bg, borderColor: resolvedColor }]}
            accessibilityLabel="Custom color hex code"
          />
          {form.customColor.match(/^#[0-9A-Fa-f]{6}$/) && (
            <View style={[styles.hexPreview, { backgroundColor: form.customColor }]} />
          )}
        </View>
      </View>

      {/* Schedule toggle */}
      <Pressable
        onPress={() => { Haptics.selectionAsync(); setForm((f) => ({ ...f, showSchedule: !f.showSchedule })); }}
        accessibilityRole="button" accessibilityLabel="Toggle schedule"
        style={[styles.scheduleToggle, { backgroundColor: form.showSchedule ? theme.primarySoft : theme.bg, borderColor: form.showSchedule ? theme.primary : theme.border }]}
      >
        <Ionicons name={form.showSchedule ? 'time' : 'time-outline'} size={18} color={form.showSchedule ? theme.primary : theme.textMuted} />
        <Text style={[styles.scheduleToggleTxt, { color: form.showSchedule ? theme.primary : theme.textMuted }]}>
          {form.showSchedule ? 'Remove schedule' : 'Add schedule & reminder'}
        </Text>
      </Pressable>

      {form.showSchedule && (
        <View style={[styles.scheduleBox, { backgroundColor: theme.bg, borderRadius: theme.radius, borderColor: theme.border }]}>
          <TimeField
            label="Start time"
            hour={form.schedule.startHour} minute={form.schedule.startMinute}
            onChange={(h, m) => setSchedule((s) => ({ ...s, startHour: h, startMinute: m }))}
          />

          <View style={styles.endTimeRow}>
            <Text style={[styles.endTimeLabel, { color: theme.text }]}>End time (optional)</Text>
            <Switch
              value={form.hasEndTime}
              onValueChange={(v) => {
                setForm((f) => ({
                  ...f, hasEndTime: v,
                  schedule: v
                    ? { ...f.schedule, endHour: f.schedule.startHour + 1, endMinute: f.schedule.startMinute }
                    : { ...f.schedule, endHour: undefined, endMinute: undefined },
                }));
              }}
              trackColor={{ true: theme.primary }}
              accessibilityLabel="Toggle end time"
            />
          </View>
          {form.hasEndTime && (
            <TimeField
              label="End time"
              hour={form.schedule.endHour ?? form.schedule.startHour + 1}
              minute={form.schedule.endMinute ?? form.schedule.startMinute}
              onChange={(h, m) => setSchedule((s) => ({ ...s, endHour: h, endMinute: m }))}
            />
          )}

          <Text style={[styles.sectionLabel, { color: theme.textMuted, marginTop: 4 }]}>FREQUENCY</Text>
          <View style={styles.freqRow}>
            {(['daily', 'weekdays', 'custom', 'interval'] as FrequencyType[]).map((f) => (
              <Pressable
                key={f}
                onPress={() => { Haptics.selectionAsync(); setSchedule((s) => ({ ...s, frequency: f })); }}
                accessibilityRole="button" accessibilityState={{ selected: form.schedule.frequency === f }}
                style={[styles.freqBtn, { borderColor: form.schedule.frequency === f ? theme.primary : theme.border, backgroundColor: form.schedule.frequency === f ? theme.primarySoft : theme.card }]}
              >
                <Text style={[styles.freqTxt, { color: form.schedule.frequency === f ? theme.primary : theme.textMuted }]}>
                  {f === 'daily' ? 'Daily' : f === 'weekdays' ? 'Weekdays' : f === 'custom' ? 'Custom days' : 'Every N hours'}
                </Text>
              </Pressable>
            ))}
          </View>

          {form.schedule.frequency === 'custom' && (
            <View style={styles.daysRow}>
              {WEEKDAYS.map((d) => {
                const sel = form.schedule.customDays?.includes(d);
                return (
                  <Pressable
                    key={d} onPress={() => toggleDay(d)}
                    accessibilityRole="checkbox" accessibilityState={{ checked: !!sel }}
                    accessibilityLabel={d}
                    style={[styles.dayBtn, { backgroundColor: sel ? theme.primary : theme.bg, borderColor: sel ? theme.primary : theme.border }]}
                  >
                    <Text style={[styles.dayTxt, { color: sel ? '#fff' : theme.textMuted }]}>{d.slice(0, 2)}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {form.schedule.frequency === 'interval' && (
            <View style={styles.intervalRow}>
              <Text style={[styles.intervalLabel, { color: theme.text }]}>Remind every:</Text>
              <View style={styles.intervalStepRow}>
                {[1, 2, 3, 4, 6, 8, 12].map((h) => (
                  <Pressable
                    key={h} onPress={() => setSchedule((s) => ({ ...s, intervalHours: h }))}
                    accessibilityRole="button" accessibilityState={{ selected: form.schedule.intervalHours === h }}
                    style={[styles.intervalBtn, { backgroundColor: form.schedule.intervalHours === h ? theme.primary : theme.bg, borderColor: form.schedule.intervalHours === h ? theme.primary : theme.border }]}
                  >
                    <Text style={[styles.intervalBtnTxt, { color: form.schedule.intervalHours === h ? '#fff' : theme.textMuted }]}>{h}h</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          <View style={styles.notifRow}>
            <View style={styles.notifLeft}>
              <Ionicons name="notifications-outline" size={18} color={theme.primary} />
              <Text style={[styles.notifLabel, { color: theme.text }]}>Send reminder notification</Text>
            </View>
            <Switch
              value={form.schedule.notifyEnabled}
              onValueChange={(v) => setSchedule((s) => ({ ...s, notifyEnabled: v }))}
              trackColor={{ true: theme.primary }}
              accessibilityLabel="Enable reminder notification"
            />
          </View>
        </View>
      )}

      <View style={{ height: 20 }} />
    </ScrollView>
  );
}

// ---- Main screen -----------------------------------------------------------
export default function Habits() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const userId = user?.id ?? '';

  const habitsQ = useHabits(userId);
  const addHabit = useAddHabit(userId);
  const updateHabit = useUpdateHabit(userId);
  const deleteHabit = useDeleteHabit(userId);

  // Modal state: null = closed, undefined = add mode, Habit = edit mode
  const [modalHabit, setModalHabit] = useState<Habit | null | undefined>(null);
  const isOpen = modalHabit !== null;
  const isEditing = modalHabit !== undefined && modalHabit !== null;

  const [form, setForm] = useState<FormState>(emptyForm());

  const openAdd = () => {
    setForm(emptyForm());
    setModalHabit(undefined); // undefined = add mode
  };

  const openEdit = (habit: Habit) => {
    setForm(formFromHabit(habit));
    setModalHabit(habit);
  };

  const closeModal = () => {
    setModalHabit(null);
    setForm(emptyForm());
  };

  const resolvedColor = form.customColor.match(/^#[0-9A-Fa-f]{6}$/) ? form.customColor : form.color;

  const submit = () => {
    if (!form.name.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const input: NewHabit = {
      name: form.name,
      emoji: form.emoji,
      color: resolvedColor,
      schedule: form.showSchedule
        ? { ...form.schedule, ...(!form.hasEndTime ? { endHour: undefined, endMinute: undefined } : {}) }
        : undefined,
    };

    if (isEditing && modalHabit) {
      updateHabit.mutate({ habitId: modalHabit.id, input });
    } else {
      addHabit.mutate(input);
    }
    closeModal();
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.heading, { color: theme.text }]}>Habits</Text>
          <Text style={[styles.sub, { color: theme.textMuted }]}>{habitsQ.data?.length ?? 0} active</Text>
        </View>
        <Pressable
          onPress={openAdd}
          accessibilityRole="button" accessibilityLabel="Add new habit"
          style={[styles.addBtn, { backgroundColor: theme.primary }]}
        >
          <Ionicons name="add" size={28} color="#fff" />
        </Pressable>
      </View>

      {habitsQ.data && habitsQ.data.length > 0 && (
        <Text style={[styles.hint, { color: theme.textMuted }]}>
          Tap to edit · Long press to delete
        </Text>
      )}

      <FlatList
        data={habitsQ.data ?? []}
        keyExtractor={(h) => h.id}
        renderItem={({ item }) => (
          <HabitCard
            item={item}
            onEdit={() => openEdit(item)}
            onDelete={() => deleteHabit.mutate(item.id)}
          />
        )}
        contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🎯</Text>
            <Text style={[styles.emptyText, { color: theme.textMuted }]}>Tap + to add your first habit.</Text>
          </View>
        }
      />

      {/* ---- Add / Edit Modal ---- */}
      <Modal visible={isOpen} animationType="slide" transparent onRequestClose={closeModal}>
        <Pressable style={styles.backdrop} onPress={closeModal} />
        <View style={[styles.sheet, { backgroundColor: theme.card }]}>
          <View style={[styles.grabber, { backgroundColor: theme.border }]} />

          {/* Header row */}
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: theme.text }]}>
              {isEditing ? 'Edit habit' : 'New habit'}
            </Text>
            <Pressable onPress={closeModal} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
              <Ionicons name="close-circle" size={26} color={theme.textMuted} />
            </Pressable>
          </View>

          <HabitForm form={form} setForm={setForm} />

          <PrimaryButton
            label={isEditing ? 'Save changes' : 'Add habit'}
            onPress={submit}
            disabled={!form.name.trim()}
          />
          <View style={{ height: 32 }} />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 4 },
  heading: { fontSize: 30, fontWeight: '800' },
  sub: { fontSize: 13, marginTop: 2 },
  addBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  hint: { fontSize: 12, paddingHorizontal: 16, marginBottom: 8 },
  cardWrap: { marginHorizontal: 16 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 14, borderLeftWidth: 4 },
  cardEmoji: { fontSize: 26 },
  cardBody: { flex: 1, gap: 2 },
  cardName: { fontSize: 16, fontWeight: '700' },
  cardMeta: { fontSize: 12 },
  cardHint: { fontSize: 11, marginTop: 2 },
  deleteX: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyEmoji: { fontSize: 56 },
  emptyText: { fontSize: 15, textAlign: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 12 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sheetTitle: { fontSize: 22, fontWeight: '800' },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderLeftWidth: 4 },
  previewEmoji: { fontSize: 28 },
  previewName: { fontSize: 16, fontWeight: '600' },
  previewTime: { fontSize: 12, marginTop: 2 },
  input: { height: 50, borderRadius: 12, paddingHorizontal: 14, fontSize: 16, borderWidth: 1.5 },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 8 },
  emojiRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  emojiInput: { width: 72, height: 46, borderRadius: 12, borderWidth: 2, textAlign: 'center', fontSize: 24, paddingHorizontal: 4 },
  emojiGrid: { flexDirection: 'row', gap: 6 },
  emojiBtn: { width: 42, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  emojiTxt: { fontSize: 22 },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
  colorBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  colorSelected: { borderWidth: 3, borderColor: '#fff' },
  hexRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hexHash: { fontSize: 16, fontWeight: '700' },
  hexInput: { flex: 1, height: 42, borderRadius: 10, borderWidth: 1.5, paddingHorizontal: 10, fontSize: 14, letterSpacing: 1 },
  hexPreview: { width: 36, height: 36, borderRadius: 18 },
  scheduleToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: 12, borderWidth: 1.5 },
  scheduleToggleTxt: { fontSize: 15, fontWeight: '600' },
  scheduleBox: { padding: 16, gap: 12, borderWidth: 1 },
  timeField: { gap: 6 },
  timeFieldLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timeCol: { alignItems: 'center', gap: 6 },
  timeDigit: { fontSize: 32, fontWeight: '800', width: 60, textAlign: 'center', borderRadius: 10, paddingVertical: 4 },
  timeSep: { fontSize: 28, fontWeight: '800', marginBottom: 4 },
  endTimeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  endTimeLabel: { fontSize: 15, fontWeight: '600' },
  freqRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  freqBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5 },
  freqTxt: { fontSize: 13, fontWeight: '700' },
  daysRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  dayBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  dayTxt: { fontSize: 12, fontWeight: '700' },
  intervalRow: { gap: 8 },
  intervalLabel: { fontSize: 14, fontWeight: '600' },
  intervalStepRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  intervalBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5 },
  intervalBtnTxt: { fontSize: 13, fontWeight: '700' },
  notifRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 },
  notifLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notifLabel: { fontSize: 15, fontWeight: '600' },
});
