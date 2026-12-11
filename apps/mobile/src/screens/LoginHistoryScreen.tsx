import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { getLogins, LoginAttempt } from '../api/logins';
import { formatUbDate } from '../history';
import { deviceLabel, outcomeLabel } from '../logins';

interface Props {
  apiUrl: string;
  token: string;
  onBack: () => void;
  onUnauthorized: () => void;
}

// Нэвтрэх түүх (US-16): бусад хүн нэвтрэхийг оролдсон эсэхийг хэрэглэгч өөрөө харна
export function LoginHistoryScreen({ apiUrl, token, onBack, onUnauthorized }: Props) {
  const [items, setItems] = useState<LoginAttempt[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getLogins(apiUrl, token).then((r) => {
      if (!alive) return;
      if (r.ok) setItems(r.data);
      else if (r.unauthorized) onUnauthorized();
      else setError(r.message);
    });
    return () => {
      alive = false;
    };
  }, [apiUrl, token, onUnauthorized]);

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Нэвтрэх түүх</Text>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : !items ? (
        <ActivityIndicator />
      ) : (
        <FlatList
          style={styles.list}
          data={items}
          keyExtractor={(a) => String(a.id)}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={[styles.outcome, item.outcome !== 'SUCCESS' && styles.failed]}>
                {outcomeLabel(item.outcome)}
              </Text>
              <Text style={styles.meta}>
                {formatUbDate(item.createdAt)} · {deviceLabel(item.userAgent)}
              </Text>
            </View>
          )}
        />
      )}
      <Pressable style={styles.secondary} onPress={onBack}>
        <Text>Нүүр рүү буцах</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#dcfce7', borderRadius: 12, padding: 20, gap: 10 },
  title: { fontSize: 20, fontWeight: '700' },
  list: { maxHeight: 420, backgroundColor: '#fff', borderRadius: 10 },
  row: { paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#eee', gap: 2 },
  outcome: { fontSize: 16, fontWeight: '600', color: '#15803d' },
  failed: { color: '#dc2626' },
  meta: { color: '#666' },
  error: { color: '#dc2626' },
  secondary: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10 },
});
