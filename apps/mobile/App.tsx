import { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { logout, me, User } from './src/api/auth';
import { AppErrorBoundary } from './src/AppErrorBoundary';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { LessonScreen } from './src/screens/LessonScreen';
import { LessonsScreen } from './src/screens/LessonsScreen';
import { LoginHistoryScreen } from './src/screens/LoginHistoryScreen';
import { OffersScreen } from './src/screens/OffersScreen';
import { StoreHomeScreen } from './src/screens/StoreHomeScreen';
import { WalkScreen } from './src/screens/WalkScreen';
import { clearToken, loadToken, saveToken } from './src/session';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

type Phase =
  | 'loading'
  | 'login'
  | 'register'
  | 'offline'
  | 'home'
  | 'walk'
  | 'history'
  | 'lessons'
  | 'lesson'
  | 'logins'
  | 'offers';

export default function App() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [lessonId, setLessonId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastEmail, setLastEmail] = useState('');
  const [offlineMessage, setOfflineMessage] = useState('');

  // Апп нээгдэхэд хадгалсан токеныг шалгана
  const bootstrap = useCallback(async () => {
    setPhase('loading');
    let saved: string | null = null;
    try {
      saved = await loadToken();
    } catch {
      saved = null; // агуулах уншиж чадахгүй бол дахин нэвтрүүлнэ (гацахгүй)
    }
    if (!saved) return setPhase('login');
    const r = await me(API_URL, saved);
    if (r.ok) {
      setToken(saved);
      setUser(r.user);
      return setPhase('home');
    }
    if (r.unauthorized) {
      await clearToken(); // хүчингүй токен → устгана
      return setPhase('login');
    }
    setOfflineMessage(r.message); // сүлжээгүй эсвэл timeout — хэрэглэгч ялгаж мэднэ
    setPhase('offline'); // токеныг хадгалсаар
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  async function handleLoggedIn(t: string, u: User) {
    await saveToken(t).catch(() => undefined); // хадгалж чадаагүй ч энэ удаагийн сесс үргэлжилнэ
    setToken(t);
    setUser(u);
    setNotice(null);
    setPhase('home');
  }

  const handleLogout = useCallback(async () => {
    if (token) await logout(API_URL, token); // сервер дээр хүчингүй болгоно (US-17); амжилтгүй ч локалаар гарна
    await clearToken().catch(() => undefined);
    setToken(null);
    setUser(null);
    setPhase('login');
  }, [token]);

  // Аль ч дэлгэц дээр 401 ирвэл (токены хугацаа дууссан) дахин нэвтрүүлнэ
  const handleUnauthorized = useCallback(async () => {
    await clearToken().catch(() => undefined);
    setToken(null);
    setUser(null);
    setNotice('Нэвтрэх хугацаа дууссан. Дахин нэвтэрнэ үү.');
    setPhase('login');
  }, []);

  function handleRegistered(u: User) {
    setLastEmail(u.email);
    setNotice('Бүртгэл үүслээ. Одоо нэвтэрнэ үү.');
    setPhase('login');
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Text style={styles.title}>Урам</Text>
      <View style={styles.body}>
        <AppErrorBoundary onReset={bootstrap}>
          {phase === 'loading' && <ActivityIndicator size="large" />}
          {phase === 'offline' && (
            <View style={styles.center}>
              <Text style={styles.offline}>{offlineMessage}</Text>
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
          {phase === 'home' &&
            user &&
            token &&
            (user.role === 'STORE' ? (
              <StoreHomeScreen
                user={user}
                apiUrl={API_URL}
                token={token}
                onLogout={handleLogout}
                onUnauthorized={handleUnauthorized}
              />
            ) : (
              <HomeScreen
                user={user}
                apiUrl={API_URL}
                token={token}
                onLogout={handleLogout}
                onWalk={() => setPhase('walk')}
                onHistory={() => setPhase('history')}
                onLessons={() => setPhase('lessons')}
                onLogins={() => setPhase('logins')}
                onOffers={() => setPhase('offers')}
                onUnauthorized={handleUnauthorized}
              />
            ))}
          {phase === 'walk' && token && (
            <WalkScreen
              apiUrl={API_URL}
              token={token}
              onBack={() => setPhase('home')}
              onUnauthorized={handleUnauthorized}
            />
          )}
          {phase === 'history' && token && (
            <HistoryScreen
              apiUrl={API_URL}
              token={token}
              onBack={() => setPhase('home')}
              onUnauthorized={handleUnauthorized}
            />
          )}
          {phase === 'lessons' && token && (
            <LessonsScreen
              apiUrl={API_URL}
              token={token}
              onOpen={(id) => {
                setLessonId(id);
                setPhase('lesson');
              }}
              onBack={() => setPhase('home')}
              onUnauthorized={handleUnauthorized}
            />
          )}
          {phase === 'lesson' && token && lessonId !== null && (
            <LessonScreen
              apiUrl={API_URL}
              token={token}
              lessonId={lessonId}
              onBack={() => setPhase('lessons')}
              onUnauthorized={handleUnauthorized}
            />
          )}
          {phase === 'logins' && token && (
            <LoginHistoryScreen
              apiUrl={API_URL}
              token={token}
              onBack={() => setPhase('home')}
              onUnauthorized={handleUnauthorized}
            />
          )}
          {phase === 'offers' && token && (
            <OffersScreen
              apiUrl={API_URL}
              token={token}
              onBack={() => setPhase('home')}
              onUnauthorized={handleUnauthorized}
            />
          )}
        </AppErrorBoundary>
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
