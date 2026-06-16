// app/(tabs)/profile.tsx — notifications, dark mode, haptics, stats
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { useCompletions, useHabits } from '../../hooks/useHabitsApi';
import {
  cancelDailyReminder,
  getNotifPrefs,
  NotifPrefs,
  scheduleDailyReminder,
  sendTestNotification,
} from '../../lib/notifications';
import { currentStreak } from '../../lib/dates';

// Simple time picker — scrollable hour + minute
function TimePicker({
  hour,
  minute,
  onChange,
}: {
  hour: number;
  minute: number;
  onChange: (h: number, m: number) => void;
}) {
  const { theme } = useTheme();
  const [h, setH] = useState(hour);
  const [m, setM] = useState(minute);

  const fmt = (n: number) => `${n}`.padStart(2, '0');

  const bump = (field: 'h' | 'm', dir: 1 | -1) => {
    Haptics.selectionAsync();
    if (field === 'h') {
      const next = (h + dir + 24) % 24;
      setH(next);
      onChange(next, m);
    } else {
      const next = (m + dir * 5 + 60) % 60;
      setM(next);
      onChange(h, next);
    }
  };

  const ArrowBtn = ({ field, dir }: { field: 'h' | 'm'; dir: 1 | -1 }) => (
    <Pressable onPress={() => bump(field, dir)} style={styles.arrowBtn} hitSlop={8} accessibilityRole="button">
      <Ionicons name={dir === 1 ? 'chevron-up' : 'chevron-down'} size={22} color={theme.primary} />
    </Pressable>
  );

  return (
    <View style={styles.timePicker}>
      <View style={styles.timeCol}>
        <ArrowBtn field="h" dir={1} />
        <Text style={[styles.timeDigit, { color: theme.text }]}>{fmt(h)}</Text>
        <ArrowBtn field="h" dir={-1} />
      </View>
      <Text style={[styles.timeSep, { color: theme.primary }]}>:</Text>
      <View style={styles.timeCol}>
        <ArrowBtn field="m" dir={1} />
        <Text style={[styles.timeDigit, { color: theme.text }]}>{fmt(m)}</Text>
        <ArrowBtn field="m" dir={-1} />
      </View>
    </View>
  );
}

function SettingRow({
  icon,
  label,
  sub,
  right,
  onPress,
  danger,
}: {
  icon: string;
  label: string;
  sub?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  danger?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.settingRow, { opacity: pressed && onPress ? 0.7 : 1 }]}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={label}
    >
      <View style={[styles.settingIcon, { backgroundColor: danger ? '#FFE5E5' : theme.primarySoft }]}>
        <Ionicons name={icon as any} size={18} color={danger ? theme.danger : theme.primary} />
      </View>
      <View style={styles.settingText}>
        <Text style={[styles.settingLabel, { color: danger ? theme.danger : theme.text }]}>{label}</Text>
        {sub && <Text style={[styles.settingSub, { color: theme.textMuted }]}>{sub}</Text>}
      </View>
      {right}
    </Pressable>
  );
}

