// lib/ui.tsx — small reusable presentation components used across screens.
// Keeps screens thin and styling consistent (design-system requirement).

import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from './theme';
import { useOnline } from '../hooks/useOnline';
import { useIsMutating } from '@tanstack/react-query';

export function OfflineBanner() {
  const { theme } = useTheme();
  const online = useOnline();
  const pending = useIsMutating();
  if (online && pending === 0) return null;
  const text = !online
    ? 'Offline — changes are queued and will sync when you reconnect'
    : 'Syncing…';
  return (
    <View
      accessibilityRole="alert"
      style={[styles.banner, { backgroundColor: online ? theme.primary : theme.danger }]}
    >
      <Text style={styles.bannerText}>{text}</Text>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        { backgroundColor: theme.card, borderRadius: theme.radius, padding: 16 },
        theme.shadow,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  loading,
  disabled,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: theme.primary, opacity: off ? 0.5 : pressed ? 0.85 : 1 },
      ]}
    >
      {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { paddingVertical: 6, paddingHorizontal: 12, alignItems: 'center' },
  bannerText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  btn: { height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
