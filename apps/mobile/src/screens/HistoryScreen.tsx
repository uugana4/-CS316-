import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { getTransactions, Transaction } from '../api/credits';
import { formatAmount, formatUbDate, transactionLabel } from '../history';

interface Props {
  apiUrl: string;
  token: string;
  onBack: () => void;
  onUnauthorized: () => void;
}

// Гүйлгээний түүх (US-05)
export function HistoryScreen({ apiUrl, token, onBack, onUnauthorized }: Props) {
  const [items, setItems] = useState<Transaction[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true; // дэлгэц хаагдсаны дараа ирсэн хариугаар state өөрчлөхгүй
    getTransactions(apiUrl, token).then((r) => {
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
      <Text style={styles.title}>Гүйлгээний түүх</Text>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : !items ? (
        <ActivityIndicator />
      ) : items.length === 0 ? (
        <Text>Одоогоор гүйлгээ алга</Text>
      ) : (
        <FlatList
          style={styles.list}
          data={items}
          keyExtractor={(t) => String(t.id)}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View>
                <Text style={styles.label}>{transactionLabel(item.sourceType)}</Text>
                <Text style={styles.date}>{formatUbDate(item.createdAt)}</Text>
              </View>
              <Text style={[styles.amount, item.amount < 0 && styles.negative]}>{formatAmount(item.amount)}</Text>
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
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  label: { fontSize: 16, fontWeight: '600' },
  date: { color: '#666' },
  amount: { fontSize: 18, fontWeight: '700', color: '#15803d' },
  negative: { color: '#dc2626' },
  error: { color: '#dc2626' },
  secondary: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10 },
});
