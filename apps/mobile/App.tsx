import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { User } from './src/api/auth';
import { fetchHealth, HealthResult } from './src/api/health';
import { RegisterScreen } from './src/screens/RegisterScreen';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export default function App() {
  const [health, setHealth] = useState<HealthResult | null>(null);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    fetchHealth(API_URL).then(setHealth);
  }, []);

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Text style={styles.title}>Урам</Text>
      <Text style={[styles.status, health?.online ? styles.ok : styles.fail]}>
        {health === null ? '…' : health.online ? '● Сервер ажиллаж байна' : `● Сервер холбогдсонгүй (${health.reason})`}
      </Text>
      <View style={styles.body}>
        {user ? (
          <View style={styles.welcome}>
            <Text style={styles.welcomeTitle}>Тавтай морил, {user.displayName}!</Text>
            <Text>Бүртгэл амжилттай үүслээ ({user.email}).</Text>
          </View>
        ) : (
          <RegisterScreen apiUrl={API_URL} onRegistered={setUser} />
        )}
      </View>
      <StatusBar style="auto" />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 40, fontWeight: '700' },
  status: { fontSize: 13, marginBottom: 24 },
  ok: { color: '#16a34a' },
  fail: { color: '#dc2626' },
  body: { width: '100%' },
  welcome: { backgroundColor: '#dcfce7', borderRadius: 12, padding: 20, gap: 6 },
  welcomeTitle: { fontSize: 20, fontWeight: '700' },
});
