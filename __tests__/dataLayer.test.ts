// __tests__/dataLayer.test.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../lib/fakeApi';
import { ApiError } from '../lib/models';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Deterministic, dependency-free hash stand-in for expo-crypto in tests.
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_alg: string, s: string) =>
    `hash(${s})`,
}));

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('auth', () => {
  it('registers a user and never stores plaintext passwords', async () => {
    const user = await api.register('Test@Example.com', 'secret123');
    expect(user.email).toBe('test@example.com');
    expect((user as any).passwordHash).toBeUndefined();

    const raw = await AsyncStorage.getItem('server:users');
    expect(raw).not.toContain('secret123');
    expect(raw).toContain('hash(secret123)');
  });

  it('rejects duplicate registration', async () => {
    await api.register('a@b.com', 'secret1');
    await expect(api.register('a@b.com', 'secret2')).rejects.toBeInstanceOf(ApiError);
  });

  it('rejects login with wrong password', async () => {
    await api.register('a@b.com', 'secret1');
    await expect(api.login('a@b.com', 'wrong')).rejects.toMatchObject({ status: 401 });
  });

  it('logs in with correct credentials', async () => {
    const reg = await api.register('a@b.com', 'secret1');
    const login = await api.login('a@b.com', 'secret1');
    expect(login.id).toBe(reg.id);
  });
});

describe('habits + completions', () => {
  it('creates, lists, and deletes habits', async () => {
    const u = await api.register('a@b.com', 'secret1');
    const h = await api.createHabit(u.id, { name: 'Read', emoji: '📚', color: '#000' });
    expect((await api.getHabits(u.id))).toHaveLength(1);

    await api.deleteHabit(u.id, h.id);
    expect((await api.getHabits(u.id))).toHaveLength(0);
  });

  it('toggles a completion on and off', async () => {
    const u = await api.register('a@b.com', 'secret1');
    const h = await api.createHabit(u.id, { name: 'Run', emoji: '🏃', color: '#000' });
    const date = '2025-03-10';

    let comps = await api.toggleCompletion(u.id, h.id, date);
    expect(comps[date]).toContain(h.id);

    comps = await api.toggleCompletion(u.id, h.id, date);
    expect(comps[date]).toBeUndefined();
  });

  it('removes completions when its habit is deleted', async () => {
    const u = await api.register('a@b.com', 'secret1');
    const h = await api.createHabit(u.id, { name: 'Run', emoji: '🏃', color: '#000' });
    await api.toggleCompletion(u.id, h.id, '2025-03-10');
    await api.deleteHabit(u.id, h.id);
    expect(await api.getCompletions(u.id)).toEqual({});
  });
});
