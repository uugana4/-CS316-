import { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { me, User } from './src/api/auth';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { clearToken, loadToken, saveToken } from './src/session';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

type Phase = 'loading' | 'login' | 'register' | 'offline' | 'home';

export default function App() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastEmail, setLastEmail] = useState('');

  // Апп нээгдэхэд хадгалсан токеныг шалгана
  const bootstrap = useCallback(async () => {
    setPhase('loading');
    let token: string | null = null;
    try {
      token = await loadToken();
    } catch {
      token = null; // агуулах уншиж чадахгүй бол дахин нэвтрүүлнэ (гацахгүй)
    }
    if (!token) return setPhase('login');
    const r = await me(API_URL, token);
    if (r.ok) {
      setUser(r.user);
      return setPhase('home');
    }
    if (r.unauthorized) {
      await clearToken(); // хүчингүй токен → устгана
      return setPhase('login');
    }
    setPhase('offline'); // сүлжээгүй → токеныг хадгалсаар
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  async function handleLoggedIn(token: string, u: User) {
    await saveToken(token).catch(() => undefined); // хадгалж чадаагүй ч энэ удаагийн сесс үргэлжилнэ
    setUser(u);
    setNotice(null);
    setPhase('home');
  }

  async function handleLogout() {
    await clearToken();
    setUser(null);
    setPhase('login');
  }

  function handleRegistered(u: User) {
    setLastEmail(u.email);
    setNotice('Бүртгэл үүслээ. Одоо нэвтэрнэ үү.');
    setPhase('login');
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Text style={styles.title}>Урам</Text>
      <View style={styles.body}>
        {phase === 'loading' && <ActivityIndicator size="large" />}
        {phase === 'offline' && (
          <View style={styles.center}>
            <Text style={styles.offline}>Сервертэй холбогдож чадсангүй</Text>
            <Pressable style={styles.retry} onPress={bootstrap}>
              <Text>Дахин оролдох</Text>
            </Pressable>
          </View>
        )}
        {phase === 'login' && (
          <LoginScreen
            key={lastEmail}
            apiUrl={API_URL}
            initialEmail={lastEmail}
            notice={notice}
            onLoggedIn={handleLoggedIn}
            onGoRegister={() => setPhase('register')}
          />
        )}
        {phase === 'register' && (
          <RegisterScreen apiUrl={API_URL} onRegistered={handleRegistered} onGoLogin={() => setPhase('login')} />
        )}
        {phase === 'home' && user && <HomeScreen user={user} onLogout={handleLogout} />}
      </View>
      <StatusBar style="auto" />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 40, fontWeight: '700', marginBottom: 24 },
  body: { width: '100%' },
  center: { alignItems: 'center', gap: 12 },
  offline: { color: '#dc2626', fontSize: 16 },
  retry: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10 },
});
