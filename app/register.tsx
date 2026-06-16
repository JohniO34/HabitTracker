// app/register.tsx
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { PrimaryButton } from '../lib/ui';
import { isApiError } from '../lib/models';

export default function Register() {
  const router = useRouter();
  const { register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async () => {
    setError(null);
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await register(email, password);
      router.replace('/(tabs)/today');
    } catch (e) {
      setError(isApiError(e) ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={styles.body}>
          <Text style={styles.emoji} accessibilityLabel="Create account">✨</Text>
          <Text style={styles.title}>Create account</Text>
          <Text style={styles.subtitle}>Start building better habits today</Text>

          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#C9C7E0"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            accessibilityLabel="Email"
          />
          <TextInput
            style={styles.input}
            placeholder="Password (min 6 chars)"
            placeholderTextColor="#C9C7E0"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            accessibilityLabel="Password"
          />
          <TextInput
            style={styles.input}
            placeholder="Confirm password"
            placeholderTextColor="#C9C7E0"
            secureTextEntry
            value={confirm}
            onChangeText={setConfirm}
            accessibilityLabel="Confirm password"
          />

          {error && (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          )}

          <PrimaryButton label="Sign up" onPress={onSubmit} loading={busy} />

          <Link href="/login" style={styles.link}>
            Already have an account? Log in
          </Link>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#6C63FF' },
  flex: { flex: 1 },
  body: { flex: 1, justifyContent: 'center', paddingHorizontal: 28, gap: 14 },
  emoji: { fontSize: 64, textAlign: 'center' },
  title: { color: '#fff', fontSize: 30, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: '#E4E2FF', fontSize: 15, textAlign: 'center', marginBottom: 12 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    color: '#fff',
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 52,
    fontSize: 16,
  },
  error: { color: '#FFD7D7', fontSize: 14, textAlign: 'center' },
  link: { color: '#fff', textAlign: 'center', marginTop: 8, fontWeight: '600' },
});
