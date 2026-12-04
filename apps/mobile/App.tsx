import { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { fetchHealth, HealthResult } from './src/api/health';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export default function App() {
  const [result, setResult] = useState<HealthResult | null>(null);

  const check = useCallback(async () => {
    setResult(null);
    setResult(await fetchHealth(API_URL));
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Урам</Text>
      <Text style={styles.subtitle}>Эрүүл чөлөөт цагийн кредит апп</Text>

      {result === null ? (
        <ActivityIndicator size="large" />
      ) : (
        <View style={[styles.badge, result.online ? styles.ok : styles.fail]}>
          <Text style={styles.badgeText}>
            {result.online ? '● Сервер ажиллаж байна' : `● Сервер холбогдсонгүй (${result.reason})`}
          </Text>
        </View>
      )}

      <Pressable style={styles.button} onPress={check}>
        <Text style={styles.buttonText}>Дахин шалгах</Text>
      </Pressable>
      <Text style={styles.url}>{API_URL}</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 40, fontWeight: '700' },
  subtitle: { fontSize: 16, color: '#555', marginBottom: 32 },
  badge: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 999 },
  ok: { backgroundColor: '#16a34a' },
  fail: { backgroundColor: '#dc2626' },
  badgeText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  button: { marginTop: 24, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 8, borderWidth: 1, borderColor: '#999' },
  buttonText: { fontSize: 16 },
  url: { marginTop: 16, fontSize: 12, color: '#999' },
});