export default function Profile() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { theme, isDark, toggle: toggleTheme } = useTheme();
  const userId = user?.id ?? '';

  const habits = useHabits(userId).data ?? [];
  const completions = useCompletions(userId).data ?? {};

  const totalCompletions = useMemo(
    () => Object.values(completions).reduce((s, a) => s + a.length, 0),
    [completions],
  );
  const streak = useMemo(() => currentStreak(completions), [completions]);
  const initial = (user?.email?.[0] ?? '?').toUpperCase();

  // Notification state
  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>({ enabled: false, hour: 20, minute: 0, notifId: null });
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [pendingH, setPendingH] = useState(20);
  const [pendingM, setPendingM] = useState(0);
  const [savingNotif, setSavingNotif] = useState(false);

  useEffect(() => {
    getNotifPrefs().then((p) => { setNotifPrefs(p); setPendingH(p.hour); setPendingM(p.minute); });
  }, []);

  const handleNotifToggle = async (val: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (val) {
      setNotifModalOpen(true);
    } else {
      const updated = await cancelDailyReminder();
      setNotifPrefs(updated);
    }
  };

  const saveNotifTime = async () => {
    setSavingNotif(true);
    try {
      const updated = await scheduleDailyReminder(pendingH, pendingM);
      setNotifPrefs(updated);
      setNotifModalOpen(false);
      if (updated.enabled) {
        setTimeout(() => sendTestNotification(), 500);
        Alert.alert(
          '🔔 Reminders on!',
          `You'll be reminded daily at ${`${pendingH}`.padStart(2, '0')}:${`${pendingM}`.padStart(2, '0')}. A test notification is on its way.`,
        );
      } else {
        Alert.alert('Permission needed', 'Please allow notifications in Settings to use this feature.');
      }
    } finally {
      setSavingNotif(false);
    }
  };

  const onLogout = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await logout();
    router.replace('/login');
  };

  const fmt = (n: number) => `${n}`.padStart(2, '0');

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>

      {/* Avatar */}
      <View style={styles.head}>
        <View style={[styles.avatar, { backgroundColor: theme.primary }]}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <Text style={[styles.email, { color: theme.text }]}>{user?.email}</Text>
        <Text style={[styles.joined, { color: theme.textMuted }]}>
          Member since {new Date(user?.createdAt ?? '').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </Text>
      </View>

      {/* Stat row */}
      <View style={styles.statRow}>
        {[
          { value: `${habits.length}`, label: 'Habits' },
          { value: `${totalCompletions}`, label: 'Done' },
          { value: `${streak} 🔥`, label: 'Streak' },
        ].map((s) => (
          <View key={s.label} style={[styles.stat, { backgroundColor: theme.card, borderRadius: theme.radius }, theme.shadow]}>
            <Text style={[styles.statValue, { color: theme.primary }]}>{s.value}</Text>
            <Text style={[styles.statLabel, { color: theme.textMuted }]}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* Notifications card */}
      <View style={[styles.section, { backgroundColor: theme.card, borderRadius: theme.radius }, theme.shadow]}>
        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>NOTIFICATIONS</Text>
        <SettingRow
          icon="notifications"
          label="Daily reminder"
          sub={notifPrefs.enabled ? `Every day at ${fmt(notifPrefs.hour)}:${fmt(notifPrefs.minute)}` : 'Tap to set a time'}
          right={
            <Switch
              value={notifPrefs.enabled}
              onValueChange={handleNotifToggle}
              trackColor={{ true: theme.primary }}
              accessibilityLabel="Toggle daily reminder"
            />
          }
        />
        {notifPrefs.enabled && (
          <SettingRow
            icon="time-outline"
            label="Change time"
            sub={`Currently ${fmt(notifPrefs.hour)}:${fmt(notifPrefs.minute)}`}
            onPress={() => { setPendingH(notifPrefs.hour); setPendingM(notifPrefs.minute); setNotifModalOpen(true); }}
          />
        )}
      </View>

      {/* Appearance card */}
      <View style={[styles.section, { backgroundColor: theme.card, borderRadius: theme.radius }, theme.shadow]}>
        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>APPEARANCE</Text>
        <SettingRow
          icon="moon"
          label="Dark mode"
          right={
            <Switch
              value={isDark}
              onValueChange={() => { Haptics.selectionAsync(); toggleTheme(); }}
              trackColor={{ true: theme.primary }}
              accessibilityLabel="Toggle dark mode"
            />
          }
        />
      </View>

      {/* About card */}
      <View style={[styles.section, { backgroundColor: theme.card, borderRadius: theme.radius }, theme.shadow]}>
        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>ABOUT</Text>
        <SettingRow icon="information-circle-outline" label="Version" sub="1.0.0 · Expo SDK 54" />
        <SettingRow icon="shield-checkmark-outline" label="Offline-first sync" sub="Changes sync automatically on reconnect" />
        <SettingRow icon="lock-closed-outline" label="Privacy" sub="All data stored on-device only" />
      </View>

      {/* Logout */}
      <View style={[styles.section, { backgroundColor: theme.card, borderRadius: theme.radius }, theme.shadow]}>
        <SettingRow icon="log-out-outline" label="Log out" onPress={onLogout} danger />
      </View>

      {/* Notification time modal */}
      <Modal visible={notifModalOpen} transparent animationType="slide" onRequestClose={() => setNotifModalOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setNotifModalOpen(false)} />
        <View style={[styles.sheet, { backgroundColor: theme.card }]}>
          <View style={[styles.grabber, { backgroundColor: theme.border }]} />
          <Text style={[styles.sheetTitle, { color: theme.text }]}>Daily reminder time</Text>
          <Text style={[styles.sheetSub, { color: theme.textMuted }]}>
            We'll remind you to check your habits every day at this time.
          </Text>
          <TimePicker
            hour={pendingH}
            minute={pendingM}
            onChange={(h, m) => { setPendingH(h); setPendingM(m); }}
          />
          <Pressable
            onPress={saveNotifTime}
            disabled={savingNotif}
            accessibilityRole="button"
            accessibilityLabel="Save reminder time"
            style={[styles.saveBtn, { backgroundColor: theme.primary, opacity: savingNotif ? 0.6 : 1 }]}
          >
            <Text style={styles.saveBtnText}>{savingNotif ? 'Saving…' : `Set reminder for ${fmt(pendingH)}:${fmt(pendingM)}`}</Text>
          </Pressable>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40, gap: 14 },
  head: { alignItems: 'center', gap: 8, marginBottom: 4 },
  avatar: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 38, fontWeight: '800' },
  email: { fontSize: 17, fontWeight: '700' },
  joined: { fontSize: 13 },
  statRow: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, padding: 14, alignItems: 'center', gap: 4 },
  statValue: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 12 },
  section: { overflow: 'hidden' },
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  settingRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  settingIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  settingText: { flex: 1 },
  settingLabel: { fontSize: 15, fontWeight: '600' },
  settingSub: { fontSize: 12, marginTop: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { padding: 24, borderTopLeftRadius: 28, borderTopRightRadius: 28, gap: 16, paddingBottom: 44 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center' },
  sheetTitle: { fontSize: 22, fontWeight: '800' },
  sheetSub: { fontSize: 14, lineHeight: 20 },
  timePicker: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 8 },
  timeCol: { alignItems: 'center', gap: 8 },
  timeDigit: { fontSize: 48, fontWeight: '800', width: 80, textAlign: 'center' },
  timeSep: { fontSize: 40, fontWeight: '800', marginBottom: 8 },
  arrowBtn: { padding: 4 },
  saveBtn: { height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
